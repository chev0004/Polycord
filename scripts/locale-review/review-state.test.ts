import { expect, test } from 'bun:test';
import {
  type Catalogue,
  indexPlacements,
  outstanding,
  reviewSections,
  sectionProgress,
} from './placements';
import {
  applyJapaneseWording,
  type Finding,
  type Inventory,
  lineError,
  locales,
  pickLine,
  type Review,
  readCheckpoint,
  shareLines,
  updateWording,
  verified,
  verifyBothLines,
  verifyLine,
  wording,
  wordingError,
} from './review-state';
import { mergeReview } from './sync-review';
import { clean, keysIn, tagKey } from './tags';

const finding: Finding = {
  key: 'Profile.privacySettings',
  area: 'Profile & onboarding',
  original: {
    develop: { en: 'Privacy Settings', ja: 'プライバシー設定' },
    now: { en: 'Privacy settings', ja: '公開設定' },
  },
  options: { codex: { ja: 'プライバシー' } },
  refs: [],
};

const inventory: Inventory = {
  issues: [finding],
  rules: [
    {
      id: 'visibility',
      label: 'Visibility',
      keys: [finding.key],
      options: [
        {
          id: 'public',
          label: 'Public',
          patch: { [finding.key]: { en: 'Public settings' } },
        },
      ],
    },
  ],
  notes: [],
  bases: { develop: 'Develop', now: 'Working tree' },
};

const html = `<script id="lr-data" type="application/json">${JSON.stringify(inventory)}</script>`;
const modelContent = {
  version: 1,
  toneRevision: 1,
  base: 'now',
  packed: true,
  per: {
    develop: { picks: [[0, 'E', { en: 'Visibility settings' }]] },
    now: { terms: { visibility: 'public' }, picks: [[0, 'C']] },
  },
};

test('imports packed checkpoint choices as locale keys in both snapshots', () => {
  const review = readCheckpoint(html, JSON.stringify({ modelContent }));
  expect(review.per.now.picks).toEqual({ [finding.key]: { source: 'codex' } });
  expect(review.per.develop.picks[finding.key]).toEqual({
    source: 'custom',
    text: { en: 'Visibility settings' },
  });
  expect(wording(review, finding)).toEqual({
    en: 'Public settings',
    ja: 'プライバシー',
  });
  expect(review.per.develop.checks).toEqual({});
  expect(review.per.now.checks).toEqual({});
});

test('applies Japanese wording updates without clearing English verification', () => {
  let review = readCheckpoint(html, JSON.stringify(modelContent));
  review = verifyLine(verifyLine(review, finding, 'en'), finding, 'ja');
  const layoutKey = 'DiscordCard.layoutSplit';
  const updated = applyJapaneseWording(review, {
    id: 'test',
    area: 'Discord cards',
    ja: { [finding.key]: '公開プロフィールの設定', [layoutKey]: '見開き' },
  });
  const layout = updated.inventory.issues.find(({ key }) => key === layoutKey);
  expect(layout?.area).toBe('Discord cards');
  for (const base of ['now', 'develop'] as const) {
    const snapshot = { ...updated, base };
    expect(wording(snapshot, finding).en).toBe(
      wording({ ...review, base }, finding).en,
    );
    expect(wording(snapshot, finding).ja).toBe('公開プロフィールの設定');
    expect(verified(snapshot, finding, 'en')).toBe(true);
    expect(verified(snapshot, finding, 'ja')).toBe(false);
    if (layout)
      expect(wording(snapshot, layout)).toEqual({ en: 'Split', ja: '見開き' });
  }
});

test('merges concurrent edits to different languages without losing reviews', () => {
  const base = readCheckpoint(html, JSON.stringify(modelContent));
  const local = updateWording(base, {
    picks: {
      [finding.key]: pickLine(
        base.per.now.picks[finding.key],
        'ja',
        'custom',
        '公開範囲',
      ),
    },
  });
  const remote = updateWording(base, {
    picks: {
      [finding.key]: pickLine(
        base.per.now.picks[finding.key],
        'en',
        'custom',
        'Visibility',
      ),
    },
  });
  const shared = mergeReview(base, local, verifyLine(remote, finding, 'en'));
  expect(wording(shared, finding)).toEqual({
    en: 'Visibility',
    ja: '公開範囲',
  });
  expect(verified(shared, finding, 'en')).toBe(true);
  expect(verified(shared, finding, 'ja')).toBe(false);
});

test('unlocks multiple placements with one check per language', () => {
  let review = readCheckpoint(html, JSON.stringify(modelContent));
  const catalogue: Catalogue = { scenes: {}, errors: [] };
  const privacy = reviewSections[0];
  for (const scene of privacy.scenes) {
    const id = JSON.stringify([finding.key, scene.id, 'Text', 'h2:1']);
    catalogue.scenes[scene.id] = Object.fromEntries(
      locales.map((locale) => [
        locale,
        {
          actions: [],
          scope: '',
          occurrences: [
            {
              id,
              key: finding.key,
              surface: 'Text',
              text:
                scene.viewport === 'mobile'
                  ? 'Fixture value 1'
                  : 'Fixture value 2',
            },
          ],
        },
      ]),
    );
  }

  const placements = indexPlacements(catalogue);
  expect(placements.get(finding.key)).toHaveLength(2);
  const note = {
    ...finding,
    key: 'Profile.note',
    area: privacy.name,
    noteOnly: true,
  };
  const progress = (current: Review) =>
    sectionProgress(current, privacy, [finding, note], placements);
  expect(progress(review).findings).toEqual([finding, note]);
  expect(progress(review).total).toBe(1);
  expect([...progress(review).pending]).toEqual([finding.key]);
  review = verifyLine(review, finding, 'en');
  expect([...progress(review).pending]).toEqual([finding.key]);
  review = verifyBothLines(review, finding);
  expect(progress(review).pending.size).toBe(0);
  expect(verified(verifyLine(review, finding, 'ja'), finding, 'ja')).toBe(true);
  const toggled = verifyLine(review, finding, 'ja', 'toggle');
  expect(verified(toggled, finding, 'ja')).toBe(false);
  expect(verified(toggled, finding, 'en')).toBe(true);
  expect(
    verified(verifyLine(toggled, finding, 'ja', 'toggle'), finding, 'ja'),
  ).toBe(true);

  const updated = updateWording(review, {
    picks: { [finding.key]: { source: 'custom', text: { ja: '新しい設定' } } },
  });
  expect(
    outstanding(updated, finding, placements.get(finding.key) ?? []).map(
      ({ locale }) => locale,
    ),
  ).toEqual(['ja']);
  expect(verified(updated, finding, 'en')).toBe(true);
  expect(updated.per.develop.picks).toEqual(updated.per.now.picks);
  expect([...progress(updated).pending]).toEqual([finding.key]);
  const reverted = updateWording(updated, { picks: review.per.now.picks });
  expect(verified(reverted, finding, 'ja')).toBe(false);
});

test('verifies both languages in one update when both wordings are valid', () => {
  const review = readCheckpoint(html, JSON.stringify(modelContent));
  const invalid = updateWording(review, {
    picks: {
      [finding.key]: pickLine(
        review.per[review.base].picks[finding.key],
        'ja',
        'custom',
        '{invalid}',
      ),
    },
  });
  expect(verifyBothLines(invalid, finding)).toBe(invalid);
  const checked = verifyBothLines(review, finding);
  for (const locale of locales)
    expect(verified(checked, finding, locale)).toBe(true);
  expect(checked.per.develop.checks[finding.key]).toEqual(
    checked.per.now.checks[finding.key],
  );
});

test('preserves packed checkpoint indexing when removing unused keys', () => {
  const packet = {
    ...inventory,
    issues: [{ ...finding, key: 'Inbox.simulateTitle' }, finding],
  };
  const review = readCheckpoint(
    `<script id="lr-data">${JSON.stringify(packet)}</script>`,
    JSON.stringify({
      ...modelContent,
      per: {
        now: {
          picks: [
            [0, 'K'],
            [1, 'C'],
          ],
        },
      },
    }),
  );
  expect(review.inventory.issues.map(({ key }) => key)).toEqual([finding.key]);
  expect(review.per.now.picks).toEqual({ [finding.key]: { source: 'codex' } });
});

test('round trips source keys without changing clean Japanese and English text', () => {
  const tagged = `Privacy${tagKey('Profile.privacySettings')} プライバシー${tagKey('Settings.privacyTitle')}`;
  expect(keysIn(tagged)).toEqual([
    'Profile.privacySettings',
    'Settings.privacyTitle',
  ]);
  expect(clean(tagged)).toBe('Privacy プライバシー');
  expect(keysIn(clean(tagged))).toEqual([]);
});

test('retains ICU parameters and rich text when editing copy', () => {
  const original =
    '<strong>{name}</strong> has {count, plural, one {# card} other {# cards}}';
  expect(
    wordingError(
      original,
      '{count, plural, one {# card} other {# cards}} for <strong>{name}</strong>',
    ),
  ).toBe('');
  expect(wordingError(original, '{name} has {count} cards')).toContain(
    'Preserve',
  );
  expect(wordingError(original, '<strong>{name}</strong> {count')).toContain(
    'Check',
  );
});

test('accepts placeholders from the current locale files', () => {
  const stale: Finding = {
    ...finding,
    key: 'Profile.voiceIntroEmptyDescription',
    original: {
      develop: { en: 'Record up to 20 seconds.' },
      now: { en: 'Record up to 20 seconds.' },
    },
  };
  expect(
    lineError(
      stale,
      'now',
      'en',
      'Record a short intro up to {seconds} seconds.',
    ),
  ).toBe('');
  expect(lineError(stale, 'now', 'en', 'Record up to 8 seconds.')).toBe('');
  expect(
    lineError(stale, 'now', 'en', 'Record up to {max} seconds.'),
  ).toContain('Preserve');
});

test('shares choices and rules between snapshots for every line', () => {
  const unchanged: Finding = {
    ...finding,
    key: 'Profile.editProfileSubtitle',
    original: {
      develop: { en: 'Edit', ja: '編集' },
      now: { en: 'Edit', ja: '編集' },
    },
  };
  const kept: Finding = { ...unchanged, key: 'Profile.aboutYouTitle' };
  const review = readCheckpoint(
    `<script id="lr-data">${JSON.stringify({ ...inventory, issues: [finding, unchanged, kept] })}</script>`,
    JSON.stringify({
      version: 1,
      toneRevision: 1,
      base: 'now',
      packed: true,
      per: {
        develop: {
          terms: { visibility: 'public' },
          picks: [
            [0, 'C'],
            [1, 'E', { ja: '編集しましょう' }],
            [2, 'C'],
          ],
        },
        now: { picks: [[2, 'K']] },
      },
    }),
  );
  expect(review.per.now.picks).toEqual({
    [finding.key]: { source: 'codex' },
    [unchanged.key]: { source: 'custom', text: { ja: '編集しましょう' } },
    [kept.key]: { source: 'keep' },
  });
  expect(review.per.develop.picks[kept.key]).toEqual({ source: 'codex' });
  expect(review.per.now.terms).toEqual({ visibility: 'public' });
  expect(shareLines(review)).toEqual(review);

  const checked = verifyLine(review, unchanged, 'ja');
  expect(verified({ ...checked, base: 'develop' }, unchanged, 'ja')).toBe(true);
  expect(checked.per.develop.checks[finding.key]).toBeUndefined();

  const picked = updateWording(
    { ...checked, base: 'develop' },
    { picks: { ...checked.per.develop.picks, [kept.key]: { source: 'keep' } } },
  );
  expect(picked.per.now.picks[kept.key]).toEqual({ source: 'keep' });
  expect(picked.per.now.picks[unchanged.key]).toEqual(
    picked.per.develop.picks[unchanged.key],
  );
});

test('picks and edits wording separately for each language', () => {
  const review = readCheckpoint(html, JSON.stringify({ modelContent }));
  const choose = (choice: ReturnType<typeof pickLine>) =>
    updateWording(review, {
      picks: { ...review.per.now.picks, [finding.key]: choice },
    });
  const current = review.per.now.picks[finding.key];

  const english = choose(pickLine(current, 'en', 'keep'));
  expect(wording(english, finding)).toEqual({
    en: 'Privacy settings',
    ja: 'プライバシー',
  });

  const edited = choose(
    pickLine(current, 'ja', 'custom', 'プライバシーの設定'),
  );
  expect(wording(edited, finding)).toEqual({
    en: 'Public settings',
    ja: 'プライバシーの設定',
  });

  const back = pickLine(edited.per.now.picks[finding.key], 'ja', 'codex');
  expect(wording(choose(back), finding).ja).toBe('プライバシー');
  expect(wording(choose(pickLine(back, 'ja', 'custom')), finding).ja).toBe(
    'プライバシーの設定',
  );
});

test('verifies identical wording on every key at once', () => {
  const speaks: Finding = {
    ...finding,
    key: 'DiscordCard.speaks',
    original: {
      develop: { en: 'Speaks', ja: '母語' },
      now: { en: 'Speaks', ja: '母語' },
    },
    options: {},
  };
  const native: Finding = {
    ...speaks,
    key: 'DiscordCard.native',
    original: {
      develop: { en: 'Native', ja: 'ネイティブ' },
      now: { en: 'Native', ja: 'ネイティブ' },
    },
    options: { codex: { ja: '母語' } },
  };
  const empty = { picks: {}, terms: {}, checks: {}, section: '' };
  const review: Review = {
    inventory: { ...inventory, rules: [], issues: [speaks, native] },
    base: 'now',
    per: {
      develop: empty,
      now: { ...empty, picks: { [native.key]: { source: 'codex' } } },
    },
  };
  const checked = verifyLine(review, speaks, 'ja');
  expect(verified(checked, native, 'ja')).toBe(true);
  expect(verified(checked, native, 'en')).toBe(false);
  const cleared = verifyLine(checked, native, 'ja', 'toggle');
  expect(verified(cleared, speaks, 'ja')).toBe(false);
});
