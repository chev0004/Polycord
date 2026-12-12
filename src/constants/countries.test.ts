import { describe, expect, it } from 'bun:test';
import { searchOptions } from '@/lib/searchOptions';
import { countries, countryOptions, isValidCountryCode } from './countries';

const labelOf = (code: string, locale: string) =>
  countryOptions(locale).find(({ value }) => value === code)?.label;

describe('country names', () => {
  it('uses the names countries go by today', () => {
    expect(labelOf('KR', 'en')).toBe('South Korea');
    expect(labelOf('TR', 'en')).toBe('Türkiye');
    expect(labelOf('CZ', 'en')).toBe('Czechia');
    expect(labelOf('SZ', 'en')).toBe('Eswatini');
    expect(labelOf('PS', 'en')).toBe('Palestine');
    expect(labelOf('CV', 'en')).toBe('Cabo Verde');
    expect(labelOf('GE', 'ja')).toBe('ジョージア');
    expect(labelOf('LY', 'ja')).toBe('リビア');
  });

  it('writes every English name in its everyday form', () => {
    for (const { name_en } of countries) {
      expect(name_en).not.toContain(', ');
      expect(name_en).not.toMatch(/ (And|Of|The) /);
    }
  });

  it('lists South Sudan and Kosovo but not the Netherlands Antilles', () => {
    const codes = countries.map(({ code }) => code);

    expect(codes).toContain('SS');
    expect(codes).toContain('XK');
    expect(codes).not.toContain('AN');
    expect(isValidCountryCode('XK')).toBe(true);
  });

  it('finds countries by the names people still type', () => {
    const find = (query: string) =>
      searchOptions(countryOptions('en'), query).map(({ value }) => value);

    expect(find('Viet Nam')).toContain('VN');
    expect(find('Russian Federation')).toContain('RU');
    expect(find('turkey')).toContain('TR');
    expect(find('czech republic')).toContain('CZ');
    expect(find('swaziland')).toContain('SZ');
    expect(find('cape verde')).toContain('CV');
    expect(find('burma')).toContain('MM');
    expect(find('korea')).toContain('KR');
  });
});
