import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPublicProfileById } from '@/db';
import { scopedRoute } from '@/db/client';
import {
  clockStill,
  decodeClockSheet,
  stampClock,
} from '@/features/Profile/DiscordCard/image/clock';
import {
  renderDiscordCardBase,
  renderDiscordCardClock,
  renderDiscordCardStill,
} from '@/features/Profile/DiscordCard/image/render';
import {
  discordCardExtension,
  discordCardFilePath,
  discordCardFor,
  discordCardVersion,
} from '@/lib/discordCard';
import { createServerTiming } from '@/lib/loadTrace';

const notFound = () =>
  NextResponse.json({ error: 'Profile not found' }, { status: 404 });

const image = (type: string, body: Buffer, headers: Record<string, string>) =>
  new Response(new Uint8Array(body), {
    headers: {
      'Content-Type': type,
      'Cache-Control': 'public, max-age=31536000, s-maxage=31536000, immutable',
      ...headers,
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
    const card = row
      ? discordCardFor(row, new Date(Number(minute ?? 0) * 60000))
      : null;
    const still = card ? discordCardExtension(card) === 'png' : false;

    if (
      !row ||
      !card ||
      discordCardVersion(row) !== version ||
      !(
        file === 'base.gif' ||
        (file === 'clock.png' && card.data.time) ||
        (minute && extension === discordCardExtension(card))
      )
    ) {
      return notFound();
    }

    if (file === 'base.gif') {
      const animation = await measure('animation', () =>
        renderDiscordCardBase(card),
      );
      return image('image/gif', animation, { 'Server-Timing': header() });
    }

    if (file === 'clock.png') {
      const { png, top } = await renderDiscordCardClock(card, still, measure);
      return image('image/png', png, {
        'Server-Timing': header(),
        'X-Clock-Top': String(top),
      });
    }

    const cached = async (name: string) => {
      const response = await fetch(
        new URL(discordCardFilePath(row, name), request.url),
      );
      return response.ok ? response : null;
    };

    if (!card.data.time) {
      if (still) {
        const png = await renderDiscordCardStill(card, measure);
        return image('image/png', png, { 'Server-Timing': header() });
      }
      const base = await measure('base', () => cached('base.gif'));
      if (!base) return notFound();
      return image('image/gif', Buffer.from(await base.arrayBuffer()), {
        'Server-Timing': header(),
      });
    }

    const [clock, base] = await measure('cached', () =>
      Promise.all([cached('clock.png'), still ? null : cached('base.gif')]),
    );
    if (!clock || (!still && !base)) return notFound();
    const sheet = await measure('decode', async () =>
      decodeClockSheet(Buffer.from(await clock.arrayBuffer())),
    );
    const top = Number(clock.headers.get('x-clock-top'));
    const { time } = card.data;

    if (!base) {
      const png = await measure('compose', () => clockStill(sheet, top, time));
      return image('image/png', png, { 'Server-Timing': header() });
    }
    const gif = Buffer.from(await base.arrayBuffer());
    const stamped = await measure('compose', () =>
      stampClock(gif, sheet, top, time),
    );
    return image('image/gif', stamped, { 'Server-Timing': header() });
  },
);
