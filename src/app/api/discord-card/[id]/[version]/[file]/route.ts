import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPublicProfileById } from '@/db';
import { scopedRoute } from '@/db/client';
import {
  CLOCK_FRAME,
  CLOCK_PLACEHOLDER,
  decodeClockFrame,
  encodeClockFrame,
  stampClock,
} from '@/features/Profile/DiscordCard/image/clock';
import {
  BASE_PARTS,
  joinFrames,
} from '@/features/Profile/DiscordCard/image/gif';
import {
  renderDiscordCardClock,
  renderDiscordCardPart,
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
        BASE_PARTS.includes(file) ||
        (!still && card.data.time && file === CLOCK_FRAME) ||
        (minute && extension === discordCardExtension(card))
      )
    ) {
      return notFound();
    }

    const cached = async (name: string) => {
      const response = await fetch(
        new URL(discordCardFilePath(row, name), request.url),
      );
      return response.ok ? response : null;
    };

    const part = BASE_PARTS.indexOf(file);
    if (part >= 0) {
      const frames = await renderDiscordCardPart(card, part, measure);
      return image('application/octet-stream', frames, {
        'Server-Timing': header(),
      });
    }

    const animation = async () => {
      const parts = await Promise.all(BASE_PARTS.map(cached));
      const found = parts.filter((response) => response !== null);
      if (found.length < parts.length) return null;
      return joinFrames(
        await Promise.all(
          found.map(
            async (response) => new Uint8Array(await response.arrayBuffer()),
          ),
        ),
      );
    };

    if (file === CLOCK_FRAME) {
      const frame = await renderDiscordCardClock(
        card,
        CLOCK_PLACEHOLDER,
        measure,
      );
      const png = await measure('encode', () => encodeClockFrame(frame));
      return image('image/png', png, { 'Server-Timing': header() });
    }

    if (still) {
      const png = await renderDiscordCardStill(card, measure);
      return image('image/png', png, { 'Server-Timing': header() });
    }

    const time = card.data.time;
    const [base, reference] = await measure('cached', () =>
      Promise.all([
        animation(),
        time && time !== CLOCK_PLACEHOLDER ? cached(CLOCK_FRAME) : null,
      ]),
    );
    if (!base) return notFound();
    if (!time || time === CLOCK_PLACEHOLDER)
      return image('image/gif', base, { 'Server-Timing': header() });
    if (!reference) return notFound();

    const [frame, current] = await Promise.all([
      measure('decode', async () =>
        decodeClockFrame(await reference.arrayBuffer()),
      ),
      renderDiscordCardClock(card, time, measure),
    ]);
    const stamped = await measure('compose', () =>
      stampClock(base, frame, current),
    );
    return image('image/gif', stamped, { 'Server-Timing': header() });
  },
);
