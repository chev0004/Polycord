import { expect, test } from '@playwright/test';

test('japanese policies use an accurate english fallback', async ({
  page,
}, testInfo) => {
  for (const [route, heading] of [
    ['terms', 'Your account and Discord sign-in'],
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
    page.getByText(/as an app subscription in the Polycord Discord app/),
  ).toBeVisible();
  await expect(
    page.getByText(/By signing in with Discord, you confirm that you meet/),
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
      'false, bad-faith, or mass reports',
      'using scripts or bots to bump or use other features, or otherwise getting around rate limits',
      'collecting member profiles or usernames in bulk',
      'using another account to get around a limit, suspension, or ban',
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
    page.getByText(/Polycord is run by an individual operator/),
  ).toBeVisible();
  await expect(
    page.getByText(/Logged-out visitors can see and copy it only if/),
  ).toBeVisible();
  await expect(page.getByText(/never sell your personal data/)).toHaveCount(2);
  await expect(page.getByText(/to advertisers|industry-standard/)).toHaveCount(
    0,
  );
  await expect(
    page.getByText(
      /Anonymous browsing, a Supporter setting, keeps your name and avatar out/,
    ),
  ).toBeVisible();
  await expect(
    page.getByText(/Polycord is served only over HTTPS/),
  ).toBeVisible();
  await expect(
    page.getByText(
      /start and finish setting up a profile, save other members’ profiles, and use discovery, bumps, and boosts/,
    ),
  ).toBeVisible();
  await expect(page.getByText(/help people connect/)).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath('en-privacy.png'),
    fullPage: true,
    animations: 'disabled',
  });
});
