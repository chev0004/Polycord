import { cookies } from 'next/headers';
import type { NextResponse } from 'next/server';
import { cache } from 'react';
import {
  getModerationRestrictionByDiscordId,
  getUserByDiscordId,
  isSuspended,
  isUserRestricted,
} from '@/db';
import {
  AUTH_BAN_COOKIE,
  AUTH_ERROR_PARAM,
  AUTH_SESSION_COOKIE,
  AUTH_STATE_COOKIE,
  type CurrentUser,
  createBanCookieValue,
  createOAuthState,
  createOAuthStateCookieValue,
  createSessionCookieValue,
  type OAuthStatePayload,
  readOAuthStateFromCookieValue,
  readSessionFromCookieValue,
  SESSION_DURATION_SECONDS,
  STATE_DURATION_SECONDS,
} from './auth-session';
import {
  DEV_COOKIE,
  type DevToggles,
  serializeDevToggles,
} from './devSettings';

type DiscordUser = {
  id: string;
  username: string;
  global_name?: string | null;
  avatar?: string | null;
};

export {
  AUTH_ERROR_PARAM,
  AUTH_SESSION_COOKIE,
  AUTH_STATE_COOKIE,
  createOAuthState,
  type CurrentUser,
};

const getCookieOptions = (maxAge: number) => ({
  httpOnly: true,
  maxAge,
  path: '/',
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
});

export const setOAuthStateCookie = (
  response: NextResponse,
  state: OAuthStatePayload,
): Promise<void> => {
  return createOAuthStateCookieValue(state).then((value) => {
    if (!value) {
      return;
    }

    response.cookies.set(
      AUTH_STATE_COOKIE,
      value,
      getCookieOptions(STATE_DURATION_SECONDS),
    );
  });
};

export const readOAuthStateCookie = async () => {
  const cookieStore = await cookies();
  const value = cookieStore.get(AUTH_STATE_COOKIE)?.value;

  if (!value) {
    return null;
  }

  return readOAuthStateFromCookieValue(value);
};

export const clearOAuthStateCookie = (response: NextResponse) => {
  response.cookies.set(AUTH_STATE_COOKIE, '', getCookieOptions(0));
};

export const setSessionCookie = async (
  response: NextResponse,
  user: CurrentUser,
  accountId: string,
) => {
  const value = await createSessionCookieValue(user, accountId);

  if (!value) {
    return;
  }

  response.cookies.set(
    AUTH_SESSION_COOKIE,
    value,
    getCookieOptions(SESSION_DURATION_SECONDS),
  );
};

export const setDevCookie = (response: NextResponse, toggles: DevToggles) => {
  const value = serializeDevToggles(toggles);

  response.cookies.set(
    DEV_COOKIE,
    value,
    getCookieOptions(value ? SESSION_DURATION_SECONDS : 0),
  );
};

export const setBanCookie = async (
  response: NextResponse,
  discordUserId: string,
) => {
  const value = await createBanCookieValue(discordUserId);

  if (!value) {
    return;
  }

  response.cookies.set(
    AUTH_BAN_COOKIE,
    value,
    getCookieOptions(SESSION_DURATION_SECONDS),
  );
};

export const clearSessionCookie = (response: NextResponse) => {
  response.cookies.set(AUTH_SESSION_COOKIE, '', getCookieOptions(0));
};

export const discordAvatarUrl = (id: string, hash: string) =>
  `https://cdn.discordapp.com/avatars/${id}/${hash}.${hash.startsWith('a_') ? 'gif' : 'png'}?size=128`;

export const normalizeDiscordUser = (discordUser: DiscordUser): CurrentUser => {
  return {
    id: discordUser.id,
    name: discordUser.global_name ?? discordUser.username,
    username: discordUser.username,
    avatarUrl: discordUser.avatar
      ? discordAvatarUrl(discordUser.id, discordUser.avatar)
      : undefined,
  };
};

const identityRestriction = (
  user: { suspendedUntil: Date | null; bannedAt: Date | null } | null,
  restriction: { suspendedUntil: Date | null; bannedAt: Date | null } | null,
) => {
  const records = [user, restriction].flatMap((record) => record ?? []);

  if (records.some(({ bannedAt }) => bannedAt)) return 'banned';
  return records.some(isSuspended) ? 'suspended' : null;
};

export const getIdentityRestriction = async (
  discordUserId: string,
  user: { suspendedUntil: Date | null; bannedAt: Date | null } | null,
) =>
  identityRestriction(
    user,
    await getModerationRestrictionByDiscordId(discordUserId),
  );

export const isBannedIdentity = async (discordUserId: string) => {
  const [user, restriction] = await Promise.all([
    getUserByDiscordId(discordUserId),
    getModerationRestrictionByDiscordId(discordUserId),
  ]);
  return identityRestriction(user, restriction) === 'banned';
};

export const getSessionAccountId = async () => {
  const sessionCookie = (await cookies()).get(AUTH_SESSION_COOKIE)?.value;
  return sessionCookie
    ? ((await readSessionFromCookieValue(sessionCookie))?.accountId ?? null)
    : null;
};

export const getSessionIdentity = cache(async () => {
  const cookieStore = await cookies();
  const sessionCookie = cookieStore.get(AUTH_SESSION_COOKIE)?.value;

  if (!sessionCookie) {
    return null;
  }

  const session = await readSessionFromCookieValue(sessionCookie);
  if (!session) return null;

  const [user, restriction] = await Promise.all([
    getUserByDiscordId(session.id),
    getModerationRestrictionByDiscordId(session.id),
  ]);
  return {
    account:
      user?.id === session.accountId
        ? {
            user,
            currentUser: { ...session, avatarUrl: user.avatarUrl ?? undefined },
          }
        : null,
    restriction: identityRestriction(user, restriction),
  };
});

const getSessionAccount = async () => {
  const identity = await getSessionIdentity();
  return identity?.restriction ? null : (identity?.account ?? null);
};

export const getCurrentUser = async () =>
  (await getSessionAccount())?.currentUser ?? null;

export const getActiveUser = async () => {
  const account = await getSessionAccount();

  if (!account) {
    return null;
  }

  const restriction = await getModerationRestrictionByDiscordId(
    account.currentUser.id,
  );

  if (
    isUserRestricted(account.user) ||
    (restriction && isUserRestricted(restriction))
  ) {
    return null;
  }

  return account.currentUser;
};
