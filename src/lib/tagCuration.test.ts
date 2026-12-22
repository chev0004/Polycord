import { describe, expect, test } from 'bun:test';
import {
  getDefaultTags,
  getSpellingIds,
  getTagCategories,
} from './defaultTags';
import {
  type Curation,
  curationAliases,
  curationMapping,
  curationSchema,
  noneDeclined,
  validateCuration,
  withoutDeclined,
} from './tagCuration';

const snapshot = ['Quiltbee', 'Quilt club', 'Zorbing', 'Chessboxing'];

const known = {
  categoryIds: new Set(getTagCategories().map(({ id }) => id)),
  defaultIds: new Set(getDefaultTags().map(({ id }) => id)),
  spellings: getSpellingIds(),
  currentTags: snapshot,
};

const base = {
  snapshotId: '00000000-0000-4000-8000-000000000000',
  categories: [],
  renames: [],
  groups: [
    {
      kind: 'default' as const,
      id: 'valorant-fans',
      category: 'gaming',
      labelEn: 'Valorant fans',
      labelJa: 'ヴァロ勢',
      readingJa: 'う゛ぁろぜい',
      tags: ['Quiltbee', 'Quilt club'],
    },
    { kind: 'alias' as const, default: 'minecraft', tags: ['Zorbing'] },
    { kind: 'keep' as const, tags: ['Chessboxing'] },
  ],
} satisfies Curation;

const withGroups = (groups: Curation['groups']): Curation => ({
  ...base,
  groups,
});

describe('validateCuration', () => {
  test('accepts a rename of an existing default', () => {
    const result = {
      ...base,
      renames: [{ id: 'minecraft', labelEn: 'Block game' }],
    };
    expect(validateCuration(snapshot, result, known)).toEqual([]);
  });

  test('rejects renaming a missing default or taking a used label', () => {
    const result = {
      ...base,
      renames: [
        { id: 'missing-default', labelEn: 'Anything' },
        { id: 'minecraft', labelEn: 'Chess' },
      ],
    };
    expect(validateCuration(snapshot, result, known)).toEqual([
      { code: 'defaultMissing', id: 'missing-default' },
      { code: 'spelling', tag: 'Chess' },
    ]);
  });

  test('accepts a result that places every tag once', () => {
    expect(validateCuration(snapshot, base, known)).toEqual([]);
  });

  test('names a tag that went missing', () => {
    const result = withGroups(base.groups.slice(0, 2));
    expect(validateCuration(snapshot, result, known)).toEqual([
      { code: 'missing', tag: 'Chessboxing' },
    ]);
  });

  test('names a tag that was changed', () => {
    const result = withGroups([
      base.groups[0],
      base.groups[1],
      { kind: 'keep', tags: ['chessboxing'] },
    ]);
    expect(validateCuration(snapshot, result, known)).toEqual([
      { code: 'unknown', tag: 'chessboxing' },
      { code: 'missing', tag: 'Chessboxing' },
    ]);
  });

  test('names a tag placed twice', () => {
    const result = withGroups([
      ...base.groups,
      { kind: 'keep', tags: ['Quiltbee'] },
    ]);
    expect(validateCuration(snapshot, result, known)).toEqual([
      { code: 'duplicate', tag: 'Quiltbee' },
    ]);
  });

  test('lists every error at once', () => {
    const result = withGroups([
      { kind: 'keep', tags: ['Zorbing', 'Nope'] },
      { kind: 'alias', default: 'missing-default', tags: ['Chessboxing'] },
    ]);
    const codes = validateCuration(snapshot, result, known).map(
      ({ code }) => code,
    );
    expect(codes).toEqual(['unknown', 'missing', 'missing', 'defaultMissing']);
  });

  test('leaves tags created after the export alone', () => {
    const later = ['Quiltbee', 'Quilt club', 'Zorbing', 'Chessboxing'];
    expect(validateCuration(later, base, known)).toEqual([]);
    expect(curationMapping(base).has('Brand new tag')).toBe(false);
  });

  test('rejects a default that reuses an id or an unknown category', () => {
    const result = withGroups([
      { ...base.groups[0], id: 'minecraft', category: 'nowhere' } as never,
      base.groups[1],
      base.groups[2],
    ]);
    const codes = validateCuration(snapshot, result, known).map(
      ({ code }) => code,
    );
    expect(codes).toContain('defaultExists');
    expect(codes).toContain('category');
  });

  test('accepts a category created in the same result', () => {
    const result: Curation = {
      ...base,
      categories: [{ id: 'puzzles', labelEn: 'Puzzles', labelJa: 'パズル' }],
      groups: [
        { ...base.groups[0], category: 'puzzles' } as never,
        base.groups[1],
        base.groups[2],
      ],
    };
    expect(validateCuration(snapshot, result, known)).toEqual([]);
  });

  test('rejects a spelling owned by another default', () => {
    const result = withGroups([
      { kind: 'alias', default: 'minecraft', tags: ['valo '] },
    ]);
    expect(validateCuration(['valo '], result, known)).toEqual([
      { code: 'spelling', tag: 'valo ' },
    ]);
  });

  test('requires a merge target inside its own group', () => {
    const result = withGroups([
      { kind: 'merge', into: 'Elsewhere', tags: ['Quiltbee', 'Quilt club'] },
      base.groups[1],
      base.groups[2],
    ]);
    expect(validateCuration(snapshot, result, known)).toEqual([
      { code: 'mergeTarget', tag: 'Elsewhere' },
    ]);
  });
});

describe('curationMapping', () => {
  test('maps defaults, aliases and merges to their target', () => {
    const result = withGroups([
      base.groups[0],
      base.groups[1],
      {
        kind: 'merge',
        into: 'Chessboxing',
        tags: ['Chessboxing', 'chessboxing2'],
      },
    ]);
    expect([...curationMapping(result)]).toEqual([
      ['Quiltbee', 'valorant-fans'],
      ['Quilt club', 'valorant-fans'],
      ['Zorbing', 'minecraft'],
      ['chessboxing2', 'Chessboxing'],
    ]);
  });

  test('stores aliases folded under their default', () => {
    expect(curationAliases(base)).toEqual([
      { alias: 'quiltbee', tagId: 'valorant-fans' },
      { alias: 'quilt club', tagId: 'valorant-fans' },
      { alias: 'zorbing', tagId: 'minecraft' },
    ]);
  });
});

describe('curationSchema', () => {
  test('rejects an empty group and a malformed id', () => {
    expect(
      curationSchema.safeParse({
        ...base,
        groups: [{ kind: 'keep', tags: [] }],
      }).success,
    ).toBe(false);
    expect(
      curationSchema.safeParse({
        ...base,
        groups: [{ ...base.groups[0], id: 'Bad Id' }],
      }).success,
    ).toBe(false);
  });
});

describe('validateCuration against changes after export', () => {
  test('rejects a new default that claims a tag added after export', () => {
    const result = validateCuration(snapshot, base, {
      ...known,
      currentTags: [...snapshot, 'Valorant Fans'],
    });
    expect(result).toContainEqual({ code: 'spelling', tag: 'Valorant fans' });
  });

  test('rejects a merge into a tag another save promoted', () => {
    const result = validateCuration(
      snapshot,
      withGroups([
        { kind: 'merge', into: 'Quiltbee', tags: ['Quiltbee', 'Quilt club'] },
        { kind: 'keep', tags: ['Zorbing', 'Chessboxing'] },
      ]),
      { ...known, spellings: new Map([...known.spellings, ['quiltbee', 'x']]) },
    );
    expect(result).toContainEqual({ code: 'mergeTarget', tag: 'Quiltbee' });
  });
});

describe('withoutDeclined', () => {
  test('returns the same groups when nothing is declined', () => {
    expect(withoutDeclined(base, noneDeclined)).toEqual(base);
  });

  test('moves a declined group into the keep group', () => {
    const result = withoutDeclined(base, {
      groups: new Set([1]),
      tags: new Set(),
      renames: new Set<string>(),
    });
    expect(result.groups).toEqual([
      base.groups[0],
      { kind: 'keep', tags: ['Chessboxing', 'Zorbing'] },
    ]);
  });

  test('moves a declined spelling out of its group', () => {
    const result = withoutDeclined(base, {
      groups: new Set(),
      tags: new Set(['Quilt club']),
      renames: new Set<string>(),
    });
    expect(result.groups[0]).toMatchObject({ tags: ['Quiltbee'] });
    expect(result.groups.at(-1)).toEqual({
      kind: 'keep',
      tags: ['Chessboxing', 'Quilt club'],
    });
  });

  test('drops a group left with no spellings', () => {
    const result = withoutDeclined(base, {
      groups: new Set(),
      tags: new Set(['Zorbing']),
      renames: new Set<string>(),
    });
    expect(result.groups.map(({ kind }) => kind)).toEqual(['default', 'keep']);
  });

  test('drops a new category no default uses any more', () => {
    const withCategory = {
      ...base,
      categories: [
        { id: 'wellness', labelEn: 'Wellness', labelJa: 'ウェルネス' },
      ],
      groups: [
        { ...base.groups[0], category: 'wellness' },
        ...base.groups.slice(1),
      ],
    } as Curation;
    const result = withoutDeclined(withCategory, {
      groups: new Set([0]),
      tags: new Set(),
      renames: new Set<string>(),
    });
    expect(result.categories).toEqual([]);
    expect(validateCuration(snapshot, result, known)).toEqual([]);
  });
});
