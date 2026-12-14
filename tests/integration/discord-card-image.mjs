import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import { createHash, randomUUID } from 'node:crypto';
import {
  assertCardGlyphs,
  glyphsFromFrame,
} from '../fixtures/discord-card-glyphs/mask.mjs';

const url = new URL(process.env.TEST_DATABASE_URL);
assert.ok(['localhost', '127.0.0.1'].includes(url.hostname));
process.env.DATABASE_URL = url.href;
process.env.POLYCORD_PREMIUM_USER_IDS = '';
process.env.POLYCORD_ANALYTICS_DISABLED = 'true';
mock.module('server-only', () => ({}));
const nextServer = await import('next/server');
const afterSave = [];
mock.module('next/server', () => ({
  ...nextServer,
  after: (task) => afterSave.push(task),
}));
const stored = new Map();
let storageDown = false;
mock.module('@netlify/blobs', () => ({
  getStore: () => {
    if (storageDown) throw new Error('storage down');
    return {
      get: async (key) => stored.get(key) ?? null,
      set: async (key, value) => stored.set(key, value),
      list: async ({ prefix }) => ({
        blobs: [...stored.keys()]
          .filter((key) => key.startsWith(prefix))
          .map((key) => ({ key })),
      }),
      delete: async (key) => stored.delete(key),
    };
  },
}));
let currentUser = null;
mock.module('@/lib/auth', () => ({
  getActiveUser: async () => currentUser,
  getCurrentUser: async () => currentUser,
  clearSessionCookie: () => {},
}));
const { db } = await import('../../src/db/client');
const { profiles, users } = await import('../../src/db/schema');
const { getProfileByDiscordUserId, getPublicProfileById } = await import(
  '../../src/db'
);
const { POST, DELETE: deleteProfile } = await import(
  '../../src/app/api/profile/route'
);
const { DELETE: deleteAccount } = await import(
  '../../src/app/api/account/route'
);
const { GET } = await import(
  '../../src/app/api/discord-card/[id]/[version]/[file]/route'
);
const { discordCardFor, discordCardImagePath } = await import(
  '../../src/lib/discordCard'
);
const { buildDiscordCardData, ENGLISH_CARD_LABELS } = await import(
  '../../src/features/Profile/DiscordCard/data'
);
const { renderDiscordCardPart, renderDiscordCardStill } = await import(
  '../../src/features/Profile/DiscordCard/image/render'
);
const { BASE_PARTS, joinFrames } = await import(
  '../../src/features/Profile/DiscordCard/image/gif'
);
const { CLOCK_FRAME } = await import(
  '../../src/features/Profile/DiscordCard/image/clock'
);
const { DISCORD_CARDS } = await import('../../src/constants/discordCards');
const { eq, inArray } = await import('drizzle-orm');
process.env.AWS_LAMBDA_FUNCTION_NAME = 'discord-card-image-test';
const { default: sharp } = await import('sharp');

const [member] = await db
  .insert(users)
  .values({
    discordUserId: randomUUID().replaceAll('-', ''),
    discordUsername: 'card-image-test',
    displayName: 'Card image test',
  })
  .returning();
currentUser = {
  id: member.discordUserId,
  accountId: member.id,
  name: member.displayName,
  username: member.discordUsername,
};
const save = (extra) =>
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
        bio: 'An isolated discord card image profile.',
        tags: ['Anime', 'Cooking'],
        country: 'JP',
        timezone: 'Asia/Tokyo',
        availability: { days: 'weekdays', from: '18:00', to: '22:00' },
        ...extra,
      }),
    }),
  );
const image = (path) => {
  const [, , , id, version, file] = path.split('/');
  return GET(new Request(`http://localhost${path}`), {
    params: Promise.resolve({ id, version, file }),
  });
};
const fetchOnline = globalThis.fetch;
let cardFetches = null;
globalThis.fetch = (url, init) => {
  if (!String(url).includes('/api/discord-card/'))
    return fetchOnline(url, init);
  if (!cardFetches) return image(new URL(url).pathname);
  cardFetches.push(new URL(url).pathname);
  return new Response();
};
const runAfterSave = async () => {
  cardFetches = [];
  for (const task of afterSave.splice(0)) await task();
  const fetched = cardFetches;
  cardFetches = null;
  return fetched;
};
const assertAnimation = async (bytes) => {
  const {
    width,
    height,
    pageHeight = height,
    delay,
    loop,
  } = await sharp(bytes, { pages: -1 }).metadata();
  assert.deepEqual([width, pageHeight, loop], [934, 320, 0]);
  assert.ok(delay.every((ms) => ms > 0 && ms % 40 === 0));
  return delay.reduce((sum, ms) => sum + ms, 0);
};
const storedFiles = () =>
  [...stored.keys()].map((key) => key.split('/')[2]).sort();
const row = async () =>
  getPublicProfileById(
    (await getProfileByDiscordUserId(member.discordUserId)).profile.id,
  );

try {
  process.env.POLYCORD_PREMIUM_USER_IDS = member.discordUserId;
  assert.equal((await save({ discordCard: 'metal' })).status, 200);
  const still = await row();
  const at1111 = new Date('2026-01-01T02:11:00Z');
  const at1945 = new Date('2026-01-01T10:45:00Z');
  const stillPath = discordCardImagePath(still, at1945);
  assert.match(stillPath, /\/\d+\.png$/);
  const png = await image(stillPath);
  assert.equal(png.status, 200);
  assert.equal(png.headers.get('content-type'), 'image/png');
  assert.match(
    png.headers.get('server-timing'),
    /^pc_db;dur=[\d.]+, pc_prepare;dur=[\d.]+, pc_draw;dur=[\d.]+, pc_encode;dur=[\d.]+$/,
  );
  const pasted = Buffer.from(await png.arrayBuffer());
  const { format, width, height } = await sharp(pasted).metadata();
  assert.deepEqual([format, width, height], ['png', 934, 320]);
  const pixels = (bytes) => sharp(bytes).ensureAlpha().raw().toBuffer();
  const drawn = await pixels(
    await renderDiscordCardStill(discordCardFor(still, at1945)),
  );
  const served = await pixels(pasted);
  assert.deepEqual(served, drawn);
  assert.equal(
    (await image(stillPath.replace(/\d+\.png$/, CLOCK_FRAME))).status,
    404,
  );
  assert.equal((await image(stillPath.replace(/png$/, 'gif'))).status, 404);
  assert.deepEqual(await runAfterSave(), []);

  assert.equal(
    (
      await save({
        discordCard: 'metal',
        targetLanguages: [
          { language: 'en', level: 'intermediate' },
          { language: 'ko', level: 'beginner' },
        ],
      })
    ).status,
    200,
  );
  const supporter = await row();
  assert.equal(discordCardFor(supporter).layout, 'metal');
  const supporterPath = discordCardImagePath(supporter, at1111);
  assert.deepEqual(
    await runAfterSave(),
    [...BASE_PARTS, CLOCK_FRAME].map((file) =>
      supporterPath.replace(/\d+\.gif$/, file),
    ),
  );
  assert.match(supporterPath, /\/\d+\.gif$/);
  assert.equal((await image(supporterPath.replace(/gif$/, 'png'))).status, 404);

  const response = await image(supporterPath);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get('content-type'), 'image/gif');
  assert.deepEqual(
    response.headers
      .get('server-timing')
      .split(', ')
      .map((span) => span.split(';')[0])
      .sort(),
    ['pc_cached', 'pc_compose', 'pc_db', 'pc_decode', 'pc_draw', 'pc_prepare'],
  );
  assert.equal(
    response.headers.get('cache-control'),
    'public, max-age=31536000, s-maxage=31536000, immutable',
  );
  const stamped = Buffer.from(await response.arrayBuffer());
  assert.equal(await assertAnimation(stamped), 5600);
  assert.deepEqual(storedFiles(), [...BASE_PARTS, CLOCK_FRAME].sort());
  const partPath = supporterPath.replace(/\d+\.gif$/, BASE_PARTS[0]);
  const kept = await image(partPath);
  assert.match(
    kept.headers.get('server-timing'),
    /^pc_db;dur=[\d.]+, pc_stored;dur=[\d.]+$/,
  );
  assert.deepEqual(
    Buffer.from(await kept.arrayBuffer()),
    Buffer.from(
      await renderDiscordCardPart(discordCardFor(supporter, new Date(0)), 0),
    ),
  );
  process.env.DISCORD_CARD_DRAWING = 'changed';
  assert.match(
    (await image(partPath)).headers.get('server-timing'),
    /pc_prepare/,
  );
  assert.deepEqual(storedFiles(), [BASE_PARTS[0]]);
  storageDown = true;
  const unstored = await image(supporterPath);
  assert.deepEqual(Buffer.from(await unstored.arrayBuffer()), stamped);
  storageDown = false;
  const part = await image(supporterPath.replace(/\d+\.gif$/, 'base-1.bin'));
  assert.equal(part.status, 200);
  assert.equal(part.headers.get('content-type'), 'application/octet-stream');
  assert.equal(
    (await image(supporterPath.replace(/\d+\.gif$/, 'base-4.bin'))).status,
    404,
  );
  const base = joinFrames(
    await Promise.all(
      BASE_PARTS.map(async (file) =>
        Buffer.from(
          await (
            await image(supporterPath.replace(/\d+\.gif$/, file))
          ).arrayBuffer(),
        ),
      ),
    ),
  );
  assert.equal(await assertAnimation(base), 5600);
  assert.notDeepEqual(base, stamped);
  const later = await image(discordCardImagePath(supporter, at1945));
  assert.equal(later.status, 200);
  assert.notDeepEqual(
    await pixels(stamped),
    await pixels(Buffer.from(await later.arrayBuffer())),
  );
  assert.equal(
    (await image(supporterPath.replace(/\d+\.gif$/, 'clock-17.png'))).status,
    404,
  );
  assert.equal(
    (await image(supporterPath.replace(/\d+\.gif$/, 'base.gif'))).status,
    404,
  );
  assert.equal(
    (await image(supporterPath.replace(/[^/]+\/(\d+\.gif)$/, 'old/$1'))).status,
    404,
  );
  assert.equal(
    (
      await save({
        discordCard: 'greeting',
        primaryLanguage: 'hi',
        targetLanguages: [
          { language: 'bn', level: 'intermediate' },
          { language: 'ar', level: 'beginner' },
        ],
      })
    ).status,
    200,
  );
  const shaped = await row();
  const shapedPath = discordCardImagePath(shaped, at1111);
  const shapedCard = discordCardFor(shaped, at1111);
  const legacyLook = createHash('sha256')
    .update(
      JSON.stringify([
        shapedCard.banner,
        shapedCard.accent,
        shapedCard.data.avatarUrl,
        'shaped',
      ]),
    )
    .digest('base64url')
    .slice(0, 8);
  const oldPath = shapedPath.replace(
    /-greeting-[\w-]{8}-/,
    `-greeting-${legacyLook}-`,
  );
  assert.notEqual(oldPath, shapedPath);
  assert.equal((await image(oldPath)).status, 404);
  await runAfterSave();
  const shapedResponse = await image(shapedPath);
  assert.equal(shapedResponse.status, 200);
  const shapedGif = Buffer.from(await shapedResponse.arrayBuffer());
  await assertCardGlyphs(
    await glyphsFromFrame(shapedGif, {
      left: 352,
      top: 78,
      width: 95,
      height: 38,
    }),
    'hi-greeting',
  );

  const chineseCard = await renderDiscordCardStill({
    ...shapedCard,
    banner: '#c1d5e9',
    data: buildDiscordCardData({
      name: 'Card image test',
      primaryLanguage: 'zh',
      targetLanguages: [{ language: 'yue', level: 'intermediate' }],
      tags: ['Anime', 'Cooking'],
      locale: 'en',
      labels: ENGLISH_CARD_LABELS,
    }),
  });
  await assertCardGlyphs(
    await glyphsFromFrame(chineseCard, {
      left: 352,
      top: 82,
      width: 95,
      height: 40,
    }),
    'zh-greeting',
  );
  await assertCardGlyphs(
    await glyphsFromFrame(chineseCard, {
      left: 691,
      top: 185,
      width: 100,
      height: 40,
    }),
    'yue-greeting',
  );

  for (const layout of DISCORD_CARDS) {
    const animation =
      layout === 'greeting'
        ? shapedGif
        : joinFrames(
            await Promise.all(
              BASE_PARTS.map((_, part) =>
                renderDiscordCardPart({ ...shapedCard, layout }, part),
              ),
            ),
          );
    assert.equal(
      await assertAnimation(animation),
      layout === 'now-playing' ? 16800 : 5600,
      layout,
    );
    if (layout === 'classic') {
      await assertCardGlyphs(
        await glyphsFromFrame(animation, {
          left: 52,
          top: 256,
          width: 37,
          height: 25,
        }),
        'hi-name-small',
        0.32,
      );
    }
  }

  process.env.POLYCORD_PREMIUM_USER_IDS = '';
  const ended = await row();
  assert.equal(discordCardFor(ended).layout, 'classic');
  assert.notEqual(discordCardImagePath(ended), supporterPath);

  const card = discordCardFor(ended).data;
  assert.equal(card.handle, '@card-image-test');
  assert.ok(card.time);
  assert.equal(card.availability.days, 'Weekdays');

  const before = discordCardImagePath(ended);
  await new Promise((resolve) => setTimeout(resolve, 10));
  assert.ok(stored.size);
  assert.equal(
    (
      await save({
        discordCard: 'rank',
        allowAnonymousCopy: false,
        displayTimezone: false,
        displayAvailability: false,
      })
    ).status,
    200,
  );
  await runAfterSave();
  assert.equal(stored.size, 0);
  const hidden = await row();
  assert.notEqual(discordCardImagePath(hidden), before);
  assert.equal(discordCardFor(hidden).layout, 'rank');
  const shown = discordCardFor(hidden).data;
  assert.equal(shown.handle, '');
  assert.equal(shown.time, '');
  assert.equal(shown.availability, undefined);

  await db
    .update(profiles)
    .set({ isPublic: false })
    .where(eq(profiles.id, hidden.profile.id));
  const version = discordCardImagePath(hidden).split('/')[4];
  for (const id of [hidden.profile.id, randomUUID(), 'not-a-profile'])
    assert.equal(
      (await image(`/api/discord-card/${id}/${version}/0.gif`)).status,
      404,
    );

  const seed = () =>
    stored.set(`${member.id}/old/base-0.bin`, new ArrayBuffer(1));
  seed();
  assert.equal((await deleteProfile()).status, 200);
  assert.equal(stored.size, 0);
  seed();
  const confirmed = new Request('http://localhost/api/account', {
    method: 'DELETE',
    body: JSON.stringify({ confirmation: 'DELETE' }),
  });
  assert.equal((await deleteAccount(confirmed)).status, 200);
  assert.equal(stored.size, 0);

  console.log('discord card image passed');
} finally {
  await db.delete(users).where(inArray(users.id, [member.id]));
}
process.exit(0);
