import 'server-only';

import { eq, max, sql } from 'drizzle-orm';
import {
  fold,
  getDefaultTags,
  getTagCategories,
  isDefaultTagId,
  resolveTag,
  spellingIds,
} from '@/lib/defaultTags';
import {
  type Curation,
  curationAliases,
  curationMapping,
  validateCuration,
} from '@/lib/tagCuration';
import { db } from './client';
import {
  loadDefaultTags,
  readDefaultTags,
  refreshDefaultTags,
} from './defaultTags';
import { invalidateDiscoveryTags } from './discovery';
import { publiclyVisible } from './profiles';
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
      join users on users.id = profiles.user_id
      cross join lateral unnest(tags) tag where ${publiclyVisible()}
      group by tag order by profiles desc, tag`,
  );
  const added = rows.filter(({ tag }) => !isDefaultTagId(resolveTag(tag)));
  const names = added.map(({ tag }) => tag);
  const { rows: pairs } = await db.execute<Pair>(
    sql`with exported as (
        select profiles.id, tag from profiles
        join users on users.id = profiles.user_id
        cross join lateral unnest(tags) tag
        where ${publiclyVisible()} and tag = any(array(select jsonb_array_elements_text(${JSON.stringify(names)}::jsonb)))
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

type Client = Pick<typeof db, 'select' | 'execute'>;

const checkCuration = async (curation: Curation, client: Client = db) => {
  const [snapshot] = await client
    .select({ tags: tagSnapshots.tags })
    .from(tagSnapshots)
    .where(eq(tagSnapshots.id, curation.snapshotId));
  if (!snapshot) return null;
  const data = await readDefaultTags(client);
  const { rows } = await client.execute<{ tag: string }>(
    sql`select distinct tag from profiles cross join lateral unnest(tags) tag`,
  );
  return validateCuration(snapshot.tags, curation, {
    categoryIds: new Set(data.categories.map(({ id }) => id)),
    defaultIds: new Set(data.tags.map(({ id }) => id)),
    spellings: spellingIds(data.tags),
    currentTags: rows.map(({ tag }) => tag),
  });
};

export const validateStoredCuration = (curation: Curation) =>
  checkCuration(curation);

export const saveCuration = async (curation: Curation) => {
  const mapping = Object.fromEntries(curationMapping(curation));
  const created = curation.groups.flatMap((group) =>
    group.kind === 'default' ? [group] : [],
  );
  const aliases = curationAliases(curation);

  const errors = await db.transaction(async (tx) => {
    await tx.execute(
      sql`select pg_advisory_xact_lock(hashtext('tag-curation'))`,
    );
    const found = await checkCuration(curation, tx);
    if (!found || found.length) return found;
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
    for (const { id, ...labels } of curation.renames) {
      const [old] = await tx
        .select()
        .from(defaultTags)
        .where(eq(defaultTags.id, id));
      await tx.update(defaultTags).set(labels).where(eq(defaultTags.id, id));
      await tx
        .insert(defaultTagAliases)
        .values(
          [old.labelEn, old.labelJa].map((name) => ({
            alias: fold(name),
            tagId: id,
          })),
        )
        .onConflictDoNothing();
    }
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
    return [];
  });
  if (!errors || errors.length) return errors;
  invalidateDiscoveryTags();
  await refreshDefaultTags();
  return [];
};
