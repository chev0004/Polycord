import type { Meta, StoryObj } from '@storybook/react';
import { expect, within } from '@storybook/test';
import { RouteProgressProvider } from '@/features/Navigation/RouteProgress';
import { PartnersPage } from './PartnersPage';
import 'src/app/globals.css';

const meta: Meta<typeof PartnersPage> = {
  title: 'Features/Partners/PartnersPage',
  component: PartnersPage,
  args: {
    inviteUrl: 'https://discord.gg/polycord',
    guilds: [
      {
        icon: 'https://cdn.discordapp.com/icons/280352295978270721/8d2e26f7e62d17479ce152cdfd602904.png?size=512',
        members: 29221,
        online: 4556,
      },
      {
        icon: 'https://cdn.discordapp.com/icons/1287630322460131428/44cd7363e7be4389eb2792324c594636.png?size=512',
        members: 350,
        online: 52,
      },
    ],
  },
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
  decorators: [
    (Story) => (
      <RouteProgressProvider>
        <Story />
      </RouteProgressProvider>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof PartnersPage>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('29,221 members')).toBeInTheDocument();
    await expect(canvas.getByText('52 online')).toBeInTheDocument();
    await expect(
      canvas.getByRole('link', { name: 'Join JEIS' }),
    ).toHaveAttribute('href', 'https://discord.gg/jeis');
    await expect(
      canvas.getByRole('link', { name: 'Open a ticket' }),
    ).toHaveAttribute('href', 'https://discord.gg/polycord');
  },
};

export const CountsUnavailable: Story = {
  args: { guilds: [null, null] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.queryByText(/\d+ (members|online)/)).toBeNull();
    await expect(
      canvas.getByRole('link', { name: 'Join Mayonaka' }),
    ).toHaveAttribute('href', 'https://discord.gg/qknwCz8rqU');
  },
};

export const Mobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};
