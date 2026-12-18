import { createHmac, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import postgres from 'postgres';
import { origin } from './servers';

test('owners grant themselves Supporter but cannot moderate themselves', async ({
  browser,
}) => {
  const sql = postgres(process.env.TEST_DATABASE_URL as string);
  const prefix = randomUUID().slice(0, 8);
  await sql`delete from users where discord_user_id = 'e2e-admin'`;
  const [owner] = await sql<{ id: string }[]>`
    insert into users (discord_user_id, discord_username, display_name)
    values ('e2e-admin', 'e2e-admin', ${`${prefix} Owner`})
    returning id`;
  const context = await browser.newContext({ baseURL: origin });
  try {
    const [profile] = await sql<
      { id: string }[]
    >`insert into profiles (last_bumped_at, user_id, is_public, primary_language, target_language, proficiency_level, bio) values (now(), ${owner.id}, true, 'en', 'ja', 'beginner', 'Owner self grant fixture profile.') returning id`;
    const payload = Buffer.from(
      JSON.stringify({
        user: {
          id: 'e2e-admin',
          accountId: owner.id,
          name: 'e2e-admin',
          username: 'e2e-admin',
        },
        issuedAt: Date.now(),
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

    const warned = await context.request.post('/api/admin/moderation', {
      headers: { Origin: origin },
      data: {
        userId: owner.id,
        action: 'warn',
        category: 'spam',
      },
    });
    expect(warned.status()).toBe(403);

    const page = await context.newPage();
    await page.goto(`/en/u/${profile.id}`);
    await page.getByRole('button', { name: 'More actions' }).first().click();
    await page
      .getByRole('dialog', { name: 'More actions' })
      .getByRole('button', { name: 'Moderate' })
      .click();
    const panel = page.getByRole('dialog', {
      name: `Moderate ${prefix} Owner`,
    });
    for (const name of ['Warn', 'Hide profile', 'Suspend', 'Ban'])
      await expect(panel.getByRole('button', { name })).toBeDisabled();
    await panel.getByRole('button', { name: 'Grant Supporter' }).click();
    await expect
      .poll(async () => {
        const [row] =
          await sql`select premium_granted_until, premium_granted_by from users where id = ${owner.id}`;
        return row.premium_granted_by === owner.id
          ? row.premium_granted_until
          : null;
      })
      .not.toBeNull();
  } finally {
    await context.close();
    await sql`delete from users where id = ${owner.id}`;
    await sql.end();
  }
});
