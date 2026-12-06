import { createHmac, randomUUID } from 'node:crypto';
import { type BrowserContext, expect, type Page, test } from '@playwright/test';
import postgres from 'postgres';
import { origin } from './servers';

const ORIGIN = origin;
const sql = postgres(process.env.TEST_DATABASE_URL as string);

type Account = { id: string; discordUserId: string };

const sessionFor = ({ id, discordUserId }: Account) => {
  const payload = Buffer.from(
    JSON.stringify({
      user: {
        id: discordUserId,
        accountId: id,
        name: discordUserId,
        username: discordUserId,
      },
      issuedAt: Date.now(),
      expiresAt: Date.now() + 3600000,
    }),
  ).toString('base64url');
  const signature = createHmac('sha256', 'polycord-isolated-audit-secret')
    .update(payload)
    .digest('base64url');
  return `${payload}.${signature}`;
};

const signIn = (context: BrowserContext, account: Account) =>
  context.addCookies([
    { name: 'polycord_session', value: sessionFor(account), url: ORIGIN },
  ]);

const warnedMember = async (
  message: string | null = 'Harassment',
  category: string | null = 'harassment',
) => {
  const [member] = await sql<
    Account[]
  >`insert into users (discord_user_id, discord_username, display_name)
    values (${randomUUID().replaceAll('-', '')}, 'warned-member', 'Warned member')
    returning id, discord_user_id as "discordUserId"`;
  const [notice] =
    await sql`insert into notifications (user_id, kind, message, warning_category)
      values (${member.id}, 'warning', ${message}, ${category}) returning id`;
  return { member, noticeId: notice.id as string };
};

const dialog = (page: Page) => page.getByRole('alertdialog');
const acknowledgement = (page: Page) =>
  page.getByText("I've read and understood this warning");

test.afterAll(() => sql.end());

for (const [name, viewport] of [
  ['desktop', { width: 1280, height: 800 }],
  ['mobile', { width: 375, height: 812 }],
] as const) {
  test(`a warned member must acknowledge the notice before using the site on ${name} @smoke`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize(viewport);
    const { member, noticeId } = await warnedMember();
    try {
      await signIn(context, member);
      await page.goto('/en');

      await expect(dialog(page)).toBeVisible();
      await expect(
        page.getByRole('heading', { name: 'Harassment offense warning' }),
      ).toBeVisible();
      const checkbox = page.getByRole('checkbox');
      const proceed = page.getByRole('button', { name: 'Continue' });
      await expect(checkbox).not.toBeFocused();
      await expect(page.getByRole('button', { name: 'Close' })).toHaveCount(0);
      await expect(proceed).toBeDisabled();

      const panel = await dialog(page).locator('.WarningNotice').boundingBox();
      if (name === 'mobile') expect(panel?.width).toBe(viewport.width);
      else expect(panel?.width).toBeLessThanOrEqual(540);
      expect(
        await page.evaluate(() => document.documentElement.scrollWidth),
      ).toBeLessThanOrEqual(viewport.width);

      await page.keyboard.press('Escape');
      await page.mouse.click(2, 2);
      await expect(dialog(page)).toBeVisible();
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await page.keyboard.press('Tab');
      await expect(dialog(page)).toContainText('Note from moderation');
      expect(
        await page.evaluate(
          () =>
            document.activeElement?.closest('[role="alertdialog"]') !== null,
        ),
      ).toBe(true);

      await acknowledgement(page).click();
      await expect(proceed).toBeEnabled();
      await proceed.click();
      await expect(dialog(page)).toBeHidden();

      const [row] =
        await sql`select acknowledged_at, read from notifications where id = ${noticeId}`;
      expect(row.acknowledged_at).not.toBeNull();
      expect(row.read).toBe(true);

      await page.reload();
      await expect(page.getByRole('main')).toBeVisible();
      await expect(dialog(page)).toHaveCount(0);
    } finally {
      await sql`delete from users where id = ${member.id}`;
    }
  });
}

for (const [name, category, title] of [
  ['an impersonation preset', 'impersonation', 'Impersonation offense warning'],
  ['a custom message', null, 'Warning'],
] as const) {
  test(`${name} opens the notice with the moderator's message`, async ({
    page,
    context,
  }) => {
    const message = `Moderator wrote this for ${name}.`;
    const { member, noticeId } = await warnedMember(message, category);
    try {
      await signIn(context, member);
      await page.goto('/en');

      await expect(dialog(page)).toBeVisible();
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      await expect(dialog(page)).toContainText(message);

      await acknowledgement(page).click();
      await page.getByRole('button', { name: 'Continue' }).click();
      await expect(dialog(page)).toBeHidden();
      const [row] =
        await sql`select acknowledged_at from notifications where id = ${noticeId}`;
      expect(row.acknowledged_at).not.toBeNull();
    } finally {
      await sql`delete from users where id = ${member.id}`;
    }
  });
}

for (const [category, path, title, text, guidelines, paragraphs] of [
  [
    'harassment',
    '/en',
    'Harassment offense warning',
    /^We reviewed a report and found that you insulted/,
    'Community Guidelines',
    /Guidelines and makes Polycord feel unsafe for the people who use it\.\n\nPeople come/,
  ],
  [
    'harassment',
    '/ja',
    '嫌がらせ行為に関する警告',
    /^通報を受けて確認したところ、ほかのメンバーへの侮辱/,
    'コミュニティガイドライン',
    /禁止されています。\n\nPolycordには/,
  ],
  [
    'offtopic',
    '/en',
    'Off-topic use offense warning',
    /^We reviewed a report and found that you're using Polycord for dating/,
    'Community Guidelines',
    /Guidelines and gets in the way of people looking for language partners\.\n\nUpdate your profile to focus on language exchange\.$/,
  ],
  [
    'offtopic',
    '/ja',
    '目的外利用に関する警告',
    /^通報を受けて確認したところ、出会い目的など/,
    'コミュニティガイドライン',
    /禁止されています。\n\nプロフィールを言語交換に関する内容に更新してください。$/,
  ],
] as const) {
  test(`a ${category} preset stored without a message reads in ${path.slice(1)}`, async ({
    page,
    context,
  }) => {
    const { member } = await warnedMember(null, category);
    try {
      await signIn(context, member);
      await page.goto(path);

      await expect(dialog(page)).toBeVisible();
      await expect(page.getByRole('heading', { name: title })).toBeVisible();
      await expect(dialog(page).getByText(text)).toBeVisible();
      expect(await dialog(page).getByText(text).textContent()).toMatch(
        paragraphs,
      );
      await expect(
        dialog(page).getByRole('link', { name: guidelines }),
      ).toHaveCount(1);
      await expect(
        dialog(page).getByRole('link', { name: guidelines }),
      ).toHaveAttribute('href', `${path}/legal/guidelines`);
    } finally {
      await sql`delete from users where id = ${member.id}`;
    }
  });
}

test('a preset picked under Other reaches the member in English and Japanese', async ({
  browser,
}) => {
  await sql`delete from users where discord_user_id = 'e2e-admin'`;
  const [admin] = await sql<
    Account[]
  >`insert into users (discord_user_id, discord_username, display_name)
    values ('e2e-admin', 'e2e-admin', 'E2E Admin')
    returning id, discord_user_id as "discordUserId"`;
  const name = `Scraper ${randomUUID().slice(0, 8)}`;
  const [member] = await sql<
    Account[]
  >`insert into users (discord_user_id, discord_username, display_name)
    values (${randomUUID().replaceAll('-', '')}, 'scraper', ${name})
    returning id, discord_user_id as "discordUserId"`;
  const moderator = await browser.newContext({ baseURL: origin });
  const warned = await browser.newContext({ baseURL: origin });
  try {
    const [profile] =
      await sql`insert into profiles (last_bumped_at,user_id,is_public,primary_language,target_language,proficiency_level,bio)
      values (now(),${member.id},true,'en','ja','intermediate','Copies everyone.') returning id`;
    await sql`insert into reports (reporter_user_id, reported_user_id, reported_profile_id, reason, details)
      values (${admin.id}, ${member.id}, ${profile.id}, 'other', 'Copying usernames')`;

    await signIn(moderator, admin);
    const page = await moderator.newPage();
    await page.goto('/en/admin');
    await page
      .getByRole('region', { name: 'Reports' })
      .getByRole('button', { name: new RegExp(name) })
      .click();
    await page.getByRole('button', { name: /^Warn/ }).click();
    const warning = page.getByRole('dialog');
    await expect(
      warning.getByRole('button', { name: 'Username scraping' }),
    ).toHaveCount(0);
    await warning.getByRole('button', { name: 'Other' }).click();
    await warning.getByRole('button', { name: 'Username scraping' }).click();
    await expect(
      warning.getByText(/^We found that your account copied/),
    ).toBeVisible();
    await warning.getByRole('button', { name: 'Send warning' }).click();
    await expect
      .poll(async () =>
        (
          await sql`select message, warning_category from notifications where user_id = ${member.id} and kind = 'warning'`
        ).map((row) => [row.message, row.warning_category]),
      )
      .toEqual([[null, 'scraping']]);

    await signIn(warned, member);
    const notice = await warned.newPage();
    for (const [path, title, text, paragraphs, guidelines] of [
      [
        '/en',
        'Username scraping offense warning',
        /^We found that your account copied an unusually large number/,
        /against the Community Guidelines\.\n\nOnly copy the usernames of people you want to contact\.$/,
        'Community Guidelines',
      ],
      [
        '/ja',
        'ユーザー名の大量収集に関する警告',
        /^運営で確認したところ、短時間に大量のユーザー名/,
        /コミュニティガイドラインで禁止されています。\n\nユーザー名のコピーは、連絡を取りたい相手に限ってください。$/,
        'コミュニティガイドライン',
      ],
    ] as const) {
      await notice.goto(path);
      await expect(dialog(notice)).toBeVisible();
      await expect(notice.getByRole('heading', { name: title })).toBeVisible();
      expect(await dialog(notice).getByText(text).textContent()).toMatch(
        paragraphs,
      );
      await expect(
        dialog(notice).getByRole('link', { name: guidelines }),
      ).toHaveAttribute('href', `${path}/legal/guidelines`);
    }
  } finally {
    await moderator.close();
    await warned.close();
    await sql`delete from users where id in ${sql([admin.id, member.id])}`;
  }
});

test('a second pending warning needs its own acknowledgement', async ({
  page,
  context,
}) => {
  const { member } = await warnedMember();
  try {
    await sql`insert into notifications (user_id, kind, message, warning_category)
      values (${member.id}, 'warning', 'Harassment', 'harassment')`;
    await signIn(context, member);
    await page.goto('/en');
    await expect(dialog(page)).toBeVisible();

    await acknowledgement(page).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByRole('checkbox')).not.toBeChecked();
    await expect(page.getByRole('button', { name: 'Continue' })).toBeDisabled();
    await expect(dialog(page)).toBeVisible();
  } finally {
    await sql`delete from users where id = ${member.id}`;
  }
});

test('the inbox row stays pinned until acknowledged and then reopens the notice read-only', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const { member, noticeId } = await warnedMember();
  try {
    await sql`insert into notifications (user_id, kind) values (${member.id}, 'copy')`;
    await signIn(context, member);
    await page.goto('/en/inbox');
    await expect(dialog(page)).toBeVisible();

    await acknowledgement(page).click();
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(dialog(page)).toBeHidden();

    const row = page.getByRole('button', { name: /Note from moderation/ });
    await expect(row).toBeVisible();
    await row.click();
    await expect(dialog(page)).toBeVisible();
    await expect(page.getByRole('checkbox')).toHaveCount(0);
    await page.getByRole('button', { name: 'Close' }).click();
    await expect(dialog(page)).toBeHidden();

    await page.getByRole('button', { name: 'Clear all' }).click();
    await expect(row).toBeHidden();
    expect(
      await sql`select 1 from notifications where id = ${noticeId}`,
    ).toHaveLength(0);
  } finally {
    await sql`delete from users where id = ${member.id}`;
  }
});

test('an unacknowledged notice survives mark all as read and clear all', async ({
  page,
  context,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  const { member, noticeId } = await warnedMember();
  try {
    await signIn(context, member);
    await page.goto('/en/inbox');
    await expect(dialog(page)).toBeVisible();

    const response = await context.request.patch('/api/notifications', {
      data: { all: true },
    });
    expect(response.status()).toBe(200);
    await context.request.delete('/api/notifications', {
      data: { all: true },
    });
    const [row] =
      await sql`select read, acknowledged_at from notifications where id = ${noticeId}`;
    expect(row.read).toBe(false);
    expect(row.acknowledged_at).toBeNull();
  } finally {
    await sql`delete from users where id = ${member.id}`;
  }
});

test('a warning that arrives while signed in opens the notice and stores its category', async ({
  page,
  context,
  browser,
}) => {
  await sql`delete from users where discord_user_id = 'e2e-admin'`;
  const [admin] = await sql<
    Account[]
  >`insert into users (discord_user_id, discord_username, display_name)
    values ('e2e-admin', 'e2e-admin', 'E2E Admin') returning id, discord_user_id as "discordUserId"`;
  const [member] = await sql<
    Account[]
  >`insert into users (discord_user_id, discord_username, display_name)
    values (${randomUUID().replaceAll('-', '')}, 'warned-live', 'Warned live')
    returning id, discord_user_id as "discordUserId"`;
  const staff = await browser.newContext({
    baseURL: ORIGIN,
    extraHTTPHeaders: { Origin: ORIGIN },
  });
  try {
    await signIn(context, member);
    await signIn(staff, admin);
    await page.goto('/en');
    await expect(page.getByRole('main')).toBeVisible();
    await expect(dialog(page)).toHaveCount(0);

    const warned = await staff.request.post('/api/admin/moderation', {
      data: {
        userId: member.id,
        action: 'warn',
        category: 'harassment',
      },
    });
    expect(warned.status()).toBe(200);
    const [stored] =
      await sql`select message, warning_category from notifications where user_id = ${member.id}`;
    expect(stored).toEqual({ message: null, warning_category: 'harassment' });
    const [logged] =
      await sql`select note, warning_category from moderation_actions where admin_user_id = ${admin.id}`;
    expect(logged).toEqual({ note: null, warning_category: 'harassment' });

    await page.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(dialog(page)).toBeVisible();

    await staff.request.post('/api/admin/moderation', {
      data: { userId: member.id, action: 'warn', note: 'Custom words' },
    });
    const [custom] =
      await sql`select message from notifications where user_id = ${member.id} and warning_category is null`;
    expect(custom.message).toBe('Custom words');
    await sql`delete from moderation_actions where admin_user_id = ${admin.id}`;
  } finally {
    await staff.close();
    await sql`delete from users where id in (${member.id}, ${admin.id})`;
  }
});
