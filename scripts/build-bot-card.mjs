import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { build, version } from 'esbuild';

if (!process.argv[2])
  throw new Error('Usage: build-bot-card.mjs <Polycord-Bot checkout>');
const root = resolve(process.argv[2]);
const out = join(root, 'src/profile/card');
const assets = join(root, 'assets/card');

const provided = {
  'image/fonts': './fonts.js',
  'image/raster': './og.js',
  '@/lib/loadTrace': './trace.js',
};

const botProvided = {
  name: 'bot-provided',
  setup: ({ onResolve }) => {
    onResolve({ filter: /.*/ }, ({ path, importer, resolveDir }) => {
      const resolved = path.startsWith('.')
        ? join(resolveDir, path).replaceAll('\\', '/')
        : path;
      const key = Object.keys(provided).find((name) => resolved.endsWith(name));
      if (key && importer) return { path: provided[key], external: true };
    });
  },
};

await build({
  entryPoints: {
    'renderer.generated': 'scripts/bot-card/entry.ts',
    'dash.generated': 'scripts/bot-card/dash.ts',
  },
  outdir: out,
  outExtension: { '.js': '.ts' },
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  jsx: 'automatic',
  minify: false,
  legalComments: 'none',
  banner: { js: '// @ts-nocheck' },
  define: { 'process.env.NODE_ENV': '"production"' },
  alias: { 'server-only': './scripts/bot-card/empty.ts' },
  external: ['sharp'],
  plugins: [botProvided],
  logLevel: 'error',
});

const files = ['renderer.generated.ts', 'dash.generated.ts'];
const sha = (file) =>
  createHash('sha256')
    .update(readFileSync(join(out, file)))
    .digest('hex');
mkdirSync(assets, { recursive: true });
cpSync('src/features/Profile/DiscordCard/image/noto', join(assets, 'noto'), {
  recursive: true,
  filter: (path) => !path.endsWith('README.md'),
});
cpSync('src/db/supabaseCa.json', join(assets, 'supabaseCa.json'));
writeFileSync(
  join(assets, 'manifest.json'),
  `${JSON.stringify(
    {
      source: execFileSync('git', ['rev-parse', 'HEAD'], {
        encoding: 'utf8',
      }).trim(),
      esbuild: version,
      files: Object.fromEntries(files.map((file) => [file, sha(file)])),
    },
    null,
    2,
  )}\n`,
);
