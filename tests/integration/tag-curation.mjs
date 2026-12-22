import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
mock.module('server-only', () => ({}));
const { db } = await import('../../src/db/client');
const { users, profiles, defaultTags, defaultTagAliases, tagCategories } =
  await import('../../src/db/schema');
const { exportTags, saveCuration, validateStoredCuration } = await import(
  '../../src/db/tagCuration'
);
const { getDefaultTags, resolveTag } = await import(
  '../../src/lib/defaultTags'
);
const { eq, inArray } = await import('drizzle-orm');

const prefix = randomUUID().slice(0, 8);
const [first, second, third, late, hidden] = await db
  .insert(users)
  .values(
    Array.from({ length: 5 }, (_, index) => ({
      discordUserId: `${prefix}-${index}`,
      discordUsername: `${prefix}-${index}`,
      displayName: `Curation ${prefix} ${index}`,
    })),
  )
  .returning();
const row = (owner, tags) => ({
  userId: owner.id,
  isPublic: true,
  lastBumpedAt: new Date(),
  primaryLanguage: 'en',
  targetLanguage: 'fr',
  proficiencyLevel: 'beginner',
  bio: 'A safe isolated curation fixture.',
  tags,
});
const tagsOf = async (owner) =>
  (await db.select().from(profiles).where(eq(profiles.userId, owner.id)))[0]
    .tags;

const names = {
  short: `${prefix}vlr`,
  long: `${prefix}valoranto`,
  other: `${prefix}tetris`,
  lone: `${prefix}lone`,
  added: `${prefix}added`,
  secret: `${prefix}secret`,
};
const categoryId = `cat-${prefix}`;
const defaultId = `fan-${prefix}`;

try {
  await db
    .insert(profiles)
    .values([
      row(first, [names.short, names.long, names.lone]),
      row(second, [names.long, names.short, names.other]),
      row(third, [names.other, 'valorant']),
      { ...row(hidden, [names.secret, names.short]), isPublic: false },
    ]);

  const exported = await exportTags();
  const exportedNames = exported.tags.map(({ tag }) => tag);
  assert.ok(exportedNames.includes(names.short));
  assert.ok(!exportedNames.includes('valorant'));
  assert.ok(!exportedNames.includes(names.secret));
  const short = exported.tags.find(({ tag }) => tag === names.short);
  assert.equal(short.profiles, 2);
  assert.deepEqual(short.related[0], { tag: names.long, shared: 2 });

  await db.insert(profiles).values(row(late, [names.added]));

  const mine = Object.values(names).filter(
    (name) => name !== names.added && name !== names.secret,
  );
  const rest = exportedNames.filter((tag) => !mine.includes(tag));
  const curation = (groups, snapshotId = exported.snapshotId) => ({
    snapshotId,
    categories: [{ id: categoryId, labelEn: 'Fans', labelJa: 'ファン' }],
    renames: [],
    groups: [...groups, ...(rest.length ? [{ kind: 'keep', tags: rest }] : [])],
  });
  const organized = [
    {
      kind: 'default',
      id: defaultId,
      category: categoryId,
      labelEn: 'Fan club',
      labelJa: 'ファンクラブ',
      readingJa: 'ふぁんくらぶ',
      tags: [names.short, names.long],
    },
    { kind: 'merge', into: names.other, tags: [names.other, names.lone] },
  ];

  const broken = curation(organized.slice(0, 1));
  const errors = await saveCuration(broken);
  assert.deepEqual(errors, [
    { code: 'missing', tag: names.other },
    { code: 'missing', tag: names.lone },
  ]);
  assert.deepEqual(await tagsOf(first), [names.short, names.long, names.lone]);
  assert.equal(
    (await db.select().from(defaultTags).where(eq(defaultTags.id, defaultId)))
      .length,
    0,
  );

  assert.deepEqual(
    await validateStoredCuration({ ...broken, snapshotId: randomUUID() }),
    null,
  );

  const claimsLate = curation([
    { ...organized[0], labelEn: names.added },
    organized[1],
  ]);
  assert.deepEqual(await saveCuration(claimsLate), [
    { code: 'spelling', tag: names.added },
  ]);
  assert.deepEqual(await tagsOf(first), [names.short, names.long, names.lone]);

  assert.deepEqual(await saveCuration(curation(organized)), []);
  assert.deepEqual(await tagsOf(first), [defaultId, names.other]);
  assert.deepEqual(await tagsOf(second), [defaultId, names.other]);
  assert.deepEqual(await tagsOf(third), [names.other, 'valorant']);
  assert.deepEqual(await tagsOf(late), [names.added]);
  assert.deepEqual(await tagsOf(hidden), [names.secret, defaultId]);
  assert.ok(getDefaultTags().some(({ id }) => id === defaultId));
  assert.equal(resolveTag(names.short), defaultId);
  assert.equal(resolveTag(names.added), names.added);

  const renamed = {
    snapshotId: exported.snapshotId,
    categories: [],
    groups: [{ kind: 'keep', tags: exportedNames }],
    renames: [{ id: defaultId, labelEn: 'Fans united' }],
  };
  assert.deepEqual(await saveCuration(renamed), []);
  const stored = getDefaultTags().find(({ id }) => id === defaultId);
  assert.equal(stored.labelEn, 'Fans united');
  assert.equal(stored.labelJa, 'ファンクラブ');
  assert.equal(resolveTag('Fan club'), defaultId);
  assert.equal(resolveTag('Fans united'), defaultId);

  const rerun = await saveCuration(curation(organized));
  assert.ok(rerun.some(({ code }) => code === 'defaultExists'));
} finally {
  await db.delete(profiles).where(
    inArray(
      profiles.userId,
      [first, second, third, late, hidden].map(({ id }) => id),
    ),
  );
  await db
    .delete(defaultTagAliases)
    .where(eq(defaultTagAliases.tagId, defaultId));
  await db.delete(defaultTags).where(eq(defaultTags.id, defaultId));
  await db.delete(tagCategories).where(eq(tagCategories.id, categoryId));
  await db.delete(users).where(
    inArray(
      users.id,
      [first, second, third, late, hidden].map(({ id }) => id),
    ),
  );
  await db.$client.end();
}
console.log('tag curation passed');
