import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
process.env.POLYCORD_PREMIUM_USER_IDS = '';
mock.module('server-only', () => ({}));
let activeUser;
mock.module('@/lib/auth', () => ({
  getActiveUser: async () => activeUser,
}));
const { db } = await import('../../src/db/client');
const { users, profiles, userBlocks } = await import('../../src/db/schema');
const { relatedTags } = await import('../../src/db/discovery');
const { GET } = await import('../../src/app/api/tags/route');
const { inArray } = await import('drizzle-orm');

const prefix = randomUUID().slice(0, 8);
const tag = (name) => `${prefix}-${name}`;
const groups = [
  [5, [tag('a'), tag('b')]],
  [3, [tag('a'), tag('c')]],
  [2, [tag('a'), tag('d')]],
  [3, [tag('a'), tag('f')]],
  [4, [tag('b')]],
  [1, ['valorant', tag('fps')]],
  [1, ['ヴァロ', 'VALO', tag('fps')]],
  [1, ['ＶＡＬＯ', tag('fps')]],
  [3, [tag('a'), tag('g')], { isPublic: false }],
];
const total = groups.reduce((sum, [size]) => sum + size, 0);
const owners = await db
  .insert(users)
  .values(
    Array.from({ length: total + 1 }, (_, index) => ({
      discordUserId: `${prefix}-${index}`,
      discordUsername: `${prefix}-${index}`,
      displayName: `Related ${prefix} ${index}`,
    })),
  )
  .returning();
const viewer = owners[0];
const rows = groups.flatMap(([size, tags, overrides]) =>
  Array.from({ length: size }, () => ({ tags, overrides })),
);

try {
  await db.insert(profiles).values(
    rows.map(({ tags, overrides }, index) => ({
      userId: owners[index + 1].id,
      isPublic: true,
      lastBumpedAt: new Date(),
      primaryLanguage: 'en',
      targetLanguage: 'fr',
      proficiencyLevel: 'beginner',
      bio: 'A safe isolated related tag fixture.',
      tags,
      ...overrides,
    })),
  );
  const fOwner =
    owners[rows.findIndex(({ tags }) => tags.includes(tag('f'))) + 1];
  await db
    .insert(userBlocks)
    .values({ blockerUserId: viewer.id, blockedUserId: fOwner.id });

  assert.deepEqual(await relatedTags(undefined, [tag('a')]), [
    tag('b'),
    tag('c'),
    tag('f'),
  ]);
  assert.deepEqual(await relatedTags(viewer.id, [tag('a')]), [
    tag('b'),
    tag('c'),
  ]);
  assert.deepEqual(await relatedTags(undefined, [tag('d')]), []);
  assert.deepEqual(await relatedTags(undefined, [tag('g')]), []);
  assert.deepEqual(await relatedTags(undefined, [tag('zzz')]), []);
  assert.deepEqual(await relatedTags(undefined, []), []);

  const both = await relatedTags(undefined, [tag('a'), tag('b')]);
  assert.ok(!both.includes(tag('a')) && !both.includes(tag('b')));
  assert.ok(both.includes(tag('c')));

  assert.ok((await relatedTags(undefined, ['VALO'])).includes(tag('fps')));
  assert.ok(!(await relatedTags(undefined, ['VALO'])).includes('valorant'));

  const request = (...seeds) =>
    GET(
      new Request(
        `http://localhost/api/tags?${seeds.map((seed) => `related=${encodeURIComponent(seed)}`).join('&')}`,
      ),
    );
  const response = await request(tag('a'));
  assert.equal(response.status, 200);
  assert.deepEqual((await response.json()).tags, [
    tag('b'),
    tag('c'),
    tag('f'),
  ]);
  assert.equal(
    (await GET(new Request('http://localhost/api/tags'))).status,
    401,
  );
  activeUser = { accountId: viewer.id };
  assert.deepEqual((await (await request(tag('a'))).json()).tags, [
    tag('b'),
    tag('c'),
  ]);

  console.log('discovery related tags passed');
} finally {
  await db.delete(users).where(
    inArray(
      users.id,
      owners.map((owner) => owner.id),
    ),
  );
  await db.$client.end();
}
