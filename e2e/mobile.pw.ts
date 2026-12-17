import { createHmac, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import postgres from 'postgres';

for (const width of [320, 375, 390]) {
  test(`core routes and popovers fit at ${width}px`, async ({
    page,
    context,
  }, testInfo) => {
    await page.setViewportSize({ width, height: 844 });
    await page.goto('/en');
    const brand = await page
      .getByRole('button', { name: 'Polycord', exact: true })
      .boundingBox();
    const language = await page
      .getByRole('button', { name: 'Change language' })
      .boundingBox();
    expect((brand?.x ?? 0) + (brand?.width ?? 0)).toBeLessThan(
      language?.x ?? 0,
    );
    const id = randomUUID().replaceAll('-', '');
    const accountId = randomUUID();
    const sql = postgres(process.env.TEST_DATABASE_URL as string);
    await sql`insert into users (id, discord_user_id, discord_username, display_name) values (${accountId}, ${id}, ${id}, 'Mobile test')`;
    const payload = Buffer.from(
      JSON.stringify({
        user: { id, accountId, name: 'Mobile test' },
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
    const fits = async () => {
      await expect(
        page.locator('main').getByRole('heading').first(),
      ).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
    };
    try {
      const created = await context.request.post('/api/profile', {
        data: {
          isPublic: true,
          allowAnonymousCopy: true,
          displayTimezone: true,
          displayAvailability: false,
          primaryLanguage: 'ja',
          targetLanguages: [{ language: 'en', level: 'intermediate' }],
          bio: 'Looking for a patient English conversation partner.',
          tags: ['Cooking'],
          country: 'JP',
          timezone: 'Asia/Tokyo',
        },
      });
      expect(created.status()).toBe(200);
      const { profileId } = await created.json();
      await sql`update profiles set last_bumped_at = now() where id = ${profileId}`;
      for (const route of ['/en/saved', '/en/inbox']) {
        await page.goto(route);
        await fits();
      }
      await page.goto('/en');
      await fits();
      for (const name of ['Change language', 'Card menu']) {
        await page.getByRole('button', { name, exact: true }).first().click();
        const popover =
          name === 'Card menu'
            ? page.getByRole('dialog')
            : page.locator('[data-radix-popper-content-wrapper]').last();
        await expect(popover).toBeVisible();
        const bounds = await popover.boundingBox();
        expect(bounds?.x).toBeGreaterThanOrEqual(0);
        expect((bounds?.x ?? 0) + (bounds?.width ?? 0)).toBeLessThanOrEqual(
          width,
        );
        await page.screenshot({
          path: testInfo.outputPath(`${name}.png`),
          animations: 'disabled',
        });
        await page.keyboard.press('Escape');
      }
      await page.goto('/en/profile');
      await fits();
      await page
        .getByRole('textbox', { name: 'Bio', exact: true })
        .fill('Updated mobile profile with a useful description.');
      const saveProfile = page.getByRole('button', {
        name: 'Save',
        exact: true,
      });
      await expect(saveProfile).toBeInViewport();
      expect((await saveProfile.boundingBox())?.height).toBeGreaterThanOrEqual(
        40,
      );
      await fits();
      await page.screenshot({
        path: testInfo.outputPath('profile-save.png'),
        animations: 'disabled',
      });
      const profileSaved = page.waitForResponse(
        (r) =>
          r.url().endsWith('/api/profile') && r.request().method() === 'POST',
      );
      await saveProfile.click();
      expect((await profileSaved).status()).toBe(200);
      await expect(saveProfile).toHaveCount(0);

      await page.goto('/en/settings');
      await fits();
      await page.getByRole('button', { name: /^Time format/ }).click();
      const settingsSaved = page.waitForResponse(
        (r) =>
          r.url().endsWith('/api/settings') && r.request().method() === 'POST',
      );
      await page
        .getByRole('dialog')
        .getByRole('button', { name: '12-hour', exact: true })
        .click();
      expect((await settingsSaved).status()).toBe(200);
      await expect(page.getByText('Saved', { exact: true })).toBeVisible();
      await expect(
        page.getByRole('button', { name: 'Save', exact: true }),
      ).toHaveCount(0);
      await fits();
      await page.screenshot({
        path: testInfo.outputPath('settings-save.png'),
        animations: 'disabled',
      });
      await expect(
        page.getByRole('button', { name: /^Time format/ }),
      ).toContainText('12-hour');
    } finally {
      await sql`delete from users where discord_user_id = ${id}`;
      await sql.end();
    }
  });
}

test('dock and filter sheets drive discovery on phones @smoke', async ({
  page,
  context,
}, testInfo) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const id = randomUUID().replaceAll('-', '');
  const prefix = id.slice(0, 8);
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  const [viewer] =
    await sql`insert into users (discord_user_id, discord_username, display_name) values (${id}, ${id}, 'Dock test') returning id`;
  const owners =
    await sql`insert into users (discord_user_id, discord_username, display_name)
    select ${prefix} || '-' || n, ${prefix} || '-' || n, ${prefix} || ' Partner ' || n from generate_series(1,12) n returning id`;
  const payload = Buffer.from(
    JSON.stringify({
      user: { id, accountId: viewer.id, name: 'Dock test' },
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
  try {
    await sql`insert into profiles (last_bumped_at,user_id,is_public,primary_language,target_language,proficiency_level,bio,tags,country,timezone)
      select now(),id,true,'en','ja','intermediate','A mobile dock fixture profile.',array[${prefix}],case when row_number() over () = 1 then 'JP' else 'US' end,'America/Chicago' from users where id in ${sql(owners.map((owner) => owner.id))}`;
    await page.goto(`/en?tag=${prefix}`);
    await expect(page.getByText('12 partners', { exact: true })).toBeVisible();
    await page
      .getByRole('button', { name: 'Dismiss onboarding prompt' })
      .click();
    const toTop = page.locator('button[aria-label^="Back to top"]');
    await expect(toTop).toHaveCSS('opacity', '0');
    await page.evaluate(() => window.scrollTo(0, 900));
    await expect(toTop).toHaveCSS('opacity', '1');
    await toTop.click();
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await expect(toTop).toHaveCSS('opacity', '0');

    await expect(page.locator('article')).toHaveCount(9);
    await page.getByRole('button', { name: 'Show more' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.locator('article')).toHaveCount(12);
    await expect(
      page.getByText('You’ve reached the end of the results.', { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(page.locator('article')).toHaveCount(12);

    const dock = page.getByRole('navigation', { name: 'Main' });
    await expect(dock).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Account menu' }),
    ).toHaveCount(0);

    await page.getByRole('button', { name: /^Filters/ }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    for (const level of ['Beginner', 'Intermediate'])
      await sheet.getByRole('button', { name: level, exact: true }).click();
    for (const level of ['Beginner', 'Intermediate'])
      await expect(
        sheet.getByRole('button', { name: level, exact: true }),
      ).toHaveAttribute('aria-pressed', 'true');
    await sheet.getByRole('button', { name: /^Country/ }).click();
    await sheet.getByRole('textbox', { name: 'Country' }).fill('Japan');
    await sheet.getByRole('button', { name: 'Japan', exact: true }).click();
    await expect(
      page.getByRole('button', { name: 'Show 1 profile', exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('filter-sheet.png'),
      animations: 'disabled',
    });
    await page.getByRole('button', { name: 'Show 1 profile' }).click();
    await expect(page).toHaveURL(/country=JP/);
    await expect(page).toHaveURL(/level=beginner&level=intermediate/);
    await expect(page.getByText('1 partner', { exact: true })).toBeVisible();
    await expect(
      page.getByRole('button', { name: 'Remove Japan', exact: true }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('discovery-filtered.png'),
      animations: 'disabled',
    });

    await page.getByRole('button', { name: /^Sort by/ }).click();
    await page.getByRole('button', { name: 'Name (Z-A)', exact: true }).click();
    await expect(page).toHaveURL(/sort=name-desc/);

    const settings = dock.getByRole('button', {
      name: 'Settings',
      exact: true,
    });
    await settings.click();
    await expect(page).toHaveURL('/en/settings');
    const indicator = dock.locator('span[aria-hidden][style*="left:"]');
    const expectIndicatorAligned = async () => {
      await expect
        .poll(async () => {
          const [tab, highlight] = await Promise.all([
            settings.boundingBox(),
            indicator.boundingBox(),
          ]);
          return tab && highlight ? Math.abs(tab.x - highlight.x) : Infinity;
        })
        .toBeLessThan(1);
    };
    await expectIndicatorAligned();
    await page.setViewportSize({ width: 320, height: 812 });
    await expectIndicatorAligned();
    await page.setViewportSize({ width: 375, height: 812 });
    const bump = dock.getByRole('button', {
      name: 'Bump profile',
      exact: true,
    });
    await expect(bump).toBeEnabled();
    const yourCard = dock.getByRole('button', {
      name: 'Your card',
      exact: true,
    });
    const cardMenu = page.getByRole('dialog', { name: 'Your card' });
    await yourCard.click();
    await expect(cardMenu).toBeVisible();
    await expect(page).toHaveURL('/en/settings');
    await expect(cardMenu.getByRole('button', { name: /^Bump/ })).toHaveCount(
      0,
    );
    await cardMenu.getByRole('button', { name: 'Close' }).click();
    await expect(cardMenu).toHaveCount(0);
    await expect(page).toHaveURL('/en/settings');
    await yourCard.click();
    await cardMenu
      .getByRole('button', { name: 'Profile', exact: true })
      .click();
    await expect(page).toHaveURL('/en/profile');
    await yourCard.click();
    await cardMenu.getByRole('button', { name: 'Saved' }).click();
    await expect(page).toHaveURL('/en/saved');
    await dock.getByRole('button', { name: 'Discovery', exact: true }).click();
    await expect(page).toHaveURL('/en');
    await expect(
      dock.getByRole('button', { name: 'Discovery' }),
    ).toHaveAttribute('aria-current', 'page');

    await bump.click();
    await expect(
      page.getByText('Make your profile public first'),
    ).toBeVisible();
    await sql`insert into profiles (last_bumped_at,user_id,is_public,primary_language,target_language,proficiency_level,bio) values (now() - interval '2 days',${viewer.id},true,'en','ja','beginner','A mobile dock bump fixture.')`;
    await page.reload();
    const bumped = page.waitForResponse(
      (r) => r.url().endsWith('/api/profile/bump') && r.ok(),
    );
    await bump.click();
    await bumped;
    await expect(page.getByText('Profile bumped')).toBeVisible();
    await expect(
      dock.getByRole('button', { name: /^Next bump in / }),
    ).toBeDisabled();
    await yourCard.click();
    await page.screenshot({
      path: testInfo.outputPath('dock-card-menu.png'),
      animations: 'disabled',
    });
  } finally {
    await sql`delete from users where id in ${sql([viewer.id, ...owners.map((owner) => owner.id)])}`;
    await sql.end();
  }
});

test('settings drill-in pages reach and save every setting on phones', async ({
  page,
  context,
}, testInfo) => {
  const id = randomUUID().replaceAll('-', '');
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  const [owner] =
    await sql`insert into users (discord_user_id, discord_username, display_name) values (${id}, ${id}, 'Settings phone') returning id`;
  const payload = Buffer.from(
    JSON.stringify({
      user: { id, accountId: owner.id, name: 'Settings phone' },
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
  const main = page.getByRole('main');
  const fits = (width: number) =>
    expect
      .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
      .toBeLessThanOrEqual(width);
  try {
    const created = await context.request.post('/api/profile', {
      data: {
        isPublic: true,
        allowAnonymousCopy: true,
        displayTimezone: true,
        displayAvailability: false,
        primaryLanguage: 'ja',
        targetLanguages: [{ language: 'en', level: 'intermediate' }],
        bio: 'Looking for a patient English conversation partner.',
        tags: ['Cooking'],
        country: 'JP',
        timezone: 'Asia/Tokyo',
      },
    });
    expect(created.status()).toBe(200);

    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: 812 });
      for (const [locale, pages] of [
        ['en', ['Privacy', 'Notifications', 'Supporter']],
        ['ja', ['プライバシー', '通知', 'サポーター']],
      ] as const) {
        await page.goto(`/${locale}/settings`);
        await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
        await fits(width);
        for (const name of pages) {
          await main
            .getByRole('button', { name: new RegExp(`^${name}`) })
            .click();
          await expect(
            page.getByRole('heading', { level: 1, name, exact: true }),
          ).toBeVisible();
          await fits(width);
          await page.screenshot({
            path: testInfo.outputPath(`${locale}-${width}-${name}.png`),
            animations: 'disabled',
          });
          await page.goBack();
          await expect(
            page.getByRole('heading', { level: 1, name, exact: true }),
          ).toHaveCount(0);
        }
      }
    }

    await page.setViewportSize({ width: 375, height: 812 });
    await page.goto('/en/settings');
    await main.getByRole('button', { name: /^Privacy/ }).click();
    await main.getByRole('switch', { name: 'Make profile public' }).click();
    const anonymousBrowsing = main.getByRole('switch', {
      name: 'Browse profiles anonymously',
    });
    await expect(anonymousBrowsing).not.toBeChecked();
    await anonymousBrowsing.click();
    await expect(anonymousBrowsing).toBeChecked();
    await expect(page).toHaveURL(/#privacy$/);
    await main.getByRole('button', { name: 'Settings', exact: true }).click();
    await main.getByRole('button', { name: /^Supporter/ }).click();
    await expect(page).toHaveURL(/#supporter$/);
    await expect(page.getByRole('table')).toBeVisible();
    await expect(
      main.getByText('$2.99 a month in the Polycord Discord server.'),
    ).toBeVisible();
    await main.getByRole('button', { name: 'Settings', exact: true }).click();
    await main.getByRole('button', { name: /^Notifications/ }).click();
    await main.getByRole('switch', { name: 'Username copy alerts' }).click();
    await main.getByRole('button', { name: 'Settings', exact: true }).click();
    for (const [row, option] of [
      ['Time format', '12-hour'],
      ['Language name format', 'Short codes'],
    ]) {
      await main.getByRole('button', { name: new RegExp(`^${row}`) }).click();
      await page
        .getByRole('dialog')
        .getByRole('button', { name: option, exact: true })
        .click();
      await expect(
        main.getByRole('button', { name: new RegExp(`^${row}`) }),
      ).toContainText(option);
    }
    await expect(main.getByRole('button', { name: /^Privacy/ })).toContainText(
      'Unlisted',
    );
    await expect
      .poll(
        async () =>
          (
            await sql`select language_display from user_settings where user_id = ${owner.id}`
          )[0]?.language_display,
      )
      .toBe('short');
    await page.reload();
    await expect(main.getByRole('button', { name: /^Privacy/ })).toContainText(
      'Unlisted',
    );
    await expect(
      main.getByRole('button', { name: /^Notifications/ }),
    ).toContainText('0 on');
    await page.screenshot({
      path: testInfo.outputPath('settings-saved.png'),
      animations: 'disabled',
    });
    const [settings] =
      await sql`select time_format, language_display, profile_interaction_alert, hide_profile_visits from user_settings where user_id = ${owner.id}`;
    expect(settings).toMatchObject({
      time_format: '12hr',
      language_display: 'short',
      profile_interaction_alert: false,
      hide_profile_visits: true,
    });
    const [profile] =
      await sql`select is_public from profiles where user_id = ${owner.id}`;
    expect(profile.is_public).toBe(false);

    await main.getByRole('button', { name: /^App language/ }).click();
    await page
      .getByRole('dialog')
      .getByRole('button', { name: /\(JA\)$/ })
      .click();
    await expect(page).toHaveURL('/ja/settings');
    await expect(
      page.getByRole('heading', { level: 1, name: '設定' }),
    ).toBeVisible();

    await main.getByRole('button', { name: /^アカウントを削除/ }).click();
    const sheet = page.getByRole('dialog');
    await expect(sheet).toBeVisible();
    await sheet
      .getByRole('button', { name: 'キャンセル', exact: true })
      .click();
    await expect(sheet).toHaveCount(0);
  } finally {
    await sql`delete from users where id = ${owner.id}`;
    await sql.end();
  }
});

test('your card edits every profile part through sheets on phones', async ({
  page,
  context,
}, testInfo) => {
  const id = randomUUID().replaceAll('-', '');
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  const [owner] =
    await sql`insert into users (discord_user_id, discord_username, display_name) values (${id}, ${id}, 'Card phone') returning id`;
  const payload = Buffer.from(
    JSON.stringify({
      user: { id, accountId: owner.id, name: 'Card phone' },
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
  const main = page.getByRole('main');
  const sheet = page.getByRole('dialog');
  const done = () =>
    sheet.getByRole('button', { name: 'Done', exact: true }).click();
  try {
    const created = await context.request.post('/api/profile', {
      data: {
        isPublic: true,
        allowAnonymousCopy: true,
        displayTimezone: true,
        displayAvailability: false,
        primaryLanguage: 'ja',
        targetLanguages: [{ language: 'en', level: 'intermediate' }],
        bio: 'Looking for a patient English conversation partner.',
        tags: ['Cooking'],
        country: 'JP',
        timezone: 'Asia/Tokyo',
      },
    });
    expect(created.status()).toBe(200);

    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto('/en/profile');
      await expect(
        page.getByRole('heading', { level: 1, name: 'Your card' }),
      ).toBeVisible();
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      await page.screenshot({
        path: testInfo.outputPath(`card-${width}.png`),
        animations: 'disabled',
      });
    }

    await main.getByRole('button', { name: /^Native/ }).click();
    await sheet.getByRole('button', { name: 'Advanced', exact: true }).click();
    await sheet.getByRole('button', { name: 'Add a language' }).click();
    await sheet.getByRole('button', { name: 'Back', exact: true }).click();
    await expect(
      sheet.getByRole('button', { name: 'Add a language' }),
    ).toBeVisible();
    await sheet.getByRole('button', { name: 'Add a language' }).click();
    await sheet.getByRole('textbox', { name: 'Choose a language' }).fill('Kor');
    await sheet.getByRole('button', { name: 'Korean', exact: true }).click();
    await expect(
      sheet.getByText(/You can add up to 2 languages you’re learning/),
    ).toBeVisible();
    await expect(
      sheet.getByRole('button', { name: 'Add a language' }),
    ).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath('languages-sheet.png'),
      animations: 'disabled',
    });
    await done();

    await main.getByRole('button', { name: /^Tags/ }).click();
    await sheet.getByRole('combobox', { name: 'Tags' }).fill('Hiking');
    await sheet.getByRole('button', { name: 'Add tag' }).click();
    await done();

    await main.getByRole('button', { name: /^Country/ }).click();
    await sheet.getByRole('button', { name: 'Japan' }).click();
    await sheet.getByRole('textbox', { name: 'Country' }).fill('Canada');
    await sheet.getByRole('button', { name: 'Canada', exact: true }).click();
    await done();

    await main.getByRole('button', { name: /^Free time/ }).click();
    await sheet.getByRole('switch', { name: 'Free time' }).click();
    await done();

    await main.getByRole('button', { name: 'Public', exact: true }).click();
    await sheet.getByRole('switch', { name: 'Display availability' }).click();
    await sheet.getByRole('button', { name: 'Close' }).click();

    await main.getByRole('textbox', { name: 'Bio' }).fill('Too short');
    await main.getByRole('textbox', { name: 'Bio' }).blur();
    await expect(
      main.getByText('Please enter at least 10 characters for your bio.'),
    ).toBeVisible();
    await main
      .getByRole('textbox', { name: 'Bio' })
      .fill('Updated from the mobile card editor.');

    await main.getByRole('button', { name: 'Preview', exact: true }).click();
    await expect(main.locator('article')).toContainText(
      'Updated from the mobile card editor.',
    );
    await expect(main.locator('article')).toContainText('Hiking');
    await page.screenshot({
      path: testInfo.outputPath('card-preview.png'),
      animations: 'disabled',
    });

    const saved = page.waitForResponse(
      (r) =>
        r.url().endsWith('/api/profile') && r.request().method() === 'POST',
    );
    await main.getByRole('button', { name: 'Save', exact: true }).click();
    expect((await saved).status()).toBe(200);
    const [profile] =
      await sql`select bio, tags, country, display_availability, availability_days from profiles where user_id = ${owner.id}`;
    expect(profile).toMatchObject({
      bio: 'Updated from the mobile card editor.',
      tags: ['cooking', 'hiking'],
      country: 'CA',
      display_availability: true,
    });
    expect(profile.availability_days).not.toBeNull();
    const languages =
      await sql`select language, proficiency_level from profile_target_languages where profile_id = (select id from profiles where user_id = ${owner.id}) order by position`;
    expect(
      languages.map((row) => [row.language, row.proficiency_level]),
    ).toEqual([
      ['en', 'advanced'],
      ['ko', 'beginner'],
    ]);

    await page.reload();
    await main
      .getByRole('textbox', { name: 'Bio' })
      .fill('This change will be discarded.');
    await main.getByRole('button', { name: 'Discard', exact: true }).click();
    await expect(main.getByRole('textbox', { name: 'Bio' })).toHaveValue(
      'Updated from the mobile card editor.',
    );

    await sql`update profiles set last_bumped_at = now() - interval '1 day' where user_id = ${owner.id}`;
    await page.reload();
    await main.getByRole('button', { name: 'Profile options' }).click();
    await sheet.getByRole('button', { name: 'View public profile' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Card phone' }),
    ).toContainText('Bumped 1 day ago');
    await page.keyboard.press('Escape');
    await main.getByRole('button', { name: 'Profile options' }).click();
    await sheet.getByRole('button', { name: 'Bump', exact: true }).click();
    await expect(
      main.getByText('Your profile moved up in Discovery.'),
    ).toBeVisible();
    await main.getByRole('button', { name: 'Profile options' }).click();
    await expect(
      sheet.getByRole('button', { name: /^Next bump in / }),
    ).toBeDisabled();
    await sheet.getByRole('button', { name: 'View public profile' }).click();
    await expect(
      page.getByRole('dialog', { name: 'Card phone' }),
    ).toContainText('Bumped just now');
    await expect(page).toHaveURL('/en/profile');
    await page.keyboard.press('Escape');

    await sql`update profiles set is_public = false where user_id = ${owner.id}`;
    await page.goto('/en/profile');
    await main.getByRole('button', { name: 'Profile options' }).click();
    await expect(
      sheet.getByRole('button', { name: 'Delete profile' }),
    ).toBeVisible();
    await expect(sheet.getByRole('button', { name: /^Bump/ })).toHaveCount(0);
  } finally {
    await sql`delete from users where id = ${owner.id}`;
    await sql.end();
  }
});

test('dock inbox opens the full-screen inbox on phones @smoke', async ({
  page,
  context,
}, testInfo) => {
  const id = randomUUID().replaceAll('-', '');
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  const [owner] =
    await sql`insert into users (discord_user_id, discord_username, display_name) values (${id}, ${id}, 'Inbox phone') returning id`;
  await sql`insert into notifications (user_id, kind, created_at)
    select ${owner.id}, 'copy', now() - n * interval '1 hour' from generate_series(1,7) n`;
  await sql`insert into notifications (user_id, kind, acknowledged_at) values (${owner.id}, 'warning', now())`;
  const payload = Buffer.from(
    JSON.stringify({
      user: { id, accountId: owner.id, name: 'Inbox phone' },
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
  const inbox = page
    .getByRole('navigation', { name: 'Main', includeHidden: true })
    .getByRole('button', { name: /^Inbox/, includeHidden: true });
  try {
    for (const width of [320, 375, 390]) {
      await page.setViewportSize({ width, height: 812 });
      await page.goto('/en');
      await expect(inbox).toHaveAccessibleName('Inbox, 8 unread');
      await inbox.click();
      await expect(page).toHaveURL('/en');
      await expect(page.getByRole('dialog', { name: 'Inbox' })).toBeVisible();
      await expect(
        page.getByRole('button', { name: /Someone copied your username/ }),
      ).toHaveCount(7);
      await expect
        .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
        .toBeLessThanOrEqual(width);
      await page.screenshot({
        path: testInfo.outputPath(`inbox-${width}.png`),
        animations: 'disabled',
      });
    }

    await page.getByRole('button', { name: /Note from moderation/ }).click();
    const notice = page.getByRole('alertdialog');
    await expect(notice.getByRole('checkbox')).toHaveCount(0);
    await notice.getByRole('button', { name: 'Close' }).click();
    await expect(notice).toBeHidden();
    await expect(inbox).toHaveAttribute('aria-label', 'Inbox, 8 unread');

    await page.getByRole('button', { name: 'Mark all as read' }).click();
    await expect(inbox).toHaveAttribute('aria-label', 'Inbox');
    await page.reload();
    await inbox.click();
    await expect(page.getByText('Unread', { exact: true })).toHaveCount(0);
    await page.getByRole('button', { name: 'Clear all', exact: true }).click();
    await expect(
      page.getByRole('heading', { name: 'No notifications yet' }),
    ).toBeVisible();

    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/en');
    await page
      .getByRole('button', { name: 'Notifications', exact: true })
      .click();
    await expect(
      page.locator('[data-radix-popper-content-wrapper]'),
    ).toBeVisible();
  } finally {
    await sql`delete from users where id = ${owner.id}`;
    await sql.end();
  }
});
