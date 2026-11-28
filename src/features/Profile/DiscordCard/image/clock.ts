import sharp from 'sharp';
import { DISCORD_CARD_HEIGHT, DISCORD_CARD_WIDTH } from '../types';
import { replaceFirstFrame } from './gif';
import { type Box, changedBox, cropSprite, type Pixels } from './pixels';

const WIDTH = DISCORD_CARD_WIDTH;
const HEIGHT = DISCORD_CARD_HEIGHT;
const POSITIONS = [0, 1, 3, 4];
const DIGITS = ['12', '123456789', '12345', '123456789'];

export type ClockDigit = { box: Box; pixels: Pixels };

export const CLOCK_PLACEHOLDER = '00:00';

export const CLOCK_FRAME = 'clock-frame.png';

const digitFile = (position: number, digit: string) =>
  `clock-${position}${digit}.png`;

export const CLOCK_FILES = [
  CLOCK_FRAME,
  ...DIGITS.flatMap((digits, position) =>
    [...digits].map((digit) => digitFile(position, digit)),
  ),
];

export const clockDigitFiles = (time: string) =>
  POSITIONS.flatMap((at, position) =>
    time[at] === '0' ? [] : [digitFile(position, time[at])],
  );

export const clockDigitTime = (file: string) => {
  const [, position, digit] = /^clock-(\d)(\d)\.png$/.exec(file) ?? [];
  if (!DIGITS[Number(position)]?.includes(digit)) return;
  const time = [...CLOCK_PLACEHOLDER];
  time[POSITIONS[Number(position)]] = digit;
  return time.join('');
};

const png = (pixels: Pixels, width: number, height: number) =>
  sharp(pixels, { raw: { width, height, channels: 4 } })
    .png()
    .toBuffer();

export const encodeClockFrame = (frame: Pixels) => png(frame, WIDTH, HEIGHT);

export const encodeClockDigit = async (zero: Pixels, shot: Pixels) => {
  const box = changedBox(shot, zero) ?? { x: 0, y: 0, width: 1, height: 1 };
  const pair = new Uint8ClampedArray(box.width * box.height * 8);
  pair.set(cropSprite(zero, WIDTH, box).pixels);
  pair.set(cropSprite(shot, WIDTH, box).pixels, box.width * box.height * 4);
  return {
    png: await png(pair, box.width, box.height * 2),
    box: [box.x, box.y, box.width, box.height].join(','),
  };
};

export const decodeClockImage = async (png: Buffer) =>
  new Uint8ClampedArray(await sharp(png).ensureAlpha().raw().toBuffer());

export const clockBox = (header: string): Box => {
  const [x, y, width, height] = header.split(',').map(Number);
  return { x, y, width, height };
};

export const clockFrame = (frame: Pixels, digits: ClockDigit[]) => {
  const change = new Int16Array(frame.length);
  for (const { box, pixels } of digits) {
    const span = box.width * 4;
    const shown = box.height * span;
    for (let row = 0; row < box.height; row++) {
      const start = ((box.y + row) * WIDTH + box.x) * 4;
      for (let at = 0; at < span; at++)
        change[start + at] +=
          pixels[shown + row * span + at] - pixels[row * span + at];
    }
  }
  const live = frame.slice();
  for (let at = 0; at < change.length; at++)
    if (change[at]) live[at] += change[at];
  return live;
};

export const stampClock = async (
  gif: Buffer,
  frame: Pixels,
  digits: ClockDigit[],
) => {
  const live = clockFrame(frame, digits);
  const box = changedBox(live, frame);
  return box ? replaceFirstFrame(gif, live, box) : gif;
};

export const clockStill = (frame: Pixels, digits: ClockDigit[]) =>
  png(clockFrame(frame, digits), WIDTH, HEIGHT);
