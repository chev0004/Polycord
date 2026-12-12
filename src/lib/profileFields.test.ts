import { describe, expect, it } from 'bun:test';
import { BIO_MAX_LINES, normalizeBio } from './profileFields';

describe('normalizeBio', () => {
  it('converts every line ending to a line feed', () => {
    expect(normalizeBio('one\r\ntwo\rthree four')).toBe(
      'one\ntwo\nthree\nfour',
    );
  });

  it('collapses runs of blank lines into one blank line', () => {
    expect(normalizeBio('one\n\n\n\n\ntwo')).toBe('one\n\ntwo');
    expect(normalizeBio('one\n \n　\n \ntwo')).toBe('one\n\ntwo');
  });

  it('removes zero-width and control characters', () => {
    expect(normalizeBio('a​b﻿c‮d\u0007e')).toBe('abcde');
  });

  it('keeps joiners used by emoji and scripts', () => {
    const family = '👨‍👩‍👧';
    expect(normalizeBio(family)).toBe(family);
  });

  it('caps stacked combining marks at two', () => {
    const stacked = `a${'̀'.repeat(12)}b`;
    expect(normalizeBio(stacked)).toBe('à̀b');
  });

  it('leaves a normal Japanese bio untouched', () => {
    const bio =
      'こんにちは。\n英語を練習したいです。\n\nよろしくお願いします！';
    expect(normalizeBio(bio)).toBe(bio);
  });

  it('keeps single-character lines countable for the line limit', () => {
    const lines = normalizeBio('a\n'.repeat(250)).split('\n').length;
    expect(lines).toBeGreaterThan(BIO_MAX_LINES);
  });
});
