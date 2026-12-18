import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'the bot card function serves only public card inputs to its restricted login',
  () => {
    expect(
      execFileSync(
        process.execPath,
        ['run', 'tests/integration/bot-card-function.mjs'],
        { encoding: 'utf8', timeout: 60000 },
      ),
    ).toContain('bot card function passed');
  },
  60000,
);
