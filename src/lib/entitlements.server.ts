import 'server-only';

import { getPremiumAccountByDiscordUserId, isPremiumAccount } from '@/db';
import type { CurrentUser } from './auth-session';
import { isPremiumDiscordId } from './entitlements';

export const isPremiumDiscordUser = async (
  discordUserId: string,
): Promise<boolean> => {
  if (isPremiumDiscordId(discordUserId)) {
    return true;
  }

  const account = await getPremiumAccountByDiscordUserId(discordUserId);
  return account !== null && isPremiumAccount(account);
};

export const isPremiumUser = (user: CurrentUser) =>
  isPremiumDiscordUser(user.id);
