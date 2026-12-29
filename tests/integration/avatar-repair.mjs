import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { randomInt, randomUUID } from 'node:crypto';
import { eq, inArray } from 'drizzle-orm';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
process.env.DISCORD_BOT_TOKEN = 'test-token';
process.env.AUTH_SECRET = 'avatar-repair-test';
const cookies = new Map();
mock.module('server-only', () => ({}));
mock.module('next/headers', () => ({ cookies: async () => cookies }));
const { AUTH_SESSION_COOKIE, createSessionCookieValue } = await import(
  '../../src/lib/auth-session'
);
const { getCurrentUser } = await import('../../src/lib/auth');
const { db } = await import('../../src/db/client');
const { users, profiles, rateLimitCounters, userBlocks } = await import(
  '../../src/db/schema'
);
const { POST } = await import('../../src/app/api/profile/avatar/route');

const id = randomUUID();
const viewer = randomUUID();
const profileId = randomUUID();
const discordUserId = String(randomInt(1e13, 1e14));
const base = `https://cdn.discordapp.com/avatars/${discordUserId}`;
const previous = `${base}/${'a'.repeat(32)}.png?size=128`;
const hash = `a_${'b'.repeat(32)}`;
const replacement = `${base}/${hash}.gif?size=128`;
const ip = `2001:db8::${randomInt(1, 65536).toString(16)}`;
const call = (avatarUrl = previous) =>
  POST(
    new Request('http://localhost/api/profile/avatar', {
      method: 'POST',
      headers: { 'x-nf-client-connection-ip': ip },
      body: JSON.stringify({ profileId, avatarUrl }),
    }),
  );
const setAvatar = (avatarUrl) =>
  db.update(users).set({ avatarUrl }).where(eq(users.id, id));
const expire = (age) =>
  db
    .update(rateLimitCounters)
    .set({ windowStart: new Date(Date.now() - age) })
    .where(eq(rateLimitCounters.subject, id));
const stored = async () =>
  (
    await db
      .select({ url: users.avatarUrl })
      .from(users)
      .where(eq(users.id, id))
  )[0].url;

let checks = 0;
let lookups = 0;
let cdnStatus = 404;
const started = Promise.withResolvers();
const release = Promise.withResolvers();
let respond = async () => {
  started.resolve();
  await release.promise;
  return Response.json({ id: discordUserId, avatar: hash });
};
globalThis.fetch = async (url, init) => {
  if (url === previous && init.method === 'HEAD' && !init.headers) {
    checks++;
    return new Response(null, { status: cdnStatus });
  }
  if (
    url === `https://discord.com/api/v10/users/${discordUserId}` &&
    init.headers?.Authorization === 'Bot test-token' &&
    init.redirect === 'error'
  ) {
    lookups++;
    return respond();
  }
  throw new Error('Unexpected request');
};

try {
  await db.insert(users).values({
    id,
    discordUserId,
    discordUsername: 'test',
    displayName: 'Test',
    avatarUrl: previous,
  });
  await db.insert(profiles).values({
    id: profileId,
    userId: id,
    primaryLanguage: 'en',
    targetLanguage: 'ja',
    proficiencyLevel: 'beginner',
    bio: '',
  });
  assert.equal((await call()).status, 404);
  await db
    .update(profiles)
    .set({ isPublic: true })
    .where(eq(profiles.id, profileId));
  assert.equal((await call('https://example.com/image')).status, 400);
  const allowGuests = (allowAnonymousCopy) =>
    db
      .update(profiles)
      .set({ allowAnonymousCopy })
      .where(eq(profiles.id, profileId));
  await allowGuests(false);
  assert.equal((await call(replacement)).status, 404);
  const viewerId = `9${discordUserId}`;
  await db.insert(users).values({
    id: viewer,
    discordUserId: viewerId,
    discordUsername: 'viewer',
    displayName: 'Viewer',
  });
  cookies.set(AUTH_SESSION_COOKIE, {
    value: await createSessionCookieValue(
      { id: viewerId, name: 'Viewer' },
      viewer,
    ),
  });
  assert.equal((await (await call(replacement)).json()).avatarUrl, previous);
  await allowGuests(true);
  await db
    .insert(userBlocks)
    .values({ blockerUserId: id, blockedUserId: viewer });
  assert.equal((await call()).status, 404);
  cookies.clear();
  delete process.env.DISCORD_BOT_TOKEN;
  assert.equal((await (await call()).json()).avatarUrl, null);
  process.env.DISCORD_BOT_TOKEN = 'test-token';
  assert.equal(checks, 0);

  const first = call();
  await Promise.race([
    started.promise,
    first.then(() => assert.fail('lookup skipped')),
  ]);
  const others = await Promise.all(Array.from({ length: 8 }, () => call()));
  assert.ok(others.every((response) => response.status === 202));
  release.resolve();
  assert.equal((await (await first).json()).avatarUrl, replacement);
  assert.equal((await (await call()).json()).avatarUrl, replacement);
  assert.equal(await stored(), replacement);
  assert.equal(checks, 1);
  assert.equal(lookups, 1);
  cookies.set(AUTH_SESSION_COOKIE, {
    value: await createSessionCookieValue(
      { id: discordUserId, name: 'Test', avatarUrl: previous },
      id,
    ),
  });
  assert.equal((await getCurrentUser()).avatarUrl, replacement);
  cookies.clear();

  await setAvatar(previous);
  await expire(31_000);
  respond = async () => new Response(null, { status: 429 });
  await call();
  await expire(14 * 60_000);
  await call();
  assert.equal(lookups, 2);
  assert.equal(await stored(), previous);

  await expire(16 * 60_000);
  respond = async () => {
    await setAvatar(replacement);
    return Response.json({ id: discordUserId, avatar: null });
  };
  assert.equal((await (await call()).json()).avatarUrl, replacement);
  assert.equal(await stored(), replacement);

  await setAvatar(previous);
  await expire(16 * 60_000);
  respond = async () => Response.json({ id: discordUserId, avatar: null });
  await call();
  assert.equal(await stored(), null);

  await setAvatar(previous);
  await expire(16 * 60_000);
  cdnStatus = 200;
  await call();
  assert.equal(lookups, 4);
  assert.equal(await stored(), previous);
  console.log('avatar repair passed');
} finally {
  release.resolve();
  await db.delete(users).where(inArray(users.id, [id, viewer]));
  await db
    .delete(rateLimitCounters)
    .where(inArray(rateLimitCounters.subject, [id, `ip:${ip}`]));
  await db.$client.end();
}
