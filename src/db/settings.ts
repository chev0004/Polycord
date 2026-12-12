import 'server-only';

import { and, eq } from 'drizzle-orm';
import { db } from './client';
import {
  type NewProfile,
  type NewUserSettings,
  profiles,
  type UserSettings,
  userSettings,
  users,
} from './schema';

export type UserSettingsValues = Pick<
  NewUserSettings,
  | 'applicationLanguage'
  | 'timeFormat'
  | 'languageDisplay'
  | 'activityStatus'
  | 'pushNotifications'
  | 'matchAlert'
  | 'profileInteractionAlert'
  | 'profileViewAlert'
  | 'hideProfileVisits'
  | 'productAnalytics'
  | 'loadTracing'
  | 'discoverySkeleton'
>;

export type ProfilePrivacyValues = Pick<
  NewProfile,
  'isPublic' | 'allowAnonymousCopy' | 'displayTimezone'
>;

export const getUserSettingsByUserId = async (
  userId: string,
): Promise<UserSettings | null> => {
  const [settings] = await db
    .select()
    .from(userSettings)
    .where(eq(userSettings.userId, userId))
    .limit(1);

  return settings ?? null;
};

export const getUserSettingsByDiscordUserId = async (
  discordUserId: string,
): Promise<UserSettings | null> => {
  const [row] = await db
    .select({ settings: userSettings })
    .from(userSettings)
    .innerJoin(users, eq(userSettings.userId, users.id))
    .where(eq(users.discordUserId, discordUserId))
    .limit(1);

  return row?.settings ?? null;
};

export const getPrivacySettingsByDiscordUserId = async (
  discordUserId: string,
) => {
  const [row] = await db
    .select({
      allowAnonymousCopy: profiles.allowAnonymousCopy,
      displayTimezone: profiles.displayTimezone,
      isPublic: profiles.isPublic,
      requiresProfileSave: profiles.requiresProfileSave,
    })
    .from(profiles)
    .innerJoin(users, eq(profiles.userId, users.id))
    .where(eq(users.discordUserId, discordUserId))
    .limit(1);

  return row;
};

export const upsertUserSettings = async (
  userId: string,
  values: UserSettingsValues,
) => {
  const [settings] = await db
    .insert(userSettings)
    .values({ ...values, userId })
    .onConflictDoUpdate({
      target: userSettings.userId,
      set: { ...values, updatedAt: new Date() },
    })
    .returning();

  return settings;
};

export const updateProfilePrivacyForUser = async (
  userId: string,
  privacy: ProfilePrivacyValues,
) => {
  const updated = await db
    .update(profiles)
    .set({ ...privacy, updatedAt: new Date() })
    .where(
      and(
        eq(profiles.userId, userId),
        privacy.isPublic ? eq(profiles.requiresProfileSave, false) : undefined,
      ),
    )
    .returning({ id: profiles.id });

  return updated.length > 0;
};
