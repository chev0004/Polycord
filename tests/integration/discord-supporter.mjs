import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { randomInt } from 'node:crypto';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
process.env.POLYCORD_PREMIUM_USER_IDS = '';
process.env.POLYCORD_BOT_KEY = 'bot-test-key';
mock.module('server-only', () => ({}));
const { db } = await import('../../src/db/client');
const {
  discordAppSubscriptions,
  discordPurchases,
  discordSupporterRoles,
  users,
} = await import('../../src/db/schema');
const {
  extendPremiumGrant,
  isPremiumAccount,
  premiumAccountSql,
  revokePremiumGrant,
} = await import('../../src/db/billing');
const { upsertDiscordUser, getUserByDiscordId } = await import(
  '../../src/db/profiles'
);
const { deleteAccountByUserId } = await import('../../src/db/account');
const { POST } = await import('../../src/app/api/bot/supporter/route');
const { and, eq, inArray } = await import('drizzle-orm');

const discordIds = [];
const discordId = () => {
  const id = `9${randomInt(1e13, 1e14)}`;
  discordIds.push(id);
  return id;
};
const run = randomInt(4_000_000);
const messageId = (discordUserId, date) =>
  String(
    (BigInt(Date.parse(date) - 1420070400000) << 22n) +
      BigInt(run + discordIds.indexOf(discordUserId)),
  );

const send = (body, authorization = 'Bearer bot-test-key') =>
  POST(
    new Request('http://localhost:3000/api/bot/supporter', {
      method: 'POST',
      headers: authorization ? { authorization } : {},
      body: typeof body === 'string' ? body : JSON.stringify(body),
    }),
  );
const report = async (body) => {
  const response = await send(body);
  assert.equal(response.status, 204, JSON.stringify(body));
  assert.equal(response.headers.get('cache-control'), 'no-store');
};
const role = (discordUserId, held) =>
  report({ type: 'role', discordUserId, held });
const purchase = (discordUserId, date) =>
  report({
    type: 'purchase',
    discordUserId,
    messageId: messageId(discordUserId, date),
  });
const members = (...discordUserIds) =>
  report({ type: 'members', discordUserIds });
let entitlements = 0;
const entitlementId = () =>
  String(10n ** 18n + BigInt(run) * 1000n + BigInt(entitlements++));
const subscribe = (discordUserId, id, endsAt = null) =>
  report({ type: 'subscription', entitlementId: id, discordUserId, endsAt });
const refund = (id) =>
  report({ type: 'subscription_removed', entitlementId: id });
const subscriptions = (...list) =>
  report({
    type: 'subscriptions',
    subscriptions: list.map(([discordUserId, id, endsAt = null]) => ({
      entitlementId: id,
      discordUserId,
      endsAt,
    })),
  });

const signUp = (id) => upsertDiscordUser({ id, name: 'Supporter test' });
const state = async (id) => {
  const user = await getUserByDiscordId(id);
  const matched = await db
    .select({ id: users.id })
    .from(users)
    .where(and(eq(users.discordUserId, id), premiumAccountSql()));
  assert.equal(matched.length === 1, isPremiumAccount(user));
  return {
    premium: isPremiumAccount(user),
    role: user.discordSupporterRole,
    paidUntil: user.discordPaidUntil?.toISOString() ?? null,
    app: user.discordAppSubscribed,
    appUntil: user.discordAppUntil?.toISOString() ?? null,
  };
};
const none = {
  premium: false,
  role: false,
  paidUntil: null,
  app: false,
  appUntil: null,
};

try {
  const trial = discordId();
  const buyer = discordId();
  const early = discordId();
  const lapsed = discordId();
  await signUp(trial);
  const buyerAccount = await signUp(buyer);
  await signUp(lapsed);
  assert.deepEqual(await state(trial), none);

  const valid = { type: 'role', discordUserId: trial, held: true };
  for (const authorization of [null, 'Bearer wrong']) {
    assert.equal((await send(valid, authorization)).status, 401);
  }
  for (const body of [
    'not json',
    {},
    { ...valid, type: 'unknown' },
    { ...valid, discordUserId: 'abc' },
    { ...valid, held: 'yes' },
    { type: 'members' },
    { type: 'purchase', discordUserId: trial },
    { type: 'purchase', discordUserId: trial, messageId: 'abc' },
    { type: 'subscription', discordUserId: trial, entitlementId: '1' },
    {
      type: 'subscription',
      discordUserId: trial,
      entitlementId: '1',
      endsAt: 'soon',
    },
    { type: 'subscription_removed', entitlementId: 'abc' },
    { type: 'subscriptions', subscriptions: [{ discordUserId: trial }] },
  ]) {
    const response = await send(body);
    assert.equal(response.status, 400, JSON.stringify(body));
    assert.equal(response.headers.get('cache-control'), 'no-store');
  }
  assert.deepEqual(await state(trial), none);

  await role(trial, true);
  await role(trial, true);
  assert.deepEqual(await state(trial), { ...none, premium: true, role: true });
  await role(trial, false);
  assert.deepEqual(await state(trial), none);

  const december = '2090-12-18T12:00:00.000Z';
  await purchase(buyer, '2090-11-18T12:00:00.000Z');
  await role(buyer, true);
  await role(buyer, false);
  assert.deepEqual(await state(buyer), {
    ...none,
    premium: true,
    paidUntil: december,
  });
  await role(buyer, true);
  await purchase(buyer, '2090-11-18T12:00:00.000Z');
  assert.equal((await state(buyer)).paidUntil, december);
  await purchase(buyer, december);
  await purchase(buyer, '2090-10-18T12:00:00.000Z');
  assert.equal((await state(buyer)).paidUntil, '2091-01-18T12:00:00.000Z');
  await report({
    type: 'purchase',
    discordUserId: trial,
    messageId: messageId(buyer, december),
  });
  assert.deepEqual(await state(trial), none);

  await purchase(lapsed, '2020-01-31T12:00:00.000Z');
  assert.deepEqual(await state(lapsed), {
    ...none,
    paidUntil: '2020-02-29T12:00:00.000Z',
  });

  const { id: trialId } = await getUserByDiscordId(trial);
  await extendPremiumGrant(trialId, 1, 'months', buyerAccount.id);
  await role(trial, true);
  await role(trial, false);
  assert.equal((await state(trial)).premium, true);
  await role(trial, true);
  await revokePremiumGrant(trialId);
  assert.equal((await state(trial)).premium, true);

  await purchase(early, '2090-11-18T12:00:00.000Z');
  await role(early, true);
  await signUp(early);
  const paidEarly = { ...none, premium: true, role: true, paidUntil: december };
  assert.deepEqual(await state(early), paidEarly);
  await signUp(early);
  assert.deepEqual(await state(early), paidEarly);
  const { id: earlyId } = await getUserByDiscordId(early);
  await deleteAccountByUserId(earlyId);
  await signUp(early);
  assert.deepEqual(await state(early), paidEarly);

  const later = discordId();
  await members(early, later, later);
  assert.equal((await state(trial)).role, false);
  assert.equal((await state(buyer)).role, false);
  assert.equal((await state(buyer)).premium, true);
  assert.equal((await state(early)).role, true);
  await signUp(later);
  assert.equal((await state(later)).premium, true);
  await members();
  assert.deepEqual(await state(later), none);
  assert.deepEqual(await state(early), { ...paidEarly, role: false });
  assert.deepEqual(await db.select().from(discordSupporterRoles), []);

  const subscriber = discordId();
  const unsigned = discordId();
  const both = discordId();
  await signUp(subscriber);
  await signUp(both);
  const first = entitlementId();
  await subscribe(subscriber, first);
  await subscribe(subscriber, first);
  const active = { ...none, premium: true, app: true };
  assert.deepEqual(await state(subscriber), active);
  await subscribe(subscriber, first, '2090-12-18T12:00:00.000Z');
  const cancelled = { ...none, premium: true, appUntil: december };
  assert.deepEqual(await state(subscriber), cancelled);
  await subscribe(subscriber, first, '2020-12-18T12:00:00+00:00');
  assert.deepEqual(await state(subscriber), {
    ...none,
    appUntil: '2020-12-18T12:00:00.000Z',
  });
  await subscribe(subscriber, first);
  await refund(first);
  assert.deepEqual(await state(subscriber), none);
  await refund(first);

  await purchase(both, '2090-11-18T12:00:00.000Z');
  await role(both, true);
  const bothApp = entitlementId();
  await subscribe(both, bothApp);
  await role(both, false);
  await refund(bothApp);
  assert.deepEqual(await state(both), {
    ...none,
    premium: true,
    paidUntil: december,
  });
  const { id: bothId } = await getUserByDiscordId(both);
  await extendPremiumGrant(bothId, 1, 'months', buyerAccount.id);
  await subscribe(both, bothApp);
  await revokePremiumGrant(bothId);
  assert.equal((await state(both)).app, true);

  const unsignedApp = entitlementId();
  await subscribe(unsigned, unsignedApp, '2090-12-18T12:00:00.000Z');
  await signUp(unsigned);
  assert.deepEqual(await state(unsigned), cancelled);
  const { id: unsignedId } = await getUserByDiscordId(unsigned);
  await deleteAccountByUserId(unsignedId);
  await signUp(unsigned);
  assert.deepEqual(await state(unsigned), cancelled);

  const second = entitlementId();
  await subscriptions([subscriber, second], [subscriber, second]);
  assert.deepEqual(await state(subscriber), active);
  assert.deepEqual(await state(unsigned), none);
  assert.equal((await state(both)).app, false);
  await subscriptions();
  assert.deepEqual(await state(subscriber), none);
  assert.deepEqual(await db.select().from(discordAppSubscriptions), []);

  console.log('discord supporter passed');
} finally {
  await db.delete(users).where(inArray(users.discordUserId, discordIds));
  await db
    .delete(discordPurchases)
    .where(inArray(discordPurchases.discordUserId, discordIds));
  await db
    .delete(discordAppSubscriptions)
    .where(inArray(discordAppSubscriptions.discordUserId, discordIds));
  await db.$client.end();
}
