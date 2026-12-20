import { after, NextResponse } from 'next/server';
import { getPublicProfileByDiscordUserId } from '@/db';
import { scopedRoute } from '@/db/client';
import { botUnauthorized, isBotRequest } from '@/lib/botAuth';
import { discordCardImagePath } from '@/lib/discordCard';
import { createServerTiming } from '@/lib/loadTrace';
import { receiveBotProfileView } from '@/lib/notifications/botProfileView';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'no-store' };

export const GET = scopedRoute(async (request: Request) => {
  if (!isBotRequest(request)) return botUnauthorized();

  const { searchParams } = new URL(request.url);
  const discordUserId = searchParams.get('discordUserId');
  const viewerDiscordUserId = searchParams.get('viewerDiscordUserId');
  if (
    !discordUserId ||
    !/^\d{1,32}$/.test(discordUserId) ||
    (viewerDiscordUserId !== null && !/^\d{1,32}$/.test(viewerDiscordUserId))
  ) {
    return NextResponse.json(
      { error: 'Invalid request' },
      { status: 400, headers: noStore },
    );
  }

  const { measure, header } = createServerTiming();
  const row = await measure('db', () =>
    getPublicProfileByDiscordUserId(discordUserId),
  );
  if (!row) {
    return NextResponse.json(
      { error: 'Profile not found' },
      { status: 404, headers: noStore },
    );
  }

  if (viewerDiscordUserId && viewerDiscordUserId !== discordUserId)
    after(() =>
      receiveBotProfileView({
        ownerUserId: row.user.id,
        synthetic: row.user.isSynthetic,
        viewerDiscordUserId,
      }),
    );

  return NextResponse.json(
    {
      profilePath: `/en/u/${row.profile.id}`,
      cardPath: discordCardImagePath(row),
    },
    { headers: { ...noStore, 'Server-Timing': header() } },
  );
});
