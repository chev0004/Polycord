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
import { CLOCK_PLACEHOLDER } from './clock';
import { loadChineseFonts, loadFigtree, loadMono, loadZen } from './fonts';
import { BASE_PARTS, encodeFrames, joinFrames } from './gif';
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
  nowPlayingMarkerMotion,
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
import { languageFont } from './scripts';
import { createTextShaper } from './shape';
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

type DiscordCard = {
  layout: DiscordCardLayout;
  data: DiscordCardData;
  banner: string;
  accent: string;
};

export type NowPlayingMotion = 'record' | 'marker';

const prepare = async (
  { layout, data, banner, accent }: DiscordCard,
  nowPlaying: NowPlayingMotion = 'record',
) => {
  const languages = [data.native, ...data.targets];
  const zenText = languages
    .filter(({ code }) => languageFont(code) === 'Zen')
    .flatMap(({ script, greeting }) => [script, greeting])
    .join('');
  const [figtree, mono, zen, chinese, text] = await Promise.all([
    loadFigtree(),
    loadMono(),
    loadZen(zenText),
    loadChineseFonts(languages.map(({ code }) => languageFont(code))),
    createTextShaper(data),
  ]);
  const fonts = [...figtree, ...mono, ...zen, ...chinese];
  const [Layout, layoutMotion] = IMAGE_LAYOUTS[layout];
  const motion =
    layout === 'now-playing' && nowPlaying === 'marker'
      ? nowPlayingMarkerMotion
      : layoutMotion;
  const palette = cardPalette(banner, accent);
  const measure = createMeasure(fonts, text.widths);

  const sheet = async (element: ReactNode, width: number, height: number) => {
    const content = await text.shape(element);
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

const timeline = (layout: DiscordCardLayout, count: number) => {
  const loop = loopOf(layout, count);
  const frames = Math.round((loop * FPS) / 1000);
  return {
    frames,
    start: (index: number) => Math.round((index * loop) / frames),
  };
};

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
  const { frames, start } = timeline(card.layout, count);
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

export const renderDiscordCardAnimation = async (
  card: DiscordCard,
  measure: LoadMeasure = measureLoad,
  nowPlaying: NowPlayingMotion = 'record',
) => {
  const { motion, ...stage } = await measure('prepare', () =>
    prepare(card, nowPlaying),
  );
  const count = Math.max(1, card.data.targets.length);
  const { frames, start } = timeline(card.layout, count);
  const { paint, continuous } = await measure('motion', () =>
    motion({ ...stage, data: card.data, t, count }),
  );
  const draw = continuous ? paint : resting(paint);
  return joinFrames([
    await measure('encode', async () =>
      encodeFrames(
        frames,
        (index) => draw(beatAt(start(index), count)),
        (index) => start(index + 1) - start(index),
      ),
    ),
  ]);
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

export const renderDiscordCardClock = async (
  card: DiscordCard,
  time: string,
  measure: LoadMeasure = measureLoad,
) => {
  const { shot } = await measure('prepare', () =>
    prepare({ ...card, data: { ...card.data, time } }),
  );
  return measure('draw', () => shot());
};
