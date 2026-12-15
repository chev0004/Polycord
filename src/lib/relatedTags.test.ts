import { describe, expect, test } from 'bun:test';
import { MIN_SHARED_PROFILES, rankRelatedTags } from './relatedTags';

const candidate = (tag: string, shared: number, total: number) => ({
  tag,
  shared,
  total,
});

describe('rankRelatedTags', () => {
  test('never returns the seed tags themselves', () => {
    expect(
      rankRelatedTags(
        ['valorant', 'Anime'],
        10,
        [
          candidate('valorant', 10, 10),
          candidate('anime', 6, 6),
          candidate('fps', 5, 8),
        ],
        1,
      ),
    ).toEqual(['fps']);
  });

  test('hides tags shared by fewer profiles than the minimum', () => {
    const tags = [
      candidate('fps', MIN_SHARED_PROFILES, 5),
      candidate('rare', MIN_SHARED_PROFILES - 1, 2),
    ];
    expect(rankRelatedTags(['valorant'], 10, tags)).toEqual(['fps']);
    expect(rankRelatedTags(['valorant'], 10, tags, 1)).toEqual(['fps', 'rare']);
  });

  test('ranks by overlap relative to size, so huge tags do not dominate', () => {
    expect(
      rankRelatedTags(
        ['valorant'],
        10,
        [
          candidate('gaming', 8, 400),
          candidate('fps', 6, 9),
          candidate('esports', 5, 5),
        ],
        1,
      ),
    ).toEqual(['esports', 'fps', 'gaming']);
  });

  test('breaks ties by shared count, then alphabetically', () => {
    expect(
      rankRelatedTags(
        ['valorant'],
        10,
        [
          candidate('b', 3, 3),
          candidate('a', 3, 3),
          candidate('c', 6, 6),
          candidate('d', 4, 4),
        ],
        1,
      ),
    ).toEqual(['c', 'd', 'a', 'b']);
  });

  test('caps the number of suggestions', () => {
    const many = Array.from({ length: 20 }, (_, index) =>
      candidate(`tag-${index}`, 5, 5),
    );
    expect(rankRelatedTags(['valorant'], 10, many)).toHaveLength(8);
    expect(rankRelatedTags(['valorant'], 10, many, 1, 3)).toHaveLength(3);
  });

  test('returns nothing without candidates', () => {
    expect(rankRelatedTags(['valorant'], 0, [])).toEqual([]);
  });
});
