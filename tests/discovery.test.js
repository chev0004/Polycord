import { expect, test } from 'bun:test';
import { execFileSync } from 'node:child_process';

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'discovery bounds results and respects viewer privacy',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discovery.mjs'],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(output).toContain(
      'discovery pagination, filters and privacy passed',
    );
  },
);

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'discovery reserves three boost slots per page alongside the bump list',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discovery-boosts.mjs'],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(output).toContain('discovery boost interleaving passed');
  },
);

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'discovery keeps every selected tag visible in the popular tags',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discovery-tags.mjs'],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(output).toContain('discovery selected tags passed');
  },
);

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'discovery filters to profiles with a playable voice intro',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discovery-voice.mjs'],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(output).toContain('discovery voice intro filter passed');
  },
);

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'discovery suggests existing tags while editing a profile',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discovery-tag-suggestions.mjs'],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(output).toContain('discovery tag suggestions passed');
  },
);

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'discovery lists, suggests, filters and searches default tags by every spelling',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discovery-default-tags.mjs'],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(output).toContain('discovery default tags passed');
  },
);

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'discovery suggests related tags from shared profiles without hidden or blocked ones',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discovery-related-tags.mjs'],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(output).toContain('discovery related tags passed');
  },
);

test.skipIf(!process.env.TEST_DATABASE_URL)(
  'discovery only matches the active languages and tags of lapsed profiles',
  () => {
    const output = execFileSync(
      process.execPath,
      ['run', 'tests/integration/discovery-limits.mjs'],
      { encoding: 'utf8', timeout: 30000 },
    );
    expect(output).toContain('discovery free limits passed');
  },
);
