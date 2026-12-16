import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'curating tags rejects a stale result and saves defaults, aliases and merges in one pass',
  () => {
    expect(
      execFileSync(
        process.execPath,
        ['run', 'tests/integration/tag-curation.mjs'],
        {
          encoding: 'utf8',
          timeout: 60000,
        },
      ),
    ).toContain('tag curation passed');
  },
);
