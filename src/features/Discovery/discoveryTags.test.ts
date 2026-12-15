import { describe, expect, test } from 'bun:test';
import { DEFAULT_SORT } from './discoverySort';
import {
  applyTagFilter,
  rankByTagMatches,
  withSelectedTags,
} from './discoveryTags';
import type { DiscoveryProfile } from './ProfileCard';

const tag = (name: string, count: number) => ({ tag: name, count });
const popular = [tag('a', 9), tag('b', 8), tag('c', 7), tag('d', 6)];

describe('withSelectedTags', () => {
  test('replaces the least popular unselected tag and keeps the size', () => {
    expect(withSelectedTags(popular, ['x'], [tag('x', 2)], 4)).toEqual([
      tag('a', 9),
      tag('b', 8),
      tag('c', 7),
      tag('x', 2),
    ]);
  });

  test('never drops a selected tag to make room', () => {
    expect(withSelectedTags(popular, ['d', 'x'], [tag('x', 2)], 4)).toEqual([
      tag('a', 9),
      tag('b', 8),
      tag('d', 6),
      tag('x', 2),
    ]);
  });

  test('keeps several selected tags outside the popular set', () => {
    const result = withSelectedTags(
      popular,
      ['x', 'y'],
      [tag('y', 1), tag('x', 2)],
      4,
    );
    expect(result.map((entry) => entry.tag)).toEqual(['a', 'b', 'x', 'y']);
  });

  test('uses free slots before replacing anything', () => {
    expect(withSelectedTags(popular, ['x'], [tag('x', 2)], 5)).toHaveLength(5);
    expect(withSelectedTags(popular, ['x'], [tag('x', 2)], 5)).toContainEqual(
      tag('d', 6),
    );
  });

  test('leaves the list alone when nothing is missing', () => {
    expect(withSelectedTags(popular, ['a'], [], 4)).toEqual(popular);
  });
});

const profile = (id: string, tags: string[]) =>
  ({ id, tags }) as unknown as DiscoveryProfile;
const people = [
  profile('a', ['x']),
  profile('b', ['x', 'y']),
  profile('c', ['x', 'y', 'z']),
  profile('d', ['q']),
];
const ids = (list: DiscoveryProfile[]) => list.map(({ id }) => id);

describe('applyTagFilter', () => {
  test('any keeps profiles with at least one selected tag', () => {
    expect(ids(applyTagFilter(people, ['y', 'z'], false))).toEqual(['b', 'c']);
  });

  test('all keeps only profiles with every selected tag', () => {
    expect(ids(applyTagFilter(people, ['x', 'y'], true))).toEqual(['b', 'c']);
  });

  test('returns every profile when nothing is selected', () => {
    expect(applyTagFilter(people, [], false)).toBe(people);
  });
});

describe('rankByTagMatches', () => {
  test('puts profiles with more matching tags first and keeps ties in order', () => {
    const ordered = [profile('e', ['x']), ...people];
    expect(
      ids(rankByTagMatches(ordered, ['x', 'y', 'z'], false, DEFAULT_SORT)),
    ).toEqual(['c', 'b', 'e', 'a', 'd']);
  });

  test('leaves the order alone for a single tag or in all mode', () => {
    expect(rankByTagMatches(people, ['x'], false, DEFAULT_SORT)).toBe(people);
    expect(rankByTagMatches(people, ['x', 'y'], true, DEFAULT_SORT)).toBe(
      people,
    );
  });

  test('preserves boosts and their order only with the default sort', () => {
    const ordered = [
      { ...profile('boosted-one', ['x']), boosted: true },
      { ...profile('boosted-two', ['x', 'y']), boosted: true },
      people[2],
    ];
    const tags = ['x', 'y', 'z'];
    expect(ids(rankByTagMatches(ordered, tags, false, DEFAULT_SORT))).toEqual([
      'boosted-one',
      'boosted-two',
      'c',
    ]);
    expect(ids(rankByTagMatches(ordered, tags, false, 'name-asc'))).toEqual([
      'c',
      'boosted-two',
      'boosted-one',
    ]);
  });
});
