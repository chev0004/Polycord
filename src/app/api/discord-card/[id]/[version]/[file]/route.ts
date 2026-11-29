import { NextResponse } from 'next/server';
import { z } from 'zod';
import { getPublicProfileById } from '@/db';
import { scopedRoute } from '@/db/client';
import {
  CLOCK_FILES,
  CLOCK_FRAME,
  clockBox,
  clockDigitFiles,
  clockDigitTime,
  clockStill,
  decodeClockImage,
  stampClock,
} from '@/features/Profile/DiscordCard/image/clock';
import {
  BASE_PARTS,
  joinFrames,
} from '@/features/Profile/DiscordCard/image/gif';
import {
  renderDiscordCardClock,
  renderDiscordCardDigit,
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
        file === 'base.gif' ||
        BASE_PARTS.includes(file) ||
        (card.data.time && CLOCK_FILES.includes(file)) ||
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

    if (file === 'base.gif') {
      const parts = await measure('parts', () =>
        Promise.all(BASE_PARTS.map(cached)),
      );
      const found = parts.filter((response) => response !== null);
      if (found.length < parts.length) return notFound();
      const frames = await Promise.all(
        found.map(
          async (response) => new Uint8Array(await response.arrayBuffer()),
        ),
      );
      return image('image/gif', joinFrames(frames), {
        'Server-Timing': header(),
      });
    }

    if (file === CLOCK_FRAME) {
      const png = await renderDiscordCardClock(card, still, measure);
      return image('image/png', png, { 'Server-Timing': header() });
    }

    const digitTime = clockDigitTime(file);
    if (digitTime) {
      const { png, box } = await renderDiscordCardDigit(
        card,
        digitTime,
        measure,
      );
      return image('image/png', png, {
        'Server-Timing': header(),
        'X-Clock-Box': box,
      });
    }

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

    const [clock, base, digitFiles] = await measure('cached', () =>
      Promise.all([
        cached(CLOCK_FRAME),
        still ? null : cached('base.gif'),
        Promise.all(clockDigitFiles(card.data.time).map(cached)),
      ]),
    );
    const found = digitFiles.filter((digit) => digit !== null);
    if (!clock || (!still && !base) || found.length < digitFiles.length)
      return notFound();
    const [frame, digits] = await measure('decode', () =>
      Promise.all([
        clock.arrayBuffer().then((body) => decodeClockImage(Buffer.from(body))),
        Promise.all(
          found.map(async (digit) => ({
            box: clockBox(digit.headers.get('x-clock-box') ?? ''),
            pixels: await decodeClockImage(
              Buffer.from(await digit.arrayBuffer()),
            ),
          })),
        ),
      ]),
    );

    if (!base) {
      const png = await measure('compose', () => clockStill(frame, digits));
      return image('image/png', png, { 'Server-Timing': header() });
    }
    const gif = Buffer.from(await base.arrayBuffer());
    const stamped = await measure('compose', () =>
      stampClock(gif, frame, digits),
    );
    return image('image/gif', stamped, { 'Server-Timing': header() });
  },
);
