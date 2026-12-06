import { describe, expect, it } from 'bun:test';
import { hexToRgb, oklchGradient } from './cardTheme';

const stops = (gradient: string) => gradient.match(/#[0-9a-f]{6}/g) ?? [];

describe('oklchGradient', () => {
  it('keeps the given stops at their positions', () => {
    const gradient = oklchGradient(
      ['#46525f', 0],
      ['#5964f2', 70],
      ['#7883f5', 100],
    );

    expect(gradient).toStartWith('linear-gradient(115deg, #46525f 0%, ');
    expect(gradient).toContain('#5964f2 70%');
    expect(gradient).toEndWith('#7883f5 100%)');
  });

  it('passes through green between blue and yellow', () => {
    const middle = stops(oklchGradient(['#2563eb', 0], ['#facc15', 100]));
    const { r, g, b } = hexToRgb(middle[Math.floor(middle.length / 2)]) as {
      r: number;
      g: number;
      b: number;
    };

    expect(middle.length).toBeGreaterThan(4);
    expect(g).toBeGreaterThan(r + 60);
    expect(g).toBeGreaterThan(b);
  });

  it('adds no stops between identical colours', () => {
    expect(oklchGradient(['#2bb673', 0], ['#2bb673', 100])).toBe(
      'linear-gradient(115deg, #2bb673 0%, #2bb673 100%)',
    );
  });
});
