import sharp from 'sharp';
import { DISCORD_CARD_HEIGHT, DISCORD_CARD_WIDTH } from '../types';
import { replaceFirstFrame } from './gif';
import { changedBox, type Pixels } from './pixels';

const WIDTH = DISCORD_CARD_WIDTH;
const HEIGHT = DISCORD_CARD_HEIGHT;
const TENS = '12345';
const ONES = '123456789';
const POSITIONS = [0, 1, 3, 4];

export const CLOCK_PLACEHOLDER = '00:00';

export const CLOCK_TIMES = [
  CLOCK_PLACEHOLDER,
  ...[...TENS].map((digit) => `${digit}0:${digit}0`),
  ...[...ONES].map((digit) => `0${digit}:0${digit}`),
];

export const encodeClockSheet = async (frame: Pixels, shots: Pixels[]) => {
  const boxes = shots.flatMap((shot) => changedBox(shot, shots[0]) ?? []);
  const top = Math.min(HEIGHT, ...boxes.map(({ y }) => y));
  const height =
    Math.max(top, ...boxes.map(({ y, height }) => y + height)) - top;
  const row = WIDTH * 4;
  const sheet = new Uint8ClampedArray(row * (HEIGHT + shots.length * height));
  sheet.set(frame);
  for (const [index, shot] of shots.entries())
    sheet.set(
      shot.subarray(top * row, (top + height) * row),
      (HEIGHT + index * height) * row,
    );
  const png = await sharp(sheet, {
    raw: { width: WIDTH, height: sheet.length / row, channels: 4 },
  })
    .png()
    .toBuffer();
  return { png, top };
};

export const decodeClockSheet = async (png: Buffer) =>
  new Uint8ClampedArray(await sharp(png).ensureAlpha().raw().toBuffer());

const splitColumn = (bands: Pixels[], zero: Pixels) => {
  const columns = new Set<number>();
  for (const band of bands)
    for (let at = 0; at < zero.length; at += 4)
      if (
        band[at] !== zero[at] ||
        band[at + 1] !== zero[at + 1] ||
        band[at + 2] !== zero[at + 2] ||
        band[at + 3] !== zero[at + 3]
      )
        columns.add((at / 4) % WIDTH);
  const sorted = [...columns].sort((a, b) => a - b);
  let split = 0;
  let gap = -1;
  for (let index = 1; index < sorted.length; index++) {
    if (sorted[index] - sorted[index - 1] <= gap) continue;
    gap = sorted[index] - sorted[index - 1];
    split = (sorted[index] + sorted[index - 1]) / 2;
  }
  return split;
};

export const clockFrame = (sheet: Pixels, top: number, time: string) => {
  const row = WIDTH * 4;
  const frame = sheet.slice(0, HEIGHT * row);
  const height = (sheet.length / row - HEIGHT) / CLOCK_TIMES.length;
  if (!height) return frame;
  const band = (index: number) =>
    sheet.subarray(
      (HEIGHT + index * height) * row,
      (HEIGHT + (index + 1) * height) * row,
    );
  const zero = band(0);
  const groups = [
    { bands: [...TENS].map((_, index) => band(1 + index)), positions: [0, 2] },
    {
      bands: [...ONES].map((_, index) => band(1 + TENS.length + index)),
      positions: [1, 3],
    },
  ];
  const change = new Int16Array(zero.length);
  for (const { bands, positions } of groups) {
    const split = splitColumn(bands, zero);
    positions.forEach((position, side) => {
      const digit = Number(time[POSITIONS[position]]);
      if (!digit) return;
      const shown = bands[digit - 1];
      for (let at = 0; at < zero.length; at++)
        if ((at >> 2) % WIDTH < split !== Boolean(side))
          change[at] += shown[at] - zero[at];
    });
  }
  for (let at = 0; at < zero.length; at++)
    if (change[at]) frame[top * row + at] += change[at];
  return frame;
};

export const stampClock = async (
  gif: Buffer,
  sheet: Pixels,
  top: number,
  time: string,
) => {
  const live = clockFrame(sheet, top, time);
  const box = changedBox(live, sheet.subarray(0, live.length));
  return box ? replaceFirstFrame(gif, live, box) : gif;
};

export const clockStill = (sheet: Pixels, top: number, time: string) =>
  sharp(clockFrame(sheet, top, time), {
    raw: { width: WIDTH, height: HEIGHT, channels: 4 },
  })
    .png()
    .toBuffer();
