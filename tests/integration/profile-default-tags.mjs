import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
process.env.POLYCORD_PREMIUM_USER_IDS = '';
process.env.POLYCORD_ANALYTICS_DISABLED = 'true';
mock.module('server-only', () => ({}));
const nextServer = await import('next/server');
mock.module('next/server', () => ({ ...nextServer, after: () => {} }));
let currentUser = null;
mock.module('@/lib/auth', () => ({
  getActiveUser: async () => currentUser,
  getCurrentUser: async () => currentUser,
}));
const { db } = await import('../../src/db/client');
const { users } = await import('../../src/db/schema');
const { getProfileByDiscordUserId } = await import('../../src/db');
const { POST } = await import('../../src/app/api/profile/route');
const { inArray } = await import('drizzle-orm');
const [member] = await db
  .insert(users)
  .values({
    discordUserId: randomUUID().replaceAll('-', ''),
    discordUsername: 'tag-test',
    displayName: 'Tag test',
  })
  .returning();
currentUser = {
  id: member.discordUserId,
  accountId: member.id,
  name: member.displayName,
  username: member.discordUsername,
};
const save = (tags, tagSpellings) =>
  POST(
    new Request('http://localhost/api/profile', {
      method: 'POST',
      body: JSON.stringify({
        isPublic: true,
        allowAnonymousCopy: true,
        displayTimezone: true,
        displayAvailability: true,
        primaryLanguage: 'ja',
        targetLanguages: [{ language: 'en', level: 'intermediate' }],
        bio: 'An isolated default tag profile.',
        tags,
        tagSpellings,
        country: 'JP',
        timezone: 'Asia/Tokyo',
      }),
    }),
  );
const stored = async () =>
  (await getProfileByDiscordUserId(member.discordUserId)).profile.tags;
try {
  assert.equal(
    (await save(['VALO', 'valorant', 'Netflix', 'ヴァロ'])).status,
    200,
  );
  assert.deepEqual(await stored(), ['valorant', 'Netflix']);

  assert.equal((await save(['カラオケ', 'karaoke', 'Comedy'])).status, 200);
  assert.deepEqual(await stored(), ['karaoke', 'Comedy']);

  assert.equal((await save(['conversation-practice'])).status, 200);
  assert.deepEqual(await stored(), ['conversation-practice']);

  const tooLong = await save(['a-custom-tag-over-twenty']);
  assert.equal(tooLong.status, 400);
  assert.deepEqual(await stored(), ['conversation-practice']);

  const picked = { text: 'マインクラフト', locale: 'ja' };
  assert.equal(
    (
      await save(['minecraft'], {
        minecraft: picked,
        valorant: { text: 'VALO', locale: 'en' },
      })
    ).status,
    200,
  );
  const { profile } = await getProfileByDiscordUserId(member.discordUserId);
  assert.deepEqual(profile.tags, ['minecraft']);
  assert.deepEqual(profile.tagSpellings, { minecraft: picked });
  const { rows } = await db.$client.query(
    'select bot_card.profile_card($1) as card',
    [member.discordUserId],
  );
  assert.deepEqual(rows[0].card.tagSpellings, { minecraft: picked });

  assert.equal((await save([])).status, 200);
  assert.deepEqual(await stored(), []);

  console.log('profile default tags passed');
} finally {
  await db.delete(users).where(inArray(users.id, [member.id]));
  process.exit(0);
}
