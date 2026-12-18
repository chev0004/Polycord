import sharp from 'sharp';
import {
  type Box,
  changedBox,
  type Pixels,
} from '@/features/Profile/DiscordCard/image/pixels';
import {
  DISCORD_CARD_HEIGHT as HEIGHT,
  DISCORD_CARD_WIDTH as WIDTH,
} from '@/features/Profile/DiscordCard/types';

const FULL = { x: 0, y: 0, width: WIDTH, height: HEIGHT };
const BATCH = 32;

const chunk = (type: string, ...parts: Buffer[]) => {
  const header = Buffer.alloc(8);
  header.write(type);
  header.writeUInt32LE(
    parts.reduce((size, part) => size + part.length, 0),
    4,
  );
  return Buffer.concat([header, ...parts]);
};

const canvas = Buffer.alloc(10);
canvas[0] = 0x12;
canvas.writeUIntLE(WIDTH - 1, 4, 3);
canvas.writeUIntLE(HEIGHT - 1, 7, 3);

const patch = (pixels: Pixels, previous: Pixels | undefined, box: Box) => {
  // WebP stores patch origins in units of two pixels.
  const x = box.x & ~1;
  const y = box.y & ~1;
  const width = box.width + box.x - x;
  const height = box.height + box.y - y;
  const header = Buffer.alloc(16);
  header.writeUIntLE(x / 2, 0, 3);
  header.writeUIntLE(y / 2, 3, 3);
  header.writeUIntLE(width - 1, 6, 3);
  header.writeUIntLE(height - 1, 9, 3);
  const raw = { width, height, channels: 4 as const };
  if (!previous) return { header, raw, data: pixels };
  const before = new Uint32Array(
    previous.buffer,
    previous.byteOffset,
    WIDTH * HEIGHT,
  );
  const after = new Uint32Array(
    pixels.buffer,
    pixels.byteOffset,
    WIDTH * HEIGHT,
  );
  const delta = new Uint32Array(width * height);
  let replace = false;
  for (let row = 0; row < height; row++) {
    const start = (y + row) * WIDTH + x;
    for (let col = 0; col < width; col++) {
      const at = start + col;
      if (before[at] === after[at]) continue;
      if (pixels[at * 4 + 3] !== 255) replace = true;
      delta[row * width + col] = after[at];
    }
  }
  // Blending cannot erase a pixel or restore partial transparency.
  if (replace) {
    header[15] = 2;
    for (let row = 0; row < height; row++) {
      const start = (y + row) * WIDTH + x;
      delta.set(after.subarray(start, start + width), row * width);
    }
  }
  return { header, raw, data: new Uint8Array(delta.buffer) };
};

const bitstream = (image: Buffer) => {
  // ANMF takes the compressed chunks without the still image's RIFF and VP8X headers.
  const start = image.toString('ascii', 12, 16) === 'VP8X' ? 30 : 12;
  return image.subarray(start);
};

type Animation = {
  frames: number;
  paint: (index: number) => Pixels;
  delay: (index: number) => number;
};

export const encodeWebp = async (
  { frames, paint, delay }: Animation,
  losslessMotion: boolean,
) => {
  const headers: Buffer[] = [];
  const images: Buffer[] = [];
  const pending: Promise<Buffer>[] = [];
  let previous: Pixels | undefined;
  for (let index = 0; index < frames; index++) {
    const pixels = paint(index);
    const box = previous
      ? pixels !== previous && changedBox(pixels, previous)
      : FULL;
    if (box) {
      const { header, data, raw } = patch(pixels, previous, box);
      headers.push(header);
      const lossless = !previous || losslessMotion;
      pending.push(
        sharp(data, { raw })
          .webp({ effort: lossless ? 1 : 0, lossless, quality: 85 })
          .toBuffer()
          .then(bitstream),
      );
      if (pending.length === BATCH)
        images.push(...(await Promise.all(pending.splice(0))));
    }
    previous = pixels;
    const header = headers[headers.length - 1];
    header.writeUIntLE(header.readUIntLE(12, 3) + delay(index), 12, 3);
  }
  images.push(...(await Promise.all(pending)));
  return chunk(
    'RIFF',
    Buffer.from('WEBP'),
    chunk('VP8X', canvas),
    chunk('ANIM', Buffer.alloc(6)),
    ...headers.map((header, index) => chunk('ANMF', header, images[index])),
  );
};
