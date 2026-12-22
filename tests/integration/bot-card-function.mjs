import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import pg from 'pg';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
process.env.POLYCORD_PREMIUM_USER_IDS = '';
mock.module('server-only', () => ({}));
const { db } = await import('../../src/db/client');
const { profiles, profileTargetLanguages, users } = await import(
  '../../src/db/schema'
);
const { getPublicProfileByDiscordUserId } = await import('../../src/db');
const { discordCardFor } = await import('../../src/lib/discordCard');
const { discordCardFromLookup } = await import(
  '../../src/features/Profile/DiscordCard/lookup'
);
const { inArray } = await import('drizzle-orm');

const suffix = randomUUID().slice(0, 8);
const reader = `bot_card_login_${suffix}`;
const stranger = `bot_card_stranger_${suffix}`;
const as = (role) => {
  const login = new URL(url.href);
  login.username = role;
  login.password = 'test-only';
  return new pg.Client({ connectionString: login.href });
};
const owner = new pg.Client({ connectionString: url.href });
await owner.connect();
await owner.query(
  `create role ${reader} login password 'test-only' in role bot_card_reader`,
);
await owner.query(`create role ${stranger} login password 'test-only'`);
const restricted = as(reader);
const outsider = as(stranger);
await restricted.connect();
await outsider.connect();

const created = [];
const day = 86_400_000;
const member = async ({ user = {}, profile = {}, targets = [] } = {}) => {
  const discordUserId = `${suffix}${created.length}`;
  const [row] = await db
    .insert(users)
    .values({
      discordUserId,
      discordUsername: `name${created.length}`,
      displayName: `Member ${created.length}`,
      avatarUrl: 'https://cdn.discordapp.com/avatars/1/abc.gif?size=128',
      ...user,
    })
    .returning();
  const [saved] = await db
    .insert(profiles)
    .values({
      userId: row.id,
      isPublic: true,
      primaryLanguage: 'en',
      targetLanguage: 'es',
      proficiencyLevel: 'intermediate',
      bio: 'A profile that must never reach the bot.',
      tags: ['Cooking', 'Travel', 'Hiking', 'Anime', 'Gaming', 'Music', 'Art'],
      country: 'JP',
      timezone: 'Asia/Tokyo',
      availabilityDays: 'weekdays',
      availabilityFrom: '18:00',
      availabilityTo: '22:00',
      ...profile,
    })
    .returning();
  if (targets.length)
    await db.insert(profileTargetLanguages).values(
      targets.map(([language, level], position) => ({
        profileId: saved.id,
        language,
        proficiencyLevel: level,
        position,
      })),
    );
  created.push(row.id);
  return discordUserId;
};
const lookup = async (client, id) =>
  (await client.query('select bot_card.profile_card($1) as card', [id])).rows[0]
    .card;

try {
  const threeTargets = [
    ['es', 'intermediate'],
    ['ja', 'beginner'],
    ['fr', 'advanced'],
  ];
  const eligible = {
    'free member with three saved targets': await member({
      targets: threeTargets,
    }),
    'legacy profile without target rows': await member(),
    'granted Premium with a custom theme': await member({
      user: { premiumGrantedUntil: new Date(Date.now() + day) },
      profile: {
        cardColor: 'custom',
        customGradientFrom: '#112233',
        customGradientTo: '#445566',
        accentOverride: '#abcdef',
        discordCard: 'now-playing',
      },
      targets: threeTargets,
    }),
    'expired grant': await member({
      user: { premiumGrantedUntil: new Date(Date.now() - day) },
      profile: { discordCard: 'orbit' },
      targets: threeTargets,
    }),
    'supporter role': await member({
      user: { discordSupporterRole: true },
      profile: { discordCard: 'split-flap' },
      targets: threeTargets,
    }),
    'running purchase': await member({
      user: { discordPaidUntil: new Date(Date.now() + day) },
      targets: threeTargets,
    }),
    'app subscription': await member({
      user: { discordAppSubscribed: true },
      targets: threeTargets,
    }),
    'ended app subscription': await member({
      user: { discordAppUntil: new Date(Date.now() - day) },
      targets: threeTargets,
    }),
    'hidden handle, timezone and availability': await member({
      profile: {
        allowAnonymousCopy: false,
        displayTimezone: false,
        displayAvailability: false,
      },
      targets: threeTargets,
    }),
    'legacy availability preset': await member({
      profile: {
        availabilityDays: null,
        availabilityFrom: null,
        availabilityTo: null,
        availability: 'weeknights',
      },
    }),
    'any time availability': await member({
      profile: {
        availabilityAnyTime: true,
        availabilityFrom: null,
        availabilityTo: null,
      },
    }),
    'no country, timezone or avatar': await member({
      user: { avatarUrl: null },
      profile: { country: null, timezone: null },
    }),
    'past suspension': await member({
      user: { suspendedUntil: new Date(Date.now() - day) },
    }),
  };

  for (const [name, id] of Object.entries(eligible)) {
    const now = new Date();
    const expected = discordCardFor(
      await getPublicProfileByDiscordUserId(id),
      now,
    );
    const card = await lookup(restricted, id);
    assert.ok(card, name);
    assert.deepEqual(discordCardFromLookup(card, now), expected, name);
  }

  const sample = await lookup(
    restricted,
    eligible['free member with three saved targets'],
  );
  assert.deepEqual(Object.keys(sample).sort(), [
    'accentOverride',
    'allowAnonymousCopy',
    'availability',
    'availabilityAnyTime',
    'availabilityDays',
    'availabilityFrom',
    'availabilityTo',
    'avatarUrl',
    'cardColor',
    'country',
    'customGradientFrom',
    'customGradientTo',
    'discordAppSubscribed',
    'discordAppUntil',
    'discordCard',
    'discordPaidUntil',
    'discordSupporterRole',
    'discordUserId',
    'discordUsername',
    'displayAvailability',
    'displayName',
    'displayTimezone',
    'premiumGrantedUntil',
    'primaryLanguage',
    'proficiencyLevel',
    'profileId',
    'tagSpellings',
    'tags',
    'targetLanguage',
    'targetLanguages',
    'timezone',
  ]);
  assert.ok(!JSON.stringify(sample).includes('must never reach the bot'));

  const refused = {
    private: await member({ profile: { isPublic: false } }),
    'hidden by moderation': await member({
      profile: { hiddenByModeration: true },
    }),
    banned: await member({ user: { bannedAt: new Date() } }),
    suspended: await member({
      user: { suspendedUntil: new Date(Date.now() + day) },
    }),
  };
  for (const [name, id] of Object.entries(refused))
    assert.equal(await lookup(restricted, id), null, name);
  assert.equal(await lookup(restricted, `${suffix}-unknown`), null);
  assert.equal(await lookup(restricted, "' or true --"), null);

  const changed = async (since) =>
    (
      await restricted.query('select bot_card.changed_profiles($1) as id', [
        since,
      ])
    ).rows.map((row) => row.id);
  const synthetic = await member({ user: { isSynthetic: true } });
  const listed = await changed(new Date(0));
  for (const [name, id] of Object.entries(eligible))
    assert.ok(listed.includes(id), name);
  for (const id of [synthetic, ...Object.values(refused)])
    assert.ok(!listed.includes(id));

  const { rows: clock } = await owner.query('select now() as now');
  assert.deepEqual(await changed(clock[0].now), []);
  const edited = eligible['legacy profile without target rows'];
  await owner.query(
    'update users set display_name = display_name where discord_user_id = $1',
    [edited],
  );
  assert.deepEqual(await changed(clock[0].now), [edited]);

  const id = eligible['free member with three saved targets'];
  await owner.query(
    'update profiles set is_public = false where user_id = (select id from users where discord_user_id = $1)',
    [id],
  );
  assert.equal(await lookup(restricted, id), null);

  for (const statement of [
    'select 1 from users limit 1',
    'select 1 from profiles limit 1',
    "insert into users (discord_user_id, discord_username, display_name) values ('x', 'x', 'x')",
    'update profiles set bio = bio',
    'delete from users',
    'create table public.bot_card_probe (id int)',
    'select 1 from bot_card.profile_card_missing',
  ])
    await assert.rejects(() => restricted.query(statement), statement);
  await assert.rejects(
    () => outsider.query("select bot_card.profile_card('1')"),
    /permission denied for schema bot_card/,
  );
  await assert.rejects(
    () => outsider.query('select bot_card.changed_profiles(now())'),
    /permission denied for schema bot_card/,
  );

  await restricted.query(
    'create temp table users (discord_user_id text, display_name text)',
  );
  await restricted.query('create temp table profiles (id int)');
  assert.ok(
    await lookup(restricted, eligible['legacy profile without target rows']),
  );

  const { rows } = await owner.query(
    `select has_function_privilege('public', p.oid, 'execute') as everyone,
      has_schema_privilege('public', 'bot_card', 'usage') as schema_open,
      p.prosecdef as definer, p.proconfig as config
     from pg_proc p join pg_namespace n on n.oid = p.pronamespace
     where n.nspname = 'bot_card'`,
  );
  assert.equal(rows.length, 2);
  for (const row of rows) {
    assert.equal(row.everyone, false);
    assert.equal(row.schema_open, false);
    assert.equal(row.definer, true);
    assert.deepEqual(row.config, ['search_path=pg_catalog, pg_temp']);
  }

  console.log('bot card function passed');
} catch (error) {
  console.error(error);
  process.exitCode = 1;
} finally {
  await restricted.end();
  await outsider.end();
  if (created.length) await db.delete(users).where(inArray(users.id, created));
  await owner.query(`drop role if exists ${reader}`);
  await owner.query(`drop role if exists ${stranger}`);
  await owner.end();
  process.exit();
}
