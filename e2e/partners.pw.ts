import { expect, test } from '@playwright/test';

test('the partners page opens from the footer and links to each server', async ({
  page,
}) => {
  await page.goto('/en');
  await page
    .getByRole('contentinfo')
    .getByRole('link', { name: 'Partners' })
    .click();
  await expect(page).toHaveURL(/\/en\/partners$/);
  await expect(page).toHaveTitle('Polycord | Partners');
  await expect(
    page.getByRole('heading', { level: 1, name: 'Polycord partners' }),
  ).toBeVisible();
  await expect(page.getByRole('link', { name: 'Join JEIS' })).toHaveAttribute(
    'href',
    'https://discord.gg/jeis',
  );
  await expect(
    page.getByRole('link', { name: 'Join Mayonaka' }),
  ).toHaveAttribute('href', 'https://discord.gg/qknwCz8rqU');

  await page.goto('/ja/partners');
  await expect(page).toHaveTitle('Polycord | 提携サーバー');
  await expect(
    page.getByRole('heading', { level: 2, name: '日英国際学校' }),
  ).toBeVisible();
  await expect(
    page.getByRole('heading', { name: 'Polycordとの提携' }),
  ).toBeVisible();
});
