import { describe, expect, test } from 'bun:test';
import { planTagConversion } from './convertDefaultTags';

const rows = [
  { id: 'a', tags: ['VALO', 'Netflix'] },
  { id: 'b', tags: ['valorant', 'cats'] },
  { id: 'c', tags: ['VALO', 'VALORANT', 'ヴァロ', '旅行'] },
  { id: 'd', tags: ['Netflix', 'Comedy'] },
  { id: 'e', tags: [] },
];

describe('planTagConversion', () => {
  const plan = planTagConversion(rows);

  test('rewrites only profiles whose tags change', () => {
    expect(plan.scanned).toBe(5);
    expect(plan.updates.map(({ id }) => id)).toEqual(['a', 'c']);
  });

  test('replaces spellings with default ids and keeps user-added tags', () => {
    expect(plan.updates[0].tags).toEqual(['valorant', 'Netflix']);
    expect(plan.updates[1].tags).toEqual(['valorant', 'travel']);
  });

  test('keeps the previous tags so a write can detect concurrent edits', () => {
    expect(plan.updates[1].previous).toEqual(rows[2].tags);
  });

  test('counts tags freed by merging spellings of one default', () => {
    expect(plan.removed).toBe(2);
  });

  test('reports how many profiles each spelling converts', () => {
    expect(plan.conversions).toEqual([
      { mapping: 'VALO -> valorant', profiles: 2 },
      { mapping: 'VALORANT -> valorant', profiles: 1 },
      { mapping: 'ヴァロ -> valorant', profiles: 1 },
      { mapping: '旅行 -> travel', profiles: 1 },
    ]);
  });

  test('changes nothing when every tag is already converted', () => {
    const converted = planTagConversion(plan.updates);
    expect(converted.updates).toEqual([]);
    expect(converted.removed).toBe(0);
    expect(converted.conversions).toEqual([]);
  });
});
