import { NextResponse } from 'next/server';
import {
  bumpProfileForUser,
  getModerationRestrictionByDiscordId,
  getPublicProfileByDiscordUserId,
  isPremiumAccount,
  isUserRestricted,
  toCardTheme,
} from '@/db';
import { scopedRoute } from '@/db/client';
import { getBumpCooldown } from '@/features/Profile/bumpProfile';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { trackEvent } from '@/lib/analytics/track.server';
import { botUnauthorized, isBotRequest } from '@/lib/botAuth';
import { isPremiumDiscordUser } from '@/lib/entitlements.server';
import { enforceRateLimit } from '@/lib/rateLimit';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'no-store' };

export const POST = scopedRoute(async (request: Request) => {
  if (!isBotRequest(request)) return botUnauthorized();

  const body = (await request.json().catch(() => null)) as {
    discordUserId?: unknown;
  } | null;
  const discordUserId = body?.discordUserId;
  if (typeof discordUserId !== 'string' || !/^\d{1,32}$/.test(discordUserId)) {
    return NextResponse.json(
      { error: 'Invalid request' },
      { status: 400, headers: noStore },
    );
  }

  const [row, restriction] = await Promise.all([
    getPublicProfileByDiscordUserId(discordUserId),
    getModerationRestrictionByDiscordId(discordUserId),
  ]);
  if (!row || (restriction && isUserRestricted(restriction))) {
    return NextResponse.json(
      { error: 'Public profile required' },
      { status: 404, headers: noStore },
    );
  }

  const limit = await enforceRateLimit('bump', { userId: row.user.id });
  if (!limit.allowed) {
    return NextResponse.json(
      { error: 'Too many requests', remainingMs: limit.retryAfterMs },
      { status: 429, headers: noStore },
    );
  }

  const premium = await isPremiumDiscordUser(discordUserId);
  const { nextBumpAt, remainingMs } = getBumpCooldown(
    row.profile.lastMemberBumpAt,
    premium,
  );
  if (remainingMs > 0) {
    return NextResponse.json(
      {
        error: 'Cooldown active',
        nextBumpAt: nextBumpAt.toISOString(),
        remainingMs,
      },
      { status: 429, headers: noStore },
    );
  }

  const bumpedAt = new Date();
  await bumpProfileForUser(row.user.id, bumpedAt);
  await trackEvent({
    name: ANALYTICS_EVENTS.profileBump,
    userId: row.user.id,
    metadata: { premium, source: 'bot' },
  });

  return NextResponse.json(
    {
      lastBumpedAt: bumpedAt.toISOString(),
      nextBumpAt: getBumpCooldown(
        bumpedAt,
        premium,
        bumpedAt,
      ).nextBumpAt.toISOString(),
      profilePath: `/en/u/${row.profile.id}`,
      cardColor: toCardTheme(
        row.profile,
        isPremiumAccount(row.user),
      ).banner.match(/#[0-9a-f]{6}/i)?.[0],
    },
    { headers: noStore },
  );
});
