import { expect, test } from 'bun:test';
import sharp from 'sharp';
import { encodeWebp } from '../scripts/bot-card/webp';

test('WebP preserves odd offsets, transparency and holds across batches', async () => {
  const width = 934;
  const height = 320;
  const start = new Uint8ClampedArray(width * height * 4);
  const targets = [start, start, start.slice()];
  for (let i = 1; i <= 34; i++) {
    const pixels = start.slice();
    pixels.set([127, 51, 255, 255], (width * 7 + 2 * i + 1) * 4);
    targets.push(pixels);
  }
  targets.push(start);
  const webp = await encodeWebp(
    {
      frames: targets.length,
      paint: (index) => targets[index],
      delay: () => 40,
    },
    true,
  );
  const image = sharp(webp, { animated: true });
  const meta = await image.metadata();
  expect([meta.width, meta.pageHeight, meta.loop]).toEqual([width, height, 0]);
  expect(meta.delay).toEqual([120, ...Array(35).fill(40)]);
  const decoded = await image.ensureAlpha().raw().toBuffer();
  for (const [index, target] of targets.slice(2).entries()) {
    const offset = index * target.length;
    expect(
      decoded
        .subarray(offset, offset + target.length)
        .equals(Buffer.from(target.buffer)),
    ).toBe(true);
  }
});
