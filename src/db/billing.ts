import 'server-only';

import { eq, inArray, isNull, or, type SQL, sql } from 'drizzle-orm';
import { isPremiumDiscordId } from '@/lib/entitlements';
import { type GrantUnit, grantExpiry } from '@/lib/premiumGrant';
import { db } from './client';
import {
  discordAppSubscriptions,
  discordPurchases,
  discordSupporterRoles,
  type User,
  users,
} from './schema';

const isUpcoming = (date: Date | null) =>
  date !== null && date.getTime() > Date.now();

export const hasActivePremiumGrant = ({
  premiumGrantedUntil,
}: Pick<User, 'premiumGrantedUntil'>) => isUpcoming(premiumGrantedUntil);

export const hasDiscordSupporter = ({
  discordSupporterRole,
  discordPaidUntil,
}: Pick<User, 'discordSupporterRole' | 'discordPaidUntil'>) =>
  discordSupporterRole || isUpcoming(discordPaidUntil);

export const hasDiscordAppSubscription = ({
  discordAppSubscribed,
  discordAppUntil,
}: Pick<User, 'discordAppSubscribed' | 'discordAppUntil'>) =>
  discordAppSubscribed || isUpcoming(discordAppUntil);

export const premiumAccountSql = () => {
  const ids = (process.env.POLYCORD_PREMIUM_USER_IDS ?? '')
    .split(',')
    .map((id) => id.trim())
    .filter(Boolean);
  return or(
    ids.length ? inArray(users.discordUserId, ids) : undefined,
    sql`${users.premiumGrantedUntil} > now()`,
    eq(users.discordSupporterRole, true),
    sql`${users.discordPaidUntil} > now()`,
    eq(users.discordAppSubscribed, true),
    sql`${users.discordAppUntil} > now()`,
  ) as SQL;
};

export const isPremiumAccount = (
  user: Pick<
    User,
    | 'discordUserId'
    | 'premiumGrantedUntil'
    | 'discordSupporterRole'
    | 'discordPaidUntil'
    | 'discordAppSubscribed'
    | 'discordAppUntil'
  >,
) =>
  isPremiumDiscordId(user.discordUserId) ||
  hasActivePremiumGrant(user) ||
  hasDiscordSupporter(user) ||
  hasDiscordAppSubscription(user);

const discordAppState = (
  discordUserId: string | typeof users.discordUserId,
) => {
  const owned = eq(discordAppSubscriptions.discordUserId, discordUserId);
  return {
    discordAppSubscribed: sql<boolean>`exists (select 1 from ${discordAppSubscriptions} where ${owned} and ${isNull(discordAppSubscriptions.endsAt)})`,
    discordAppUntil: sql<Date | null>`(select max(${discordAppSubscriptions.endsAt}) from ${discordAppSubscriptions} where ${owned})`,
  };
};

export const discordSupporterState = (discordUserId: string) => ({
  discordSupporterRole: sql<boolean>`exists (select 1 from ${discordSupporterRoles} where ${eq(discordSupporterRoles.discordUserId, discordUserId)})`,
  discordPaidUntil: sql<Date | null>`(select max(${discordPurchases.paidUntil}) from ${discordPurchases} where ${eq(discordPurchases.discordUserId, discordUserId)})`,
  ...discordAppState(discordUserId),
});

export const setDiscordSupporterRole = async (
  discordUserId: string,
  held: boolean,
) =>
  db.transaction(async (tx) => {
    if (held) {
      await tx
        .insert(discordSupporterRoles)
        .values({ discordUserId })
        .onConflictDoNothing();
    } else {
      await tx
        .delete(discordSupporterRoles)
        .where(eq(discordSupporterRoles.discordUserId, discordUserId));
    }
    await tx
      .update(users)
      .set({ discordSupporterRole: held })
      .where(eq(users.discordUserId, discordUserId));
  });

export const replaceDiscordSupporterRoles = async (discordUserIds: string[]) =>
  db.transaction(async (tx) => {
    await tx.delete(discordSupporterRoles);
    if (discordUserIds.length) {
      await tx
        .insert(discordSupporterRoles)
        .values(discordUserIds.map((discordUserId) => ({ discordUserId })))
        .onConflictDoNothing();
    }
    const holds = inArray(users.discordUserId, discordUserIds);
    await tx
      .update(users)
      .set({ discordSupporterRole: holds })
      .where(or(eq(users.discordSupporterRole, true), holds));
  });

export const recordDiscordPurchase = async ({
  discordUserId,
  purchasedAt,
  messageId,
}: {
  discordUserId: string;
  purchasedAt: Date;
  messageId?: string;
}) =>
  db.transaction(async (tx) => {
    const paidUntil = grantExpiry(purchasedAt, 1, 'months');
    const recorded = await tx
      .insert(discordPurchases)
      .values({ messageId, discordUserId, paidUntil })
      .onConflictDoNothing()
      .returning();
    if (!recorded.length) return;
    await tx
      .update(users)
      .set({
        discordPaidUntil: sql`greatest(${users.discordPaidUntil}, ${paidUntil.toISOString()})`,
      })
      .where(eq(users.discordUserId, discordUserId));
  });

type AppSubscription = typeof discordAppSubscriptions.$inferInsert;

const syncDiscordApp = (
  tx: Pick<typeof db, 'update'>,
  discordUserIds: string[],
) =>
  tx
    .update(users)
    .set(discordAppState(users.discordUserId))
    .where(inArray(users.discordUserId, discordUserIds));

export const recordDiscordAppSubscription = async (
  subscription: AppSubscription,
) =>
  db.transaction(async (tx) => {
    await tx
      .insert(discordAppSubscriptions)
      .values(subscription)
      .onConflictDoUpdate({
        target: discordAppSubscriptions.entitlementId,
        set: { endsAt: subscription.endsAt ?? null },
      });
    await syncDiscordApp(tx, [subscription.discordUserId]);
  });

export const removeDiscordAppSubscription = async (entitlementId: string) =>
  db.transaction(async (tx) => {
    const removed = await tx
      .delete(discordAppSubscriptions)
      .where(eq(discordAppSubscriptions.entitlementId, entitlementId))
      .returning();
    await syncDiscordApp(
      tx,
      removed.map((row) => row.discordUserId),
    );
  });

export const replaceDiscordAppSubscriptions = async (
  subscriptions: AppSubscription[],
) =>
  db.transaction(async (tx) => {
    const removed = await tx.delete(discordAppSubscriptions).returning();
    if (subscriptions.length) {
      await tx
        .insert(discordAppSubscriptions)
        .values(subscriptions)
        .onConflictDoNothing();
    }
    await syncDiscordApp(tx, [
      ...removed.map((row) => row.discordUserId),
      ...subscriptions.map((row) => row.discordUserId),
    ]);
  });

export const getPremiumAccountByDiscordUserId = async (
  discordUserId: string,
) => {
  const [user] = await db
    .select()
    .from(users)
    .where(eq(users.discordUserId, discordUserId))
    .limit(1);

  return user ?? null;
};

export const extendPremiumGrant = async (
  userId: string,
  amount: number,
  unit: GrantUnit,
  grantedBy: string,
) =>
  db.transaction(async (tx) => {
    const [user] = await tx
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .for('update');
    if (!user) return null;
    const now = new Date();
    const from =
      user.premiumGrantedUntil && user.premiumGrantedUntil > now
        ? user.premiumGrantedUntil
        : now;
    const expiresAt = grantExpiry(from, amount, unit);
    await tx
      .update(users)
      .set({
        premiumGrantedUntil: expiresAt,
        premiumGrantedBy: grantedBy,
        updatedAt: now,
      })
      .where(eq(users.id, userId));
    return expiresAt;
  });

export const revokePremiumGrant = async (userId: string) =>
  db.transaction(async (tx) => {
    const [user] = await tx
      .select()
      .from(users)
      .where(eq(users.id, userId))
      .for('update');
    if (!user || !hasActivePremiumGrant(user)) return null;
    await tx
      .update(users)
      .set({
        premiumGrantedUntil: null,
        premiumGrantedBy: null,
        updatedAt: new Date(),
      })
      .where(eq(users.id, userId));
    return user.premiumGrantedUntil;
  });
