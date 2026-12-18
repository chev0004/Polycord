import { ImageResponse } from 'next/og';
import sharp from 'sharp';

export const rasterize = async (
  ...args: ConstructorParameters<typeof ImageResponse>
) => {
  const png = new ImageResponse(...args);
  return new Uint8ClampedArray(
    await sharp(await png.arrayBuffer())
      .ensureAlpha()
      .raw()
      .toBuffer(),
  );
};
