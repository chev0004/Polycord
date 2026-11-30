import 'server-only';
import { ImageResponse } from 'next/og';
import { createTranslator } from 'next-intl';
import type { ComponentType, ReactNode } from 'react';
import sharp from 'sharp';
import type { DiscordCardLayout } from '@/constants/discordCards';
import { type LoadMeasure, measureLoad } from '@/lib/loadTrace';
import en from '@/locales/en.json';
import {
  DISCORD_CARD_CYCLE,
  DISCORD_CARD_HEIGHT,
  DISCORD_CARD_WIDTH,
  type DiscordCardData,
} from '../types';
import {
  beatAt,
  cycling,
  type Motion,
  resting,
  type Shot,
  states,
} from './animation';
import { createArabic } from './arabic';
import { CLOCK_PLACEHOLDER, encodeClockDigit, encodeClockFrame } from './clock';
import { loadFigtree, loadMono, loadZen } from './fonts';
import { BASE_PARTS, encodeFrames } from './gif';
import { BleedImage, BleedName } from './layouts/bleed';
import {
  CharacterSelectImage,
  characterSelectMotion,
} from './layouts/characterSelect';
import { ClassicImage } from './layouts/classic';
import { DiagonalImage } from './layouts/diagonal';
import { ExchangePassImage } from './layouts/exchangePass';
import { GreetingImage } from './layouts/greeting';
import { MetalImage, metalMotion } from './layouts/metal';
import { MirrorImage } from './layouts/mirror';
import {
  NowPlayingImage,
  nowPlayingLoop,
  nowPlayingMotion,
} from './layouts/nowPlaying';
import { OrbitImage, orbitMotion } from './layouts/orbit';
import { PhotoImage } from './layouts/photo';
import { RankImage, rankMotion } from './layouts/rank';
import { SplitImage } from './layouts/split';
import { SplitFlapImage, splitFlapMotion } from './layouts/splitFlap';
import { WatermarkImage } from './layouts/watermark';
import { createMeasure } from './measure';
import { cardPalette } from './palette';
import type { CardImageProps } from './parts';
import { inkBottom } from './pixels';
import { staged } from './staging';

const FPS = 25;

const IMAGE_LAYOUTS: Record<
  DiscordCardLayout,
  [ComponentType<CardImageProps>, Motion]
> = {
  classic: [ClassicImage, cycling(17, { varies: true })],
  rank: [RankImage, rankMotion],
  split: [SplitImage, cycling(16)],
  photo: [PhotoImage, cycling(26)],
  bleed: [BleedImage, cycling(16)],
  diagonal: [DiagonalImage, cycling(16)],
  'exchange-pass': [ExchangePassImage, cycling(72)],
  metal: [MetalImage, metalMotion],
  orbit: [OrbitImage, orbitMotion],
  'now-playing': [NowPlayingImage, nowPlayingMotion],
  greeting: [GreetingImage, cycling(16)],
  mirror: [MirrorImage, cycling(16)],
  watermark: [WatermarkImage, cycling(16)],
  'character-select': [CharacterSelectImage, characterSelectMotion],
  'split-flap': [SplitFlapImage, splitFlapMotion],
};

const t = createTranslator({
  locale: 'en',
  messages: en,
  namespace: 'DiscordCard',
}) as CardImageProps['t'];

const zenText = (data: DiscordCardData) =>
  [data.native, ...data.targets]
    .flatMap(({ script, greeting }) => [script, greeting])
    .join('');

type DiscordCard = {
  layout: DiscordCardLayout;
  data: DiscordCardData;
  banner: string;
  accent: string;
};

const prepare = async ({ layout, data, banner, accent }: DiscordCard) => {
  const [figtree, mono, zen, arabic] = await Promise.all([
    loadFigtree(),
    loadMono(),
    loadZen(zenText(data)),
    createArabic(data),
  ]);
  const fonts = [...figtree, ...mono, ...zen];
  const [Layout, motion] = IMAGE_LAYOUTS[layout];
  const palette = cardPalette(banner, accent);
  const measure = createMeasure(fonts, arabic.widths);

  const sheet = async (element: ReactNode, width: number, height: number) => {
    const content = await arabic.shape(element);
    const png = new ImageResponse(
      <div
        style={{
          display: 'flex',
          width,
          height,
          fontFamily: 'Figtree',
          color: '#fff',
        }}
      >
        {content}
      </div>,
      { width, height, fonts },
    );
    return new Uint8ClampedArray(
      await sharp(await png.arrayBuffer())
        .ensureAlpha()
        .raw()
        .toBuffer(),
    );
  };

  const name =
    layout === 'bleed'
      ? await sheet(
          <BleedName data={data} palette={palette} measure={measure} />,
          DISCORD_CARD_WIDTH,
          DISCORD_CARD_HEIGHT,
        )
      : undefined;
  const ink =
    name && ((left?: number, width?: number) => inkBottom(name, left, width));

  const shots = new Map<string, ReturnType<typeof sheet>>();
  const shot = (options: Shot = {}) => {
    const key = JSON.stringify(options);
    const taken =
      shots.get(key) ??
      sheet(
        staged(
          <Layout
            data={options.data ?? data}
            active={options.active ?? 0}
            lit={options.lit}
            ink={ink}
            palette={palette}
            measure={measure}
            t={t}
          />,
          options,
        ),
        DISCORD_CARD_WIDTH,
        DISCORD_CARD_HEIGHT,
      );
    shots.set(key, taken);
    return taken;
  };

  return { motion, palette, measure, sheet, shot };
};

const loopOf = (layout: DiscordCardLayout, count: number) =>
  layout === 'now-playing' ? nowPlayingLoop(count) : count * DISCORD_CARD_CYCLE;

export const renderDiscordCardPart = async (
  card: DiscordCard,
  part: number,
  measure: LoadMeasure = measureLoad,
) => {
  const data = { ...card.data, time: card.data.time && CLOCK_PLACEHOLDER };
  const { motion, ...stage } = await measure('prepare', () =>
    prepare({ ...card, data }),
  );
  const count = Math.max(1, data.targets.length);
  const loop = loopOf(card.layout, count);
  const frames = Math.round((loop * FPS) / 1000);
  const start = (index: number) => Math.round((index * loop) / frames);
  const size = Math.ceil(frames / BASE_PARTS.length);
  const from = part * size;
  const to = Math.min(frames, from + size);
  const actives = new Set<number>();
  for (const index of [0, ...states(to).slice(Math.max(0, from - 1))]) {
    const { active, previous } = beatAt(start(index), count);
    actives.add(active).add(previous);
  }
  const { paint, continuous } = await measure('motion', () =>
    motion({ ...stage, data, t, count, actives: [...actives] }),
  );
  const draw = continuous ? paint : resting(paint);
  return measure('encode', async () =>
    encodeFrames(
      frames,
      (index) => draw(beatAt(start(index), count)),
      (index) => start(index + 1) - start(index),
      from,
      to,
    ),
  );
};

export const renderDiscordCardStill = async (
  card: DiscordCard,
  measure: LoadMeasure = measureLoad,
) => {
  const { motion, ...stage } = await measure('prepare', () => prepare(card));
  const pixels = await measure('draw', async () =>
    (await motion({ ...stage, data: card.data, t, count: 1 })).paint(
      beatAt(0, 1),
    ),
  );
  return measure('encode', () =>
    sharp(pixels, {
      raw: {
        width: DISCORD_CARD_WIDTH,
        height: DISCORD_CARD_HEIGHT,
        channels: 4,
      },
    })
      .png()
      .toBuffer(),
  );
};

const prepareClock = (card: DiscordCard, measure: LoadMeasure) => {
  const data = { ...card.data, time: CLOCK_PLACEHOLDER };
  return measure('prepare', async () => ({
    data,
    ...(await prepare({ ...card, data })),
  }));
};

export const renderDiscordCardClock = async (
  card: DiscordCard,
  still: boolean,
  measure: LoadMeasure = measureLoad,
) => {
  const { motion, data, ...stage } = await prepareClock(card, measure);
  const frame = await measure('draw', async () =>
    still
      ? (await motion({ ...stage, data, t, count: 1 })).paint(beatAt(0, 1))
      : stage.shot({ data }),
  );
  return measure('encode', () => encodeClockFrame(frame));
};

export const renderDiscordCardDigit = async (
  card: DiscordCard,
  time: string,
  measure: LoadMeasure = measureLoad,
) => {
  const { data, shot } = await prepareClock(card, measure);
  const [zero, digit] = await measure('digits', () =>
    Promise.all([shot({ data }), shot({ data: { ...data, time } })]),
  );
  return measure('encode', () => encodeClockDigit(zero, digit));
};
