import { describe, expect, test } from 'bun:test';
import {
  getDefaultTags,
  getTagCategories,
  keptSpellings,
  matchDefaultTags,
  normalizeTags,
  resolveTag,
  tagCategory,
  tagLabel,
  tagSearchText,
  tagSortKey,
} from './defaultTags';

const fold = (text: string) => text.normalize('NFKC').toLowerCase().trim();

describe('default tag data', () => {
  test('uses unique kebab-case ids', () => {
    const ids = getDefaultTags().map(({ id }) => id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });

  test('puts every tag in a known category', () => {
    for (const { category } of getDefaultTags())
      expect(getTagCategories().map(({ id }) => id)).toContain(category);
  });

  test('gives every tag a hiragana reading', () => {
    for (const { readingJa } of getDefaultTags())
      expect(readingJa).toMatch(/^[ぁ-ゖー・]+$/);
  });

  test('never shares a spelling between two tags', () => {
    const owners = new Map<string, string>();
    for (const { id, labelEn, labelJa, aliases } of getDefaultTags()) {
      for (const spelling of [id, labelEn, labelJa, ...aliases]) {
        const owner = owners.get(fold(spelling));
        expect(owner === undefined || owner === id).toBe(true);
        owners.set(fold(spelling), id);
      }
    }
  });

  test('resolves every id to itself', () => {
    for (const { id } of getDefaultTags()) expect(resolveTag(id)).toBe(id);
  });
});

describe('resolveTag', () => {
  test('maps every spelling of a default to its id', () => {
    expect(resolveTag('VALO')).toBe('valorant');
    expect(resolveTag('ヴァロ')).toBe('valorant');
    expect(resolveTag('VALORANT')).toBe('valorant');
    expect(resolveTag('Study buddy')).toBe('study-buddy');
    expect(resolveTag('勉強仲間')).toBe('study-buddy');
  });

  test('ignores case, padding and full-width letters', () => {
    expect(resolveTag('  valo ')).toBe('valorant');
    expect(resolveTag('ＦＰＳ')).toBe('fps');
  });

  test('keeps hiragana and katakana spellings separate', () => {
    expect(resolveTag('ねこ')).toBe('cats');
    expect(resolveTag('ネコ')).toBe('cats');
    expect(resolveTag('ぱんだ')).toBe('ぱんだ');
  });

  test('leaves user-added tags untouched apart from trimming', () => {
    expect(resolveTag(' Netflix ')).toBe('Netflix');
    expect(resolveTag('movies/anime')).toBe('movies/anime');
  });
});

describe('normalizeTags', () => {
  test('collapses spellings of one default into a single id', () => {
    expect(normalizeTags(['VALO', 'Netflix', 'VALORANT', 'valo'])).toEqual([
      'valorant',
      'Netflix',
    ]);
  });

  test('drops user-added duplicates that differ only by case', () => {
    expect(normalizeTags(['Comedy', 'comedy'])).toEqual(['Comedy']);
  });
});

describe('labels', () => {
  test('shows defaults in the viewer locale', () => {
    expect(tagLabel('casual-chat', 'en')).toBe('Chat');
    expect(tagLabel('casual-chat', 'ja')).toBe('雑談');
  });

  test('shows user-added tags as typed', () => {
    expect(tagLabel('Netflix', 'ja')).toBe('Netflix');
  });

  test('sorts Japanese defaults by reading and English by label', () => {
    expect(tagSortKey('league-of-legends', 'ja')).toBe('ろる');
    expect(tagSortKey('league-of-legends', 'en')).toBe('League of Legends');
    expect(tagSortKey('Netflix', 'ja')).toBe('Netflix');
  });

  test('reports a category for defaults only', () => {
    expect(tagCategory('minecraft')).toBe('gaming');
    expect(tagCategory('Minecraft')).toBeUndefined();
    expect(tagCategory('Netflix')).toBeUndefined();
  });
});

describe('search', () => {
  test('finds a default by any of its spellings', () => {
    expect(matchDefaultTags('valo').map(({ id }) => id)).toContain('valorant');
    expect(matchDefaultTags('ヴァロ').map(({ id }) => id)).toContain(
      'valorant',
    );
    expect(matchDefaultTags('zzzz-nothing')).toEqual([]);
  });

  test('lists exact spellings before partial ones', () => {
    const ids = matchDefaultTags('chat').map(({ id }) => id);
    expect(ids[0]).toBe('casual-chat');
    expect(ids).toContain('voice-chat');
    expect(matchDefaultTags('cat')[0].id).toBe('cats');
  });

  test('exposes every spelling as search text', () => {
    expect(tagSearchText('valorant')).toContain('ヴァロ');
    expect(tagSearchText('Netflix')).toBe('Netflix');
  });
});

describe('chosen spellings', () => {
  const spellings = { minecraft: { text: 'マインクラフト', locale: 'ja' } };

  test('show only to viewers in the language they were picked in', () => {
    expect(tagLabel('minecraft', 'ja', spellings)).toBe('マインクラフト');
    expect(tagLabel('minecraft', 'en', spellings)).toBe('Minecraft');
  });

  test('are kept only for selected tags and real spellings', () => {
    expect(keptSpellings(['minecraft'], spellings)).toEqual(spellings);
    expect(keptSpellings(['valorant'], spellings)).toEqual({});
    expect(
      keptSpellings(['minecraft'], {
        minecraft: { text: 'anything', locale: 'ja' },
      }),
    ).toEqual({});
    expect(
      keptSpellings(['minecraft'], {
        minecraft: { text: 'Minecraft', locale: 'en' },
      }),
    ).toEqual({});
  });
});
