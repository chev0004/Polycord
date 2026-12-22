import { z } from 'zod';
import { fold } from './defaultTags';

const slug = z
  .string()
  .max(40)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/);
const label = z.string().trim().min(1).max(60);
const tag = z.string().min(1).max(60);
const tags = z.array(tag).min(1);
const reading = z
  .string()
  .trim()
  .regex(/^[ぁ-ゖー・]+$/)
  .max(120);

export const curationSchema = z.object({
  snapshotId: z.uuid(),
  categories: z
    .array(z.object({ id: slug, labelEn: label, labelJa: label }))
    .default([]),
  renames: z
    .array(
      z
        .object({
          id: slug,
          labelEn: label.optional(),
          labelJa: label.optional(),
          readingJa: reading.optional(),
        })
        .refine(
          ({ labelEn, labelJa, readingJa }) => labelEn ?? labelJa ?? readingJa,
        ),
    )
    .default([]),
  groups: z.array(
    z.discriminatedUnion('kind', [
      z.object({
        kind: z.literal('default'),
        id: slug,
        category: slug,
        labelEn: label,
        labelJa: label,
        readingJa: reading,
        tags: tags,
      }),
      z.object({ kind: z.literal('alias'), default: slug, tags }),
      z.object({ kind: z.literal('merge'), into: tag, tags }),
      z.object({ kind: z.literal('keep'), tags }),
    ]),
  ),
});

export type Curation = z.infer<typeof curationSchema>;

export type CurationError =
  | { code: 'missing' | 'unknown' | 'duplicate' | 'spelling'; tag: string }
  | {
      code: 'category' | 'defaultExists' | 'defaultMissing' | 'categoryExists';
      id: string;
    }
  | { code: 'mergeTarget'; tag: string };

type Known = {
  categoryIds: ReadonlySet<string>;
  defaultIds: ReadonlySet<string>;
  spellings: ReadonlyMap<string, string>;
  currentTags: readonly string[];
};

export const validateCuration = (
  snapshot: readonly string[],
  curation: Curation,
  known: Known,
) => {
  const errors: CurationError[] = [];
  const inSnapshot = new Set(snapshot);
  const placed = new Set<string>();

  for (const { tags: group } of curation.groups)
    for (const name of group) {
      if (!inSnapshot.has(name)) errors.push({ code: 'unknown', tag: name });
      else if (placed.has(name)) errors.push({ code: 'duplicate', tag: name });
      placed.add(name);
    }
  for (const name of snapshot)
    if (!placed.has(name)) errors.push({ code: 'missing', tag: name });

  const categoryIds = new Set(known.categoryIds);
  for (const { id } of curation.categories) {
    if (categoryIds.has(id)) errors.push({ code: 'categoryExists', id });
    categoryIds.add(id);
  }

  const owners = new Map(known.spellings);
  const unplaced = new Set(
    known.currentTags
      .filter((name) => !inSnapshot.has(name))
      .map(fold)
      .filter((key) => !known.spellings.has(key)),
  );
  const claim = (spelling: string, owner: string) => {
    const key = fold(spelling);
    const current = owners.get(key);
    if ((current !== undefined && current !== owner) || unplaced.has(key))
      errors.push({ code: 'spelling', tag: spelling });
    owners.set(key, owner);
  };
  const newIds = new Set<string>();

  for (const { id, labelEn, labelJa } of curation.renames) {
    if (!known.defaultIds.has(id)) errors.push({ code: 'defaultMissing', id });
    for (const spelling of [labelEn, labelJa])
      if (spelling) claim(spelling, id);
  }

  for (const group of curation.groups) {
    if (group.kind === 'merge' && !group.tags.includes(group.into))
      errors.push({ code: 'mergeTarget', tag: group.into });
    if (group.kind === 'alias') {
      if (!known.defaultIds.has(group.default))
        errors.push({ code: 'defaultMissing', id: group.default });
      for (const name of group.tags) claim(name, group.default);
    }
    if (group.kind === 'default') {
      if (known.defaultIds.has(group.id) || newIds.has(group.id))
        errors.push({ code: 'defaultExists', id: group.id });
      newIds.add(group.id);
      if (!categoryIds.has(group.category))
        errors.push({ code: 'category', id: group.category });
      for (const spelling of [
        group.id,
        group.labelEn,
        group.labelJa,
        ...group.tags,
      ])
        claim(spelling, group.id);
    }
  }
  for (const group of curation.groups)
    if (group.kind === 'merge' && owners.has(fold(group.into)))
      errors.push({ code: 'mergeTarget', tag: group.into });
  return errors;
};

export const curationMapping = (curation: Curation) => {
  const mapping = new Map<string, string>();
  for (const group of curation.groups) {
    const target =
      group.kind === 'default'
        ? group.id
        : group.kind === 'alias'
          ? group.default
          : group.kind === 'merge'
            ? group.into
            : null;
    if (target)
      for (const name of group.tags)
        if (name !== target) mapping.set(name, target);
  }
  return mapping;
};

export const curationAliases = (curation: Curation) =>
  curation.groups.flatMap((group) =>
    group.kind === 'default' || group.kind === 'alias'
      ? group.tags.map((name) => ({
          alias: fold(name),
          tagId: group.kind === 'default' ? group.id : group.default,
        }))
      : [],
  );

export type Declined = {
  groups: ReadonlySet<number>;
  tags: ReadonlySet<string>;
  renames: ReadonlySet<string>;
};

export const noneDeclined: Declined = {
  groups: new Set(),
  tags: new Set(),
  renames: new Set(),
};

export const withoutDeclined = (
  curation: Curation,
  declined: Declined,
): Curation => {
  const kept = curation.groups.flatMap((group) =>
    group.kind === 'keep' ? group.tags : [],
  );
  const groups: Curation['groups'] = [];
  curation.groups.forEach((group, index) => {
    if (group.kind === 'keep') return;
    if (declined.groups.has(index)) {
      kept.push(...group.tags);
      return;
    }
    kept.push(...group.tags.filter((name) => declined.tags.has(name)));
    const tags = group.tags.filter((name) => !declined.tags.has(name));
    if (tags.length) groups.push({ ...group, tags });
  });
  if (kept.length) groups.push({ kind: 'keep', tags: kept });
  const used = new Set(
    groups.flatMap((group) =>
      group.kind === 'default' ? [group.category] : [],
    ),
  );
  return {
    ...curation,
    renames: curation.renames.filter(({ id }) => !declined.renames.has(id)),
    categories: curation.categories.filter(({ id }) => used.has(id)),
    groups,
  };
};
