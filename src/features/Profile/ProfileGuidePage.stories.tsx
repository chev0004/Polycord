import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, within } from '@storybook/test';
import { RouteProgressProvider } from '@/features/Navigation/RouteProgress';
import { ProfileGuidePage } from './ProfileGuidePage';

const meta: Meta<typeof ProfileGuidePage> = {
  title: 'Features/Profile/ProfileGuidePage',
  component: ProfileGuidePage,
  decorators: [
    (Story) => (
      <RouteProgressProvider>
        <Story />
      </RouteProgressProvider>
    ),
  ],
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
};

export default meta;
type Story = StoryObj<typeof ProfileGuidePage>;

export const Guide: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getAllByRole('listitem')).toHaveLength(10);
    await userEvent.click(
      canvas.getByText('Why isn’t my profile in Discovery?'),
    );
    await expect(canvas.getByText(/first bump/)).toBeVisible();
  },
};
