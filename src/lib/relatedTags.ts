export const MIN_SHARED_PROFILES = 3;
export const RELATED_TAG_LIMIT = 8;

export type RelatedCandidate = { tag: string; shared: number; total: number };

export const rankRelatedTags = (
  seeds: string[],
  seedProfiles: number,
  candidates: RelatedCandidate[],
  minShared = MIN_SHARED_PROFILES,
  limit = RELATED_TAG_LIMIT,
) => {
  const skipped = new Set(seeds.map((seed) => seed.toLowerCase()));
  return candidates
    .filter(
      ({ tag, shared }) =>
        shared >= minShared && !skipped.has(tag.toLowerCase()),
    )
    .map(({ tag, shared, total }) => ({
      tag,
      shared,
      score: shared / (seedProfiles + total - shared),
    }))
    .sort(
      (a, b) =>
        b.score - a.score || b.shared - a.shared || a.tag.localeCompare(b.tag),
    )
    .slice(0, limit)
    .map(({ tag }) => tag);
};
