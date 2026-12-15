import { isDefaultTagId, normalizeTags, resolveTag } from './defaultTags';

export type ProfileTags = { id: string; tags: string[] };

export const planTagConversion = (rows: ProfileTags[]) => {
  const updates: (ProfileTags & { previous: string[] })[] = [];
  const spellings = new Map<string, number>();
  let removed = 0;

  for (const { id, tags } of rows) {
    const next = normalizeTags(tags);
    if (
      next.length === tags.length &&
      next.every((tag, index) => tag === tags[index])
    )
      continue;
    updates.push({ id, tags: next, previous: tags });
    removed += tags.length - next.length;
    for (const tag of new Set(tags)) {
      const resolved = resolveTag(tag);
      if (resolved === tag || !isDefaultTagId(resolved)) continue;
      const mapping = `${tag} -> ${resolved}`;
      spellings.set(mapping, (spellings.get(mapping) ?? 0) + 1);
    }
  }

  return {
    scanned: rows.length,
    updates,
    removed,
    conversions: [...spellings]
      .map(([mapping, profiles]) => ({ mapping, profiles }))
      .sort(
        (a, b) => b.profiles - a.profiles || a.mapping.localeCompare(b.mapping),
      ),
  };
};
