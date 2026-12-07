import { expect, test } from '@playwright/test';

test('japanese policies use an accurate english fallback', async ({
  page,
}, testInfo) => {
  for (const [route, heading] of [
    ['terms', 'Your account and Discord login'],
    ['privacy', 'Data retention'],
    ['guidelines', 'Reporting and blocking'],
  ]) {
    await page.goto(`/ja/legal/${route}`);
    await expect(
      page.getByText('この文書は英語版のみです。英語版が正式な内容です。'),
    ).toBeVisible();
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(page.getByText('翻訳は準備中です')).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath(`ja-${route}.png`),
      animations: 'disabled',
    });
  }
  await page.goto('/en/legal/terms');
  await expect(
    page.getByText(/agreement between you and the individual who operates/),
  ).toBeVisible();
  await expect(
    page.getByText(/through the Polycord Discord server or the Polycord app/),
  ).toBeVisible();
  await expect(
    page.getByText(/By logging in with Discord, you confirm that you meet/),
  ).toBeVisible();
  await page.screenshot({
    path: testInfo.outputPath('en-terms.png'),
    fullPage: true,
    animations: 'disabled',
  });
  await expect(
    page.getByText(/republish member profiles or usernames in bulk/),
  ).toBeVisible();
  for (const lang of ['en', 'ja']) {
    await page.goto(`/${lang}/legal/guidelines`);
    for (const rule of [
      'False reports, bad-faith reports, or mass reporting',
      'Using scripts or bots to automate bumps or other features, or bypassing rate limits',
      'Collecting member profiles or usernames in bulk',
      'Using another account to bypass a limit, suspension, or ban',
    ]) {
      await expect(page.getByText(rule, { exact: true })).toBeVisible();
    }
    await page.screenshot({
      path: testInfo.outputPath(`${lang}-guidelines.png`),
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.goto('/en/legal/privacy');
  await expect(page.getByText(/fallback|only in English/)).toHaveCount(0);
  await expect(
    page.getByText(/refer to the individual who operates Polycord/),
  ).toBeVisible();
  await expect(
    page.getByText(
      /Logged-out visitors can do so only if you enable Allow guests to copy your username/,
    ),
  ).toBeVisible();
  await expect(page.getByText(/We do not sell personal data/)).toHaveCount(1);
  await expect(page.getByText(/to advertisers|industry-standard/)).toHaveCount(
    0,
  );
  await expect(
    page.getByText(
      /Browse profiles anonymously in Settings hides your name and avatar/,
    ),
  ).toBeVisible();
  await expect(page.getByText(/Polycord uses HTTPS/)).toBeVisible();
  await expect(
    page.getByText(
      /start and finish setting up a profile, save other members’ profiles, and use Discovery, bumps, and boosts/,
    ),
  ).toBeVisible();
  await expect(page.getByText(/help people connect/)).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath('en-privacy.png'),
    fullPage: true,
    animations: 'disabled',
  });
});
