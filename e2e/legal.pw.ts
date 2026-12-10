import { expect, test } from '@playwright/test';

test('legal pages are published in english and japanese', async ({
  page,
}, testInfo) => {
  for (const [route, heading] of [
    ['terms', 'アカウントとDiscordログイン'],
    ['privacy', 'データの保存期間'],
    ['guidelines', '通報とブロック'],
  ]) {
    await page.goto(`/ja/legal/${route}`);
    await expect(page.getByRole('heading', { name: heading })).toBeVisible();
    await expect(
      page.getByText(
        /PolycordのDiscordサーバーでモデレーターにご連絡ください。/,
      ),
    ).toBeVisible();
    await expect(page.getByText(/英語版|<link>|トライアル/)).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath(`ja-${route}.png`),
      fullPage: true,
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
  await expect(page.getByText(/free trial/)).toHaveCount(0);
  for (const [lang, rules] of [
    [
      'en',
      [
        'False reports, bad-faith reports, or mass reporting',
        'Using scripts or bots to automate bumps or other features, or bypassing rate limits',
        'Collecting member profiles or usernames in bulk',
        'Using another account to bypass a limit, suspension, or ban',
      ],
    ],
    [
      'ja',
      [
        '虚偽の通報、悪意のある通報、大量の通報',
        'スクリプトやボットによるバンプなどの自動実行、利用回数の制限の回避',
        'メンバーのプロフィールやユーザー名の大量収集',
        '別のアカウントを使った、制限、一時停止、BANの回避',
      ],
    ],
  ] as const) {
    await page.goto(`/${lang}/legal/guidelines`);
    for (const rule of rules) {
      await expect(page.getByText(rule, { exact: true })).toBeVisible();
    }
    await page.screenshot({
      path: testInfo.outputPath(`${lang}-guidelines.png`),
      fullPage: true,
      animations: 'disabled',
    });
  }
  await page.goto('/en/legal/privacy');
  await expect(page.getByText(/<link>/)).toHaveCount(0);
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
