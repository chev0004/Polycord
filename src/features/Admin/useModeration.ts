'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { discoveryCache } from '@/features/Discovery/discoveryCache';
import type { GrantUnit } from '@/lib/premiumGrant';
import { bindAdminCache, dataCache, staleDayCounts } from './adminCache';
import type {
  ActivityFilters,
  ActivityPage,
  ActivityRange,
  BanReferenceMatch,
  IpBlock,
  ModActioned,
  ModData,
  ModLogEntry,
  ModReport,
  ModRequest,
  ModSnapshot,
  ModState,
  ModSuspicious,
  ModSuspiciousEvent,
  ModUser,
  ObservedIp,
} from './types';

export type ReportGroup = { userId: string; reports: ModReport[] };

const byNewest = (a: { createdAt: string }, b: { createdAt: string }) =>
  b.createdAt.localeCompare(a.createdAt);

const mergeById = <T extends { id: string }>(current: T[], next: T[]) => [
  ...next,
  ...current.filter((item) => !next.some((entry) => entry.id === item.id)),
];

export const isSuspended = (user: ModUser) =>
  user.suspendedUntil !== undefined &&
  new Date(user.suspendedUntil).getTime() > Date.now();

export const canBumpProfile = (user: ModUser) =>
  user.profile?.isPublic &&
  !user.hidden &&
  !user.bannedAt &&
  !isSuspended(user);

export const toModState = (
  user: ModUser,
  pendingReports: number,
): ModState => ({
  hidden: user.hidden,
  suspended: isSuspended(user),
  banned: user.bannedAt !== undefined,
  warnings: user.warnings,
  pendingReports,
});

export const hasStatusChips = (user: ModUser) =>
  user.role !== undefined ||
  user.hidden ||
  user.bannedAt !== undefined ||
  isSuspended(user);

export const groupReports = (
  reports: ModReport[],
  view: 'pending' | 'resolved',
): ReportGroup[] => {
  const groups = new Map<string, ModReport[]>();
  for (const report of reports) {
    if ((report.status === 'pending') !== (view === 'pending')) continue;
    groups.set(report.userId, [...(groups.get(report.userId) ?? []), report]);
  }
  return [...groups]
    .map(([userId, grouped]) => ({ userId, reports: grouped.sort(byNewest) }))
    .sort((a, b) => byNewest(a.reports[0], b.reports[0]));
};

export const isReauthError = (error: unknown) =>
  error instanceof Error && error.message === 'reauth';

const send = async (url: string, method: string, body: object) => {
  const response = await fetch(url, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    throw new Error(response.status === 401 ? 'reauth' : 'failed');
  }
  return response.json();
};

const pageQuery = (cursor: string | undefined, filters: ActivityFilters) => ({
  ...(cursor ? { cursor } : {}),
  ...Object.fromEntries(Object.entries(filters).filter(([, value]) => value)),
});

export const useModeration = (initial: ModSnapshot) => {
  bindAdminCache(initial.meId);
  const [data, setData] = useState<ModData>(() =>
    dataCache.current
      ? {
          users: mergeById(dataCache.current.users, initial.users),
          reports: mergeById(dataCache.current.reports, initial.reports).sort(
            byNewest,
          ),
          log: mergeById(dataCache.current.log, initial.log).sort(byNewest),
        }
      : initial,
  );
  const [staff, setStaff] = useState(initial.staff);
  const [pendingCases, setPendingCases] = useState(initial.pendingCases);
  const [revision, setRevision] = useState(0);

  useEffect(() => {
    dataCache.current = data;
  }, [data]);

  const merge = useCallback(
    (next: ModData) =>
      setData((current) => ({
        users: mergeById(current.users, next.users),
        reports: mergeById(current.reports, next.reports).sort(byNewest),
        log: mergeById(current.log, next.log).sort(byNewest),
      })),
    [],
  );

  const commit = useCallback(
    (next: ModData) => {
      merge(next);
      staleDayCounts();
      setRevision((current) => current + 1);
    },
    [merge],
  );

  const act = useCallback(
    async (request: ModRequest) => {
      const result: ModData & { pendingCases: number } = await send(
        '/api/admin/moderation',
        'POST',
        {
          ...request,
          reportIds: request.action === 'bump_profile' ? [] : request.reportIds,
          note: request.note.trim() || undefined,
        },
      );
      commit(result);
      setPendingCases(result.pendingCases);
      if (
        request.action === 'delete_profile_content' ||
        request.action === 'bump_profile'
      ) {
        discoveryCache.invalidate();
        window.dispatchEvent(new Event('polycord:profiles-changed'));
      }
    },
    [commit],
  );

  const changeStaff = useCallback(
    async (method: 'POST' | 'DELETE', target: object) => {
      const result: ModData & { staff: string[] } = await send(
        '/api/admin/staff',
        method,
        target,
      );
      commit(result);
      setStaff(result.staff);
    },
    [commit],
  );

  const changePremium = useCallback(
    async (method: 'POST' | 'DELETE', body: object) =>
      commit(await send('/api/admin/premium', method, body)),
    [commit],
  );

  const lookupBanReference = useCallback(async (reference: string) => {
    const response = await fetch(
      `/api/admin/ban-reference?reference=${encodeURIComponent(reference)}`,
    );
    if (!response.ok) throw new Error('failed');
    return ((await response.json()) as { ban: BanReferenceMatch | null }).ban;
  }, []);

  const loadIpBlocks = useCallback(async (userId?: string) => {
    const response = await fetch(
      `/api/admin/ip-bans${userId ? `?userId=${userId}` : ''}`,
    );
    if (!response.ok) throw new Error('failed');
    return (await response.json()) as {
      bans: IpBlock[];
      observed: ObservedIp[];
    };
  }, []);

  const changeIpBlocks = useCallback(
    async (method: 'POST' | 'DELETE', body: object) => {
      const result: { bans: IpBlock[]; log: ModLogEntry[] } = await send(
        '/api/admin/ip-bans',
        method,
        body,
      );
      commit({ users: [], reports: [], log: result.log });
      return result.bans;
    },
    [commit],
  );

  const loadWindow = useCallback(
    async <T>(path: string, range: ActivityRange, extra: object) => {
      const response = await fetch(
        `${path}?${new URLSearchParams({ ...range, ...extra })}`,
      );
      if (!response.ok) throw new Error('failed');
      return (await response.json()) as T;
    },
    [],
  );

  const loadActivityLog = useCallback(
    async (
      range: ActivityRange,
      cursor?: string,
      filters: ActivityFilters = {},
    ) => {
      const result = await loadWindow<ModData & { nextCursor?: string }>(
        '/api/admin/activity-log',
        range,
        pageQuery(cursor, filters),
      );
      merge(result);
      return { rows: result.log, nextCursor: result.nextCursor };
    },
    [loadWindow, merge],
  );

  const loadReports = useCallback(
    async (
      range: ActivityRange,
      cursor?: string,
      filters: ActivityFilters = {},
    ): Promise<ActivityPage<ModReport>> => {
      const result = await loadWindow<
        ModData & { page: ModReport[]; nextCursor?: string }
      >('/api/admin/reports', range, pageQuery(cursor, filters));
      merge(result);
      return { rows: result.page, nextCursor: result.nextCursor };
    },
    [loadWindow, merge],
  );

  const loadActioned = useCallback(
    async (
      range: ActivityRange,
      cursor?: string,
      filters: ActivityFilters = {},
    ): Promise<ActivityPage<ModActioned>> => {
      const result = await loadWindow<
        ModData & { actioned: ModActioned[]; nextCursor?: string }
      >('/api/admin/actioned', range, pageQuery(cursor, filters));
      merge(result);
      return { rows: result.actioned, nextCursor: result.nextCursor };
    },
    [loadWindow, merge],
  );

  const loadSuspicious = useCallback(
    async (
      range: ActivityRange,
      cursor?: string,
    ): Promise<ActivityPage<ModSuspicious>> => {
      const result = await loadWindow<
        ModData & { activity: ModSuspicious[]; nextCursor?: string }
      >('/api/admin/suspicious-activity', range, cursor ? { cursor } : {});
      merge(result);
      return { rows: result.activity, nextCursor: result.nextCursor };
    },
    [loadWindow, merge],
  );

  const loadSuspiciousEvents = useCallback(
    (userId: string, range: ActivityRange, offset: number) =>
      loadWindow<{ events: ModSuspiciousEvent[]; hasMore: boolean }>(
        '/api/admin/suspicious-activity',
        range,
        { userId, offset },
      ),
    [loadWindow],
  );

  const searchPage = useCallback(
    async (query: string, offset = 0) => {
      const response = await fetch(
        `/api/admin/users?q=${encodeURIComponent(query)}&offset=${offset}`,
      );
      if (!response.ok) throw new Error('Search failed');
      const result: ModData & { results: string[]; hasMore: boolean } =
        await response.json();
      merge(result);
      return { ids: result.results, hasMore: result.hasMore };
    },
    [merge],
  );

  const search = useCallback(
    async (query: string) => (await searchPage(query)).ids,
    [searchPage],
  );

  const usersById = useMemo(
    () => new Map(data.users.map((user) => [user.id, user])),
    [data.users],
  );

  const reportsById = useMemo(
    () => new Map(data.reports.map((report) => [report.id, report])),
    [data.reports],
  );

  const userLog = (userId: string): ModLogEntry[] =>
    data.log.filter((entry) => entry.userId === userId);

  const userReports = (userId: string) =>
    data.reports.filter((report) => report.userId === userId);

  return {
    ...data,
    merge,
    revision,
    usersById,
    reportsById,
    pendingCases,
    meId: initial.meId,
    meRole: initial.meRole,
    staff,
    grant: (target: { userId: string } | { discordId: string }) =>
      changeStaff('POST', target),
    revoke: (userId: string) => changeStaff('DELETE', { userId }),
    grantPremium: (userId: string, amount: number, unit: GrantUnit) =>
      changePremium('POST', { userId, amount, unit }),
    revokePremium: (userId: string) => changePremium('DELETE', { userId }),
    addPurchase: (userId: string, purchasedOn: string) =>
      changePremium('POST', { userId, purchasedOn }),
    loadIpBlocks,
    lookupBanReference,
    loadActivityLog,
    loadReports,
    loadActioned,
    loadSuspicious,
    loadSuspiciousEvents,
    blockIps: (body: { ips: string[]; userId?: string; reason?: string }) =>
      changeIpBlocks('POST', body),
    unblockIp: (id: string) => changeIpBlocks('DELETE', { id }),
    act,
    search,
    searchPage,
    userLog,
    userReports,
  };
};

export type ModerationStore = ReturnType<typeof useModeration>;
