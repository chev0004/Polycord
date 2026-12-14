import type { DiscordCardData } from '../types';

export const ARABIC = /\p{Script_Extensions=Arabic}/u;

const SCRIPTS = {
  Arabic: ARABIC,
  Armenian: /\p{Script=Armenian}/u,
  Bengali: /\p{Script=Bengali}/u,
  'Canadian Aboriginal': /\p{Script=Canadian_Aboriginal}/u,
  Devanagari: /\p{Script=Devanagari}/u,
  Ethiopic: /\p{Script=Ethiopic}/u,
  Georgian: /\p{Script=Georgian}/u,
  Gujarati: /\p{Script=Gujarati}/u,
  Gurmukhi: /\p{Script=Gurmukhi}/u,
  Hebrew: /\p{Script=Hebrew}/u,
  Kannada: /\p{Script=Kannada}/u,
  Khmer: /\p{Script=Khmer}/u,
  Lao: /\p{Script=Lao}/u,
  Malayalam: /\p{Script=Malayalam}/u,
  Myanmar: /\p{Script=Myanmar}/u,
  Oriya: /\p{Script=Oriya}/u,
  Sinhala: /\p{Script=Sinhala}/u,
  Tamil: /\p{Script=Tamil}/u,
  Telugu: /\p{Script=Telugu}/u,
  Thaana: /\p{Script=Thaana}/u,
  Thai: /\p{Script=Thai}/u,
  Tibetan: /\p{Script=Tibetan}/u,
  Yi: /\p{Script=Yi}/u,
};

export type ShapingScript = keyof typeof SCRIPTS;

const patterns = Object.entries(SCRIPTS) as [ShapingScript, RegExp][];
const combined = (entries: typeof patterns) =>
  new RegExp(entries.map(([, pattern]) => pattern.source).join('|'), 'u');

export const SHAPED_TEXT = combined(patterns);
export const BUNDLED_SCRIPT_TEXT = combined(
  patterns.filter(([script]) => script !== 'Arabic'),
);

export const scriptsIn = (text: string) =>
  patterns
    .filter(([, pattern]) => pattern.test(text))
    .map(([script]) => script);

const chineseFonts = new Map<string, 'Noto Sans SC' | 'Noto Sans HK'>([
  ['ZH', 'Noto Sans SC'],
  ['YUE', 'Noto Sans HK'],
]);

export const languageFont = (code: string) => chineseFonts.get(code) ?? 'Zen';

export type LanguageFont = ReturnType<typeof languageFont>;

export const cardText = (data: DiscordCardData) => [
  data.name,
  data.initials,
  data.handle,
  data.country,
  ...data.tags,
  ...[data.native, ...data.targets].flatMap(({ name, script, greeting }) => [
    name,
    script,
    greeting,
  ]),
];
