const LATIN = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
const MARKS = /\p{M}/gu;

const otherBucket = (locale: string) => (locale === 'ja' ? '他' : '#');

export const tagIndex = (locale: string) => [...LATIN, otherBucket(locale)];

export const tagBucket = (tag: string, locale: string) => {
  const letter = tag
    .trim()
    .normalize('NFKD')
    .replace(MARKS, '')
    .charAt(0)
    .toUpperCase();
  return /^[A-Z]$/.test(letter) ? letter : otherBucket(locale);
};

export const groupTags = <T extends { tag: string }>(
  tags: T[],
  locale: string,
  labelOf: (tag: string) => string = (tag) => tag,
) => {
  const collator = new Intl.Collator(locale);
  const buckets = new Map<string, T[]>();
  for (const entry of tags) {
    const key = tagBucket(labelOf(entry.tag), locale);
    buckets.set(key, [...(buckets.get(key) ?? []), entry]);
  }
  return tagIndex(locale)
    .filter((key) => buckets.has(key))
    .map((key) => ({
      key,
      tags: (buckets.get(key) as T[]).sort((a, b) =>
        collator.compare(labelOf(a.tag), labelOf(b.tag)),
      ),
    }));
};
