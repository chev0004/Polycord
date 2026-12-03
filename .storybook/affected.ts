import { readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

type Module = {
  name: string;
  reasons?: { resolvedModule?: string | null }[];
  modules?: Module[];
};

const root = join(process.cwd(), 'storybook-static');
const output = join(root, 'affected.json');
const sharedInput =
  /^(\.storybook\/|playwright\.storybook\.config\.ts$|package\.json$|bun\.lock$|next\.config\.ts$|postcss\.config\.\w+$|tsconfig\.json$)/;
const story = /\.stories\.[jt]sx?$/;
const fileOf = (name: string) =>
  name
    .replace(/ \+ \d+ modules$/, '')
    .split('!')
    .pop() as string;

const runAll = (reason: string) => {
  rmSync(output, { force: true });
  console.log(`All stories: ${reason}`);
};

const changed = readFileSync(0, 'utf8').split('\n').filter(Boolean);
const shared = changed.find((path) => sharedInput.test(path));
if (shared) {
  runAll(`${shared} is a shared input`);
} else {
  const importers = new Map<string, Set<string>>();
  const record = (module: Module) => {
    const name = fileOf(module.name);
    for (const { resolvedModule } of module.reasons ?? []) {
      if (!resolvedModule) continue;
      if (!importers.has(name)) importers.set(name, new Set());
      importers.get(name)?.add(fileOf(resolvedModule));
    }
    module.modules?.forEach(record);
  };
  JSON.parse(
    readFileSync(join(root, 'preview-stats.json'), 'utf8'),
  ).modules.forEach(record);

  const reached = new Set(changed.map((path) => `./${path}`));
  const queue = [...reached];
  for (const name of queue) {
    if (story.test(name)) continue;
    for (const importer of importers.get(name) ?? []) {
      if (reached.has(importer)) continue;
      reached.add(importer);
      queue.push(importer);
    }
  }

  const preview = [...reached].find((name) => name.startsWith('./.storybook/'));
  if (preview) {
    runAll(`the Storybook preview imports ${preview}`);
  } else {
    const stories = Object.values(
      JSON.parse(readFileSync(join(root, 'index.json'), 'utf8')).entries as {
        id: string;
        type: string;
        importPath: string;
      }[],
    ).filter(({ type }) => type === 'story');
    const ids = stories
      .filter(({ importPath }) => reached.has(importPath))
      .map(({ id }) => id);
    writeFileSync(output, JSON.stringify(ids));
    console.log(`${ids.length} of ${stories.length} stories affected`);
  }
}
