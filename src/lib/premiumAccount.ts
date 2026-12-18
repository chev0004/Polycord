import { isPremiumDiscordId } from './entitlements';

type PremiumFields = {
  discordUserId: string;
  premiumGrantedUntil: Date | null;
  discordSupporterRole: boolean;
  discordPaidUntil: Date | null;
  discordAppSubscribed: boolean;
  discordAppUntil: Date | null;
};

const isUpcoming = (date: Date | null) =>
  date !== null && date.getTime() > Date.now();

export const hasActivePremiumGrant = ({
  premiumGrantedUntil,
}: Pick<PremiumFields, 'premiumGrantedUntil'>) =>
  isUpcoming(premiumGrantedUntil);

export const hasDiscordSupporter = ({
  discordSupporterRole,
  discordPaidUntil,
}: Pick<PremiumFields, 'discordSupporterRole' | 'discordPaidUntil'>) =>
  discordSupporterRole || isUpcoming(discordPaidUntil);

export const hasDiscordAppSubscription = ({
  discordAppSubscribed,
  discordAppUntil,
}: Pick<PremiumFields, 'discordAppSubscribed' | 'discordAppUntil'>) =>
  discordAppSubscribed || isUpcoming(discordAppUntil);

export const isPremiumAccount = (user: PremiumFields) =>
  isPremiumDiscordId(user.discordUserId) ||
  hasActivePremiumGrant(user) ||
  hasDiscordSupporter(user) ||
  hasDiscordAppSubscription(user);
