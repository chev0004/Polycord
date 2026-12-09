import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from '@storybook/test';
import { CompareTable } from './CompareTable';

const meta: Meta<typeof CompareTable> = {
  title: 'Features/Settings/CompareTable',
  component: CompareTable,
  decorators: [
    (Story) => (
      <div className="mx-auto max-w-[640px] rounded-3xl bg-background-dark p-6">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof CompareTable>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('Feature')).toBeInTheDocument();
    await expect(canvas.getByText('Time between bumps')).toBeInTheDocument();
    await expect(canvas.getByText('Profile view alerts')).toBeInTheDocument();
    await expect(canvas.getByText('Every 90 minutes')).toBeInTheDocument();
    await expect(
      canvas.getAllByText(
        'Name shown for logged-in users who aren’t browsing anonymously',
      ),
    ).toHaveLength(2);
    await expect(canvas.getByText('Profile boosts')).toBeInTheDocument();
    await expect(canvas.getByText('0 per month')).toBeInTheDocument();
    await expect(
      canvas.getByText('12 hours × 3 per month'),
    ).toBeInTheDocument();
    await expect(canvas.getByText('6 layouts')).toBeInTheDocument();
    await expect(canvas.getByText('15 layouts')).toBeInTheDocument();
    await expect(canvas.getByText('Up to 8 seconds')).toBeInTheDocument();
    await expect(canvas.getByText('Up to 20 seconds')).toBeInTheDocument();
    await expect(canvas.getAllByText('No')).toHaveLength(3);
    await expect(
      canvas.queryByText('Anonymous browsing'),
    ).not.toBeInTheDocument();
  },
};
