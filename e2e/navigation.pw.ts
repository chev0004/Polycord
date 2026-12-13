import { createHmac, randomUUID } from 'node:crypto';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import postgres from 'postgres';

const signIn = async (context: BrowserContext) => {
  const id = randomUUID().replaceAll('-', '');
  const name = `Navigator ${id.slice(0, 8)}`;
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  const [account] =
    await sql`insert into users (discord_user_id, discord_username, display_name) values (${id}, ${name}, ${name}) returning id`;
  await sql.end();
  const payload = Buffer.from(
    JSON.stringify({
      user: { id, accountId: account.id, name, username: name },
      expiresAt: Date.now() + 3600000,
    }),
  ).toString('base64url');
  const signature = createHmac('sha256', 'polycord-isolated-audit-secret')
    .update(payload)
    .digest('base64url');
  await context.addCookies([
    {
      name: 'polycord_session',
      value: `${payload}.${signature}`,
      domain: 'localhost',
      path: '/',
    },
  ]);
  return { name, accountId: account.id as string };
};

const openAccountMenu = async (page: Page) => {
  const profileItem = page.getByRole('button', {
    name: 'Profile',
    exact: true,
  });
  await expect(async () => {
    await page.getByRole('button', { name: 'Account menu' }).click();
    await expect(profileItem).toBeVisible({ timeout: 2000 });
  }).toPass();
};

const expectShell = async (page: Page) => {
  await expect(
    page.getByRole('button', { name: 'Polycord', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('contentinfo')).toBeAttached();
  await expect(page.getByRole('main')).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
};

test('guarded routes keep the destination through sign-in @smoke', async ({
  page,
}) => {
  await page.goto('/en/settings');
  await expect(page).toHaveURL('/en?next=%2Fen%2Fsettings');
  await expectShell(page);
  await page.route('**/api/auth/discord?*', (route) =>
    route.fulfill({ status: 200, body: 'signing in' }),
  );
  await page
    .getByRole('button', { name: 'Log in with Discord', exact: true })
    .click();
  await expect(page).toHaveURL(
    '/api/auth/discord?locale=en&next=%2Fen%2Fsettings',
  );
});

test('a failed sign-in shows the error and keeps the destination', async ({
  page,
}) => {
  await page.route('https://discord.com/**', (route) =>
    route.fulfill({ status: 200, body: 'discord' }),
  );
  await page.goto('/api/auth/discord?locale=en&next=%2Fen%2Fsettings');
  await page.goto('/api/auth/discord/callback?error=access_denied');
  await expect(page).toHaveURL(
    '/en?authError=oauth_cancelled&next=%2Fen%2Fsettings',
  );
  await expect(page.getByText('Couldn’t log in with Discord')).toBeVisible();
  await page.route('**/api/auth/discord?*', (route) =>
    route.fulfill({ status: 200, body: 'signing in' }),
  );
  await page
    .getByRole('button', { name: 'Log in with Discord', exact: true })
    .click();
  await expect(page).toHaveURL(
    '/api/auth/discord?locale=en&next=%2Fen%2Fsettings',
  );

  await page.goto('/en?q=travel&authError=oauth_cancelled');
  await page
    .getByRole('button', { name: 'Log in with Discord', exact: true })
    .click();
  await expect(page).toHaveURL(
    '/api/auth/discord?locale=en&next=%2Fen%3Fq%3Dtravel',
  );
});

test('every product route shares navigation and returns to discovery @smoke', async ({
  page,
  context,
}, testInfo) => {
  const { name, accountId } = await signIn(context);
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  try {
    await page.goto('/en/onboarding');
    await expectShell(page);
    const created = await context.request.post('/api/profile', {
      data: {
        isPublic: true,
        allowAnonymousCopy: true,
        displayTimezone: true,
        displayAvailability: false,
        availability: null,
        primaryLanguage: 'en',
        targetLanguages: [{ language: 'ja', level: 'beginner' }],
        bio: 'A navigation fixture that checks every route has a way home.',
        tags: ['Travel'],
        country: 'US',
        timezone: 'America/Chicago',
      },
    });
    expect(created.status()).toBe(200);
    const [{ id: profileId }] =
      await sql`update profiles set last_bumped_at = now() - interval '1 day' where user_id = ${accountId} returning id`;
    const routes = [
      'profile',
      'settings',
      'saved',
      'inbox',
      `u/${profileId}`,
      'legal/privacy',
    ];
    for (const width of [1280, 375]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['', ...routes]) {
        await page.goto(`/en/${route}`);
        if (width < 768 && route.startsWith('u/')) {
          const profile = page.getByRole('dialog', { name, exact: true });
          await expect(profile).toBeVisible();
          const close = profile.getByRole('button', { name: 'Close' });
          await expect(close).toBeEnabled();
          await close.click();
          await expect(profile).toHaveCount(0);
          await expect(page).toHaveURL('/en');
        }
        await expect(page.locator('.skeleton-shimmer')).toHaveCount(0);
        await expectShell(page);
        const menuName = width < 768 ? 'Your card' : 'Account menu';
        await page.getByRole('button', { name: menuName, exact: true }).click();
        const menu = page.getByRole('dialog', { name: menuName, exact: true });
        await expect(
          menu.getByRole('button', { name: 'Bump', exact: true }),
        ).toBeEnabled();
        await expect(
          menu.getByRole('button', { name: 'Settings', exact: true }),
        ).toBeVisible();
        await expect(
          menu.getByRole('button', { name: 'Log out', exact: true }),
        ).toBeVisible();
        await page.keyboard.press('Escape');
        await expect(menu).toHaveCount(0);
        await page.screenshot({
          path: testInfo.outputPath(
            `${route.replaceAll('/', '-') || 'discovery'}-${width}.png`,
          ),
          fullPage: true,
        });
      }
    }

    await page.setViewportSize({ width: 1280, height: 900 });
    const search = `/en?q=${encodeURIComponent(name)}`;
    await page.goto(search);
    await expect(page.getByText('1 partner', { exact: true })).toBeVisible();
    await openAccountMenu(page);
    await expect(
      page.getByRole('button', { name: 'Bump', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Settings', exact: true }).click();
    await expect(page).toHaveURL('/en/settings');
    await openAccountMenu(page);
    await expect(
      page.getByRole('button', { name: 'Bump', exact: true }),
    ).toBeEnabled();
    await page.keyboard.press('Escape');
    await page
      .getByRole('button', { name: 'Back to Discovery', exact: true })
      .click();
    await expect(page).toHaveURL(search);
    await expect(page.getByText('1 partner', { exact: true })).toBeVisible();

    await page.goto(`/en/u/${profileId}`);
    await openAccountMenu(page);
    const bumpResponse = page.waitForResponse(
      (response) => new URL(response.url()).pathname === '/api/profile/bump',
    );
    await page.getByRole('button', { name: 'Bump', exact: true }).click();
    expect((await bumpResponse).ok()).toBe(true);
    await expect(
      page.getByText('Profile bumped', { exact: true }),
    ).toBeVisible();
    await openAccountMenu(page);
    await expect(
      page.getByRole('button', { name: /^Next bump in / }),
    ).toBeDisabled();
    await page.getByRole('button', { name: 'Saved', exact: true }).click();
    await expect(page).toHaveURL('/en/saved');
    await openAccountMenu(page);
    await expect(
      page.getByRole('button', { name: /^Next bump in / }),
    ).toBeDisabled();

    const fresh = await context.newPage();
    await fresh.goto('/en/profile');
    await fresh
      .getByRole('button', { name: 'Back to Discovery', exact: true })
      .click();
    await expect(fresh).toHaveURL('/en');
    await fresh.goto('/ja/settings');
    await fresh
      .getByRole('button', { name: 'パートナー検索に戻る', exact: true })
      .click();
    await expect(fresh).toHaveURL('/ja');
  } finally {
    await sql`delete from users where id = ${accountId}`;
    await sql.end();
  }
});

test('account pages open behind the progress bar without a skeleton', async ({
  page,
  context,
}) => {
  const { accountId } = await signIn(context);
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  try {
    await page.addInitScript(() => {
      const log = { skeleton: false, completedEarly: false };
      Object.assign(window, { progressLog: log });
      new MutationObserver(() => {
        if (!Reflect.get(window, 'watchProgress')) return;
        if (document.querySelector('.skeleton-shimmer')) log.skeleton = true;
        const bar = document.querySelector<HTMLElement>('div.fixed.top-0.h-1');
        const target = Reflect.get(window, 'progressTarget');
        if (
          target &&
          bar?.style.width === '100%' &&
          location.pathname !== target
        )
          log.completedEarly = true;
      }).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
      });
    });
    for (const [width, name, path] of [
      [1280, 'Settings', 'settings'],
      [1280, 'Profile', 'profile'],
      [1280, 'Saved', 'saved'],
      [375, 'Settings', 'settings'],
      [375, 'Your card', 'profile'],
    ] as const) {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/en');
      await expect(
        page.getByRole('status', { name: 'Loading profiles' }),
      ).toHaveCount(0);
      await page.evaluate(
        (target) =>
          Object.assign(window, {
            progressTarget: target,
            watchProgress: true,
          }),
        `/en/${path}`,
      );
      if (width === 1280) {
        await openAccountMenu(page);
        await page.getByRole('button', { name, exact: true }).click();
      } else {
        await page.getByRole('button', { name, exact: true }).last().click();
        if (name === 'Your card')
          await page
            .getByRole('dialog', { name })
            .getByRole('button', { name: 'Profile' })
            .click();
      }
      await expect(page).toHaveURL(`/en/${path}`);
      await expect(
        page.locator('main h1, main fieldset').first(),
      ).toBeVisible();
      await expect(page.locator('div.fixed.top-0.h-1')).toHaveClass(
        /opacity-0/,
      );
      expect(
        await page.evaluate(() => Reflect.get(window, 'progressLog')),
      ).toEqual({ skeleton: false, completedEarly: false });
    }
  } finally {
    await sql`delete from users where id = ${accountId}`;
    await sql.end();
  }
});

test('account pages do not request a second render after loading', async ({
  context,
  page,
}) => {
  const { accountId } = await signIn(context);
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  const renders: string[] = [];
  let current = '';
  page.on('request', (request) => {
    const headers = request.headers();
    if (headers.rsc && new URL(request.url()).pathname.endsWith(current))
      renders.push(request.url());
  });
  try {
    for (const path of ['saved', 'settings', 'profile', 'onboarding']) {
      current = `/en/${path}`;
      await page.goto(current);
      await expect(
        page.locator('main h1, main fieldset').first(),
      ).toBeVisible();
      await page.waitForTimeout(1500);
      expect(renders, path).toEqual([]);
    }
  } finally {
    await sql`delete from users where id = ${accountId}`;
    await sql.end();
  }
});
