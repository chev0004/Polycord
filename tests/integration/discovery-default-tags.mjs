import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
process.env.POLYCORD_PREMIUM_USER_IDS = '';
mock.module('server-only', () => ({}));
const { db } = await import('../../src/db/client');
const { users, profiles } = await import('../../src/db/schema');
const { listAllTags, listDiscoveryPage, suggestTags } = await import(
  '../../src/db/discovery'
);
const { parseDiscoveryState } = await import(
  '../../src/features/Discovery/discoveryUrlState'
);
const { getDefaultTags } = await import('../../src/lib/defaultTags');
const { inArray } = await import('drizzle-orm');

const prefix = randomUUID().slice(0, 8);
const owners = await db
  .insert(users)
  .values(
    Array.from({ length: 5 }, (_, index) => ({
      discordUserId: `${prefix}-${index}`,
      discordUsername: `${prefix}-${index}`,
      displayName: `Defaults ${prefix} ${index}`,
    })),
  )
  .returning();
const [viewer, withBoth, withDefault, withOthers, hidden] = owners;
const profile = (owner, tags, overrides = {}) => ({
  userId: owner.id,
  isPublic: true,
  lastBumpedAt: new Date(),
  primaryLanguage: 'en',
  targetLanguage: 'fr',
  proficiencyLevel: 'beginner',
  bio: 'A safe isolated default tag fixture.',
  tags,
  ...overrides,
});
const countsOf = (rows) => new Map(rows.map(({ tag, count }) => [tag, count]));
const load = (params) =>
  listDiscoveryPage(
    parseDiscoveryState(new URLSearchParams(params)),
    'en',
    {},
    viewer.id,
  );
const mine = (page) =>
  page.profiles
    .map(({ displayName }) => displayName)
    .filter((name) => name.includes(prefix))
    .sort();

try {
  const before = countsOf(await listAllTags());

  await db
    .insert(profiles)
    .values([
      profile(viewer, ['fps']),
      profile(withBoth, ['VALO', 'ＶＡＬＯ', 'cats']),
      profile(withDefault, ['valorant']),
      profile(withOthers, ['minecraft', `${prefix}-custom`]),
      profile(hidden, ['valorant'], { isPublic: false }),
    ]);

  const after = await listAllTags();
  const counts = countsOf(after);
  assert.equal(
    (counts.get('valorant') ?? 0) - (before.get('valorant') ?? 0),
    2,
  );
  assert.equal(counts.get('VALO'), undefined);
  assert.equal(counts.get('ＶＡＬＯ'), undefined);
  assert.ok(getDefaultTags().every(({ id }) => counts.has(id)));
  assert.equal(counts.get(`${prefix}-custom`), 1);
  assert.equal(
    new Set(after.map(({ tag }) => tag)).size,
    after.length,
    'no tag listed twice',
  );

  const byAlias = await suggestTags(viewer.id, 'valo', []);
  assert.equal(byAlias[0].tag, 'valorant');
  assert.equal(byAlias[0].count, counts.get('valorant'));
  assert.equal((await suggestTags(viewer.id, 'ヴァロ', []))[0].tag, 'valorant');
  assert.equal(
    (await suggestTags(viewer.id, '  VALORANT ', []))[0].tag,
    'valorant',
  );
  assert.ok(
    !(await suggestTags(viewer.id, 'valo', ['VALORANT'])).some(
      ({ tag }) => tag === 'valorant',
    ),
  );

  const unused = await suggestTags(viewer.id, 'karaoke', []);
  assert.deepEqual(unused[0], {
    tag: 'karaoke',
    count: counts.get('karaoke') ?? 0,
  });

  const filtered = await load([['tag', 'valorant']]);
  assert.deepEqual(mine(filtered), [
    withBoth.displayName,
    withDefault.displayName,
  ]);
  assert.deepEqual(
    filtered.profiles.find(
      ({ displayName }) => displayName === withBoth.displayName,
    ).tags,
    ['valorant', 'cats'],
  );
  const viaAlias = await load([['tag', 'ＶＡＬＯ']]);
  assert.deepEqual(mine(viaAlias), mine(filtered));
  assert.equal(viaAlias.total, filtered.total);

  const combined = [
    ['tag', 'ヴァロ'],
    ['tag', 'cats'],
    ['sort', 'name-desc'],
  ];
  const any = await load(combined);
  assert.deepEqual(
    any.profiles
      .map(({ displayName }) => displayName)
      .filter((name) => name.includes(prefix)),
    [withBoth.displayName, withDefault.displayName],
  );
  assert.deepEqual(mine(await load([...combined, ['match', 'all']])), [
    withBoth.displayName,
  ]);

  const searched = await load([['q', 'ヴァロ']]);
  assert.deepEqual(mine(searched), [
    withBoth.displayName,
    withDefault.displayName,
  ]);
  const searchedByLabel = await load([['q', 'valorant']]);
  assert.deepEqual(mine(searchedByLabel), mine(searched));
  const searchedWithTwo = await load([['q', 'ヴァロ 猫']]);
  assert.deepEqual(mine(searchedWithTwo), []);
  const searchedCats = await load([['q', 'cats']]);
  assert.deepEqual(mine(searchedCats), [withBoth.displayName]);
  const searchedCustom = await load([['q', `${prefix}-custom`]]);
  assert.deepEqual(mine(searchedCustom), [withOthers.displayName]);

  console.log('discovery default tags passed');
} finally {
  await db.delete(users).where(
    inArray(
      users.id,
      owners.map((owner) => owner.id),
    ),
  );
  await db.$client.end();
}
