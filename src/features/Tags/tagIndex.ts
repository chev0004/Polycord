const KANA_ROWS = [
  'あいうえおぁぃぅぇぉ',
  'かきくけこ',
  'さしすせそ',
  'たちつてとっ',
  'なにぬねの',
  'はひふへほ',
  'まみむめも',
  'やゆよゃゅょ',
  'らりるれろ',
  'わをんゎ',
];
const KANA_HEADS = ['あ', 'か', 'さ', 'た', 'な', 'は', 'ま', 'や', 'ら', 'わ'];
const LATIN = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const MARKS = /[̀-゙゚ͯ]/g;

const otherBucket = (locale: string) => (locale === 'ja' ? '他' : '#');

export const tagIndex = (locale: string) =>
  locale === 'ja'
    ? [...KANA_HEADS, ...LATIN, otherBucket(locale)]
    : [...LATIN, otherBucket(locale)];

const toHiragana = (text: string) =>
  text.replace(/[ァ-ヶ]/g, (char) =>
    String.fromCharCode(char.charCodeAt(0) - 0x60),
  );

export const tagBucket = (tag: string, locale: string) => {
  const head = toHiragana(
    tag.trim().normalize('NFKD').replace(MARKS, ''),
  ).charAt(0);
  const letter = head.toUpperCase();
  if (/^[A-Z]$/.test(letter)) return letter;
  if (locale === 'ja') {
    const row = KANA_ROWS.findIndex((kana) => kana.includes(head));
    if (row >= 0) return KANA_HEADS[row];
  }
  return otherBucket(locale);
};

export const groupTags = <T extends { tag: string }>(
  tags: T[],
  locale: string,
  sortKey: (tag: string) => string = (tag) => tag,
) => {
  const collator = new Intl.Collator(locale);
  const buckets = new Map<string, T[]>();
  for (const entry of tags) {
    const key = tagBucket(sortKey(entry.tag), locale);
    buckets.set(key, [...(buckets.get(key) ?? []), entry]);
  }
  return tagIndex(locale)
    .filter((key) => buckets.has(key))
    .map((key) => ({
      key,
      tags: (buckets.get(key) as T[]).sort((a, b) =>
        collator.compare(sortKey(a.tag), sortKey(b.tag)),
      ),
    }));
};
