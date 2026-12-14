import { describe, expect, it } from 'bun:test';
import { searchOptions } from '@/lib/searchOptions';
import {
  getLanguageGreeting,
  getLanguageName,
  getNativeLanguageName,
  isValidLanguageCode,
  languageOptions,
  languages,
} from './languages';

describe('language switching labels', () => {
  it('localizes language names per app locale', () => {
    expect(getLanguageName('en', 'en')).toBe('English');
    expect(getLanguageName('en', 'ja')).toBe('英語');
    expect(getLanguageName('ja', 'en')).toBe('Japanese');
    expect(getLanguageName('ja', 'ja')).toBe('日本語');
  });

  it('passes unknown values through unchanged', () => {
    expect(getLanguageName('English', 'en')).toBe('English');
  });

  it('falls back to english names for unsupported locales', () => {
    expect(getLanguageName('en', 'fr')).toBe('English');
  });

  it('sorts localized options alphabetically for each locale', () => {
    for (const locale of ['en', 'ja']) {
      const labels = languageOptions(locale).map((option) => option.label);

      expect(labels).toEqual([...labels].sort((a, b) => a.localeCompare(b)));
    }
  });

  it('validates language codes strictly', () => {
    expect(isValidLanguageCode('en')).toBe(true);
    expect(isValidLanguageCode('EN')).toBe(false);
    expect(isValidLanguageCode('xx')).toBe(false);
    expect(isValidLanguageCode('eng')).toBe(false);
    expect(isValidLanguageCode('yue')).toBe(true);
    expect(isValidLanguageCode('bh')).toBe(false);
  });
});

describe('language names', () => {
  it('names languages the way major sites do', () => {
    expect(getLanguageName('ko', 'ja')).toBe('韓国語');
    expect(getLanguageName('ka', 'ja')).toBe('ジョージア語');
    expect(getLanguageName('my', 'ja')).toBe('ミャンマー語');
    expect(getLanguageName('or', 'en')).toBe('Odia');
    expect(getLanguageName('ug', 'en')).toBe('Uyghur');
    expect(getLanguageName('ky', 'en')).toBe('Kyrgyz');
    expect(getLanguageName('ku', 'en')).toBe('Kurdish (Kurmanji)');
  });

  it('gives every language a single Japanese name', () => {
    for (const { name_ja } of languages) {
      expect(name_ja).not.toContain('/');
    }
  });

  it('finds languages by names people still type', () => {
    const find = (locale: string, query: string) =>
      searchOptions(languageOptions(locale), query).map(({ value }) => value);

    for (const [name, code] of [
      ['Panjabi', 'pa'],
      ['Oriya', 'or'],
      ['Kirghiz', 'ky'],
      ['Pushto', 'ps'],
      ['Uighur', 'ug'],
    ]) {
      expect(find('en', name)).toContain(code);
      expect(find('ja', name)).toContain(code);
    }
    expect(find('en', 'mandarin')).toContain('zh');
    expect(find('en', 'bangla')).toContain('bn');
    expect(find('ja', 'ビルマ語')).toContain('my');
  });
});

describe('added languages', () => {
  const find = (locale: string, query: string) =>
    searchOptions(languageOptions(locale), query).map(({ value }) => value);

  it('names Cantonese and the main Philippine languages', () => {
    expect(getLanguageName('yue', 'ja')).toBe('広東語');
    expect(getLanguageName('ceb', 'ja')).toBe('セブアノ語');
    expect(getLanguageName('ilo', 'en')).toBe('Ilocano');
    expect(getLanguageName('hil', 'ja')).toBe('ヒリガイノン語');
    expect(getLanguageName('ckb', 'en')).toBe('Kurdish (Sorani)');
  });

  it('lists Bisaya apart from Cebuano', () => {
    expect(isValidLanguageCode('qbi')).toBe(true);
    expect(isValidLanguageCode('bis')).toBe(false);
    expect(Intl.getCanonicalLocales(['qbi', 'bi'])).toEqual(['qbi', 'bi']);
    expect(find('en', 'bislama')).toEqual(['bi']);
    expect(find('en', 'bisaya')).toEqual(['qbi']);
    expect(find('ja', 'ビサヤ語')).toEqual(['qbi']);
    expect(find('en', 'cebuano')).toEqual(['ceb']);
  });

  it('lists Flemish apart from Dutch', () => {
    expect(isValidLanguageCode('vls')).toBe(true);
    expect(find('en', 'flemish')).toEqual(['vls']);
    expect(find('ja', 'フラマン語')).toEqual(['vls']);
    expect(find('en', 'dutch')).toEqual(['nl']);
  });

  it('finds them by the names speakers use', () => {
    expect(find('en', 'ilonggo')).toContain('hil');
    expect(find('en', 'iloko')).toContain('ilo');
    expect(find('en', '粵語')).toContain('yue');
  });
});

describe('native language names', () => {
  it('returns a non-empty native name for every language', () => {
    for (const { code } of languages) {
      expect(getNativeLanguageName(code).trim()).not.toBe('');
    }
  });

  it('writes spot-checked languages in their own script', () => {
    expect(getNativeLanguageName('ja')).toBe('日本語');
    expect(getNativeLanguageName('ar')).toBe('العربية');
    expect(getNativeLanguageName('ko')).toBe('한국어');
    expect(getNativeLanguageName('zh')).toBe('中文');
    expect(getNativeLanguageName('es')).toBe('Español');
    expect(getNativeLanguageName('ru')).toBe('Русский');
    expect(getNativeLanguageName('hi')).toBe('हिन्दी');
  });

  it('does not use the English name of another language', () => {
    expect(getNativeLanguageName('bho')).not.toBe('Bhojpuri');
    expect(getNativeLanguageName('ht')).not.toBe('Haitian Creole');
  });

  it('falls back to the code for unknown values', () => {
    expect(getNativeLanguageName('xx')).toBe('xx');
  });
});

describe('language greetings', () => {
  it('returns a short greeting for every language', () => {
    for (const { code } of languages) {
      const greeting = getLanguageGreeting(code);

      expect(greeting.trim()).not.toBe('');
      expect(greeting.length).toBeLessThanOrEqual(20);
    }
  });

  it('keeps the greetings from the design unchanged', () => {
    expect(getLanguageGreeting('en')).toBe('Hello!');
    expect(getLanguageGreeting('ja')).toBe('こんにちは！');
    expect(getLanguageGreeting('es')).toBe('¡Hola!');
    expect(getLanguageGreeting('ko')).toBe('안녕하세요!');
    expect(getLanguageGreeting('zh')).toBe('你好！');
    expect(getLanguageGreeting('fr')).toBe('Bonjour !');
    expect(getLanguageGreeting('de')).toBe('Hallo!');
    expect(getLanguageGreeting('pt')).toBe('Olá!');
    expect(getLanguageGreeting('it')).toBe('Ciao!');
    expect(getLanguageGreeting('ru')).toBe('Привет!');
    expect(getLanguageGreeting('ar')).toBe('مرحبا!');
    expect(getLanguageGreeting('hi')).toBe('नमस्ते!');
  });

  it('greets Venda and Avar speakers in the forms they use', () => {
    expect(getLanguageGreeting('ve')).toBe('Ndaa! / Aa!');
    expect(getLanguageGreeting('av')).toBe('Ассаламугӏалайкум!');
  });

  it('only uses the English greeting for English', () => {
    for (const { code } of languages) {
      if (code !== 'en') {
        expect(getLanguageGreeting(code)).not.toBe('Hello!');
      }
    }
  });
});
