import 'server-only';

import {
  and,
  asc,
  desc,
  eq,
  inArray,
  isNull,
  lt,
  notInArray,
  or,
  type SQL,
  type SQLWrapper,
  sql,
} from 'drizzle-orm';
import { z } from 'zod';
import {
  type AvailabilityPattern,
  availabilityPatternToPreset,
  availabilityPresetToPattern,
} from '@/constants/availability';
import { isValidAvailability } from '@/constants/languages';
import type { ProfileField } from '@/features/Admin/types';
import {
  type CardTheme,
  CUSTOM_CARD_THEME_ID,
  findCardTheme,
  getCustomCardTheme,
  getFreeCardTheme,
  PREMIUM_CARD_THEMES,
} from '@/features/Discovery/cardTheme';
import type { DiscoveryProfile } from '@/features/Discovery/ProfileCard';
import type { CurrentUser } from '@/lib/auth-session';
import { normalizeTags } from '@/lib/defaultTags';
import { entitlementLimit } from '@/lib/entitlements';
import {
  discordSupporterState,
  isPremiumAccount,
  premiumAccountSql,
} from './billing';
import { db } from './client';
import { loadDefaultTags } from './defaultTags';
import { getModerationRestrictionByDiscordId } from './moderation';
import { isBlockedEitherWay } from './safety';
import {
  moderationRestrictions,
  type NewProfile,
  type NewUser,
  type Profile,
  profiles,
  profileTargetLanguages,
  type User,
  userBlocks,
  users,
  voiceIntros,
} from './schema';

export type ProfileValues = Pick<
  NewProfile,
  | 'accentOverride'
  | 'allowAnonymousCopy'
  | 'bio'
  | 'cardColor'
  | 'country'
  | 'customGradientFrom'
  | 'customGradientTo'
  | 'discordCard'
  | 'displayAvailability'
  | 'displayTimezone'
  | 'isPublic'
  | 'primaryLanguage'
  | 'tags'
  | 'timezone'
> & {
  availability: AvailabilityPattern | null;
  targetLanguages: ProfileTargetLanguageValue[];
};

export type ProfileTargetLanguageValue = {
  language: string;
  level: Profile['proficiencyLevel'];
};

type ProfileWithUser = {
  profile: Profile;
  targetLanguages: ProfileTargetLanguageValue[];
  user: User;
};

export const toCardTheme = (profile: Profile, premium: boolean): CardTheme => {
  let theme: CardTheme | undefined;

  if (profile.cardColor === CUSTOM_CARD_THEME_ID) {
    theme =
      premium && profile.customGradientFrom && profile.customGradientTo
        ? getCustomCardTheme({
            from: profile.customGradientFrom,
            to: profile.customGradientTo,
          })
        : undefined;
  } else if (
    profile.cardColor &&
    (premium ||
      !PREMIUM_CARD_THEMES.some(
        (candidate) => candidate.id === profile.cardColor,
      ))
  ) {
    theme = findCardTheme(profile.cardColor);
  }

  theme ??= getFreeCardTheme(0);

  if (premium && profile.accentOverride) {
    return { ...theme, accent: profile.accentOverride };
  }

  return theme;
};

const toUserValues = (user: CurrentUser): NewUser => ({
  discordUserId: user.id,
  discordUsername: user.username ?? user.name,
  displayName: user.name,
  avatarUrl: user.avatarUrl ?? null,
});

const toAvailabilityPattern = (
  profile: Profile,
): AvailabilityPattern | undefined => {
  if (profile.availabilityDays) {
    return {
      days: profile.availabilityDays as AvailabilityPattern['days'],
      from: profile.availabilityFrom ?? '',
      to: profile.availabilityTo ?? '',
      anyTime: profile.availabilityAnyTime || undefined,
    };
  }

  if (
    isValidAvailability(profile.availability) &&
    profile.availability !== 'flexible'
  ) {
    return availabilityPresetToPattern(profile.availability);
  }

  return undefined;
};

const toAvailabilityColumns = (pattern: AvailabilityPattern | null) => {
  if (!pattern) {
    return {
      availability: 'flexible',
      availabilityDays: null,
      availabilityFrom: null,
      availabilityTo: null,
      availabilityAnyTime: false,
    };
  }

  return {
    availability: availabilityPatternToPreset(pattern),
    availabilityDays: pattern.days,
    availabilityFrom: pattern.anyTime ? null : pattern.from,
    availabilityTo: pattern.anyTime ? null : pattern.to,
    availabilityAnyTime: Boolean(pattern.anyTime),
  };
};

export const activeTagsSql = () =>
  sql`case when ${premiumAccountSql()} then ${profiles.tags}
    else (${profiles.tags})[1:${sql.raw(String(entitlementLimit('profile.tags', false)))}] end`;

export const activeTargetSql = (position: SQL) =>
  sql`(${position} < ${sql.raw(String(entitlementLimit('profile.targetLanguages', false)))} or ${premiumAccountSql()})`;

const toDiscoveryProfile = (
  { profile, targetLanguages, user }: ProfileWithUser,
  isLoggedIn = false,
): DiscoveryProfile => ({
  premium: isPremiumAccount(user),
  cardTheme: toCardTheme(profile, isPremiumAccount(user)),
  boosted:
    (isPremiumAccount(user) || user.isSynthetic) &&
    profile.boostedUntil !== null &&
    profile.boostedUntil.getTime() > Date.now(),
  boostedUntil: profile.boostedUntil?.toISOString(),
  voiceIntroSeconds:
    profile.voiceIntroSeconds &&
    profile.voiceIntroSeconds <=
      entitlementLimit('profile.voiceIntroSeconds', isPremiumAccount(user))
      ? profile.voiceIntroSeconds
      : undefined,
  id: profile.id,
  displayName: user.displayName,
  discordUsername:
    isLoggedIn || profile.allowAnonymousCopy ? user.discordUsername : undefined,
  avatarUrl: user.avatarUrl ?? undefined,
  primaryLanguage: profile.primaryLanguage,
  targetLanguages: targetLanguages.slice(
    0,
    entitlementLimit('profile.targetLanguages', isPremiumAccount(user)),
  ),
  about: profile.bio,
  tags: normalizeTags(
    profile.tags.slice(
      0,
      entitlementLimit('profile.tags', isPremiumAccount(user)),
    ),
  ),
  country: profile.country ?? undefined,
  timezone: profile.displayTimezone
    ? (profile.timezone ?? undefined)
    : undefined,
  availability: profile.displayAvailability
    ? toAvailabilityPattern(profile)
    : undefined,
  allowAnonymousCopy: profile.allowAnonymousCopy,
  lastBumpedAt: profile.lastBumpedAt?.toISOString(),
  synthetic: user.isSynthetic || undefined,
  bumpedMinutesAgo: profile.lastBumpedAt
    ? Math.max(
        0,
        Math.floor((Date.now() - profile.lastBumpedAt.getTime()) / 60000),
      )
    : undefined,
});

export type ViewerAvailabilityContext = {
  timezone?: string;
  availability?: AvailabilityPattern;
};

export const toViewerAvailabilityContext = (
  profile: Profile,
): ViewerAvailabilityContext => ({
  timezone: profile.timezone ?? undefined,
  availability: toAvailabilityPattern(profile),
});

export const targetLanguagesForProfile = (
  profile: Profile,
  targetLanguages: ProfileTargetLanguageValue[] | undefined,
) =>
  targetLanguages?.length
    ? targetLanguages
    : [
        {
          language: profile.targetLanguage,
          level: profile.proficiencyLevel,
        },
      ];

export const listTargetLanguagesByProfileIds = async (
  profileIds: string[] | SQLWrapper,
) => {
  const byProfile = new Map<string, ProfileTargetLanguageValue[]>();

  if (Array.isArray(profileIds) && !profileIds.length) {
    return byProfile;
  }

  const rows = await db
    .select({
      profileId: profileTargetLanguages.profileId,
      language: profileTargetLanguages.language,
      level: profileTargetLanguages.proficiencyLevel,
    })
    .from(profileTargetLanguages)
    .where(inArray(profileTargetLanguages.profileId, profileIds))
    .orderBy(asc(profileTargetLanguages.position));

  for (const row of rows) {
    const targetLanguages = byProfile.get(row.profileId) ?? [];
    targetLanguages.push({
      language: row.language,
      level: row.level,
    });
    byProfile.set(row.profileId, targetLanguages);
  }

  return byProfile;
};

const attachTargetLanguages = async (
  row: Omit<ProfileWithUser, 'targetLanguages'>,
) => {
  const targetLanguagesByProfile = await listTargetLanguagesByProfileIds([
    row.profile.id,
  ]);

  return {
    ...row,
    targetLanguages: targetLanguagesForProfile(
      row.profile,
      targetLanguagesByProfile.get(row.profile.id),
    ),
  };
};

export const upsertDiscordUser = async (currentUser: CurrentUser) => {
  const values = toUserValues(currentUser);
  const restriction = await getModerationRestrictionByDiscordId(currentUser.id);
  const supporter = discordSupporterState(currentUser.id);
  const [user] = await db
    .insert(users)
    .values({
      ...values,
      ...supporter,
      bannedAt: restriction?.bannedAt,
      suspendedUntil: restriction?.suspendedUntil,
    })
    .onConflictDoUpdate({
      target: users.discordUserId,
      set: {
        discordUsername: values.discordUsername,
        displayName: values.displayName,
        avatarUrl: values.avatarUrl,
        ...supporter,
        updatedAt: new Date(),
      },
    })
    .returning();

  return user;
};

export const getUserByDiscordId = async (discordUserId: string) => {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.discordUserId, discordUserId))
    .limit(1);

  return user ?? null;
};

export const getProfileById = async (profileId: string) => {
  if (!z.uuid().safeParse(profileId).success) return null;
  const [row] = await db
    .select({
      profile: profiles,
      user: users,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(eq(profiles.id, profileId))
    .limit(1);

  return row ? attachTargetLanguages(row) : null;
};

export const getProfileByUserId = async (userId: string) => {
  await loadDefaultTags();
  const [row] = await db
    .select({
      profile: profiles,
      user: users,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(eq(profiles.userId, userId))
    .limit(1);

  return row ? attachTargetLanguages(row) : null;
};

export const getProfileByDiscordUserId = async (discordUserId: string) => {
  await loadDefaultTags();
  const [row] = await db
    .select({
      profile: profiles,
      user: users,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(eq(users.discordUserId, discordUserId))
    .limit(1);

  return row ? attachTargetLanguages(row) : null;
};

export const publiclyVisible = () =>
  and(
    eq(profiles.isPublic, true),
    eq(profiles.hiddenByModeration, false),
    isNull(users.bannedAt),
    or(isNull(users.suspendedUntil), lt(users.suspendedUntil, new Date())),
  );

export const getProfileAvatar = async (
  profileId: string,
  viewerId: string | null,
) => {
  const [row] = await db
    .select({
      id: users.id,
      discordUserId: users.discordUserId,
      avatarUrl: users.avatarUrl,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(and(eq(profiles.id, profileId), publiclyVisible()));
  if (!row || (viewerId && (await isBlockedEitherWay(viewerId, row.id))))
    return null;
  return row;
};

export const replaceProfileAvatar = async (
  userId: string,
  previous: string,
  avatarUrl: string | null,
) => {
  const [updated] = await db
    .update(users)
    .set({ avatarUrl, updatedAt: new Date() })
    .where(and(eq(users.id, userId), eq(users.avatarUrl, previous)))
    .returning({ id: users.id });
  return Boolean(updated);
};

const isVisibleProfile = (row: { profile: Profile; user: User }) =>
  row.profile.isPublic &&
  !row.profile.hiddenByModeration &&
  row.user.bannedAt === null &&
  (row.user.suspendedUntil === null ||
    row.user.suspendedUntil.getTime() < Date.now());

export const getPublicProfileById = async (
  profileId: string,
  viewerUserId?: string,
) => {
  await loadDefaultTags();
  const row = await getProfileById(profileId);

  if (!row || !isVisibleProfile(row)) {
    return null;
  }
  if (
    viewerUserId &&
    (await isBlockedEitherWay(viewerUserId, row.profile.userId))
  )
    return null;

  return row;
};

export const getPublicProfileByDiscordUserId = async (
  discordUserId: string,
) => {
  const row = await getProfileByDiscordUserId(discordUserId);

  return row && isVisibleProfile(row) ? row : null;
};

export const listBlockedProfilePreviews = async (viewerUserId: string) => {
  const rows = await db
    .select({
      profile: profiles,
      user: users,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(
      and(
        inArray(
          profiles.userId,
          db
            .select({ id: userBlocks.blockedUserId })
            .from(userBlocks)
            .where(eq(userBlocks.blockerUserId, viewerUserId)),
        ),
        notInArray(
          profiles.userId,
          db
            .select({ id: userBlocks.blockerUserId })
            .from(userBlocks)
            .where(eq(userBlocks.blockedUserId, viewerUserId)),
        ),
        publiclyVisible(),
      ),
    );
  const previews = await mapDiscoveryProfiles(rows, true);

  return new Map(
    rows.map((row, index) => [
      row.user.id,
      {
        ...previews[index],
        lastBumpedAt: undefined,
        voiceIntroSeconds: undefined,
      },
    ]),
  );
};

export const getPublicProfileIdByUsername = async (
  username: string,
  viewerUserId?: string,
) => {
  const [row] = await db
    .select({ profile: profiles, user: users })
    .from(users)
    .leftJoin(profiles, eq(profiles.userId, users.id))
    .where(sql`lower(${users.discordUsername}) = lower(${username})`)
    .orderBy(desc(users.updatedAt))
    .limit(1);

  if (
    !row?.profile ||
    !isVisibleProfile({ profile: row.profile, user: row.user }) ||
    (viewerUserId
      ? await isBlockedEitherWay(viewerUserId, row.user.id)
      : !row.profile.allowAnonymousCopy)
  ) {
    return null;
  }

  return row.profile.id;
};

export const mapDiscoveryProfiles = async (
  rows: Omit<ProfileWithUser, 'targetLanguages'>[],
  isLoggedIn: boolean,
) => {
  const targetLanguagesByProfile = await listTargetLanguagesByProfileIds(
    rows.map((row) => row.profile.id),
  );

  return rows.map((row) =>
    toDiscoveryProfile(
      {
        ...row,
        targetLanguages: targetLanguagesForProfile(
          row.profile,
          targetLanguagesByProfile.get(row.profile.id),
        ),
      },
      isLoggedIn,
    ),
  );
};

export const listPublicProfilesByIds = async (
  profileIds: string[],
): Promise<DiscoveryProfile[]> => {
  if (!profileIds.length) {
    return [];
  }

  const rows = await db
    .select({
      profile: profiles,
      user: users,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(and(inArray(profiles.id, profileIds), publiclyVisible()));

  const items = await mapDiscoveryProfiles(rows, true);
  const byId = new Map(items.map((profile) => [profile.id, profile]));

  return profileIds
    .map((id) => byId.get(id))
    .filter((profile): profile is DiscoveryProfile => Boolean(profile));
};

export const upsertProfileForUser = async (
  userId: string,
  values: ProfileValues,
) => {
  const { targetLanguages, availability, ...profileValues } = values;
  const [primaryTarget] = targetLanguages;

  if (!primaryTarget) {
    throw new Error('Profile requires at least one target language.');
  }

  const writableProfileValues = {
    ...profileValues,
    ...toAvailabilityColumns(availability),
    proficiencyLevel: primaryTarget.level,
    targetLanguage: primaryTarget.language,
  };

  return db.transaction(async (tx) => {
    const [owner] = await tx
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .for('update');
    const [restriction] = await tx
      .select()
      .from(moderationRestrictions)
      .where(eq(moderationRestrictions.discordUserId, owner.discordUserId));
    const [profile] = await tx
      .insert(profiles)
      .values({
        ...writableProfileValues,
        userId,
        hiddenByModeration: restriction?.hiddenByModeration ?? false,
      })
      .onConflictDoUpdate({
        target: profiles.userId,
        set: {
          ...writableProfileValues,
          requiresProfileSave: false,
          updatedAt: new Date(),
        },
      })
      .returning();

    await tx
      .delete(profileTargetLanguages)
      .where(eq(profileTargetLanguages.profileId, profile.id));

    await tx.insert(profileTargetLanguages).values(
      targetLanguages.map((targetLanguage, position) => ({
        language: targetLanguage.language,
        position,
        profileId: profile.id,
        proficiencyLevel: targetLanguage.level,
      })),
    );

    return profile;
  });
};

export const deleteProfileForUser = async (userId: string) => {
  return db.transaction(async (tx) => {
    const deletedProfiles = await tx
      .delete(profiles)
      .where(eq(profiles.userId, userId))
      .returning({ id: profiles.id });
    await tx.delete(voiceIntros).where(eq(voiceIntros.userId, userId));
    return deletedProfiles.length > 0;
  });
};

export const deleteProfileContent = async (
  userId: string,
  fields: ProfileField[],
) => {
  if (fields.includes('profile')) return deleteProfileForUser(userId);

  return db.transaction(async (tx) => {
    const [edited] = await tx
      .update(profiles)
      .set({
        isPublic: false,
        requiresProfileSave: true,
        updatedAt: new Date(),
        ...(fields.includes('bio') && { bio: '' }),
        ...(fields.includes('tags') && { tags: [] }),
        ...(fields.includes('voice') && { voiceIntroSeconds: null }),
        ...(fields.includes('primaryLanguage') && { primaryLanguage: '' }),
        ...(fields.includes('targetLanguages') && {
          targetLanguage: '',
          proficiencyLevel: 'beginner' as const,
        }),
        ...(fields.includes('country') && { country: null }),
        ...(fields.includes('timezone') && { timezone: null }),
        ...(fields.includes('availability') && toAvailabilityColumns(null)),
        ...(fields.includes('banner') && {
          cardColor: null,
          customGradientFrom: null,
          customGradientTo: null,
        }),
        ...(fields.includes('accent') && { accentOverride: null }),
        ...(fields.includes('discordCard') && { discordCard: null }),
      })
      .where(eq(profiles.userId, userId))
      .returning({ id: profiles.id });
    if (!edited) return false;
    if (fields.includes('targetLanguages')) {
      await tx
        .delete(profileTargetLanguages)
        .where(eq(profileTargetLanguages.profileId, edited.id));
    }
    if (fields.includes('voice')) {
      await tx.delete(voiceIntros).where(eq(voiceIntros.userId, userId));
    }
    return true;
  });
};

export const bumpProfileForUser = async (
  userId: string,
  bumpedAt = new Date(),
) => {
  const [profile] = await db
    .update(profiles)
    .set({ lastBumpedAt: bumpedAt, lastMemberBumpAt: bumpedAt })
    .where(eq(profiles.userId, userId))
    .returning();

  return profile ?? null;
};

export const bumpProfileByStaff = async (userId: string) => {
  const [profile] = await db
    .update(profiles)
    .set({ lastBumpedAt: new Date() })
    .where(
      and(
        eq(profiles.userId, userId),
        eq(profiles.isPublic, true),
        eq(profiles.hiddenByModeration, false),
      ),
    )
    .returning({ id: profiles.id });
  return profile;
};

export const mapProfileToDiscoveryProfile = toDiscoveryProfile;
export const mapProfileAvailability = toAvailabilityPattern;
