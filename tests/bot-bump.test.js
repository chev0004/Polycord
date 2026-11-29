import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';

test('the bot bump endpoint bumps visible profiles outside their cooldown', () => {
  expect(
    execFileSync(process.execPath, ['run', 'tests/integration/bot-bump.mjs'], {
      encoding: 'utf8',
      timeout: 20000,
    }),
  ).toContain('bot bump passed');
}, 20000);
