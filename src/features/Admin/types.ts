import type { GrantUnit } from '@/lib/premiumGrant';
import type { WarningCategory } from '@/types';

export const MODERATION_ACTIONS = [
  'dismiss',
  'warn',
  'hide_profile',
  'unhide_profile',
  'suspend',
  'unsuspend',
  'ban',
  'unban',
  'bump_profile',
  'delete_profile_content',
] as const;

export const LOG_ACTIONS = [
  ...MODERATION_ACTIONS,
  'grant',
  'revoke',
  'premium_grant',
  'premium_revoke',
  'premium_purchase',
  'ip_block',
  'ip_unblock',
] as const;

export const ACTIVITY_KINDS = [
  'log',
  'suspicious',
  'reports',
  'actioned',
] as const;

export const REPORT_REASONS = [
  'spam',
  'harassment',
  'inappropriate',
  'impersonation',
  'disruptive_profile',
  'offtopic',
  'other',
] as const;

export const REPORT_VIEWS = ['pending', 'resolved'] as const;

export const OWNER_ACTIONS = ['ban', 'unban', 'bump_profile'] as const;

export const REAUTH_ACTIONS = ['ban', 'unban'] as const;

export const PROFILE_FIELDS = [
  'bio',
  'tags',
  'voice',
  'primaryLanguage',
  'targetLanguages',
  'country',
  'timezone',
  'availability',
  'banner',
  'accent',
  'discordCard',
  'profile',
] as const;

export type ProfileField = (typeof PROFILE_FIELDS)[number];

export type ModAction = (typeof MODERATION_ACTIONS)[number];

export type LogAction = (typeof LOG_ACTIONS)[number];

export type ActivityKind = (typeof ACTIVITY_KINDS)[number];

export type ReportReason = (typeof REPORT_REASONS)[number];

export type ReportView = (typeof REPORT_VIEWS)[number];

export type StaffRole = 'owner' | 'moderator';

export type ModUser = {
  id: string;
  displayName: string;
  username: string;
  discordId: string;
  avatarUrl?: string;
  joinedAt: string;
  role?: StaffRole;
  bannedAt?: string;
  suspendedUntil?: string;
  hidden: boolean;
  warnings: number;
  premium: {
    grantedUntil?: string;
    configured: boolean;
    discord: boolean;
    discordPaidUntil?: string;
    discordApp: boolean;
    discordAppUntil?: string;
  };
  profile?: {
    bio: string;
    isPublic: boolean;
    primaryLanguage: string;
    targetLanguages: { language: string; level: string }[];
  };
};

export type ModReport = {
  id: string;
  userId: string;
  reporterId: string;
  reason: ReportReason;
  details?: string;
  status: 'pending' | 'reviewed' | 'dismissed';
  createdAt: string;
};

export type ModLogEntry = {
  id: string;
  action: LogAction;
  userId?: string;
  staffId?: string;
  note?: string;
  category?: WarningCategory;
  days?: number;
  fields?: ProfileField[];
  grant?: { amount: number; unit: GrantUnit };
  expiresAt?: string;
  createdAt: string;
};

export type BanReferenceMatch = {
  kind: 'ip' | 'account';
  bannedAt: string;
  revokedAt?: string;
  note?: string;
  discordUserId?: string;
  user?: ModUser;
};

export type IpBlock = {
  id: string;
  ip: string;
  reason?: string;
  targetDiscordUserId?: string;
  createdAt: string;
};

export type ObservedIp = { ip: string; lastSeenAt: string };

export type ModSuspiciousEvent = {
  id: string;
  action: string;
  userId?: string;
  ip?: string;
  createdAt: string;
};

export type ActivityRange = { from: string; to: string };

export type ActivityFilters = Record<string, string>;

export type ActivityPage<T> = { rows: T[]; nextCursor?: string };

export type ModSuspicious = ModSuspiciousEvent & { count: number };

export type ModActioned = {
  id: string;
  userId: string;
  action: LogAction;
  count: number;
  createdAt: string;
};

export type ModData = {
  users: ModUser[];
  reports: ModReport[];
  log: ModLogEntry[];
};

export type FirstPage = {
  scope: string;
  range: ActivityRange;
  page: ActivityPage<ModReport>;
};

export type ModSnapshot = ModData & {
  pendingCases: number;
  staff: string[];
  meId: string;
  meRole: StaffRole;
  firstPage?: FirstPage;
};

export type ModState = {
  hidden: boolean;
  suspended: boolean;
  banned: boolean;
  warnings: number;
  pendingReports: number;
};

export type ModRequest = {
  userId: string;
  action: ModAction;
  reportIds: string[];
  note: string;
  days?: number;
  category?: WarningCategory;
  fields?: ProfileField[];
};

export type SeedStatus = {
  real: number;
  dummies: number;
  cap: number;
  label: string;
  shared: boolean;
};
