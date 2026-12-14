import 'server-only';
import { mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { brotliDecompress } from 'node:zlib';
import { liftDash } from './dash';
import type { LanguageFont, ShapingScript } from './scripts';

const TTF_AGENT =
  'Mozilla/5.0 (Macintosh; U; Intel Mac OS X 10_6_8; de-at) AppleWebKit/533.21.1 (KHTML, like Gecko) Version/5.0.5 Safari/533.21.1';

export type CardFont = {
  name: string;
  data: ArrayBuffer;
  weight: 400 | 500 | 600 | 700 | 800 | 900;
  style: 'normal' | 'italic';
};

const googleFonts = async (query: string) => {
  const response = await fetch(`https://fonts.googleapis.com/css2?${query}`, {
    headers: { 'User-Agent': TTF_AGENT },
  });
  if (!response.ok) throw new Error(`Font CSS failed: ${response.status}`);
  const css = await response.text();
  return Promise.all(
    [
      ...css.matchAll(
        /font-style: (\w+);\s*font-weight: (\d+);[^}]*?src: url\((.+?)\)/g,
      ),
    ].map(async ([, style, weight, url]) => {
      const file = await fetch(url);
      if (!file.ok) throw new Error(`Font file failed: ${file.status}`);
      return {
        style: style as CardFont['style'],
        weight: Number(weight) as CardFont['weight'],
        data: await file.arrayBuffer(),
      };
    }),
  );
};

let figtree: Promise<CardFont[]> | undefined;

export const loadFigtree = () => {
  figtree ??= googleFonts(
    'family=Figtree:ital,wght@0,400;0,500;0,600;0,700;0,800;0,900;1,900',
  )
    .then((files) =>
      files.map((file) => ({
        ...file,
        name: 'Figtree',
        data: liftDash(file.data),
      })),
    )
    .catch((error) => {
      figtree = undefined;
      throw error;
    });
  return figtree;
};

const zen = new Map<string, Promise<CardFont[]>>();

export const loadZen = async (text: string): Promise<CardFont[]> => {
  const glyphs = [...new Set(text.replace(/\s/g, ''))].join('');
  if (!glyphs) return [];
  const cached =
    zen.get(glyphs) ??
    googleFonts(
      `family=Zen+Kaku+Gothic+New:wght@700&text=${encodeURIComponent(glyphs)}`,
    )
      .then((files) => files.map((file) => ({ ...file, name: 'Zen' })))
      .catch(() => {
        zen.delete(glyphs);
        return [];
      });
  zen.set(glyphs, cached);
  return cached;
};

const chinese = new Map<LanguageFont, Promise<CardFont>>();

export const loadChineseFonts = (families: LanguageFont[]) =>
  Promise.all(
    [...new Set(families)]
      .filter((family) => family !== 'Zen')
      .map((family) => {
        const cached = chinese.get(family);
        if (cached) return cached;
        const file = join(
          process.cwd(),
          'src/features/Profile/DiscordCard/image/noto',
          `${family}.ttf`,
        );
        const font = readFile(file)
          .then(
            (bytes): CardFont => ({
              name: family,
              weight: 700,
              style: 'normal',
              data: Uint8Array.from(bytes).buffer,
            }),
          )
          .catch((error) => {
            chinese.delete(family);
            throw error;
          });
        chinese.set(family, font);
        return font;
      }),
  );

let arabic: Promise<Map<number, string>> | undefined;

export const loadArabic = () => {
  arabic ??= Promise.all([
    googleFonts('family=Noto+Sans+Arabic:wght@400;500;600;700;800;900'),
    mkdtemp(join(tmpdir(), 'card-fonts-')),
  ])
    .then(
      async ([files, folder]) =>
        new Map<number, string>(
          await Promise.all(
            files.map(async ({ weight, data }) => {
              const path = join(folder, `arabic-${weight}.ttf`);
              await writeFile(path, Buffer.from(data));
              return [weight, path] as const;
            }),
          ),
        ),
    )
    .catch((error) => {
      arabic = undefined;
      throw error;
    });
  return arabic;
};

const decompress = promisify(brotliDecompress);
const shapingFonts = new Map<ShapingScript, Promise<string>>();
let shapingFolder: Promise<string> | undefined;

export const shapingFamily = (script: ShapingScript) =>
  script === 'Tibetan' ? 'Noto Serif Tibetan' : `Noto Sans ${script}`;

export const loadShapingFont = (script: Exclude<ShapingScript, 'Arabic'>) => {
  const cached = shapingFonts.get(script);
  if (cached) return cached;
  const source = join(
    process.cwd(),
    'src/features/Profile/DiscordCard/image/noto',
    `${script}.ttf.br`,
  );
  shapingFolder ??= mkdtemp(join(tmpdir(), 'card-shaping-')).catch((error) => {
    shapingFolder = undefined;
    throw error;
  });
  const font = Promise.all([readFile(source).then(decompress), shapingFolder])
    .then(async ([bytes, folder]) => {
      const file = join(folder, `${script}.ttf`);
      await writeFile(file, bytes);
      return file;
    })
    .catch((error) => {
      shapingFonts.delete(script);
      throw error;
    });
  shapingFonts.set(script, font);
  return font;
};

let mono: Promise<CardFont[]> | undefined;

export const loadMono = () => {
  mono ??= googleFonts('family=Roboto+Mono:wght@700')
    .then((files) => files.map((file) => ({ ...file, name: 'Mono' })))
    .catch((error) => {
      mono = undefined;
      throw error;
    });
  return mono;
};
