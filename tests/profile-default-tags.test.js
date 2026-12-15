import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'saving a profile stores default tags by id and keeps other tags as typed',
  () => {
    expect(
      execFileSync(
        process.execPath,
        ['run', 'tests/integration/profile-default-tags.mjs'],
        {
          encoding: 'utf8',
          timeout: 30000,
        },
      ),
    ).toContain('profile default tags passed');
  },
);
