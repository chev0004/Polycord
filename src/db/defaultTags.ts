import 'server-only';

import { asc } from 'drizzle-orm';
import { type DefaultTagData, setDefaultTags } from '@/lib/defaultTags';
import { db } from './client';
import { defaultTagAliases, defaultTags, tagCategories } from './schema';

const CACHE_MS = 30_000;

let loadedAt = 0;
let pending: Promise<void> | undefined;

export const readDefaultTags = async (
  client: Pick<typeof db, 'select'> = db,
): Promise<DefaultTagData> => {
  const categories = await client
    .select()
    .from(tagCategories)
    .orderBy(asc(tagCategories.position));
  const tags = await client
    .select()
    .from(defaultTags)
    .orderBy(asc(defaultTags.id));
  const aliases = await client
    .select()
    .from(defaultTagAliases)
    .orderBy(asc(defaultTagAliases.alias));
  return {
    categories: categories.map(({ id, labelEn, labelJa }) => ({
      id,
      labelEn,
      labelJa,
    })),
    tags: tags.map(({ categoryId, ...tag }) => ({
      ...tag,
      category: categoryId,
      aliases: aliases
        .filter(({ tagId }) => tagId === tag.id)
        .map(({ alias }) => alias),
    })),
  };
};

export const loadDefaultTags = async () => {
  if (Date.now() - loadedAt < CACHE_MS) return;
  pending ??= readDefaultTags()
    .then((data) => {
      setDefaultTags(data);
      loadedAt = Date.now();
    })
    .finally(() => {
      pending = undefined;
    });
  await pending;
};

export const refreshDefaultTags = () => {
  loadedAt = 0;
  return loadDefaultTags();
};
