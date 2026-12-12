import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
process.env.AUTH_SECRET = 'isolated-security-test';
process.env.POLYCORD_ANALYTICS_DISABLED = 'true';
mock.module('server-only', () => ({}));
const removedCards = [];
mock.module('@/lib/discordCardStore', () => ({
  removeDiscordCardFiles: async (id) => removedCards.push(id),
}));
let cookie;
mock.module('next/headers', () => ({
  cookies: async () => ({ get: () => cookie && { value: cookie } }),
}));

const { db } = await import('../../src/db/client');
const schema = await import('../../src/db/schema');
const { eq, inArray } = await import('drizzle-orm');
const { bumpProfileForUser, upsertDiscordUser } = await import(
  '../../src/db/profiles'
);
const { createReport } = await import('../../src/db/safety');
const { grantModerator, hasStaffRole } = await import(
  '../../src/db/moderation'
);
const { createSessionCookieValue } = await import('../../src/lib/auth-session');
const { POST: saveSettings } = await import('../../src/app/api/settings/route');
const { POST: saveProfile } = await import('../../src/app/api/profile/route');
const { POST: moderate } = await import(
  '../../src/app/api/admin/moderation/route'
);
const { POST: grantStaff } = await import(
  '../../src/app/api/admin/staff/route'
);
const { POST: grantPremium } = await import(
  '../../src/app/api/admin/premium/route'
);

const prefix = randomUUID().slice(0, 8);
const account = (name) =>
  upsertDiscordUser({ id: `${prefix}-${name}`, name: `${prefix} ${name}` });
const [owner, moderator, peer, member, reporter] = await Promise.all(
  ['owner', 'moderator', 'peer', 'member', 'reporter'].map(account),
);
const ids = [owner, moderator, peer, member, reporter].map(({ id }) => id);
process.env.POLYCORD_ADMIN_USER_IDS = owner.discordUserId;

const signIn = async (user) => {
  cookie = await createSessionCookieValue(
    { id: user.discordUserId, name: user.displayName },
    user.id,
  );
};
const post = (handler, body) =>
  handler(
    new Request('http://localhost/api/admin', {
      method: 'POST',
      headers: { origin: 'http://localhost', host: 'localhost' },
      body: JSON.stringify(body),
    }),
  );
const reportAgainst = async (target) =>
  (
    await createReport({
      reporterUserId: reporter.id,
      reportedUserId: target.id,
      reason: 'spam',
    })
  ).id;
const statusOf = async (reportId) =>
  (
    await db
      .select({ status: schema.reports.status })
      .from(schema.reports)
      .where(eq(schema.reports.id, reportId))
  )[0].status;
const dismiss = (target, reportId) =>
  post(moderate, {
    action: 'dismiss',
    userId: target.id,
    reportIds: [reportId],
  });

try {
  await grantModerator(moderator.id, owner.id);
  await grantModerator(peer.id, owner.id);
  const reportIds = {
    self: await reportAgainst(moderator),
    peer: await reportAgainst(peer),
    owner: await reportAgainst(owner),
    member: await reportAgainst(member),
  };

  await signIn(member);
  assert.equal((await dismiss(member, reportIds.member)).status, 404);
  assert.equal((await post(grantStaff, { userId: member.id })).status, 404);
  assert.equal(
    (await post(grantStaff, { discordId: member.discordUserId })).status,
    404,
  );
  assert.equal(await hasStaffRole(member.id), false);

  await signIn(moderator);
  for (const [target, reportId] of [
    [moderator, reportIds.self],
    [peer, reportIds.peer],
    [owner, reportIds.owner],
  ]) {
    assert.equal((await dismiss(target, reportId)).status, 403);
    assert.equal(await statusOf(reportId), 'pending');
  }
  assert.equal((await post(grantStaff, { userId: member.id })).status, 403);
  assert.equal(
    (
      await post(grantPremium, {
        userId: moderator.id,
        amount: 1,
        unit: 'years',
      })
    ).status,
    403,
  );
  assert.equal(await hasStaffRole(member.id), false);
  assert.equal((await dismiss(member, reportIds.member)).status, 200);
  assert.equal(await statusOf(reportIds.member), 'dismissed');

  await signIn(owner);
  assert.equal((await dismiss(moderator, reportIds.self)).status, 200);
  assert.equal(await statusOf(reportIds.self), 'dismissed');

  const profileOf = async () =>
    (
      await db
        .select()
        .from(schema.profiles)
        .where(eq(schema.profiles.userId, member.id))
    )[0];
  const voiceRows = async () =>
    (
      await db
        .select()
        .from(schema.voiceIntros)
        .where(eq(schema.voiceIntros.userId, member.id))
    ).length;
  const publish = async () => {
    await db
      .delete(schema.profiles)
      .where(eq(schema.profiles.userId, member.id));
    await db.insert(schema.profiles).values({
      userId: member.id,
      isPublic: true,
      primaryLanguage: 'en',
      targetLanguage: 'ja',
      proficiencyLevel: 'beginner',
      bio: 'hello there friend',
      tags: ['music', 'anime'],
      voiceIntroSeconds: 5,
    });
    await db
      .insert(schema.voiceIntros)
      .values({
        userId: member.id,
        mimeType: 'audio/webm',
        durationSeconds: 5,
        sizeBytes: 3,
        data: 'abc',
      })
      .onConflictDoNothing();
  };
  const strip = (target, fields) =>
    post(moderate, {
      action: 'delete_profile_content',
      userId: target.id,
      fields,
    });

  await publish();
  await signIn(moderator);
  assert.equal(
    (await post(moderate, { action: 'bump_profile', userId: member.id }))
      .status,
    403,
  );
  assert.equal((await profileOf()).lastBumpedAt, null);
  assert.equal((await strip(peer, ['tags'])).status, 403);
  assert.equal((await strip(member, [])).status, 400);
  assert.equal((await strip(member, ['tags'])).status, 200);
  assert.deepEqual((await profileOf()).tags, []);
  assert.equal((await profileOf()).isPublic, false);
  assert.equal((await profileOf()).bio, 'hello there friend');
  const settings = {
    isPublic: true,
    allowAnonymousCopy: true,
    displayTimezone: true,
    pushNotifications: false,
    profileInteractionAlert: false,
    profileViewAlert: false,
    productAnalytics: false,
    applicationLanguage: 'en',
    timeFormat: '24hr',
    languageDisplay: 'long',
  };
  await signIn(member);
  assert.equal((await post(saveSettings, settings)).status, 409);
  assert.equal((await profileOf()).isPublic, false);
  assert.equal(
    (await post(saveSettings, { ...settings, isPublic: false })).status,
    200,
  );
  assert.equal(
    (
      await post(saveProfile, {
        ...settings,
        displayAvailability: true,
        primaryLanguage: 'en',
        targetLanguages: [{ language: 'ja', level: 'beginner' }],
        bio: 'hello there friend',
      })
    ).status,
    200,
  );
  assert.equal((await profileOf()).requiresProfileSave, false);
  assert.equal((await profileOf()).isPublic, true);
  await signIn(moderator);
  await publish();
  assert.equal((await strip(member, ['voice', 'bio'])).status, 200);
  assert.equal((await profileOf()).voiceIntroSeconds, null);
  assert.equal((await profileOf()).bio, '');
  await signIn(member);
  assert.equal((await post(saveSettings, settings)).status, 409);
  await signIn(moderator);
  assert.equal((await profileOf()).isPublic, false);
  assert.equal(await voiceRows(), 0);
  await publish();
  assert.equal((await strip(member, ['profile'])).status, 200);
  assert.equal(await profileOf(), undefined);
  assert.equal(await voiceRows(), 0);
  assert.equal((await strip(member, ['profile'])).status, 404);
  assert.deepEqual(removedCards, [member.id, member.id, member.id]);

  await signIn(owner);
  assert.equal(
    (await post(moderate, { action: 'bump_profile', userId: member.id }))
      .status,
    404,
  );
  await signIn(moderator);
  await publish();
  const extraFields = [
    'primaryLanguage',
    'targetLanguages',
    'country',
    'timezone',
    'availability',
    'banner',
    'accent',
    'discordCard',
  ];
  const { id: profileId } = await profileOf();
  await db
    .update(schema.profiles)
    .set({
      country: 'JP',
      timezone: 'Asia/Tokyo',
      availabilityDays: 'weekdays',
      availabilityFrom: '08:00',
      availabilityTo: '10:00',
      cardColor: 'custom',
      customGradientFrom: '#112233',
      customGradientTo: '#445566',
      accentOverride: '#334455',
      discordCard: 'classic',
      proficiencyLevel: 'advanced',
    })
    .where(eq(schema.profiles.id, profileId));
  await db.insert(schema.profileTargetLanguages).values({
    profileId,
    language: 'ja',
    proficiencyLevel: 'advanced',
    position: 0,
  });
  assert.equal((await strip(member, extraFields)).status, 200);
  const edited = await profileOf();
  assert.equal(edited.isPublic, false);
  assert.equal(edited.requiresProfileSave, true);
  assert.equal(edited.primaryLanguage, '');
  assert.equal(edited.targetLanguage, '');
  assert.equal(edited.proficiencyLevel, 'beginner');
  assert.deepEqual(
    await db
      .select()
      .from(schema.profileTargetLanguages)
      .where(eq(schema.profileTargetLanguages.profileId, profileId)),
    [],
  );
  for (const field of [
    'country',
    'timezone',
    'availabilityDays',
    'availabilityFrom',
    'availabilityTo',
    'cardColor',
    'customGradientFrom',
    'customGradientTo',
    'accentOverride',
    'discordCard',
  ]) {
    assert.equal(edited[field], null, field);
  }
  assert.equal(edited.bio, 'hello there friend');
  assert.deepEqual(edited.tags, ['music', 'anime']);
  assert.equal(edited.voiceIntroSeconds, 5);
  assert.equal(await voiceRows(), 1);

  await signIn(owner);
  await publish();
  const pending = await reportAgainst(member);
  const lastMemberBump = new Date(Date.now() - 60_000);
  await bumpProfileForUser(member.id, lastMemberBump);
  assert.equal(
    (
      await post(moderate, {
        action: 'bump_profile',
        userId: member.id,
        reportIds: [pending],
      })
    ).status,
    200,
  );
  assert.ok((await profileOf()).lastBumpedAt > lastMemberBump);
  assert.deepEqual((await profileOf()).lastMemberBumpAt, lastMemberBump);
  assert.equal(await statusOf(pending), 'pending');
  assert.equal((await profileOf()).isPublic, true);
  const logged = await db
    .select()
    .from(schema.moderationActions)
    .where(eq(schema.moderationActions.targetUserId, member.id));
  assert.deepEqual(
    logged
      .filter(({ action }) => action === 'delete_profile_content')
      .map(({ profileFields }) => profileFields)
      .sort(),
    [['voice', 'bio'], ['profile'], ['tags'], extraFields].sort(),
  );

  console.log('moderation privilege boundaries passed');
} finally {
  await db
    .delete(schema.moderationActions)
    .where(inArray(schema.moderationActions.adminUserId, ids));
  await db.delete(schema.users).where(inArray(schema.users.id, ids));
  await db.$client.end();
}
