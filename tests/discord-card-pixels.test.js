import { expect, mock, test } from 'bun:test';

mock.module('server-only', () => ({}));
const { changedBox, drawSprite } = await import(
  '../src/features/Profile/DiscordCard/image/pixels'
);

const WIDTH = 934;
const HEIGHT = 320;

const scan = (to, from) => {
  const next = new Uint32Array(to.buffer, to.byteOffset, to.length / 4);
  const last = new Uint32Array(from.buffer, from.byteOffset, from.length / 4);
  let left = WIDTH;
  let right = -1;
  let top = HEIGHT;
  let bottom = -1;
  for (let y = 0, index = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++, index++) {
      if (next[index] === last[index]) continue;
      if (x < left) left = x;
      if (x > right) right = x;
      if (y < top) top = y;
      bottom = y;
    }
  }
  return right < 0
    ? undefined
    : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
};

const frame = () => new Uint8ClampedArray(WIDTH * HEIGHT * 4);
const paint = (pixels, x, y) => {
  pixels[(y * WIDTH + x) * 4 + 1] = 7;
};

test('changedBox finds the same box as a full scan', () => {
  let seed = 11;
  const random = (max) => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % max;
  };
  const corners = [
    [0, 0],
    [WIDTH - 1, 0],
    [0, HEIGHT - 1],
    [WIDTH - 1, HEIGHT - 1],
  ];
  for (let round = 0; round < 60; round++) {
    const before = frame();
    const after = frame();
    const changes = round < 4 ? [corners[round]] : [];
    for (let i = 0; i < (round % 7) + (round < 4 ? 0 : 1); i++)
      changes.push([random(WIDTH), random(HEIGHT)]);
    for (const [x, y] of changes) paint(after, x, y);
    expect(changedBox(after, before)).toEqual(scan(after, before));
  }
  expect(changedBox(frame(), frame())).toBeUndefined();
});

test('integer sprite positions keep alpha and clip at the card edge', () => {
  const pixels = frame().fill(255);
  const sprite = {
    width: 2,
    height: 1,
    pixels: new Uint8ClampedArray([0, 0, 0, 255, 255, 0, 0, 128]),
  };
  drawSprite(pixels, sprite, -1, 0);
  expect([...pixels.slice(0, 8)]).toEqual([
    255, 127, 127, 255, 255, 255, 255, 255,
  ]);
  drawSprite(pixels, sprite, WIDTH - 1, HEIGHT - 1);
  expect([...pixels.slice(-4)]).toEqual([0, 0, 0, 255]);
});
