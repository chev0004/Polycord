import { createHmac, randomUUID } from 'node:crypto';
import { type BrowserContext, expect, test } from '@playwright/test';
import postgres from 'postgres';

const sql = postgres(process.env.TEST_DATABASE_URL as string);

const fixture = async (context: BrowserContext) => {
  const people = await sql`
    insert into users (discord_user_id, discord_username, display_name)
    values (${randomUUID().replaceAll('-', '')}, 'inbox-owner', 'Inbox owner'),
           (${randomUUID().replaceAll('-', '')}, 'inbox-actor', 'Inbox actor')
    returning id, discord_user_id, display_name`;
  const [owner, actor] = people;
  const profiles = await sql`
    insert into profiles (last_bumped_at,user_id, is_public, primary_language, target_language, proficiency_level, bio)
    values (now(),${owner.id}, true, 'en', 'ja', 'beginner', 'An isolated inbox owner profile.'),
           (now(),${actor.id}, true, 'ja', 'en', 'beginner', 'An isolated inbox actor profile.')
    returning id, user_id`;
  await sql`insert into user_settings (user_id, profile_view_alert) values (${owner.id}, true)`;
  await sql`insert into notifications (user_id, kind, acknowledged_at) values (${owner.id}, 'warning', now())`;
  const payload = Buffer.from(
    JSON.stringify({
      user: {
        id: owner.discord_user_id,
        accountId: owner.id,
        name: owner.display_name,
        username: 'inbox-owner',
      },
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
  return {
    owner,
    actor,
    actorProfile: profiles.find((profile) => profile.user_id === actor.id)?.id,
    cleanup: () =>
      sql`delete from users where id in (${owner.id}, ${actor.id})`,
  };
};

test.afterAll(() => sql.end());

test('inbox honors server Supporter on every navbar and refreshes without navigation @smoke', async ({
  page,
  context,
}, testInfo) => {
  const data = await fixture(context);
  try {
    await page.clock.install();
    await sql`insert into notifications (user_id, kind, actor_user_id, actor_name) values (${data.owner.id}, 'copy', ${data.actor.id}, 'Inbox actor')`;
    await sql`update users set premium_granted_until = ${new Date(Date.now() + 3600000)} where id = ${data.owner.id}`;
    await sql`update user_settings set hide_profile_visits = true where user_id = ${data.owner.id}`;
    await sql`insert into user_settings (user_id, profile_view_alert) values (${data.actor.id}, true)`;
    for (const route of [
      '/en',
      '/en/profile',
      '/en/saved',
      `/en/u/${data.actorProfile}`,
    ]) {
      await page.goto(route);
      await page
        .getByRole('button', { name: 'Notifications', exact: true })
        .click();
      await expect(
        page.getByText('Inbox actor copied your username'),
      ).toBeVisible();
      await expect(
        page.getByRole('link', { name: 'View profile', exact: true }),
      ).toHaveAttribute('href', `/en/u/${data.actorProfile}`);
      await page.keyboard.press('Escape');
    }
    const hiddenVisits =
      await sql`select actor_user_id, actor_name, actor_avatar_url, is_guest from notifications where user_id = ${data.actor.id} and kind = 'view'`;
    expect(hiddenVisits).toEqual([
      {
        actor_user_id: null,
        actor_name: null,
        actor_avatar_url: null,
        is_guest: true,
      },
    ]);
    const copy = await page.request.post('/api/notifications', {
      data: { profileId: data.actorProfile },
    });
    expect(await copy.json()).toEqual({ created: true });
    const hiddenCopies =
      await sql`select actor_user_id, actor_name, actor_avatar_url, is_guest from notifications where user_id = ${data.actor.id} and kind = 'copy'`;
    expect(hiddenCopies).toEqual([
      {
        actor_user_id: null,
        actor_name: null,
        actor_avatar_url: null,
        is_guest: false,
      },
    ]);
    await page
      .getByRole('button', { name: 'Notifications', exact: true })
      .click();
    await sql`insert into notifications (user_id, kind, actor_user_id, actor_name) values (${data.owner.id}, 'view', ${data.actor.id}, 'Inbox actor')`;
    await sql`insert into notifications (user_id, kind) values (${data.owner.id}, 'copy')`;
    await page.clock.runFor(30000);
    await expect(page.getByRole('dialog')).toContainText(
      'Inbox actor viewed your profile',
    );
    await expect(
      page.getByRole('dialog').getByText('A user copied your username'),
    ).toBeVisible();
    await expect(page.getByRole('dialog')).not.toContainText(
      'This profile is no longer available to you.',
    );
    await expect(
      page.getByRole('link', { name: 'View profile', exact: true }),
    ).toHaveCount(2);
    await page.screenshot({
      path: testInfo.outputPath('premium-inbox.png'),
      animations: 'disabled',
    });
    await sql`update users set premium_granted_until = ${new Date(0)} where id = ${data.owner.id}`;
    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(page.getByRole('dialog')).not.toContainText(
      'Inbox actor viewed your profile',
    );
    await expect(page.getByText('A user copied your username')).toHaveCount(2);
    await expect(
      page.getByRole('button', { name: /Note from moderation/ }),
    ).toBeVisible();
    await page.setViewportSize({ width: 320, height: 844 });
    await page.screenshot({
      path: testInfo.outputPath('free-warning-mobile.png'),
      animations: 'disabled',
    });
    await page.goto('/en/settings');
    await page.getByRole('button', { name: /^Inbox/ }).click();
    await page
      .getByRole('link', { name: /See who it was with Supporter/ })
      .click();
    await expect(page).toHaveURL('/en/settings#supporter');
    await expect(page.getByRole('dialog', { name: 'Inbox' })).toBeHidden();
    await page.goto('/ja/saved');
    await page.getByRole('button', { name: /^受信ボックス/ }).click();
    await expect(page).toHaveURL('/ja/saved');
    await expect(
      page.getByRole('dialog', { name: '受信ボックス' }),
    ).toBeVisible();
    await page.getByRole('button', { name: /運営からのお知らせ/ }).click();
    await expect(
      page.getByRole('alertdialog').getByRole('button', { name: '閉じる' }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('free-warning-japanese.png'),
      animations: 'disabled',
    });
  } finally {
    await data.cleanup();
  }
});

test('a push message raises the mobile banner without waiting for the poll', async ({
  page,
  context,
}, testInfo) => {
  const data = await fixture(context);
  try {
    await page.setViewportSize({ width: 375, height: 812 });
    await page.clock.install();
    const loaded = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/notifications') &&
        response.request().method() === 'GET',
    );
    await page.goto('/en');
    await loaded;
    await expect(page.getByRole('navigation', { name: 'Main' })).toBeVisible();
    await sql`insert into notifications (user_id, kind, actor_user_id, actor_name) values (${data.owner.id}, 'copy', ${data.actor.id}, 'Inbox actor')`;
    await page.evaluate(() =>
      navigator.serviceWorker.dispatchEvent(
        new MessageEvent('message', { data: { type: 'push' } }),
      ),
    );
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'A user copied your username' }),
    ).toBeVisible();
    await page.screenshot({
      path: testInfo.outputPath('push-banner-mobile.png'),
      animations: 'disabled',
    });
  } finally {
    await data.cleanup();
  }
});

test('loading, failed reads and failed writes preserve recoverable inbox state', async ({
  page,
  context,
}, testInfo) => {
  const data = await fixture(context);
  let failingMethod = 'GET';
  let finishInitialLoad = () => {};
  const initialLoad = new Promise<void>((resolve) => {
    finishInitialLoad = resolve;
  });
  try {
    await page.route('**/api/notifications', async (route) => {
      if (route.request().method() === 'GET') await initialLoad;
      if (route.request().method() === failingMethod) {
        await route.fulfill({
          status: 503,
          json: { error: 'Isolated failure' },
        });
      } else {
        await route.continue();
      }
    });
    await page.goto('/en');
    await page
      .getByRole('button', { name: 'Notifications', exact: true })
      .click();
    await expect(page.getByText('Loading notifications…')).toBeVisible();
    finishInitialLoad();
    await expect(
      page
        .getByRole('alert')
        .filter({ hasText: 'Notifications could not be refreshed' }),
    ).toContainText('Notifications could not be refreshed');
    await expect(page.getByText('No notifications yet')).toHaveCount(0);
    await page.screenshot({
      path: testInfo.outputPath('load-failure.png'),
      animations: 'disabled',
    });
    failingMethod = '';
    await page.getByRole('button', { name: 'Retry', exact: true }).click();
    await expect(
      page.getByRole('button', { name: /Note from moderation/ }),
    ).toBeVisible();
    for (const [method, action] of [
      ['PATCH', 'Mark as read'],
      ['PATCH', 'Mark all as read'],
      ['DELETE', 'Delete'],
      ['DELETE', 'Clear all'],
    ]) {
      failingMethod = method;
      await page.getByRole('button', { name: action, exact: true }).click();
      await expect(
        page
          .getByRole('alert')
          .filter({ hasText: 'Your change could not be confirmed' }),
      ).toContainText('Your change could not be confirmed');
      await expect(
        page.getByRole('button', { name: 'Mark as read', exact: true }),
      ).toBeEnabled();
      await expect(
        page.getByRole('button', { name: /Note from moderation/ }),
      ).toBeVisible();
    }
    await page.screenshot({
      path: testInfo.outputPath('write-failure.png'),
      animations: 'disabled',
    });
    failingMethod = '';
    const saved = page.waitForResponse(
      (response) =>
        response.url().endsWith('/api/notifications') &&
        response.request().method() === 'PATCH' &&
        response.ok(),
    );
    await page
      .getByRole('button', { name: 'Mark as read', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Mark as unread', exact: true }),
    ).toBeEnabled();
    await saved;
    await page.reload();
    await page
      .getByRole('button', { name: 'Notifications', exact: true })
      .click();
    await expect(
      page.getByRole('button', { name: 'Mark as unread', exact: true }),
    ).toBeVisible();
    await page.getByRole('button', { name: 'Clear all', exact: true }).click();
    await expect(page.getByText('No notifications yet')).toBeVisible();
    await page.reload();
    await page
      .getByRole('button', { name: 'Notifications', exact: true })
      .click();
    await expect(page.getByText('No notifications yet')).toBeVisible();
  } finally {
    await data.cleanup();
  }
});
