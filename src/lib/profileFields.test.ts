import { describe, expect, it } from 'bun:test';
import { BIO_MAX_LINES, normalizeBio, tagItemField } from './profileFields';

describe('tagItemField', () => {
  const field = tagItemField({ tooShort: 'short', tooLong: 'long' });
  const messageFor = (value: string) =>
    field.safeParse(value).error?.issues[0]?.message;

  it('accepts user-added tags of 2 to 20 characters', () => {
    expect(field.safeParse('Netflix').success).toBe(true);
    expect(field.safeParse('a'.repeat(20)).success).toBe(true);
  });

  it('rejects user-added tags outside that range', () => {
    expect(messageFor('a')).toBe('short');
    expect(messageFor('a'.repeat(21))).toBe('long');
  });

  it('accepts a default tag id longer than 20 characters', () => {
    expect('neverness-to-everness'.length).toBeGreaterThan(20);
    expect(field.safeParse('neverness-to-everness').success).toBe(true);
  });
});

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
