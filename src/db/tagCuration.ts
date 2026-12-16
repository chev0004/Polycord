import 'server-only';

import { eq, max, sql } from 'drizzle-orm';
import {
  getDefaultTags,
  getSpellingIds,
  getTagCategories,
  isDefaultTagId,
  resolveTag,
} from '@/lib/defaultTags';
import {
  type Curation,
  curationAliases,
  curationMapping,
  validateCuration,
} from '@/lib/tagCuration';
import { db } from './client';
import { loadDefaultTags, refreshDefaultTags } from './defaultTags';
import { invalidateDiscoveryTags } from './discovery';
import {
  defaultTagAliases,
  defaultTags,
  tagCategories,
  tagSnapshots,
} from './schema';

const RELATED_PER_TAG = 5;
const MIN_SHARED = 2;

type Counted = { tag: string; profiles: number };
type Pair = { tag: string; other: string; shared: number };

export const exportTags = async () => {
  await loadDefaultTags();
  const { rows } = await db.execute<Counted>(
    sql`select tag, count(*)::int as profiles from profiles
      cross join lateral unnest(tags) tag group by tag order by profiles desc, tag`,
  );
  const added = rows.filter(({ tag }) => !isDefaultTagId(resolveTag(tag)));
  const names = added.map(({ tag }) => tag);
  const { rows: pairs } = await db.execute<Pair>(
    sql`with exported as (
        select id, tag from profiles cross join lateral unnest(tags) tag
        where tag = any(array(select jsonb_array_elements_text(${JSON.stringify(names)}::jsonb)))
      )
      select a.tag, b.tag as other, count(*)::int as shared
      from exported a join exported b on a.id = b.id and a.tag <> b.tag
      group by a.tag, b.tag having count(*) >= ${MIN_SHARED}
      order by shared desc, other`,
  );
  await db.execute(
    sql`delete from tag_snapshots where created_at < now() - interval '30 days'`,
  );
  const [{ id: snapshotId }] = await db
    .insert(tagSnapshots)
    .values({ tags: names })
    .returning({ id: tagSnapshots.id });
  return {
    snapshotId,
    categories: getTagCategories(),
    defaults: getDefaultTags().map(({ id, category, labelEn }) => ({
      id,
      category,
      labelEn,
    })),
    tags: added.map(({ tag, profiles }) => ({
      tag,
      profiles,
      related: pairs
        .filter((pair) => pair.tag === tag)
        .slice(0, RELATED_PER_TAG)
        .map(({ other, shared }) => ({ tag: other, shared })),
    })),
  };
};

const checkCuration = async (curation: Curation) => {
  await refreshDefaultTags();
  const [snapshot] = await db
    .select({ tags: tagSnapshots.tags })
    .from(tagSnapshots)
    .where(eq(tagSnapshots.id, curation.snapshotId));
  if (!snapshot) return null;
  return validateCuration(snapshot.tags, curation, {
    categoryIds: new Set(getTagCategories().map(({ id }) => id)),
    defaultIds: new Set(getDefaultTags().map(({ id }) => id)),
    spellings: getSpellingIds(),
  });
};

export const validateStoredCuration = checkCuration;

export const saveCuration = async (curation: Curation) => {
  const errors = await checkCuration(curation);
  if (!errors || errors.length) return errors;
  const mapping = Object.fromEntries(curationMapping(curation));
  const created = curation.groups.flatMap((group) =>
    group.kind === 'default' ? [group] : [],
  );
  const aliases = curationAliases(curation);

  await db.transaction(async (tx) => {
    if (curation.categories.length) {
      const [{ last }] = await tx
        .select({ last: max(tagCategories.position) })
        .from(tagCategories);
      await tx.insert(tagCategories).values(
        curation.categories.map((category, index) => ({
          ...category,
          position: (last ?? -1) + 1 + index,
        })),
      );
    }
    if (created.length)
      await tx.insert(defaultTags).values(
        created.map(({ id, category, labelEn, labelJa, readingJa }) => ({
          id,
          categoryId: category,
          labelEn,
          labelJa,
          readingJa,
        })),
      );
    if (aliases.length)
      await tx.insert(defaultTagAliases).values(aliases).onConflictDoNothing();
    if (Object.keys(mapping).length)
      await tx.execute(
        sql`update profiles set tags = array(
            select mapped from (
              select coalesce(${JSON.stringify(mapping)}::jsonb ->> tag, tag) as mapped,
                min(position) as pos from unnest(tags) with ordinality as item(tag, position)
              group by 1
            ) deduped order by pos
          )
          where tags && array(select jsonb_object_keys(${JSON.stringify(mapping)}::jsonb))`,
      );
  });
  invalidateDiscoveryTags();
  await refreshDefaultTags();
  return [];
};
