import entries from './defaultTags.json';

export const TAG_CATEGORIES = [
  'language-learning',
  'social',
  'gaming',
  'media',
  'creative',
  'lifestyle',
] as const;

export type TagCategory = (typeof TAG_CATEGORIES)[number];

export type DefaultTag = {
  id: string;
  category: TagCategory;
  labelEn: string;
  labelJa: string;
  readingJa: string;
  aliases: string[];
};

export const DEFAULT_TAGS = entries as DefaultTag[];

const fold = (text: string) => text.normalize('NFKC').toLowerCase().trim();

const spellingsOf = (tag: DefaultTag) => [
  tag.id,
  tag.labelEn,
  tag.labelJa,
  ...tag.aliases,
];

const byId = new Map(DEFAULT_TAGS.map((tag) => [tag.id, tag]));

export const defaultTagIdsBySpelling: ReadonlyMap<string, string> = new Map(
  DEFAULT_TAGS.flatMap((tag) =>
    spellingsOf(tag).map((spelling) => [fold(spelling), tag.id] as const),
  ),
);

const foldedSpellings = DEFAULT_TAGS.map(
  (tag) => [tag, spellingsOf(tag).map(fold)] as const,
);

export const isDefaultTagId = (tag: string) => byId.has(tag);

export const resolveTag = (input: string) =>
  defaultTagIdsBySpelling.get(fold(input)) ?? input.trim();

export const normalizeTags = (tags: string[]) => {
  const seen = new Set<string>();
  return tags.map(resolveTag).filter((tag) => {
    const key = tag.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const tagLabel = (tag: string, locale: string) => {
  const found = byId.get(tag);
  if (!found) return tag;
  return locale === 'ja' ? found.labelJa : found.labelEn;
};

export const tagSortKey = (tag: string, locale: string) => {
  const found = byId.get(tag);
  if (!found) return tag;
  return locale === 'ja' ? found.readingJa : found.labelEn;
};

export const tagCategory = (tag: string) => byId.get(tag)?.category;

export const tagSearchText = (tag: string) => {
  const found = byId.get(tag);
  return found ? spellingsOf(found).join(' ') : tag;
};

export const matchDefaultTags = (query: string) => {
  const needle = fold(query);
  const rank = (spellings: string[]) => {
    if (spellings.includes(needle)) return 0;
    return spellings.some((spelling) => spelling.startsWith(needle)) ? 1 : 2;
  };
  return foldedSpellings
    .filter(([, spellings]) =>
      spellings.some((spelling) => spelling.includes(needle)),
    )
    .map(([tag, spellings]) => ({ tag, rank: rank(spellings) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ tag }) => tag);
};
