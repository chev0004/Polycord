import { expect, test } from 'bun:test';
import { chineseLang } from './chineseLang';

test('marks Chinese text that Japanese fonts cannot fully draw', () => {
  expect(chineseLang('我正在学习日语')).toBe('zh');
  expect(chineseLang('动画')).toBe('zh');
});

test('leaves Japanese, shared characters and Latin text alone', () => {
  for (const text of [
    '週末は料理をしています',
    '料理',
    '雑談',
    '髙橋﨑',
    '小美',
    'Studying for the JLPT N4',
    '',
  ])
    expect(chineseLang(text)).toBeUndefined();
});
