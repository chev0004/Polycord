import { createHmac, randomUUID } from 'node:crypto';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import postgres from 'postgres';

const startOnboarding = async (
  context: BrowserContext,
  page: Page,
  sql: ReturnType<typeof postgres>,
  isPublic: boolean,
) => {
  const id = randomUUID().replaceAll('-', '');
  const name = `Bump hint ${id.slice(0, 8)}`;
  const [owner] =
    await sql`insert into users (discord_user_id,discord_username,display_name) values (${id},${name},${name}) returning id`;
  const payload = Buffer.from(
    JSON.stringify({
      user: { id, accountId: owner.id, name, username: name },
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
  await page.goto('/en/onboarding');
  await page.evaluate(
    ([key, draft]) => sessionStorage.setItem(key, draft),
    [
      `polycord:profile:${id}`,
      JSON.stringify({
        isPublic,
        allowAnonymousCopy: true,
        displayTimezone: true,
        displayAvailability: false,
        primaryLanguage: 'en',
        targetLanguages: [{ language: 'ja', level: 'beginner' }],
        bio: 'A new profile that learns to bump right after onboarding.',
        tags: [],
        country: 'US',
        timezone: 'UTC',
      }),
    ],
  );
  await page.reload();
  await page
    .getByRole('button', { name: 'Publish profile', exact: true })
    .click();
  return { name, ownerId: owner.id as string };
};

test('a new public profile is offered a bump once after onboarding @smoke', async ({
  page,
  context,
}) => {
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  const hint = page.getByText('Press Bump to get seen');
  let ownerId: string | undefined;
  try {
    const started = await startOnboarding(context, page, sql, true);
    const { name } = started;
    ownerId = started.ownerId;
    await expect(page).toHaveURL('/en');
    await expect(hint).toBeVisible();
    await expect(page.getByRole('heading', { name, exact: true })).toHaveCount(
      0,
    );

    const later = page.getByRole('button', { name: 'Later', exact: true });
    const bump = page.getByRole('button', { name: 'Bump', exact: true });
    await expect(later).toBeFocused();
    await page.keyboard.press('Tab');
    await expect(bump).toBeFocused();
    await expect(hint).toBeVisible();
    await page.keyboard.press('Enter');
    await expect(page.getByText('Profile bumped')).toBeVisible();
    await expect(hint).toHaveCount(0);
    await expect(
      page
        .locator('article')
        .first()
        .getByRole('heading', { name, exact: true }),
    ).toBeVisible();

    await page.reload();
    await expect(
      page
        .locator('article')
        .first()
        .getByRole('heading', { name, exact: true }),
    ).toBeVisible();
    await expect(hint).toHaveCount(0);
  } finally {
    if (ownerId) await sql`delete from users where id=${ownerId}`;
    await sql.end();
  }
});

test('a new private profile is offered to go public and cannot bump', async ({
  page,
  context,
}) => {
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  let ownerId: string | undefined;
  try {
    ownerId = (await startOnboarding(context, page, sql, false)).ownerId;
    await expect(page).toHaveURL('/en');
    await expect(page.getByText('Your profile is private')).toBeVisible();
    await expect(page.getByText('Bump your profile')).toHaveCount(0);

    await page
      .getByRole('button', { name: 'Make public', exact: true })
      .click();
    await expect(page).toHaveURL('/en/profile');
  } finally {
    if (ownerId) await sql`delete from users where id=${ownerId}`;
    await sql.end();
  }
});
