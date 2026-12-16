import 'server-only';

import { asc } from 'drizzle-orm';
import { type DefaultTagData, setDefaultTags } from '@/lib/defaultTags';
import { db } from './client';
import { defaultTagAliases, defaultTags, tagCategories } from './schema';

const CACHE_MS = 30_000;

let loadedAt = 0;
let pending: Promise<void> | undefined;

export const readDefaultTags = async (): Promise<DefaultTagData> => {
  const [categories, tags, aliases] = await Promise.all([
    db.select().from(tagCategories).orderBy(asc(tagCategories.position)),
    db.select().from(defaultTags).orderBy(asc(defaultTags.id)),
    db.select().from(defaultTagAliases).orderBy(asc(defaultTagAliases.alias)),
  ]);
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
