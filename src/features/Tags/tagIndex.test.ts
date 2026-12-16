import { describe, expect, test } from 'bun:test';
import { groupTags, tagBucket, tagIndex } from './tagIndex';

describe('tagBucket', () => {
  test('puts Latin tags under their letter in every locale', () => {
    expect(tagBucket('Valorant', 'en')).toBe('V');
    expect(tagBucket('valorant', 'ja')).toBe('V');
    expect(tagBucket('Ａnime', 'en')).toBe('A');
  });

  test('ignores accents on Latin tags', () => {
    expect(tagBucket('Éclair', 'en')).toBe('E');
    expect(tagBucket('Ñandú', 'en')).toBe('N');
  });

  test('sends non-Latin tags to the hash bucket in English', () => {
    expect(tagBucket('ゲーム', 'en')).toBe('#');
    expect(tagBucket('写真', 'en')).toBe('#');
    expect(tagBucket('2048', 'en')).toBe('#');
  });

  test('sends non-Latin tags to the other bucket in Japanese', () => {
    expect(tagBucket('ゲーム', 'ja')).toBe('他');
    expect(tagBucket('写真', 'ja')).toBe('他');
    expect(tagBucket('🎮', 'ja')).toBe('他');
  });
});

describe('tagIndex', () => {
  test('lists A to Z and hash in English', () => {
    const index = tagIndex('en');
    expect(index).toHaveLength(27);
    expect(index[0]).toBe('A');
    expect(index.at(-1)).toBe('#');
  });

  test('lists A to Z then other in Japanese', () => {
    const index = tagIndex('ja');
    expect(index).toHaveLength(27);
    expect(index[0]).toBe('A');
    expect(index.at(-1)).toBe('他');
  });
});

describe('groupTags', () => {
  const tags = ['Zelda', 'anime', 'Art', '写真', 'Valorant'].map((tag) => ({
    tag,
  }));

  test('returns only non-empty groups in index order', () => {
    expect(groupTags(tags, 'en').map(({ key }) => key)).toEqual([
      'A',
      'V',
      'Z',
      '#',
    ]);
  });

  test('sorts tags inside a group', () => {
    expect(groupTags(tags, 'en')[0].tags.map(({ tag }) => tag)).toEqual([
      'anime',
      'Art',
    ]);
  });

  test('groups by a custom label', () => {
    const labels: Record<string, string> = {
      splatoon: 'Splatoon',
      'league-of-legends': 'LoL',
      anime: 'アニメ',
    };
    const groups = groupTags(
      Object.keys(labels).map((tag) => ({ tag })),
      'ja',
      (tag) => labels[tag],
    );
    expect(groups.map(({ key }) => key)).toEqual(['L', 'S', '他']);
  });
});
