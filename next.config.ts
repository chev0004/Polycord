import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./next-intl.config.ts');
const publicHost =
  process.env.POLYCORD_PUBLIC_URL &&
  new URL(process.env.POLYCORD_PUBLIC_URL).hostname;

const cardImages = 'src/features/Profile/DiscordCard/image';
const cardDrawing = createHash('sha256');
for (const file of [
  ...readdirSync(cardImages, { recursive: true, encoding: 'utf8' })
    .filter((name) => name.includes('.'))
    .sort()
    .map((name) => join(cardImages, name)),
  'src/features/Profile/DiscordCard/theme.ts',
  'src/features/Profile/DiscordCard/types.ts',
  'src/features/Discovery/cardTheme.ts',
  'bun.lock',
]) {
  cardDrawing.update(readFileSync(file));
}

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_BUILD_ID:
      process.env.COMMIT_REF ?? process.env.GITHUB_SHA ?? 'local',
    DISCORD_CARD_DRAWING: cardDrawing.digest('base64url'),
  },
  experimental: { globalNotFound: true },
  poweredByHeader: false,
  async redirects() {
    return [
      { source: '/legal', destination: '/legal/terms', permanent: true },
      {
        source: '/:lang(en|ja)/legal',
        destination: '/:lang/legal/terms',
        permanent: true,
      },
    ];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Content-Security-Policy', value: "frame-ancestors 'none'" },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
        ],
      },
      {
        source: '/:path*',
        ...(publicHost && {
          missing: [{ type: 'host', value: publicHost.replaceAll('.', '\\.') }],
        }),
        headers: [{ key: 'X-Robots-Tag', value: 'noindex, nofollow' }],
      },
    ];
  },
  serverExternalPackages: ['ffprobe-static'],
  transpilePackages: ['pg'],
  outputFileTracingIncludes: {
    '/api/discord-card/**': [`${cardImages}/noto/*.ttf.br`],
    '/api/profile/voice': [
      `node_modules/ffprobe-static/bin/${process.platform}/${process.arch}/*`,
    ],
    '/api/admin/sponsors': [
      `node_modules/ffprobe-static/bin/${process.platform}/${process.arch}/*`,
    ],
    '/api/admin/seed': ['src/lib/seed/voices/*.webm'],
  },
  outputFileTracingExcludes: {
    '*': [
      `node_modules/ffprobe-static/bin/!(${process.platform})/**/*`,
      `node_modules/ffprobe-static/bin/${process.platform}/!(${process.arch})/**/*`,
    ],
  },
  images: {
    remotePatterns: [
      {
        protocol: 'https',
        hostname: 'cdn.discordapp.com',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
      },
    ],
  },
};

export default withNextIntl(nextConfig);
