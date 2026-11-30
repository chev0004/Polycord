import { describe, expect, test } from 'bun:test';
import { ARABIC, createMeasure } from './measure';

describe('card text measure', () => {
  const plain = createMeasure([]);
  const measure = createMeasure([], new Map([['مرحبا', 2]]));
  const style = { size: 10 };

  test('uses shaped widths for Arabic text', () => {
    expect(measure('مرحبا', style)).toBe(20);
    expect(measure('abc', style)).toBe(plain('abc', style));
  });

  test('adds shaped and plain parts of a joined list', () => {
    expect(measure('abc · مرحبا', style)).toBe(plain('abc · ', style) + 20);
    expect(measure('مرحبا +2', style)).toBe(20 + plain(' +2', style));
  });

  test('detects Arabic script but not Hebrew', () => {
    expect(ARABIC.test('اردو')).toBe(true);
    expect(ARABIC.test('שלום')).toBe(false);
  });
});
