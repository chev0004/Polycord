import { NextResponse } from 'next/server';
import { getPublicProfileByDiscordUserId } from '@/db';
import { scopedRoute } from '@/db/client';
import { renderDiscordCardStill } from '@/features/Profile/DiscordCard/image/render';
import { botUnauthorized, isBotRequest } from '@/lib/botAuth';
import {
  discordCardExtension,
  discordCardFor,
  discordCardImagePath,
} from '@/lib/discordCard';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'no-store' };

export const GET = scopedRoute(async (request: Request) => {
  if (!isBotRequest(request)) return botUnauthorized();

  const discordUserId = new URL(request.url).searchParams.get('discordUserId');
  if (!discordUserId || !/^\d{1,32}$/.test(discordUserId)) {
    return NextResponse.json(
      { error: 'Invalid request' },
      { status: 400, headers: noStore },
    );
  }

  const row = await getPublicProfileByDiscordUserId(discordUserId);
  if (!row) {
    return NextResponse.json(
      { error: 'Profile not found' },
      { status: 404, headers: noStore },
    );
  }

  const card = discordCardFor(row);
  const cardPath = discordCardImagePath(row);
  const headers = {
    ...noStore,
    'X-Profile-Path': `/en/u/${row.profile.id}`,
    'X-Card-Path': cardPath,
  };
  if (discordCardExtension(card) === 'png') {
    return new Response(new Uint8Array(await renderDiscordCardStill(card)), {
      headers: { ...headers, 'Content-Type': 'image/png' },
    });
  }

  const gif = await fetch(new URL(cardPath, request.url));
  if (!gif.ok) {
    return NextResponse.json(
      { error: 'Card could not be drawn' },
      { status: 502, headers: noStore },
    );
  }

  return new Response(gif.body, {
    headers: { ...headers, 'Content-Type': 'image/gif' },
  });
});
