import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPublicProfileById } from '@/db';
import { scopedRoute } from '@/db/client';
import {
  renderDiscordCardBase,
  renderDiscordCardStill,
  stampDiscordCardClock,
} from '@/features/Profile/DiscordCard/image/render';
import {
  discordCardBasePath,
  discordCardExtension,
  discordCardFor,
  discordCardVersion,
} from '@/lib/discordCard';
import { createServerTiming } from '@/lib/loadTrace';

const notFound = () =>
  NextResponse.json({ error: 'Profile not found' }, { status: 404 });

const image = (type: string, body: Buffer, timing: string) =>
  new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      'Server-Timing': timing,
    },
  });

export const GET = scopedRoute(
  async (
    request: Request,
    {
      params,
    }: { params: Promise<{ id: string; version: string; file: string }> },
  ) => {
    const { id, version, file } = await params;
    const { measure, header } = createServerTiming();
    const parsed = z.uuid().safeParse(id);
    const row = parsed.success
      ? await measure('db', () => getPublicProfileById(parsed.data))
      : null;
    const [, minute, extension] = /^(\d+)\.(gif|png)$/.exec(file) ?? [];

    if (
      !row ||
      discordCardVersion(row) !== version ||
      (file !== 'base.gif' &&
        extension !== discordCardExtension(discordCardFor(row)))
    ) {
      return notFound();
    }

    if (!minute) {
      const animation = await measure('animation', () =>
        renderDiscordCardBase(discordCardFor(row)),
      );
      return image('image/gif', animation, header());
    }

    const card = discordCardFor(row, new Date(Number(minute) * 60000));
    if (extension === 'png') {
      const still = await renderDiscordCardStill(card, measure);
      return image('image/png', still, header());
    }

    const base = await measure('base', async () => {
      const response = await fetch(
        new URL(discordCardBasePath(row), request.url),
      );
      return response.ok ? Buffer.from(await response.arrayBuffer()) : null;
    });
    if (!base) return notFound();
    const stamped = await stampDiscordCardClock(base, card, measure);
    return image('image/gif', stamped, header());
  },
);
