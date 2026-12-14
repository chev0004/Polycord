import 'server-only';
import {
  type CSSProperties,
  cloneElement,
  isValidElement,
  type ReactNode,
} from 'react';
import sharp from 'sharp';
import type { DiscordCardData } from '../types';
import { loadArabic, loadShapingFont, shapingFamily } from './fonts';
import { LIST } from './measure';
import {
  cardText,
  SHAPED_TEXT,
  type ShapingScript,
  scriptsIn,
} from './scripts';

const MEASURE = { size: 100, weight: 900, color: '#fff' };
const BASELINE = 0.35;
const SPACE = 0.26;

type Ink = { size: number; weight: number; color: string };
type TextStyle = Ink & {
  lineHeight: number;
  uppercase: boolean;
  room: number;
  bled: { top: number; left: number };
};
type Line = { src: string; width: number; height: number; ascent: number };
type NodeProps = { style?: CSSProperties; children?: ReactNode };
type Font = { family: string; file?: string };

const ROOT: TextStyle = {
  size: 16,
  weight: 400,
  color: '#fff',
  lineHeight: 1.2,
  uppercase: false,
  room: Number.POSITIVE_INFINITY,
  bled: { top: 0, left: 0 },
};

const strut = (rise: number) =>
  `<span alpha="1" rise="${Math.round(rise * 1024)}">.</span>`;

const isolated = (text: string) =>
  text
    .split(LIST)
    .map((part, index) =>
      index % 2
        ? part
        : `\u2068${part
            .replaceAll('&', '&amp;')
            .replaceAll('<', '&lt;')
            .replaceAll('>', '&gt;')}\u2069`,
    )
    .join('');

const registered = new Map<string, Promise<unknown>>();

const register = ({ family, file }: Font) => {
  if (!file) return;
  const cached = registered.get(file);
  if (cached) return cached;
  const ready = sharp({
    text: { text: '.', font: `${family} 12`, fontfile: file },
  })
    .raw()
    .toBuffer()
    .catch((error) => {
      registered.delete(file);
      throw error;
    });
  registered.set(file, ready);
  return ready;
};

const getFont = async (
  script: ShapingScript,
  weight: number,
): Promise<Font> => ({
  family: shapingFamily(script),
  file:
    script === 'Arabic'
      ? (await loadArabic()).get(weight)
      : await loadShapingFont(script),
});

const fontFor = async (text: string, weight: number) => {
  const [primary, ...fallback] = await Promise.all(
    scriptsIn(text).map((script) => getFont(script, weight)),
  );
  // Sharp accepts one font file per text call. Register the other faces before layout.
  await Promise.all(fallback.map(register));
  return {
    family: [primary, ...fallback].map((font) => font.family).join(','),
    file: primary.file,
  };
};

const raster = async (
  text: string,
  { size, weight, color }: Ink,
  font: Font,
) => {
  const { data, info } = await sharp({
    text: {
      text: `\u200e<span foreground="${color}" weight="${weight}">${strut(2 * size)}${strut(-size)}${isolated(text)}</span>`,
      font: `${font.family} ${size}`,
      fontfile: font.file,
      rgba: true,
      dpi: 72,
    },
  })
    .raw()
    .toBuffer({ resolveWithObject: true });
  let [left, top, right, bottom] = [info.width, info.height, 0, 0];
  for (let at = 3; at < data.length; at += 4) {
    if (!data[at]) continue;
    const x = (at >> 2) % info.width;
    const y = Math.floor((at >> 2) / info.width);
    left = Math.min(left, x);
    top = Math.min(top, y);
    right = Math.max(right, x + 1);
    bottom = Math.max(bottom, y + 1);
  }
  return {
    data,
    info,
    box: {
      left,
      top,
      width: Math.max(0, right - left),
      height: Math.max(0, bottom - top),
    },
    ascent: info.height - size - top,
  };
};

const segmenter = new Intl.Segmenter();

const fit = async (text: string, style: TextStyle): Promise<Line | null> => {
  const font = await fontFor(text, style.weight);
  let line = await raster(text, style, font);
  if (line.box.width > style.room) {
    const letters = Array.from(
      segmenter.segment(text),
      ({ segment }) => segment,
    );
    while (line.box.width > style.room && letters.length > 1) {
      letters.pop();
      line = await raster(`${letters.join('').trimEnd()}…`, style, font);
    }
  }
  const { box, data, info, ascent } = line;
  if (!box.width || !box.height) return null;
  const png = await sharp(data, { raw: info }).extract(box).png().toBuffer();
  return {
    src: `data:image/png;base64,${png.toString('base64')}`,
    width: box.width,
    height: box.height,
    ascent,
  };
};

const sides = (padding: CSSProperties['padding'] = 0) => {
  const [top, right = top, , left = right] = String(padding)
    .split(' ')
    .map(Number.parseFloat);
  return right + left;
};

const roomIn = (style: CSSProperties, room: number) => {
  const outer =
    style.position === 'absolute'
      ? Number.POSITIVE_INFINITY
      : room -
        (Number(style.marginLeft) || 0) -
        (Number(style.marginRight) || 0);
  const limits = [style.width, style.maxWidth].filter(
    (limit) => typeof limit === 'number',
  );
  return (
    Math.min(outer, ...limits) -
    sides(style.padding) -
    2 * (Number.parseFloat(String(style.border)) || 0)
  );
};

const bledBy = (offset: CSSProperties['top']) =>
  Math.max(0, -(Number(offset) || 0));

export const createTextShaper = async (data: DiscordCardData) => {
  const texts = new Set(
    cardText(data)
      .filter((text) => SHAPED_TEXT.test(text))
      .flatMap((text) => [text, text.toLocaleUpperCase()]),
  );
  if (!texts.size) return { shape: async (node: ReactNode) => node };

  const widths = new Map(
    await Promise.all(
      [...texts].map(async (text) => {
        const { box } = await raster(
          text,
          MEASURE,
          await fontFor(text, MEASURE.weight),
        );
        return [text, box.width / MEASURE.size] as const;
      }),
    ),
  );
  const lines = new Map<string, Promise<Line | null>>();

  const walk = async (
    node: ReactNode,
    inherited: TextStyle,
  ): Promise<ReactNode> => {
    if (Array.isArray(node))
      return Promise.all(node.map((child) => walk(child, inherited)));
    if (typeof node === 'string' && SHAPED_TEXT.test(node))
      return walk(<span>{node}</span>, inherited);
    if (!isValidElement<NodeProps>(node)) return node;
    if (typeof node.type === 'function') {
      const rendered = (node.type as (props: NodeProps) => ReactNode)(
        node.props,
      );
      return walk(
        isValidElement(rendered)
          ? cloneElement(rendered, { key: node.key })
          : rendered,
        inherited,
      );
    }

    const { style = {}, children } = node.props;
    const own: TextStyle = {
      size: Number(style.fontSize ?? inherited.size),
      weight: Number(style.fontWeight ?? inherited.weight),
      color: style.color ?? inherited.color,
      lineHeight: Number(style.lineHeight ?? inherited.lineHeight),
      uppercase: style.textTransform
        ? style.textTransform === 'uppercase'
        : inherited.uppercase,
      room: roomIn(style, inherited.room),
      bled:
        style.position === 'absolute'
          ? { top: bledBy(style.top), left: bledBy(style.left) }
          : inherited.bled,
    };
    if (typeof children !== 'string' || !SHAPED_TEXT.test(children))
      return cloneElement(
        node,
        undefined,
        ...(Array.isArray(children)
          ? await Promise.all(children.map((child) => walk(child, own)))
          : [await walk(children, own)]),
      );

    const text = own.uppercase ? children.toLocaleUpperCase() : children;
    const key = JSON.stringify([text, own]);
    const line = lines.get(key) ?? fit(text.trim(), own);
    lines.set(key, line);
    const rasterized = await line;
    if (!rasterized) return cloneElement(node, undefined, null);
    const { src, width, height, ascent } = rasterized;
    const box = own.size * own.lineHeight;
    const scale = Math.min(1, (box - own.bled.top) / height);
    const baseline = own.size * (own.lineHeight / 2 + BASELINE);
    const top = Math.max(
      own.bled.top,
      Math.min(baseline - ascent * scale, box - height * scale),
    );
    return cloneElement(
      node,
      { style: { ...style, display: 'flex', overflow: 'visible' } },
      <div
        style={{
          display: 'flex',
          position: 'relative',
          flexShrink: 1,
          minWidth: 0,
          width: width * scale,
          height: box,
          marginLeft: own.bled.left,
          marginRight: (text.length - text.trimEnd().length) * own.size * SPACE,
          overflow: 'hidden',
        }}
      >
        {/* biome-ignore lint/performance/noImgElement: Satori renders plain img elements */}
        <img
          src={src}
          width={width * scale}
          height={height * scale}
          alt=""
          style={{ position: 'absolute', right: 0, top }}
        />
      </div>,
    );
  };

  return { widths, shape: (node: ReactNode) => walk(node, ROOT) };
};
