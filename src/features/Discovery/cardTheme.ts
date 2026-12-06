import type { CSSProperties } from 'react';

export type CardTheme = {
  banner: string;
  tint?: string;
  accent: string;
};

export type CustomGradient = {
  from: string;
  to: string;
};

export const FREE_ACCENT = '#7a8a99';
export const tintedSurface =
  'linear-gradient(var(--card-tint,transparent),var(--card-tint,transparent)),var(--color-background-dark)';
export const CUSTOM_CARD_THEME_ID = 'custom';
export const DEFAULT_CUSTOM_GRADIENT: CustomGradient = {
  from: '#5964f2',
  to: '#7883f5',
};

export const FREE_CARD_COLORS = [
  { id: 'sky', banner: '#c1d5e9' },
  { id: 'pink', banner: '#f9a8cf' },
  { id: 'slate', banner: '#46525f' },
] as const;

export const DEFAULT_CARD_COLOR = FREE_CARD_COLORS[0].id;

export const getFreeCardTheme = (index: number): CardTheme => ({
  banner: FREE_CARD_COLORS[index % FREE_CARD_COLORS.length].banner,
  accent: FREE_ACCENT,
});

export const findCardTheme = (id: string): CardTheme | undefined => {
  const free = FREE_CARD_COLORS.find((color) => color.id === id);
  if (free) return { banner: free.banner, accent: FREE_ACCENT };

  const premium = PREMIUM_CARD_THEMES.find((color) => color.id === id);
  if (premium) {
    return {
      banner: premium.banner,
      tint: premium.tint,
      accent: premium.accent,
    };
  }

  return undefined;
};

export const isValidHex = (hex: string): boolean => /^#[0-9a-f]{6}$/i.test(hex);

export const hexToRgb = (hex: string) => {
  if (!isValidHex(hex)) return null;
  const n = Number.parseInt(hex.slice(1), 16);
  return {
    r: (n >> 16) & 255,
    g: (n >> 8) & 255,
    b: n & 255,
  };
};

export const rgbToHex = ({ r, g, b }: { r: number; g: number; b: number }) =>
  `#${[r, g, b]
    .map((value) => Math.round(value).toString(16).padStart(2, '0'))
    .join('')}`;

export const blendHex = (from: string, to: string, amount = 0.45): string => {
  const a = hexToRgb(from);
  const b = hexToRgb(to);
  if (!a || !b) return from;
  return rgbToHex({
    r: a.r + (b.r - a.r) * amount,
    g: a.g + (b.g - a.g) * amount,
    b: a.b + (b.b - a.b) * amount,
  });
};

const srgbToLinear = (value: number) => {
  const channel = value / 255;
  return channel <= 0.04045
    ? channel / 12.92
    : ((channel + 0.055) / 1.055) ** 2.4;
};

const linearToSrgb = (value: number) =>
  Math.min(
    255,
    Math.max(
      0,
      255 *
        (value <= 0.0031308
          ? 12.92 * value
          : 1.055 * value ** (1 / 2.4) - 0.055),
    ),
  );

const hexToOklab = (hex: string) => {
  const { r, g, b } = hexToRgb(hex) as { r: number; g: number; b: number };
  const [red, green, blue] = [r, g, b].map(srgbToLinear);
  const l = Math.cbrt(
    0.4122214708 * red + 0.5363325363 * green + 0.0514459929 * blue,
  );
  const m = Math.cbrt(
    0.2119034982 * red + 0.6806995451 * green + 0.1073969566 * blue,
  );
  const s = Math.cbrt(
    0.0883024619 * red + 0.2817188376 * green + 0.6299787005 * blue,
  );
  return {
    l: 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    a: 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    b: 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  };
};

const oklabToHex = ({ l, a, b }: { l: number; a: number; b: number }) => {
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return rgbToHex({
    r: linearToSrgb(
      4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    ),
    g: linearToSrgb(
      -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    ),
    b: linearToSrgb(
      -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
    ),
  });
};

const mixOklch = (from: string, to: string) => {
  const start = hexToOklab(from);
  const end = hexToOklab(to);
  const startChroma = Math.hypot(start.a, start.b);
  const endChroma = Math.hypot(end.a, end.b);
  const endHue = Math.atan2(end.b, end.a);
  const startHue = startChroma < 1e-4 ? endHue : Math.atan2(start.b, start.a);
  const hueTurn =
    endChroma < 1e-4
      ? 0
      : ((endHue - startHue + 3 * Math.PI) % (2 * Math.PI)) - Math.PI;
  const steps = Math.max(
    1,
    Math.ceil(
      Math.hypot(end.l - start.l, end.a - start.a, end.b - start.b) / 0.08,
    ),
  );
  return Array.from({ length: steps }, (_, index) => {
    const amount = (index + 1) / steps;
    const chroma = startChroma + (endChroma - startChroma) * amount;
    const hue = startHue + hueTurn * amount;
    return {
      amount,
      hex:
        amount === 1
          ? to
          : oklabToHex({
              l: start.l + (end.l - start.l) * amount,
              a: chroma * Math.cos(hue),
              b: chroma * Math.sin(hue),
            }),
    };
  });
};

export const oklchGradient = (...stops: [string, number][]) => {
  const [first, ...rest] = stops;
  const sampled = rest.flatMap(([hex, at], index) => {
    const [from, start] = stops[index];
    return mixOklch(from, hex).map(
      ({ amount, hex: mixed }) =>
        `${mixed} ${+(start + (at - start) * amount).toFixed(2)}%`,
    );
  });
  return `linear-gradient(115deg, ${[`${first[0]} ${first[1]}%`, ...sampled].join(', ')})`;
};

export const PREMIUM_CARD_THEMES = [
  {
    id: 'indigo',
    banner: oklchGradient(['#3a45ef', 0], ['#5964f2', 55], ['#7883f5', 100]),
    tint: 'rgba(89,100,242,0.07)',
    accent: '#5964f2',
  },
  {
    id: 'gold',
    banner: oklchGradient(['#ec9f0a', 0], ['#f0b133', 60], ['#f4c35c', 100]),
    tint: 'rgba(240,177,51,0.06)',
    accent: '#d4970a',
  },
  {
    id: 'dusk',
    banner: oklchGradient(['#46525f', 0], ['#5964f2', 70], ['#7883f5', 100]),
    tint: 'rgba(120,131,245,0.06)',
    accent: '#7883f5',
  },
  {
    id: 'rose',
    banner: oklchGradient(['#f9a8cf', 0], ['#7883f5', 100]),
    tint: 'rgba(249,168,207,0.05)',
    accent: '#c45b95',
  },
  {
    id: 'blue',
    banner: '#5964f2',
    tint: 'rgba(89,100,242,0.06)',
    accent: '#5964f2',
  },
] as const;

export const getCustomCardTheme = (
  gradient: CustomGradient = DEFAULT_CUSTOM_GRADIENT,
): CardTheme => ({
  banner: oklchGradient([gradient.from, 0], [gradient.to, 100]),
  tint: `${gradient.from}22`,
  accent: blendHex(gradient.from, gradient.to),
});

export const deriveCardAccent = (hex: string): CSSProperties => {
  const rgb = hexToRgb(hex);
  if (!rgb) return {};
  const { r, g, b } = rgb;
  return {
    '--ct-accent': `rgb(${r},${g},${b})`,
    '--ct-chip-bg': `rgba(${r},${g},${b},0.15)`,
    '--ct-chip-text': `color-mix(in srgb, ${hex} 45%, var(--color-foreground))`,
    '--ct-chip-dot': `rgb(${r},${g},${b})`,
  } as CSSProperties;
};
