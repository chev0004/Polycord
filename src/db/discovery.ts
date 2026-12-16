import 'server-only';

import {
  and,
  count,
  eq,
  inArray,
  isNotNull,
  lte,
  or,
  type SQL,
  sql,
} from 'drizzle-orm';
import {
  BOOSTS_PER_PAGE,
  DISCOVERY_PAGE_SIZE,
  planDiscoveryGroups,
} from '@/features/Discovery/discoveryData';
import {
  byPopularity,
  type DiscoveryTagCount,
  withSelectedTags,
} from '@/features/Discovery/discoveryTags';
import {
  type DiscoveryUrlState,
  MAX_STACK_PAGES,
} from '@/features/Discovery/discoveryUrlState';
import {
  getDefaultTags,
  isDefaultTagId,
  matchDefaultTags,
  normalizeTags,
} from '@/lib/defaultTags';
import { entitlementLimit } from '@/lib/entitlements';
import { MIN_SHARED_PROFILES, rankRelatedTags } from '@/lib/relatedTags';
import { premiumAccountSql } from './billing';
import { db } from './client';
import { loadDefaultTags } from './defaultTags';
import { discoveryAvailability } from './discoveryAvailability';
import { discoverySearch } from './discoverySearch';
import { discoveryTagsSql } from './discoveryTags';
import {
  activeTagsSql,
  activeTargetSql,
  mapDiscoveryProfiles,
  publiclyVisible,
  type ViewerAvailabilityContext,
} from './profiles';
import { profiles, savedProfiles, users } from './schema';

const TOP_TAGS = 32;
const POPULAR_TAG_SUGGESTIONS = 5;
const SEARCH_TAG_SUGGESTIONS = 8;
const BROWSE_TAG_LIMIT = 500;
const TAG_CACHE_SIZE = 64;
const TAG_CACHE_MS = 60000;

const playableVoiceIntro = () =>
  and(
    sql`${profiles.voiceIntroSeconds} > 0`,
    sql`exists (select 1 from voice_intros where user_id = ${profiles.userId})`,
    or(
      lte(
        profiles.voiceIntroSeconds,
        entitlementLimit('profile.voiceIntroSeconds', false),
      ),
      premiumAccountSql(),
    ),
  );

const discoverable = () =>
  and(publiclyVisible(), isNotNull(profiles.lastBumpedAt));

let postgresTimezones: Promise<string[]> | undefined;

const loadPostgresTimezones = () => {
  if (!postgresTimezones) {
    const timezones = db
      .execute<{ name: string }>(sql`select name from pg_timezone_names`)
      .then(({ rows }) => rows.map(({ name }) => name));
    postgresTimezones = timezones;
    timezones.catch(() => {
      if (postgresTimezones === timezones) postgresTimezones = undefined;
    });
  }
  return postgresTimezones;
};

let tagCache:
  | { expires: number; tags: Promise<DiscoveryTagCount[]> }
  | undefined;

const tagCounts = (where: SQL | undefined, limit?: number, lead?: SQL) =>
  db
    .execute<DiscoveryTagCount>(sql`select tag, count(*)::int as count from ${profiles}
      inner join ${users} on ${profiles.userId} = ${users.id}
      cross join lateral unnest(${discoveryTagsSql()}) tag where ${where}
      group by tag order by ${lead ?? sql``} count(*) desc, tag ${limit ? sql`limit ${limit}` : sql``}`)
    .then(({ rows }) => rows);

export const invalidateDiscoveryTags = () => {
  tagCache = undefined;
};

const loadTopTags = () => {
  if (!tagCache || tagCache.expires < Date.now()) {
    const tags = tagCounts(discoverable(), TAG_CACHE_SIZE);
    tagCache = { expires: Date.now() + TAG_CACHE_MS, tags };
    const forget = () => {
      if (tagCache?.tags === tags) tagCache = undefined;
    };
    tags.then((loaded) => {
      if (!loaded.length) forget();
    }, forget);
  }
  return tagCache.tags;
};

const blockedUserIds = (viewerUserId: string) =>
  sql`(select blocked_user_id from user_blocks where blocker_user_id = ${viewerUserId}::uuid
    union all select blocker_user_id from user_blocks where blocked_user_id = ${viewerUserId}::uuid)`;

const listTopTags = async (
  viewerUserId: string | undefined,
  selectedTags: string[],
) => {
  const [top, blocked] = await Promise.all([
    loadTopTags(),
    viewerUserId
      ? tagCounts(
          and(
            discoverable(),
            sql`${profiles.userId} in ${blockedUserIds(viewerUserId)}`,
          ),
        )
      : [],
  ]);
  const hidden = new Map(blocked.map(({ tag, count }) => [tag, count]));
  const shown = blocked.length
    ? top
        .map(({ tag, count }) => ({
          tag,
          count: count - (hidden.get(tag) ?? 0),
        }))
        .filter(({ count }) => count > 0)
        .sort(byPopularity)
        .slice(0, TOP_TAGS)
    : top.slice(0, TOP_TAGS);
  const absent = selectedTags.filter(
    (tag) => !shown.some((entry) => entry.tag === tag),
  );
  if (!absent.length) return shown;

  const inAbsent = sql`tag in (${sql.join(
    absent.map((tag) => sql`${tag}`),
    sql`, `,
  )})`;
  const [all, hiddenSelected] = await Promise.all([
    tagCounts(and(discoverable(), inAbsent)),
    viewerUserId
      ? tagCounts(
          and(
            discoverable(),
            inAbsent,
            sql`${profiles.userId} in ${blockedUserIds(viewerUserId)}`,
          ),
        )
      : [],
  ]);
  const countOf = (rows: DiscoveryTagCount[], tag: string) =>
    rows.find((row) => row.tag === tag)?.count ?? 0;

  return withSelectedTags(
    shown,
    selectedTags,
    absent.map((tag) => ({
      tag,
      count: countOf(all, tag) - countOf(hiddenSelected, tag),
    })),
    TOP_TAGS,
  );
};

const discoveryWhere = async (
  state: DiscoveryUrlState,
  locale: string,
  viewer: ViewerAvailabilityContext,
  viewerUserId?: string,
) => {
  await loadDefaultTags();
  const conditions: (SQL | undefined)[] = [
    discoverable(),
    viewerUserId
      ? sql`not exists (select 1 from user_blocks where blocker_user_id = ${viewerUserId}::uuid and blocked_user_id = ${profiles.userId})
        and not exists (select 1 from user_blocks where blocked_user_id = ${viewerUserId}::uuid and blocker_user_id = ${profiles.userId})`
      : undefined,
  ];
  const selection = (key: string) => {
    const value = state.filterValues[key];
    return Array.isArray(value) ? value : value ? [value] : [];
  };
  const targetMatch = (
    column: 'language' | 'proficiency_level',
    values: string[],
  ) => {
    const list = sql.join(
      values.map((value) => sql`${value}`),
      sql`,`,
    );
    return sql`exists (
    select 1 from profile_target_languages where profile_id = ${profiles.id}
      and ${sql.identifier(column)}::text in (${list}) and ${activeTargetSql(sql`position`)}
  ) or (not exists (select 1 from profile_target_languages where profile_id = ${profiles.id}) and
    ${column === 'language' ? profiles.targetLanguage : profiles.proficiencyLevel}::text in (${list}))`;
  };
  for (const [key, column] of [
    ['primaryLanguage', profiles.primaryLanguage],
    ['country', profiles.country],
    ['timezone', profiles.timezone],
  ] as const) {
    const values = selection(key);
    if (values.length) conditions.push(inArray(column, values));
  }
  if (selection('timezone').length)
    conditions.push(eq(profiles.displayTimezone, true));
  if (selection('targetLanguage').length)
    conditions.push(
      sql`(${targetMatch('language', selection('targetLanguage'))})`,
    );
  if (selection('proficiency').length)
    conditions.push(
      sql`(${targetMatch('proficiency_level', selection('proficiency'))})`,
    );
  const selectedTags = sql`array[${sql.join(
    state.selectedTags.map((tag) => sql`${tag}`),
    sql`,`,
  )}]::text[]`;
  const hasDefaultTags = state.selectedTags.some(isDefaultTagId);
  const activeTags = hasDefaultTags ? discoveryTagsSql() : activeTagsSql();
  if (state.selectedTags.length) {
    const operator = state.matchAllTags ? sql`@>` : sql`&&`;
    conditions.push(sql`${activeTags} ${operator} ${selectedTags}`);
    if (!hasDefaultTags)
      conditions.push(sql`${profiles.tags} ${operator} ${selectedTags}`);
  }

  const query = state.searchQuery.trim().toLowerCase();
  if (query)
    conditions.push(discoverySearch(query, locale, Boolean(viewerUserId)));
  const availability = discoveryAvailability(
    viewer,
    await loadPostgresTimezones(),
  );
  if (selection('availability')[0] === 'available-now')
    conditions.push(availability.availableNow);
  if (selection('availability')[0] === 'overlaps')
    conditions.push(sql`${availability.overlap} >= 30`);
  if (selection('voiceIntro')[0] === 'yes')
    conditions.push(playableVoiceIntro());
  return {
    where: and(...conditions),
    overlap: availability.overlap,
    selectedTags,
    activeTags,
  };
};

export const countDiscovery = async (
  state: DiscoveryUrlState,
  locale: string,
  viewer: ViewerAvailabilityContext,
  viewerUserId?: string,
) => {
  const { where } = await discoveryWhere(state, locale, viewer, viewerUserId);
  const [summary] = await db
    .select({ total: count() })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(where);
  return summary.total;
};

export const listDiscoveryPage = async (
  state: DiscoveryUrlState,
  locale: string,
  viewer: ViewerAvailabilityContext,
  viewerUserId?: string,
  stacked = false,
) => {
  const { where, overlap, selectedTags, activeTags } = await discoveryWhere(
    state,
    locale,
    viewer,
    viewerUserId,
  );
  const bumped = sql`${profiles.lastBumpedAt} desc nulls last, ${users.displayName} asc, ${profiles.id} asc`;
  const name = sql`${users.displayName} asc, ${profiles.id} asc`;
  const sortOrder = {
    'bumped-desc': bumped,
    'bumped-asc': sql`${profiles.lastBumpedAt} asc nulls first, ${name}`,
    'name-asc': name,
    'name-desc': sql`${users.displayName} desc, ${profiles.id} asc`,
    'overlap-desc': sql`${overlap} desc, ${bumped}`,
  }[state.sortValue];
  const rankedByTags = !state.matchAllTags && state.selectedTags.length > 1;
  const tagMatches = sql`cardinality(array(select unnest(${activeTags}) intersect select unnest(${selectedTags})))`;
  const order = rankedByTags
    ? sql`${tagMatches} desc, ${sortOrder}`
    : sortOrder;
  const boosted = sql`${profiles.boostedUntil} > now() and (${premiumAccountSql()} or ${users.isSynthetic})`;
  const boostOrder = sql`${profiles.boostedUntil} desc, ${profiles.id} asc`;
  const interleaved = state.sortValue === 'bumped-desc';
  const searching = Boolean(state.searchQuery.trim());

  const selectRows = (
    condition: SQL | undefined,
    ordering: SQL,
    limit: number,
    offset: number,
  ) =>
    db
      .select({ profile: profiles, user: users })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(condition)
      .orderBy(ordering)
      .limit(limit)
      .offset(offset);

  const searchRows = async (
    condition: SQL | undefined,
    ordering: SQL,
    limit: number,
    offset: number,
  ) => {
    const matches = await db
      .select({ id: profiles.id })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(and(where, condition))
      .orderBy(ordering)
      .limit(limit)
      .offset(offset);
    const ids = matches.map((match) => match.id);
    const found = ids.length
      ? await selectRows(inArray(profiles.id, ids), ordering, ids.length, 0)
      : [];
    const byId = new Map(found.map((row) => [row.profile.id, row]));
    return ids.flatMap((id) => byId.get(id) ?? []);
  };

  const fetchRows = async (
    condition: SQL | undefined,
    ordering: SQL,
    limit: number,
    offset: number,
  ) => {
    if (limit <= 0) return [];
    if (searching) return searchRows(condition, ordering, limit, offset);
    return selectRows(and(where, condition), ordering, limit, offset);
  };

  const countRows = () =>
    db
      .select({ total: count() })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(where)
      .then(([summary]) => summary.total);

  const matchingIds = (
    condition: SQL | undefined,
    ordering: SQL,
    limit = Number.MAX_SAFE_INTEGER,
  ) =>
    db
      .select({ id: profiles.id })
      .from(profiles)
      .innerJoin(users, eq(profiles.userId, users.id))
      .where(and(where, condition))
      .orderBy(ordering)
      .limit(limit)
      .then((rows) => rows.map((row) => row.id));

  const boostPositions = async () => {
    if (!interleaved) return [];
    const boostIds = await matchingIds(boosted, boostOrder);
    if (!boostIds.length) return [];
    const top = await matchingIds(
      undefined,
      order,
      (DISCOVERY_PAGE_SIZE + BOOSTS_PER_PAGE) *
        Math.ceil(boostIds.length / BOOSTS_PER_PAGE),
    );
    const positions = new Map(top.map((id, index) => [id, index]));
    return boostIds.map((id) => positions.get(id) ?? Number.MAX_SAFE_INTEGER);
  };

  const [tags, positions, total] = await Promise.all([
    listTopTags(viewerUserId, state.selectedTags),
    boostPositions(),
    countRows(),
  ]);
  const groups = planDiscoveryGroups(positions, total);
  const page = Math.min(
    stacked ? Math.min(state.page, MAX_STACK_PAGES) : state.page,
    Math.max(1, groups.length),
  );
  const shown = groups.slice(stacked ? 0 : page - 1, page);
  const boostFrom = Math.min(
    positions.length,
    (page - shown.length) * BOOSTS_PER_PAGE,
  );
  const bumpFrom = shown[0]?.bumpStart ?? 0;
  const [boostRows, bumpRows] = await Promise.all([
    fetchRows(
      boosted,
      boostOrder,
      shown.reduce((sum, group) => sum + group.boosts, 0),
      boostFrom,
    ),
    fetchRows(
      undefined,
      order,
      (shown.at(-1)?.bumpEnd ?? 0) - bumpFrom,
      bumpFrom,
    ),
  ]);
  const rows: typeof boostRows = [];
  let boostIndex = 0;
  for (const group of shown) {
    const boostSlots = boostRows.slice(boostIndex, boostIndex + group.boosts);
    const boostedIds = new Set(boostSlots.map((row) => row.profile.id));
    boostIndex += group.boosts;
    rows.push(
      ...boostSlots,
      ...bumpRows
        .slice(group.bumpStart - bumpFrom, group.bumpEnd - bumpFrom)
        .filter((row) => !boostedIds.has(row.profile.id)),
    );
  }
  const profileIds = rows.map((row) => row.profile.id);
  const [items, saved] = await Promise.all([
    mapDiscoveryProfiles(rows, Boolean(viewerUserId)),
    viewerUserId && profileIds.length
      ? db
          .select({ id: savedProfiles.profileId })
          .from(savedProfiles)
          .where(
            and(
              eq(savedProfiles.userId, viewerUserId),
              inArray(savedProfiles.profileId, profileIds),
            ),
          )
      : [],
  ]);
  return {
    profiles: items,
    total,
    groupSizes: groups.map((group) => group.size),
    page,
    tags,
    savedProfileIds: saved.map((row) => row.id),
  };
};

export const suggestTags = async (
  viewerUserId: string | undefined,
  query: string,
  exclude: string[],
) => {
  await loadDefaultTags();
  const skipped = new Set(
    normalizeTags(exclude).map((tag) => tag.toLowerCase()),
  );
  const available = ({ tag }: DiscoveryTagCount) =>
    !skipped.has(tag.toLowerCase());
  const term = query.trim();
  if (!term) {
    return (await listTopTags(viewerUserId, []))
      .filter(available)
      .slice(0, POPULAR_TAG_SUGGESTIONS);
  }

  const escaped = term.replace(/[\\%_]/g, '\\$&');
  const notBlocked = viewerUserId
    ? sql`${profiles.userId} not in ${blockedUserIds(viewerUserId)}`
    : undefined;
  const defaults = matchDefaultTags(term).map(({ id }) => id);
  const [matches, known] = await Promise.all([
    tagCounts(
      and(discoverable(), notBlocked, sql`tag ilike ${`%${escaped}%`}`),
      SEARCH_TAG_SUGGESTIONS + skipped.size,
      sql`(lower(tag) = lower(${term})) desc, (tag ilike ${`${escaped}%`}) desc,`,
    ),
    defaults.length
      ? tagCounts(
          and(
            discoverable(),
            notBlocked,
            sql`tag in (${sql.join(
              defaults.map((id) => sql`${id}`),
              sql`, `,
            )})`,
          ),
        )
      : [],
  ]);
  const counts = new Map(known.map(({ tag, count }) => [tag, count]));
  return [
    ...defaults.map((id) => ({ tag: id, count: counts.get(id) ?? 0 })),
    ...matches.filter(({ tag }) => !isDefaultTagId(tag)),
  ]
    .filter(available)
    .slice(0, SEARCH_TAG_SUGGESTIONS);
};

export const relatedTags = async (
  viewerUserId: string | undefined,
  seeds: string[],
) => {
  await loadDefaultTags();
  const seedTags = normalizeTags(seeds);
  if (!seedTags.length) return [];
  const visible = and(
    discoverable(),
    viewerUserId
      ? sql`${profiles.userId} not in ${blockedUserIds(viewerUserId)}`
      : undefined,
  );
  const overlap = sql`${discoveryTagsSql()} && array[${sql.join(
    seedTags.map((tag) => sql`${tag}`),
    sql`, `,
  )}]::text[]`;
  const [{ rows: candidates }, { rows: seeded }] = await Promise.all([
    db.execute<{ tag: string; shared: number; total: number }>(
      sql`select tag, shared, total from (
        select tag, (count(*) filter (where ${overlap}))::int as shared, count(*)::int as total
        from ${profiles} inner join ${users} on ${profiles.userId} = ${users.id}
        cross join lateral unnest(${discoveryTagsSql()}) tag where ${visible} group by tag
      ) counted where shared >= ${MIN_SHARED_PROFILES}`,
    ),
    db.execute<{ count: number }>(
      sql`select count(*)::int as count from ${profiles}
        inner join ${users} on ${profiles.userId} = ${users.id}
        where ${visible} and ${overlap}`,
    ),
  ]);
  return rankRelatedTags(seedTags, seeded[0].count, candidates);
};

export const listAllTags = async (viewerUserId?: string) => {
  await loadDefaultTags();
  const counted = await tagCounts(
    and(
      discoverable(),
      viewerUserId
        ? sql`${profiles.userId} not in ${blockedUserIds(viewerUserId)}`
        : undefined,
    ),
    BROWSE_TAG_LIMIT,
  );
  const present = new Set(counted.map(({ tag }) => tag));
  return [
    ...counted,
    ...getDefaultTags()
      .filter(({ id }) => !present.has(id))
      .map(({ id }) => ({
        tag: id,
        count: 0,
      })),
  ];
};
