import type { Locale } from './review-state';

export type Messages = { [key: string]: string | Messages };

const offset = 0xe0000;
const end = '\u{E007F}';
const tag = /([\u{E0020}-\u{E007E}]+)\u{E007F}/gu;

const shift = (text: string, by: number) =>
  String.fromCodePoint(
    ...[...text].map((char) => (char.codePointAt(0) as number) + by),
  );

export const tagKey = (key: string) => shift(key, offset) + end;

export const keysIn = (text: string) =>
  [...text.matchAll(tag)].map(([, hidden]) => shift(hidden, -offset));

export const clean = (text: string) =>
  text.replace(tag, '').replace(/\s+/g, ' ').trim();

const sources: Partial<Record<Locale, Messages>> = {};

export function localize(
  messages: Messages,
  locale: Locale,
  override?: Record<string, string>,
) {
  sources[locale] ??= messages;
  const params = new URLSearchParams(window.location.search);
  const trace = params.get('trace') === '1';
  const wording = override ?? {};
  const visit = (node: Messages, prefix: string): Messages =>
    Object.fromEntries(
      Object.entries(node).map(([name, value]) => {
        const key = prefix + name;
        return [
          name,
          typeof value === 'string'
            ? (wording[key] ?? value) + (trace ? tagKey(key) : '')
            : visit(value, `${key}.`),
        ];
      }),
    );
  return visit(messages, '');
}

export const relocalize = (locale: Locale, wording: Record<string, string>) =>
  localize(sources[locale] ?? {}, locale, wording);
