import { defineConfig } from '@playwright/test';
import { origin, serverOrigin, WORKERS, workerDatabase } from './e2e/servers';

process.env.E2E_TEMPLATE_DATABASE_URL ??= process.env.TEST_DATABASE_URL;
const databaseUrl = process.env.E2E_TEMPLATE_DATABASE_URL;
if (
  !databaseUrl ||
  !['localhost', '127.0.0.1'].includes(new URL(databaseUrl).hostname)
) {
  throw new Error('Browser tests require TEST_DATABASE_URL on localhost');
}
if (process.env.TEST_PARALLEL_INDEX) {
  process.env.TEST_DATABASE_URL = workerDatabase(
    databaseUrl,
    Number(process.env.TEST_PARALLEL_INDEX),
  );
}

const timingTests =
  /(voice-prefetch|take-action-prefetch|discovery-prefetch|discovery-cache-refresh|notifications|preferences)\.pw\.ts$/;

export default defineConfig({
  testDir: './e2e',
  testMatch: '*.pw.ts',
  workers: WORKERS,
  projects: [
    { name: 'parallel', testIgnore: timingTests },
    {
      name: 'timing',
      testMatch: timingTests,
      workers: 1,
      dependencies: ['parallel'],
    },
  ],
  timeout: 90000,
  expect: { timeout: 15000 },
  use: {
    baseURL: origin,
    trace: 'retain-on-failure',
    launchOptions: {
      executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,
    },
  },
  webServer: Array.from({ length: WORKERS }, (_, index) => ({
    command: `${index ? '' : 'bun e2e/databases.ts && bun run build && '}bun run next start -p ${new URL(serverOrigin(index)).port}`,
    url: `${serverOrigin(index)}/en`,
    timeout: 240000,
    reuseExistingServer: false,
    env: {
      DATABASE_URL: workerDatabase(databaseUrl, index),
      AUTH_SECRET: 'polycord-isolated-audit-secret',
      NEXT_PUBLIC_DISCOVERY_SKELETON_ENABLED:
        process.env.NEXT_PUBLIC_DISCOVERY_SKELETON_ENABLED ?? 'true',
      POLYCORD_ANALYTICS_DISABLED: 'true',
      POLYCORD_PREMIUM_USER_IDS: '',
      POLYCORD_ADMIN_USER_IDS: 'e2e-admin',
      POLYCORD_SEED_ENABLED: 'true',
      POLYCORD_ENVIRONMENT: 'local',
      POLYCORD_CLIENT_IP_HEADER: 'x-test-client-ip',
      DISCORD_CLIENT_ID: 'e2e',
      DISCORD_CLIENT_SECRET: 'e2e',
      DISCORD_REDIRECT_URI: `${serverOrigin(index)}/api/auth/discord/callback`,
    },
  })),
});
