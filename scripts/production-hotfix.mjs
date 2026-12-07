import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

const allowedPath =
  /^(src\/(components|features)\/.+\.(tsx|css)|src\/locales\/(en|ja)\.json|e2e\/.+\.pw\.ts|docs\/.+\.md)$/;

export const hotfixCheckName = (base) => `Production hotfix checks (${base})`;

export function verifyHotfixDiff(base, sha, run = spawnSync) {
  assert.match(
    base ?? '',
    /^[a-f0-9]{40}$/,
    'A published production commit is required for a hotfix',
  );
  assert.notEqual(
    base,
    sha,
    'The hotfix must change the published production commit',
  );
  const ancestor = run('git', ['merge-base', '--is-ancestor', base, sha]);
  assert.equal(
    ancestor.status,
    0,
    'The hotfix must descend from the published production commit',
  );
  const diff = run(
    'git',
    [
      'diff',
      '--no-ext-diff',
      '--no-textconv',
      '--no-renames',
      '--numstat',
      '-z',
      base,
      sha,
      '--',
    ],
    { encoding: 'utf8' },
  );
  assert.equal(
    diff.status,
    0,
    'Cannot compare the hotfix with published production',
  );
  const entries = diff.stdout.split('\0').filter(Boolean);
  assert.ok(
    entries.length > 0 && entries.length <= 5,
    'A hotfix must change one to five files',
  );
  let lines = 0;
  for (const entry of entries) {
    const match = /^(\d+)\t(\d+)\t(.+)$/.exec(entry);
    assert.ok(
      match && allowedPath.test(match[3]),
      'The hotfix contains an ineligible file',
    );
    lines += Number(match[1]) + Number(match[2]);
  }
  assert.ok(lines > 0 && lines <= 100, 'A hotfix must change one to 100 lines');
}

if (import.meta.main) verifyHotfixDiff(process.argv[2], process.argv[3]);
