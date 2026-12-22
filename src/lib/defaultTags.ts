import entries from './defaultTags.json';

export type TagCategory = string;

export type DefaultTag = {
  id: string;
  category: TagCategory;
  labelEn: string;
  labelJa: string;
  readingJa: string;
  aliases: string[];
};

export type TagCategoryEntry = { id: string; labelEn: string; labelJa: string };

export type DefaultTagData = {
  categories: TagCategoryEntry[];
  tags: DefaultTag[];
};

const SEED_CATEGORIES: TagCategoryEntry[] = [
  {
    id: 'language-learning',
    labelEn: 'Language learning',
    labelJa: '語学学習',
  },
  { id: 'social', labelEn: 'Social', labelJa: '交流' },
  { id: 'gaming', labelEn: 'Gaming', labelJa: 'ゲーム' },
  { id: 'media', labelEn: 'Media', labelJa: 'エンタメ' },
  { id: 'creative', labelEn: 'Creative', labelJa: 'クリエイティブ' },
  { id: 'lifestyle', labelEn: 'Lifestyle', labelJa: 'ライフスタイル' },
];

export const fold = (text: string) =>
  text.normalize('NFKC').toLowerCase().trim();

const spellingsOf = (tag: DefaultTag) => [
  tag.id,
  tag.labelEn,
  tag.labelJa,
  ...tag.aliases,
];

export const spellingIds = (tags: readonly DefaultTag[]) =>
  new Map(
    tags.flatMap((tag) =>
      spellingsOf(tag).map((spelling) => [fold(spelling), tag.id] as const),
    ),
  );

const build = ({ categories, tags }: DefaultTagData) => ({
  categories,
  tags,
  byId: new Map(tags.map((tag) => [tag.id, tag])),
  categoriesById: new Map(
    categories.map((category) => [category.id, category]),
  ),
  idsBySpelling: spellingIds(tags),
  foldedSpellings: tags.map(
    (tag) => [tag, spellingsOf(tag).map(fold)] as const,
  ),
});

let registry = build({
  categories: SEED_CATEGORIES,
  tags: entries as DefaultTag[],
});
let version = 0;
const listeners = new Set<() => void>();

export const setDefaultTags = (data: DefaultTagData) => {
  registry = build(data);
  version += 1;
  for (const listener of listeners) listener();
};

export const subscribeDefaultTags = (listener: () => void) => {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
};

export const defaultTagsVersion = () => version;

export const getDefaultTags = () => registry.tags;

export const getTagCategories = () => registry.categories;

export const getSpellingIds = () => registry.idsBySpelling;

export const categoryLabel = (category: TagCategory, locale: string) => {
  const found = registry.categoriesById.get(category);
  if (!found) return category;
  return locale === 'ja' ? found.labelJa : found.labelEn;
};

export const isDefaultTagId = (tag: string) => registry.byId.has(tag);

export const resolveTag = (input: string) =>
  registry.idsBySpelling.get(fold(input)) ?? input.trim();

export type TagSpellings = Record<string, { text: string; locale: string }>;

export const isTypedSpelling = (text: string, locale: string) => {
  const id = resolveTag(text);
  return (
    isDefaultTagId(id) &&
    text.trim().length <= 20 &&
    fold(text) !== fold(tagLabel(id, locale))
  );
};

export const keptSpellings = (tags: string[], spellings: TagSpellings) =>
  Object.fromEntries(
    Object.entries(spellings).filter(
      ([id, { text, locale }]) =>
        tags.includes(id) &&
        resolveTag(text) === id &&
        isTypedSpelling(text, locale),
    ),
  );

export const normalizeTags = (tags: string[]) => {
  const seen = new Set<string>();
  return tags.map(resolveTag).filter((tag) => {
    const key = tag.toLowerCase();
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

export const tagLabel = (
  tag: string,
  locale: string,
  spellings?: TagSpellings,
) => {
  if (spellings?.[tag]?.locale === locale) return spellings[tag].text;
  const found = registry.byId.get(tag);
  if (!found) return tag;
  return locale === 'ja' ? found.labelJa : found.labelEn;
};

export const tagSortKey = (tag: string, locale: string) => {
  const found = registry.byId.get(tag);
  if (!found) return tag;
  return locale === 'ja' ? found.readingJa : found.labelEn;
};

export const tagCategory = (tag: string) => registry.byId.get(tag)?.category;

export const tagSearchText = (tag: string) => {
  const found = registry.byId.get(tag);
  return found ? spellingsOf(found).join(' ') : tag;
};

export const matchDefaultTags = (query: string) => {
  const needle = fold(query);
  const rank = (spellings: string[]) => {
    if (spellings.includes(needle)) return 0;
    return spellings.some((spelling) => spelling.startsWith(needle)) ? 1 : 2;
  };
  return registry.foldedSpellings
    .filter(([, spellings]) =>
      spellings.some((spelling) => spelling.includes(needle)),
    )
    .map(([tag, spellings]) => ({ tag, rank: rank(spellings) }))
    .sort((a, b) => a.rank - b.rank)
    .map(({ tag }) => tag);
};
