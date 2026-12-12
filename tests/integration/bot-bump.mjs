import { mock } from 'bun:test';
import assert from 'node:assert/strict';

mock.module('server-only', () => ({}));
mock.module('@/db/client', () => ({ scopedRoute: (handler) => handler }));

const hour = 60 * 60 * 1000;
const profiles = new Map([
  [
    '111',
    {
      profile: { id: 'profile-1', lastMemberBumpAt: null },
      user: { id: 'user-1' },
    },
  ],
  [
    '222',
    {
      profile: {
        id: 'profile-2',
        lastMemberBumpAt: new Date(Date.now() - hour),
      },
      user: { id: 'user-2' },
    },
  ],
  [
    '333',
    {
      profile: {
        id: 'profile-3',
        lastMemberBumpAt: new Date(Date.now() - 2 * hour),
      },
      user: { id: 'user-3' },
    },
  ],
  [
    '444',
    {
      profile: { id: 'profile-4', lastMemberBumpAt: null },
      user: { id: 'user-4' },
    },
  ],
]);
const restrictions = new Map([
  ['444', { bannedAt: new Date(), suspendedUntil: null }],
]);
const premium = new Set(['333']);
const bumps = [];
const events = [];
let rateLimited = false;

mock.module('@/db', () => ({
  getPublicProfileByDiscordUserId: async (id) => profiles.get(id) ?? null,
  getModerationRestrictionByDiscordId: async (id) =>
    restrictions.get(id) ?? null,
  isUserRestricted: (user) => user.bannedAt !== null,
  bumpProfileForUser: async (userId, bumpedAt) =>
    bumps.push([userId, bumpedAt]),
  isPremiumAccount: (user) => user.id === 'user-3',
  toCardTheme: (profile, premiumAccount) => ({
    banner:
      premiumAccount && profile.id === 'profile-3'
        ? 'linear-gradient(115deg, #f9a8cf, #7883f5)'
        : '#c1d5e9',
  }),
}));
mock.module('@/lib/entitlements.server', () => ({
  isPremiumDiscordUser: async (id) => premium.has(id),
}));
mock.module('@/lib/rateLimit', () => ({
  enforceRateLimit: async () =>
    rateLimited ? { allowed: false, retryAfterMs: 5000 } : { allowed: true },
}));
mock.module('@/lib/analytics/track.server', () => ({
  trackEvent: async (event) => events.push(event),
}));

process.env.POLYCORD_BOT_KEY = 'bot-test-key';
const { POST } = await import('../../src/app/api/bot/bump/route');

const call = (body, authorization = 'Bearer bot-test-key') =>
  POST(
    new Request('http://localhost:3000/api/bot/bump', {
      method: 'POST',
      headers: authorization ? { authorization } : {},
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );

for (const authorization of [null, 'Bearer wrong']) {
  assert.equal(
    (await call({ discordUserId: '111' }, authorization)).status,
    401,
  );
}

for (const body of [
  'not json',
  {},
  { discordUserId: 111 },
  { discordUserId: 'abc' },
]) {
  const response = await call(body);
  assert.equal(response.status, 400, JSON.stringify(body));
  assert.equal(response.headers.get('cache-control'), 'no-store');
}

for (const discordUserId of ['999', '444']) {
  const response = await call({ discordUserId });
  assert.equal(response.status, 404, discordUserId);
  assert.equal(response.headers.get('cache-control'), 'no-store');
}

const cooldown = await call({ discordUserId: '222' });
assert.equal(cooldown.status, 429);
const cooldownBody = await cooldown.json();
assert.equal(cooldownBody.error, 'Cooldown active');
assert.ok(
  cooldownBody.remainingMs > hour && cooldownBody.remainingMs <= 2 * hour,
);
assert.equal(
  new Date(cooldownBody.nextBumpAt).getTime(),
  profiles.get('222').profile.lastMemberBumpAt.getTime() + 3 * hour,
);

rateLimited = true;
const limited = await call({ discordUserId: '111' });
assert.equal(limited.status, 429);
assert.deepEqual(await limited.json(), {
  error: 'Too many requests',
  remainingMs: 5000,
});
rateLimited = false;
assert.deepEqual(bumps, []);

const bumped = await call({ discordUserId: '111' });
assert.equal(bumped.status, 200);
assert.equal(bumped.headers.get('cache-control'), 'no-store');
const bumpedBody = await bumped.json();
assert.equal(bumpedBody.profilePath, '/en/u/profile-1');
assert.equal(bumpedBody.cardColor, '#c1d5e9');
assert.equal(
  new Date(bumpedBody.nextBumpAt).getTime() -
    new Date(bumpedBody.lastBumpedAt).getTime(),
  3 * hour,
);

const premiumBump = await call({ discordUserId: '333' });
assert.equal(premiumBump.status, 200);
const premiumBody = await premiumBump.json();
assert.equal(premiumBody.cardColor, '#f9a8cf');
assert.equal(
  new Date(premiumBody.nextBumpAt).getTime() -
    new Date(premiumBody.lastBumpedAt).getTime(),
  90 * 60 * 1000,
);

assert.deepEqual(
  bumps.map(([userId]) => userId),
  ['user-1', 'user-3'],
);
assert.deepEqual(
  events.map(({ name, userId, metadata }) => [name, userId, metadata]),
  [
    ['profile.bump', 'user-1', { premium: false, source: 'bot' }],
    ['profile.bump', 'user-3', { premium: true, source: 'bot' }],
  ],
);

console.log('bot bump passed');
