import { createHmac, randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import postgres from 'postgres';

for (const mode of ['browser back', 'router push'] as const) {
  test(`discovery shows a bump seen before opening a profile after ${mode}`, async ({
    page,
    context,
  }) => {
    const sql = postgres(process.env.TEST_DATABASE_URL as string);
    const prefix = randomUUID().slice(0, 8);
    const viewer = {
      id: randomUUID().replaceAll('-', ''),
      name: `${prefix} Viewer`,
      username: `viewer.${prefix}`,
    };
    const ids: string[] = [];
    const push = (to: string) =>
      page.evaluate((target) => {
        (
          window as unknown as {
            next: { router: { push: (to: string) => void } };
          }
        ).next.router.push(target);
      }, to);
    try {
      const [account] =
        await sql`insert into users (discord_user_id, discord_username, display_name) values (${viewer.id}, ${viewer.username}, ${viewer.name}) returning id`;
      ids.push(account.id);
      const others =
        await sql`insert into users (discord_user_id, discord_username, display_name)
      select ${prefix} || '-' || n, ${prefix} || '-' || n, ${prefix} || ' Other ' || lpad(n::text, 2, '0') from generate_series(1, 3) n returning id`;
      ids.push(...others.map((other) => other.id));
      await sql`insert into profiles (last_bumped_at, user_id, is_public, primary_language, target_language, proficiency_level, bio, tags, country, timezone)
      select now() - interval '1 hour' + n * interval '1 minute', id, true, 'en', 'ja', 'intermediate', 'Bio ' || ${prefix}, array[${prefix}], 'JP', 'Asia/Tokyo'
      from (select id, row_number() over (order by display_name) n from users where id in ${sql(ids)}) u`;
      const payload = Buffer.from(
        JSON.stringify({
          user: { ...viewer, accountId: account.id },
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

      const url = `/en?tag=${prefix}`;
      await page.goto(url);
      await expect(page.locator('article')).toHaveCount(4);

      await sql`update profiles set last_bumped_at = now() where user_id = ${others[0].id}`;
      await page.evaluate(() => window.dispatchEvent(new Event('focus')));
      await expect(page.locator('article').first()).toContainText(
        `${prefix} Other 01`,
      );

      const [{ id: profileId }] =
        await sql`select id from profiles where user_id = ${others[1].id}`;
      await push(`/en/u/${profileId}?from=${encodeURIComponent(url)}`);
      await expect(page).toHaveURL(/\/en\/u\//);

      if (mode === 'browser back') await page.goBack();
      else await push(url);
      await expect(page).toHaveURL(new RegExp(`tag=${prefix}`));
      await expect(page.locator('article')).toHaveCount(4);
      await expect(page.locator('article').first()).toContainText(
        `${prefix} Other 01`,
      );
    } finally {
      await sql`delete from users where id in ${sql(ids)}`;
      await sql.end();
    }
  });
}
