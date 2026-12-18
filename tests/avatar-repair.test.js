import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'concurrent viewers repair a stale avatar once and respect visibility and cooldowns',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/avatar-repair.mjs'],
      {
        encoding: 'utf8',
        timeout: 25000,
      },
    );
    expect(output).toContain('avatar repair passed');
  },
  30000,
);
