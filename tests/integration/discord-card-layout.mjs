import { mock } from 'bun:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';

export const assertAnimation = async (bytes) => {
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

if (import.meta.main) {
  mock.module('server-only', () => ({}));
  const { renderDiscordCardPart } = await import(
    '../../src/features/Profile/DiscordCard/image/render'
  );
  const { BASE_PARTS, joinFrames } = await import(
    '../../src/features/Profile/DiscordCard/image/gif'
  );
  const card = JSON.parse(process.env.DISCORD_CARD);
  await assertAnimation(
    joinFrames(
      await Promise.all(
        BASE_PARTS.map((_, part) => renderDiscordCardPart(card, part)),
      ),
    ),
  );
}
