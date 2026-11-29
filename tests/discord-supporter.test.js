import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'bot reports give supporter without adding unpaid time',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discord-supporter.mjs'],
      {
        encoding: 'utf8',
        timeout: 30000,
      },
    );
    expect(output).toContain('discord supporter passed');
  },
  30000,
);
