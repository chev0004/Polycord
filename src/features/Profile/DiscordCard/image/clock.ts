import sharp from 'sharp';
import { DISCORD_CARD_HEIGHT, DISCORD_CARD_WIDTH } from '../types';
import { replaceFirstFrame } from './gif';
import { changedBox, type Pixels } from './pixels';

export const CLOCK_PLACEHOLDER = '00:00';
export const CLOCK_FRAME = 'clock-frame.png';

export const encodeClockFrame = (frame: Pixels) =>
  sharp(frame, {
    raw: {
      width: DISCORD_CARD_WIDTH,
      height: DISCORD_CARD_HEIGHT,
      channels: 4,
    },
  })
    .png()
    .toBuffer();

export const decodeClockFrame = async (png: ArrayBuffer) =>
  new Uint8ClampedArray(
    await sharp(Buffer.from(png)).ensureAlpha().raw().toBuffer(),
  );

export const stampClock = async (
  gif: Buffer,
  reference: Pixels,
  current: Pixels,
) => {
  const box = changedBox(current, reference);
  return box ? replaceFirstFrame(gif, reference, current, box) : gif;
};
