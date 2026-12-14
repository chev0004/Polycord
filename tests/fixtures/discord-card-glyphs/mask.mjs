import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import sharp from 'sharp';

const mask = (png) =>
  sharp(png)
    .trim({ background: '#00000000' })
    .resize(96, 48, { fit: 'fill' })
    .extractChannel(3)
    .raw()
    .toBuffer();

export const assertCardGlyphs = async (png, fixture, tolerance = 0.2) => {
  const reference = await readFile(
    new URL(`./${fixture}.png`, import.meta.url),
  );
  const [actual, expected] = await Promise.all([mask(png), mask(reference)]);
  let difference = 0;
  let coverage = 0;
  for (let index = 0; index < actual.length; index++) {
    difference += Math.abs(actual[index] - expected[index]);
    coverage += actual[index] + expected[index];
  }
  const error = difference / coverage;
  assert.ok(error < tolerance, `${fixture} glyph coverage differs by ${error}`);
};

export const glyphsFromFrame = async (image, box) => {
  const { data, info } = await sharp(image)
    .extract(box)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const background = data[0];
  let contrast = 0;
  for (let at = 0; at < data.length; at += 4)
    contrast = Math.max(contrast, Math.abs(data[at] - background));
  for (let at = 0; at < data.length; at += 4) {
    const coverage = Math.abs(data[at] - background) / contrast;
    data[at + 3] = coverage > 0.12 ? Math.round(coverage * 255) : 0;
    data.fill(0, at, at + 3);
  }
  return sharp(data, { raw: info }).png().toBuffer();
};
