import { readFont } from './measure';

const EN_DASH = 0x2013;
const ZERO = 0x30;

const coordinate = (delta: number, short: number, same: number) => {
  if (delta === 0) return { flag: same, bytes: [] };
  if (Math.abs(delta) < 256)
    return { flag: short | (delta > 0 ? same : 0), bytes: [Math.abs(delta)] };
  return { flag: 0, bytes: [(delta >> 8) & 0xff, delta & 0xff] };
};

export const liftDash = (buffer: ArrayBuffer) => {
  const { view, table, glyph } = readFont(buffer);
  const long = view.getInt16(table('head') + 50) === 1;
  const start = (index: number) =>
    table('glyf') +
    (long
      ? view.getUint32(table('loca') + index * 4)
      : view.getUint16(table('loca') + index * 2) * 2);
  const middle = (index: number) =>
    (view.getInt16(start(index) + 4) + view.getInt16(start(index) + 8)) / 2;

  const dash = glyph(EN_DASH);
  const at = start(dash);
  const lift = Math.round(middle(glyph(ZERO)) - middle(dash));
  const instructions = at + 10 + view.getInt16(at) * 2;
  const points = view.getUint16(instructions - 2) + 1;
  const outline = instructions + 2 + view.getUint16(instructions);
  let cursor = outline;
  const flags: number[] = [];
  while (flags.length < points) {
    const flag = view.getUint8(cursor++);
    const repeat = flag & 8 ? view.getUint8(cursor++) : 0;
    flags.push(...Array(repeat + 1).fill(flag & ~8));
  }
  const read = (short: number, same: number) =>
    flags.map((flag) => {
      if (flag & short) return (flag & same ? 1 : -1) * view.getUint8(cursor++);
      if (flag & same) return 0;
      cursor += 2;
      return view.getInt16(cursor - 2);
    });
  const xs = read(2, 16);
  const ys = read(4, 32);
  ys[0] += lift;

  const encoded = flags.map((flag, index) => {
    const x = coordinate(xs[index], 2, 16);
    const y = coordinate(ys[index], 4, 32);
    return { flag: (flag & 0x41) | x.flag | y.flag, x: x.bytes, y: y.bytes };
  });
  const bytes = new Uint8Array([
    ...new Uint8Array(buffer, at, outline - at),
    ...encoded.map((point) => point.flag),
    ...encoded.flatMap((point) => point.x),
    ...encoded.flatMap((point) => point.y),
  ]);
  const box = new DataView(bytes.buffer);
  box.setInt16(4, box.getInt16(4) + lift);
  box.setInt16(8, box.getInt16(8) + lift);
  if (bytes.length <= start(dash + 1) - at)
    new Uint8Array(buffer).set(bytes, at);
  return buffer;
};
