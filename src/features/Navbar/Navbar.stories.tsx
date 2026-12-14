import type { Meta, StoryObj } from '@storybook/react';
import {
  expect,
  fn,
  screen,
  userEvent,
  waitFor,
  within,
} from '@storybook/test';
import { useTranslations } from 'next-intl';
import { MOCK_USER_AVATAR_URL } from '@/constants/mock-data';
import { RouteProgressProvider } from '@/features/Navigation/RouteProgress';
import { Navbar } from './Navbar';

const meta: Meta<typeof Navbar> = {
  title: 'Components/Navbar',
  component: Navbar,
  parameters: {
    layout: 'fullscreen',
    nextjs: {
      appDirectory: true,
      navigation: {
        pathname: '/en',
      },
    },
  },
  decorators: [
    (Story) => (
      <RouteProgressProvider>
        <Story />
      </RouteProgressProvider>
    ),
  ],
  args: {
    onLoginClick: fn(),
    onProfileClick: fn(),
    onBumpProfileClick: fn(),
    onSettingsClick: fn(),
    onGuideClick: fn(),
    onLogoutClick: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof Navbar>;

export const LoggedIn: Story = {
  render: (args) => {
    const LoggedInStory = () => {
      const t = useTranslations('Inbox');
      return (
        <Navbar
          {...args}
          iconUrl={MOCK_USER_AVATAR_URL}
          isLoggedIn
          premium
          persistNotifications={false}
          notifications={[
            {
              id: '1',
              kind: 'copy',
              actorName: 'Mina Park',
              actorAvatarUrl: MOCK_USER_AVATAR_URL,
              timestamp: t('minutesAgo', { count: 2 }),
            },
            {
              id: '2',
              kind: 'view',
              actorName: 'Sophie Laurent',
              actorAvatarUrl: MOCK_USER_AVATAR_URL,
              timestamp: t('hoursAgo', { count: 1 }),
            },
            {
              id: '3',
              kind: 'copy',
              isGuest: true,
              timestamp: t('hoursAgo', { count: 2 }),
            },
          ]}
        />
      );
    };
    return <LoggedInStory />;
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const logo = canvasElement.querySelector('img[src*="polycord-wordmark"]');
    await expect(logo).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Polycord' }),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole('link', { name: /^Admin/ }),
    ).not.toBeInTheDocument();
  },
};

export const Staff: Story = {
  render: (args) => (
    <Navbar
      {...args}
      iconUrl={MOCK_USER_AVATAR_URL}
      isLoggedIn
      notifications={[{ id: '1', kind: 'copy', isGuest: true }]}
      persistNotifications={false}
      pendingCases={3}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const admin = canvas.getByRole('link', {
      name: 'Admin, 3 pending cases',
    });
    await expect(admin).toHaveAttribute('href', '/en/admin');
    await expect(admin).toHaveTextContent('3');
    await expect(getComputedStyle(admin).textTransform).toBe('none');

    const language = await canvas.findByRole('button', {
      name: 'Change language',
    });
    await expect(
      admin.compareDocumentPosition(language) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    const inbox = await canvas.findByRole('button', {
      name: 'Notifications',
    });
    const icon = inbox.querySelector('svg');
    const badge = inbox.querySelector('span span');
    await expect(badge).toHaveTextContent('1');
    const iconRect = icon?.getBoundingClientRect();
    const badgeRect = badge?.getBoundingClientRect();
    await expect(Math.round(iconRect?.top ?? 0) - 5).toBe(
      Math.round(badgeRect?.top ?? 0),
    );
    await expect(Math.round(badgeRect?.right ?? 0) - 6).toBe(
      Math.round(iconRect?.right ?? 0),
    );
  },
};

export const StaffNoPending: Story = {
  render: (args) => (
    <Navbar
      {...args}
      iconUrl={MOCK_USER_AVATAR_URL}
      isLoggedIn
      notifications={[]}
      persistNotifications={false}
      pendingCases={0}
    />
  ),
  play: async ({ canvasElement }) => {
    const admin = within(canvasElement).getByRole('link', { name: 'Admin' });
    await expect(admin).not.toHaveTextContent('0');
  },
};

export const StaffMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: (args) => (
    <Navbar
      {...args}
      iconUrl={MOCK_USER_AVATAR_URL}
      isLoggedIn
      dockable
      notifications={[]}
      persistNotifications={false}
      pendingCases={12}
    />
  ),
  play: async ({ canvasElement }) => {
    const admin = within(canvasElement).getByRole('link', {
      name: 'Admin, 12 pending cases',
    });
    await expect(admin).toBeVisible();
    await expect(admin.getBoundingClientRect().width).toBe(44);
  },
};

export const LoggedOut: Story = {
  render: (args) => {
    return (
      <Navbar
        {...args}
        iconUrl={undefined}
        isLoggedIn={false}
        notifications={[]}
        persistNotifications={false}
      />
    );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByRole('button', { name: /discord/i }),
    ).toBeInTheDocument();
  },
};

const bumpArgs = {
  isLoggedIn: true,
  iconUrl: MOCK_USER_AVATAR_URL,
  notifications: [],
  persistNotifications: false,
};

export const BumpReady: Story = {
  args: bumpArgs,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const bump = await canvas.findByRole('button', { name: 'Bump' });
    const language = canvas.getByRole('button', { name: 'Change language' });
    await expect(
      bump.compareDocumentPosition(language) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await userEvent.click(bump);
    await expect(args.onBumpProfileClick).toHaveBeenCalledOnce();
    await userEvent.click(canvas.getByRole('button', { name: 'Account menu' }));
    const menu = (await screen.findByText('Log out')).closest(
      '[role="dialog"]',
    ) as HTMLElement;
    await expect(within(menu).queryByText('Bump')).not.toBeInTheDocument();
  },
};

export const BumpCoolingDown: Story = {
  args: {
    ...bumpArgs,
    bumpReadyAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
  },
  play: async ({ args, canvasElement }) => {
    const bump = await within(canvasElement).findByRole('button', {
      name: /^Next bump in /,
    });
    await expect(bump).toBeDisabled();
    await expect(bump).toHaveTextContent(/^\d{2}:\d{2}:\d{2}$/);
    await userEvent.click(bump);
    await expect(args.onBumpProfileClick).not.toHaveBeenCalled();
  },
};

export const BumpHint: Story = {
  args: { ...bumpArgs, bumpHintOpen: true, onBumpHintClose: fn() },
  play: async ({ args }) => {
    const hint = await screen.findByRole('dialog', {
      name: 'Press Bump to get seen',
    });
    const bump = screen.getByRole('button', { name: /^Bump$/ });
    const later = within(hint).getByRole('button', { name: 'Later' });
    await waitFor(() => expect(later).toHaveFocus());
    await userEvent.tab();
    await expect(bump).toHaveFocus();
    await userEvent.tab({ shift: true });
    await expect(later).toHaveFocus();
    await userEvent.keyboard('{Enter}');
    await expect(args.onBumpHintClose).toHaveBeenCalled();
    await expect(args.onBumpProfileClick).not.toHaveBeenCalled();
  },
};
