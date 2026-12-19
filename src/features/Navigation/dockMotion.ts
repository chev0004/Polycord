const CURVE = { x1: 0.16, y1: 1, x2: 0.3, y2: 1 };
const DURATION = 500;
const LABEL_MAX = 224;
const SEGMENTS = 24;

type Point = [number, number];

const lerp = (from: Point, to: Point, t: number): Point => [
  from[0] + (to[0] - from[0]) * t,
  from[1] + (to[1] - from[1]) * t,
];

const split = (t: number) => {
  const p1: Point = [CURVE.x1, CURVE.y1];
  const p2: Point = [CURVE.x2, CURVE.y2];
  const a = lerp([0, 0], p1, t);
  const b = lerp(p1, p2, t);
  const c = lerp(p2, [1, 1], t);
  const d = lerp(a, b, t);
  const e = lerp(b, c, t);
  return { a, c, d, e, f: lerp(d, e, t) };
};

const bezier = (x1: number, y1: number, x2: number, y2: number) =>
  `cubic-bezier(${[x1, y1, x2, y2].map((n) => n.toFixed(4)).join(',')})`;

export const labelMotion = (width: number, compact: boolean) => {
  const share = Math.min(Math.max(width, 1), LABEL_MAX) / LABEL_MAX;
  if (compact) {
    const { c, e, f } = split(1 - share ** (1 / 3));
    const x = 1 - f[0];
    const y = 1 - f[1];
    return {
      delay: f[0] * DURATION,
      duration: x * DURATION,
      easing: bezier(
        (e[0] - f[0]) / x,
        (e[1] - f[1]) / y,
        (c[0] - f[0]) / x,
        (c[1] - f[1]) / y,
      ),
    };
  }
  const { a, d, f } = split(1 - (1 - share) ** (1 / 3));
  return {
    delay: 0,
    duration: f[0] * DURATION,
    easing: bezier(a[0] / f[0], a[1] / f[1], d[0] / f[0], d[1] / f[1]),
  };
};

const cap = (
  start: number,
  x: (cos: number) => string,
  y: (sin: number) => string,
) =>
  Array.from({ length: SEGMENTS + 1 }, (_, i) => {
    const angle = start + (Math.PI * i) / SEGMENTS;
    return `${x(Math.cos(angle))} ${y(Math.sin(angle))}`;
  });

const pill = (radius: number, left: string, right: string) => {
  const px = (value: number) => `${value.toFixed(2)}px`;
  const x = (center: string) => (cos: number) =>
    `calc(${center} + ${px(radius * cos)})`;
  const y = (sin: number) => px(radius + radius * sin);
  return `polygon(${[
    ...cap(-Math.PI / 2, x(right), y),
    ...cap(Math.PI / 2, x(left), y),
  ].join(',')})`;
};

export const PILL_EXPANDED = pill(26, '26px', '100% - 26px');
export const PILL_COMPACT = pill(24, '50%', '50%');

export const LABEL_HIDDEN = 'inset(0 100% 0 0)';
export const LABEL_SHOWN = 'inset(0 0% 0 0)';
