import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from '@storybook/test';
import { BrowsingPrivacyNotice } from './BrowsingPrivacyNotice';

const meta: Meta<typeof BrowsingPrivacyNotice> = {
  title: 'Features/Settings/BrowsingPrivacyNotice',
  component: BrowsingPrivacyNotice,
  parameters: { nextjs: { appDirectory: true } },
};

export default meta;

export const Default: StoryObj<typeof BrowsingPrivacyNotice> = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('button', { name: 'Stay anonymous' }),
    ).toBeVisible();
    await expect(
      canvas.getByRole('button', { name: 'Show my name and avatar' }),
    ).toBeVisible();
  },
};
