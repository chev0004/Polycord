import type { Decorator, Meta, StoryObj } from '@storybook/react';
import { expect, fn, screen, userEvent, waitFor } from '@storybook/test';
import { MOCK_USER_AVATAR_URL } from '@/constants/mock-data';
import { MobileDock } from './MobileDock';

const meta: Meta<typeof MobileDock> = {
  title: 'Navigation/MobileDock',
  component: MobileDock,
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/en' } },
    viewport: { defaultViewport: 'mobile1' },
  },
  args: {
    locale: 'en',
    userAvatarUrl: MOCK_USER_AVATAR_URL,
    onNavigate: fn(),
    onBump: fn(),
    onLogout: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof MobileDock>;

const openMenu = async () => {
  const avatar = await screen.findByRole('button', { name: 'Your card' });
  await expect(avatar).toHaveAttribute('aria-expanded', 'false');
  await userEvent.click(avatar);
  await expect(avatar).toHaveAttribute('aria-expanded', 'true');
  return screen.findByRole('dialog', { name: 'Your card' });
};

export const ProfileMenu: Story = {
  play: async ({ args }) => {
    const menu = await openMenu();
    const actions = screen
      .getAllByRole('button')
      .filter((button) => menu.contains(button) && button.textContent?.trim());
    await expect(actions.map((button) => button.textContent?.trim())).toEqual([
      'Profile',
      'Saved',
      'Settings',
      'Profile guide',
      'Log out',
    ]);
    await expect(args.onNavigate).not.toHaveBeenCalled();
    await expect(
      screen.getByRole('button', { name: 'Profile' }),
    ).toBeInTheDocument();
    await expect(
      screen.getByRole('button', { name: 'Saved' }),
    ).toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'Profile' }));
    await waitFor(() =>
      expect(args.onNavigate).toHaveBeenCalledWith('/en/profile'),
    );

    await openMenu();
    await userEvent.click(screen.getByRole('button', { name: 'Saved' }));
    await waitFor(() =>
      expect(args.onNavigate).toHaveBeenCalledWith('/en/saved'),
    );

    await openMenu();
    await userEvent.click(
      screen.getByRole('button', { name: 'Profile guide' }),
    );
    await waitFor(() =>
      expect(args.onNavigate).toHaveBeenCalledWith('/en/guide'),
    );

    await openMenu();
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await expect(args.onNavigate).toHaveBeenCalledTimes(3);
    await expect(args.onBump).not.toHaveBeenCalled();
  },
};

export const BumpReady: Story = {
  play: async ({ args }) => {
    await userEvent.click(
      await screen.findByRole('button', { name: 'Bump profile' }),
    );
    await expect(args.onBump).toHaveBeenCalledOnce();
  },
};

const tall: Decorator = (Story) => (
  <div style={{ height: 2400 }}>
    <Story />
  </div>
);

const scrollTo = (top: number) => {
  window.scrollTo(0, top);
  window.dispatchEvent(new Event('scroll'));
};

export const BumpScroll: Story = {
  decorators: [tall],
  play: async () => {
    const bump = await screen.findByRole('button', { name: 'Bump profile' });
    await expect(bump.getBoundingClientRect().width).toBeGreaterThan(200);
    scrollTo(600);
    await waitFor(() =>
      expect(bump.getBoundingClientRect().width).toBeLessThanOrEqual(50),
    );
    scrollTo(400);
    await waitFor(() =>
      expect(bump.getBoundingClientRect().width).toBeGreaterThan(200),
    );
    scrollTo(0);
  },
};

export const BumpHint: Story = {
  args: { bumpHintOpen: true, onBumpHintClose: fn() },
  play: async ({ args }) => {
    await expect(
      await screen.findByText('Press Bump to get seen'),
    ).toBeInTheDocument();
    await expect(screen.getAllByRole('button', { name: /bump/i })).toHaveLength(
      1,
    );
    await userEvent.click(screen.getByRole('button', { name: 'Later' }));
    await expect(args.onBumpHintClose).toHaveBeenCalled();
  },
};

export const BumpCoolingDown: Story = {
  args: {
    bumpReadyAt: new Date(Date.now() + 90 * 60000).toISOString(),
  },
  play: async ({ args }) => {
    const bump = await screen.findByRole('button', {
      name: /^Next bump in 01:/,
    });
    await expect(bump.nextElementSibling).toHaveClass('opacity-0');
    await userEvent.click(bump);
    await waitFor(() =>
      expect(bump.nextElementSibling).toHaveClass('opacity-100'),
    );
    await expect(args.onBump).not.toHaveBeenCalled();
  },
};

export const InboxProfileMenu: Story = {
  ...ProfileMenu,
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/en/inbox' } },
  },
};
