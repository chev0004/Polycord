import {
  getTagCategories,
  type TagCategory,
  tagCategory,
  tagSortKey,
} from '@/lib/defaultTags';

export const groupByCategory = <T extends { tag: string }>(
  tags: T[],
  locale: string,
) => {
  const collator = new Intl.Collator(locale);
  const sorted = [...tags].sort((a, b) =>
    collator.compare(tagSortKey(a.tag, locale), tagSortKey(b.tag, locale)),
  );
  const categories: (TagCategory | undefined)[] = [
    ...getTagCategories().map(({ id }) => id),
    undefined,
  ];
  return categories
    .map((category) => ({
      key: category ?? 'added',
      category,
      tags: sorted.filter(({ tag }) => tagCategory(tag) === category),
    }))
    .filter(({ tags: group }) => group.length > 0);
};
