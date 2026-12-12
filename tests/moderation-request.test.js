import { expect, test } from 'bun:test';
import { moderationSchema } from '../src/lib/moderationRequest';

const userId = '5b3f2c1e-8f4a-4a6e-9d51-2a7c3e0f1b11';
const parse = (value) => moderationSchema.safeParse({ userId, ...value });

test('a warning needs a non-blank message', () => {
  expect(parse({ action: 'warn' }).success).toBe(false);
  expect(parse({ action: 'warn', note: '' }).success).toBe(false);
  expect(parse({ action: 'warn', note: ' \n\t ' }).success).toBe(false);
});

test('a preset warning needs no message', () => {
  expect(parse({ action: 'warn', category: 'spam' }).success).toBe(true);
  expect(parse({ action: 'warn', category: 'offtopic' }).success).toBe(true);
  expect(parse({ action: 'warn', category: 'nonsense' }).success).toBe(false);
});

test('a warning message is trimmed and capped at 500 characters', () => {
  expect(
    parse({ action: 'warn', note: `  ${'a'.repeat(500)}  ` }),
  ).toMatchObject({ success: true, data: { note: 'a'.repeat(500) } });
  expect(parse({ action: 'warn', note: 'a'.repeat(501) }).success).toBe(false);
});

test('other actions keep an optional note', () => {
  expect(parse({ action: 'hide_profile' }).success).toBe(true);
  expect(parse({ action: 'hide_profile', note: 'a'.repeat(501) }).success).toBe(
    false,
  );
});

test('deleting profile content needs at least one known field', () => {
  expect(parse({ action: 'delete_profile_content' }).success).toBe(false);
  expect(parse({ action: 'delete_profile_content', fields: [] }).success).toBe(
    false,
  );
  expect(
    parse({ action: 'delete_profile_content', fields: ['avatar'] }).success,
  ).toBe(false);
  expect(
    parse({ action: 'delete_profile_content', fields: ['bio', 'tags'] })
      .success,
  ).toBe(true);
});

test('profile deletion is exclusive and selections cannot repeat', () => {
  const action = 'delete_profile_content';
  expect(parse({ action, fields: ['profile', 'bio'] }).success).toBe(false);
  expect(parse({ action, fields: ['tags', 'tags'] }).success).toBe(false);
  expect(parse({ action, fields: ['profile'] }).success).toBe(true);
});
