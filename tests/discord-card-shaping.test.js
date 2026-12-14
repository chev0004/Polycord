import { expect, mock, test } from 'bun:test';
import { createElement } from 'react';
import {
  getLanguageGreeting,
  getNativeLanguageName,
} from '../src/constants/languages';
import { readFont } from '../src/features/Profile/DiscordCard/image/measure';
import { languageFont } from '../src/features/Profile/DiscordCard/image/scripts';
import { assertCardGlyphs } from './fixtures/discord-card-glyphs/mask.mjs';

mock.module('server-only', () => ({}));
const { createTextShaper } = await import(
  '../src/features/Profile/DiscordCard/image/shape'
);
const { loadChineseFonts } = await import(
  '../src/features/Profile/DiscordCard/image/fonts'
);

test.each(['zh', 'yue'])(
  'one regional face covers %s card text',
  async (code) => {
    const [font] = await loadChineseFonts([languageFont(code.toUpperCase())]);
    const { glyph } = readFont(font.data);
    const text = getNativeLanguageName(code) + getLanguageGreeting(code);
    for (const char of text)
      expect(glyph(char.codePointAt(0))).toBeGreaterThan(0);
  },
);

const cases = [
  ['hi-name', getNativeLanguageName('hi')],
  ['hi-greeting', getLanguageGreeting('hi')],
  ['bn-greeting', getLanguageGreeting('bn')],
  ['my-greeting', getLanguageGreeting('my')],
  ['he-greeting', getLanguageGreeting('he')],
  ['am-greeting', getLanguageGreeting('am')],
  ['mixed', `${getNativeLanguageName('hi')} · ${getLanguageGreeting('bn')}`],
];

test.each(cases)('shapes %s like Chromium', async (fixture, text) => {
  const { shape } = await createTextShaper({
    name: text,
    initials: '',
    handle: '',
    country: '',
    native: { name: '', script: '', greeting: '' },
    targets: [],
    tags: [],
  });
  const line = await shape(
    createElement(
      'span',
      { style: { fontSize: 80, fontWeight: 700, color: '#000' } },
      text,
    ),
  );
  const { src } = line.props.children.props.children.props;
  await assertCardGlyphs(Buffer.from(src.split(',')[1], 'base64'), fixture);
});
