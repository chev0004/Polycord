import { describe, expect, test } from 'bun:test';
import { groupByCategory } from './tagCategories';

const entries = (tags: string[]) => tags.map((tag) => ({ tag }));

describe('groupByCategory', () => {
  const groups = groupByCategory(
    entries(['Netflix', 'minecraft', 'cats', 'valorant', 'study-buddy', 'ABC']),
    'en',
  );

  test('lists categories in their fixed order and drops empty ones', () => {
    expect(groups.map(({ key }) => key)).toEqual([
      'language-learning',
      'gaming',
      'lifestyle',
      'added',
    ]);
  });

  test('puts user-added tags only in the last group', () => {
    expect(groups.at(-1)?.category).toBeUndefined();
    expect(groups.at(-1)?.tags.map(({ tag }) => tag)).toEqual([
      'ABC',
      'Netflix',
    ]);
    for (const group of groups.slice(0, -1))
      expect(group.category).toBeDefined();
  });

  test('sorts default tags by their English label', () => {
    expect(
      groupByCategory(entries(['valorant', 'minecraft']), 'en')[0].tags.map(
        ({ tag }) => tag,
      ),
    ).toEqual(['minecraft', 'valorant']);
  });

  test('sorts Japanese defaults by reading', () => {
    expect(
      groupByCategory(entries(['minecraft', 'splatoon']), 'ja')[0].tags.map(
        ({ tag }) => tag,
      ),
    ).toEqual(['splatoon', 'minecraft']);
    expect(
      groupByCategory(entries(['splatoon', 'apex-legends']), 'ja')[0].tags.map(
        ({ tag }) => tag,
      ),
    ).toEqual(['apex-legends', 'splatoon']);
  });

  test('returns nothing for an empty list', () => {
    expect(groupByCategory([], 'en')).toEqual([]);
  });
});
