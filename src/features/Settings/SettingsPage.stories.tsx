import type { Meta, StoryObj } from '@storybook/react';
import {
  expect,
  fireEvent,
  fn,
  screen,
  userEvent,
  waitFor,
  within,
} from '@storybook/test';
import { RouteProgressProvider } from '@/features/Navigation/RouteProgress';
import { SessionExpiredError } from '@/lib/formErrors';
import { BlockedUsers } from './BlockedUsers';
import { type SettingsFormValues, SettingsPage } from './SettingsPage';

const defaultSettings: SettingsFormValues = {
  isPublic: true,
  allowAnonymousCopy: true,
  displayTimezone: true,
  pushNotifications: true,
  profileInteractionAlert: true,
  profileViewAlert: true,
  hideProfileVisits: false,
  productAnalytics: true,
  applicationLanguage: 'en',
  timeFormat: '24hr',
  languageDisplay: 'long',
};

const meta: Meta<typeof SettingsPage> = {
  title: 'Features/Settings/SettingsPage',
  component: SettingsPage,
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true },
  },
  decorators: [
    (Story) => (
      <RouteProgressProvider>
        <div className="min-h-screen bg-background-main">
          <Story />
        </div>
      </RouteProgressProvider>
    ),
  ],
  args: {
    defaultValues: defaultSettings,
    userDisplayName: 'Kenji Ito',
    onDeleteAccount: fn(),
    onExportData: fn(),
    onSubmit: fn(),
    onUpdateDiscordConnection: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof SettingsPage>;

export const Default: Story = {
  args: {},
};

export const FreeBrowsingPrivacy: Story = {
  args: { defaultValues: { ...defaultSettings, hideProfileVisits: null } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));
    const toggle = await canvas.findByRole('switch', {
      name: 'Browse profiles anonymously',
    });
    await expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ hideProfileVisits: false }),
      ),
    );
  },
};

const ownerArgs = {
  owner: true,
  defaultValues: {
    ...defaultSettings,
    loadTracing: false,
    discoverySkeleton: false,
  },
};

export const DevTabHiddenFromMembers: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      canvas.getByRole('button', { name: 'Privacy' }),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: 'Developer' }),
    ).toBeNull();
  },
};

export const OwnerDevTab: Story = {
  args: ownerArgs,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: 'Developer' }));
    await expect(
      await canvas.findByRole('heading', { name: 'Developer' }),
    ).toBeInTheDocument();
    await expect(canvas.getByText('Diagnostics')).toBeInTheDocument();
    await expect(canvas.getByText('Rendering')).toBeInTheDocument();
    const tracing = canvas.getByRole('switch', { name: 'Page load tracing' });
    await expect(tracing).not.toBeChecked();
    await expect(
      canvas.getByRole('switch', { name: 'Discovery skeleton loading' }),
    ).not.toBeChecked();
    await expect(canvas.queryByText('Reload required')).toBeNull();
    fireEvent.click(tracing);
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          loadTracing: true,
          discoverySkeleton: false,
        }),
      ),
    );
    await expect(
      await canvas.findByText('Reload required'),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Reload' }),
    ).toBeInTheDocument();
    fireEvent.click(tracing);
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(canvas.queryByText('Reload required')).toBeNull(),
    );
  },
};

export const OwnerDevMobile: Story = {
  args: ownerArgs,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(await canvas.findByText('Owner')).toBeInTheDocument();
    fireEvent.click(await canvas.findByRole('button', { name: /^Dev/ }));
    await expect(
      await canvas.findByRole('heading', {
        name: 'Developer',
        level: 1,
      }),
    ).toBeInTheDocument();
    await expect(canvas.queryByText('Reload required')).toBeNull();
    fireEvent.click(
      canvas.getByRole('switch', { name: 'Discovery skeleton loading' }),
    );
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ discoverySkeleton: true }),
      ),
    );
    await expect(
      await canvas.findByText('Reload required'),
    ).toBeInTheDocument();
  },
};

export const DevTabHiddenFromMembersMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByRole('button', { name: /^Privacy/ }),
    ).toBeInTheDocument();
    await expect(canvas.queryByRole('button', { name: /^Dev/ })).toBeNull();
    await expect(canvas.queryByText('Owner')).toBeNull();
  },
};

export const OwnerDevJapanese: Story = {
  ...OwnerDevTab,
  globals: { locale: 'ja' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: '開発者' }));
    await expect(
      await canvas.findByRole('switch', { name: '読み込みトレース' }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('switch', { name: 'パートナー検索のスケルトン表示' }),
    ).toBeInTheDocument();
  },
};

export const RestoredDraft: Story = {
  args: { userId: 'settings-draft-story' },
  loaders: [
    async () => {
      sessionStorage.setItem(
        'polycord:settings:settings-draft-story',
        JSON.stringify({ email: 'legacy@example.com', isPublic: false }),
      );
      return {};
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText(
        'Your unsaved draft has been restored. Review it, then Save or Discard.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));
    await expect(
      await canvas.findByRole('switch', { name: 'Make profile public' }),
    ).toHaveAttribute('aria-checked', 'false');
    await waitFor(() =>
      expect(
        sessionStorage.getItem('polycord:settings:settings-draft-story'),
      ).toBe(JSON.stringify({ isPublic: false })),
    );
  },
};

export const SwitchTabs: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('Update Discord connection'),
    ).toBeInTheDocument();
    expect(canvas.queryByText('Email Address')).not.toBeInTheDocument();

    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));

    await waitFor(() =>
      expect(canvas.getByText('Make profile public')).toBeInTheDocument(),
    );
    expect(
      canvas.queryByText('Update Discord connection'),
    ).not.toBeInTheDocument();

    fireEvent.click(canvas.getByRole('button', { name: 'Notifications' }));

    await waitFor(() =>
      expect(canvas.getByText('Push notifications')).toBeInTheDocument(),
    );
    expect(canvas.queryByText('Make profile public')).not.toBeInTheDocument();
  },
};

export const PrivacyTab: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));

    await waitFor(() =>
      expect(canvas.getByText('Share usage data')).toBeInTheDocument(),
    );
    const notice =
      'Polycord collects usage data linked to your account to improve the service. Turn this off to stop that collection while you’re logged in.';
    await expect(canvas.queryByText(notice)).toBeNull();
    await userEvent.click(canvas.getByRole('button', { name: notice }));
    await expect(
      await within(canvasElement.ownerDocument.body).findByRole('dialog'),
    ).toHaveTextContent(notice);
  },
};

const blockedUsers = (
  <BlockedUsers
    load={async () => [
      { id: 'one', displayName: 'Haruka Tanaka', profile: null },
    ]}
    unblock={fn(async () => {})}
  />
);

export const BlockedAccountsDrillIn: Story = {
  args: { blockedUsers },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));
    await expect(canvas.queryByText('Haruka Tanaka')).not.toBeInTheDocument();
    fireEvent.click(
      await canvas.findByRole('button', { name: /^Blocked accounts/ }),
    );
    const view = (
      await canvas.findByRole('heading', { name: 'Blocked accounts' })
    ).closest('section') as HTMLElement;
    await expect(await canvas.findByText('Haruka Tanaka')).toBeInTheDocument();
    await expect(
      canvas.getByRole('textbox', {
        name: 'Search blocked accounts by name or username',
      }),
    ).toBeInTheDocument();
    fireEvent.click(within(view).getByRole('button', { name: 'Privacy' }));
    await expect(
      await canvas.findByText('Share usage data'),
    ).toBeInTheDocument();
    await expect(canvas.queryByText('Haruka Tanaka')).not.toBeInTheDocument();
  },
};

export const MobileBlockedAccounts: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { blockedUsers },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^Privacy/ }));
    fireEvent.click(
      await canvas.findByRole('button', { name: /^Blocked accounts/ }),
    );
    await expect(
      await canvas.findByRole('heading', {
        name: 'Blocked accounts',
        level: 1,
      }),
    ).toBeInTheDocument();
    await expect(await canvas.findByText('Haruka Tanaka')).toBeInTheDocument();
    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));
    await expect(
      await canvas.findByRole('heading', { name: 'Privacy', level: 1 }),
    ).toBeInTheDocument();
  },
};

export const SaveFlow: Story = {
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument();
    await expect(canvas.queryByText('All changes saved')).toBeNull();

    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));
    fireEvent.click(
      await canvas.findByRole('switch', { name: 'Make profile public' }),
    );

    await waitFor(
      () =>
        expect(
          canvas.getByText('You have unsaved changes'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );
    const saveButton = canvas.getByRole('button', { name: 'Save' });
    await expect(saveButton).toBeEnabled();

    fireEvent.click(saveButton);

    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1), {
      timeout: 5000,
    });
    const [saved] = (args.onSubmit as ReturnType<typeof fn>).mock.calls[0];
    await expect(saved).toMatchObject({ isPublic: false });
    await expect(saved).not.toHaveProperty('email');
    await waitFor(
      () =>
        expect(
          canvas.queryByRole('button', { name: 'Save' }),
        ).not.toBeInTheDocument(),
      { timeout: 5000 },
    );
  },
};

export const DiscardAndRevert: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));
    const visibility = await canvas.findByRole('switch', {
      name: 'Make profile public',
    });
    const expectBarHidden = () =>
      waitFor(
        () =>
          expect(
            canvas.queryByRole('button', { name: 'Discard' }),
          ).not.toBeInTheDocument(),
        { timeout: 5000 },
      );
    const expectBarShown = () =>
      waitFor(
        () =>
          expect(
            canvas.getByRole('button', { name: 'Discard' }),
          ).toBeInTheDocument(),
        { timeout: 5000 },
      );

    fireEvent.click(visibility);
    await expectBarShown();
    fireEvent.click(canvas.getByRole('button', { name: 'Discard' }));
    await expectBarHidden();
    await expect(visibility).toHaveAttribute('aria-checked', 'true');

    fireEvent.click(visibility);
    await expectBarShown();
    fireEvent.click(visibility);
    await expectBarHidden();
  },
};

export const SaveError: Story = {
  args: {
    onSubmit: fn(async () => {
      throw new Error('save failed');
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Privacy' }));
    fireEvent.click(
      await canvas.findByRole('switch', { name: 'Make profile public' }),
    );

    await waitFor(
      () =>
        expect(
          canvas.getByText('You have unsaved changes'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );

    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));

    await waitFor(
      () =>
        expect(
          canvas.getByText('Could not save your settings. Please try again.'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeEnabled();
    await expect(canvas.getByRole('button', { name: 'Discard' })).toBeEnabled();
  },
};

export const SupporterTabFree: Story = {
  args: { premium: false, inviteUrl: 'https://discord.gg/polycord' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));

    await waitFor(() =>
      expect(canvas.getByText('Time between bumps')).toBeInTheDocument(),
    );
    expect(canvas.getByText('Every 90 minutes')).toBeInTheDocument();
    expect(
      canvas.getAllByText(
        'Name shown for logged-in users who aren’t browsing anonymously',
      ),
    ).toHaveLength(2);
    expect(canvas.getAllByText('No')).toHaveLength(3);

    expect(
      canvas.getByText('$2.99 a month in the Polycord Discord server.'),
    ).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Subscribe in server' }),
    ).toHaveAttribute('href', 'https://discord.gg/polycord');
    expect(
      canvas.queryByRole('link', { name: 'Subscribe in app' }),
    ).not.toBeInTheDocument();
    expect(
      canvas.queryByRole('link', { name: 'Manage in Discord' }),
    ).not.toBeInTheDocument();
  },
};

const storeUrl =
  'https://discord.com/application-directory/1512510508174147725/store';

export const SupporterTabFreeWithStore: Story = {
  args: {
    premium: false,
    inviteUrl: 'https://discord.gg/polycord',
    storeUrl,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));
    await expect(
      await canvas.findByText(
        "$2.99 a month in the Polycord Discord server or the Polycord app's store.",
      ),
    ).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Subscribe in server' }),
    ).toHaveAttribute('href', 'https://discord.gg/polycord');
    expect(
      canvas.getByRole('link', { name: 'Subscribe in app' }),
    ).toHaveAttribute('href', storeUrl);
  },
};

export const MobileSupporterTabFreeWithStore: Story = {
  ...SupporterTabFreeWithStore,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      await canvas.findByRole('button', { name: /^Supporter/ }),
    );
    await expect(
      await canvas.findByRole('link', { name: 'Subscribe in app' }),
    ).toHaveAttribute('href', storeUrl);
    expect(
      canvas.getByRole('link', { name: 'Subscribe in server' }),
    ).toBeInTheDocument();
  },
};

export const SupporterTabSupporter: Story = {
  args: { premium: true },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));

    await waitFor(() =>
      expect(
        canvas.getByText(
          'You can use the features listed in the Supporter column.',
        ),
      ).toBeInTheDocument(),
    );
    expect(canvas.getByText('Granted Supporter')).toBeInTheDocument();
    expect(canvas.getByText('Time between bumps')).toBeInTheDocument();
    expect(
      canvas.queryByRole('link', { name: 'Subscribe in server' }),
    ).not.toBeInTheDocument();
  },
};

export const GatedProfileViewAlert: Story = {
  args: { premium: false },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Notifications' }));

    await waitFor(() =>
      expect(canvas.getByText('Profile view alert')).toBeInTheDocument(),
    );
    expect(
      canvas.getByText(
        "Notify me when someone views my profile. Shows their name if they're logged in, unless they browse anonymously.",
      ),
    ).toBeInTheDocument();
    expect(canvas.getAllByText('Supporter')).toHaveLength(2);

    fireEvent.click(canvas.getByRole('switch', { name: 'Profile view alert' }));

    await waitFor(() =>
      expect(canvas.getByText('Time between bumps')).toBeInTheDocument(),
    );
    expect(
      canvas.getByText(
        'Add more languages you’re learning and boost your profile in Discovery.',
      ),
    ).toBeInTheDocument();
  },
};

export const Mobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^Privacy/ }));
    await expect(
      await canvas.findByRole('heading', { name: 'Privacy', level: 1 }),
    ).toBeInTheDocument();
    fireEvent.click(canvas.getByRole('button', { name: 'Settings' }));
    fireEvent.click(
      await canvas.findByRole('button', { name: /^Time format/ }),
    );
    fireEvent.click(
      await within(await screen.findByRole('dialog')).findByRole('button', {
        name: '12-hour',
      }),
    );
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: /^Time format/ }),
      ).toHaveTextContent('12-hour'),
    );
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ timeFormat: '12hr' }),
      ),
    );
    await expect(await canvas.findByText('Saved')).toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument();
  },
};

export const MobileSaveFailure: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: {
    onSubmit: fn(async () => {
      throw new Error('Settings save failed');
    }),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^Privacy/ }));
    const toggle = await canvas.findByRole('switch', {
      name: 'Make profile public',
    });
    await expect(toggle).toBeChecked();
    fireEvent.click(toggle);
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalled());
    const toast = (await canvas.findByText("Couldn't save")).closest('output');
    await expect(toast?.querySelector('svg')).toHaveClass('text-danger');
    await expect(
      canvas.getByRole('switch', { name: 'Make profile public' }),
    ).toBeChecked();
  },
};

export const MobileSavePending: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: {
    onSubmit: fn(() => new Promise<void>(() => {})),
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^Privacy/ }));
    fireEvent.click(
      await canvas.findByRole('switch', { name: 'Make profile public' }),
    );
    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1));
    const other = canvas.getByRole('switch', {
      name: 'Allow guests to copy your username',
    });
    await waitFor(() => expect(other).toBeDisabled());
    await userEvent.click(other);
    await expect(args.onSubmit).toHaveBeenCalledTimes(1);
  },
};

export const MobileSessionExpired: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: {
    onSubmit: fn(async () => {
      throw new SessionExpiredError();
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^Privacy/ }));
    fireEvent.click(
      await canvas.findByRole('switch', { name: 'Make profile public' }),
    );
    await expect(
      await canvas.findByRole('link', {
        name: 'Your session expired. Log in again to save changes.',
      }),
    ).toBeInTheDocument();
  },
};

export const SupporterGranted: Story = {
  args: {
    premium: true,
    premiumGrantedUntil: '2099-12-31T12:00:00Z',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));
    await expect(
      await canvas.findByText('Granted Supporter'),
    ).toBeInTheDocument();
    expect(canvas.getByText(/Grant ends/)).toBeInTheDocument();
    expect(
      canvas.queryByText('Supporter via Discord server'),
    ).not.toBeInTheDocument();
    expect(
      canvas.queryByRole('link', { name: 'Manage in Discord' }),
    ).not.toBeInTheDocument();
  },
};

export const SupporterExpired: Story = {
  ...SupporterTabFree,
};

export const MobileSupporterTabFree: Story = {
  args: { premium: false, inviteUrl: 'https://discord.gg/polycord' },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      await canvas.findByRole('button', { name: /^Supporter/ }),
    );
    await expect(
      await canvas.findByRole('link', { name: 'Subscribe in server' }),
    ).toBeInTheDocument();
    expect(
      canvas.queryByRole('link', { name: 'Manage in Discord' }),
    ).not.toBeInTheDocument();
  },
};

export const MobileSupporterGranted: Story = {
  ...SupporterGranted,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      await canvas.findByRole('button', { name: /^Supporter/ }),
    );
    await expect(
      await canvas.findByText('Granted Supporter'),
    ).toBeInTheDocument();
    expect(canvas.getByText(/Grant ends/)).toBeInTheDocument();
    expect(
      canvas.queryByRole('link', { name: 'Manage in Discord' }),
    ).not.toBeInTheDocument();
  },
};

export const SupporterViaDiscord: Story = {
  args: { premium: true, discordSupporter: {} },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));
    await expect(
      await canvas.findByText('Supporter via Discord server'),
    ).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Manage in Discord' }),
    ).toHaveAttribute(
      'href',
      'https://support.discord.com/hc/articles/4415163187607',
    );
    expect(canvas.queryByText('Granted Supporter')).not.toBeInTheDocument();
    expect(canvas.queryByText(/Grant ends/)).not.toBeInTheDocument();
  },
};

export const MobileSupporterViaDiscord: Story = {
  ...SupporterViaDiscord,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      await canvas.findByRole('button', { name: /^Supporter/ }),
    );
    await expect(
      await canvas.findByText('Supporter via Discord server'),
    ).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Manage in Discord' }),
    ).toBeInTheDocument();
    expect(canvas.queryByText('Granted Supporter')).not.toBeInTheDocument();
  },
};

export const SupporterViaDiscordEnding: Story = {
  args: {
    premium: true,
    discordSupporter: { endsAt: '2099-12-18T12:00:00Z' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));
    await expect(await canvas.findByText(/Access ends/)).toBeInTheDocument();
  },
};

export const SupporterViaDiscordAndGrant: Story = {
  args: {
    premium: true,
    discordSupporter: {},
    premiumGrantedUntil: '2099-12-31T12:00:00Z',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText(/Supporter via Discord/)).toBeInTheDocument();
    expect(
      canvas.getByText(/Granted Supporter.*Grant ends/),
    ).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Manage in Discord' }),
    ).toBeInTheDocument();
    await fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));
    await expect(
      await canvas.findByText('Supporter via Discord server'),
    ).toBeInTheDocument();
    expect(canvas.getByText('Granted Supporter')).toBeInTheDocument();
    expect(canvas.getByText(/Grant ends/)).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Manage in Discord' }),
    ).toBeInTheDocument();
  },
};

export const MobileSupporterViaDiscordAndGrant: Story = {
  ...SupporterViaDiscordAndGrant,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      await canvas.findByRole('button', { name: /^Supporter/ }),
    );
    await expect(
      await canvas.findByText('Supporter via Discord server'),
    ).toBeInTheDocument();
    expect(canvas.getByText('Granted Supporter')).toBeInTheDocument();
    expect(canvas.getByText(/Grant ends/)).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Manage in Discord' }),
    ).toBeInTheDocument();
  },
};

export const SupporterViaDiscordApp: Story = {
  args: { premium: true, discordApp: {}, storeUrl },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByText(/Supporter via Discord app/)).toBeInTheDocument();
    await fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));
    await expect(
      await canvas.findByText('Supporter via Discord app'),
    ).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Manage in Discord' }),
    ).toBeInTheDocument();
    expect(canvas.queryByText('Granted Supporter')).not.toBeInTheDocument();
    expect(
      canvas.queryByRole('link', { name: 'Subscribe in app' }),
    ).not.toBeInTheDocument();
    expect(
      canvas.queryByRole('link', { name: 'Subscribe in server' }),
    ).not.toBeInTheDocument();
  },
};

export const MobileSupporterViaDiscordApp: Story = {
  ...SupporterViaDiscordApp,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      await canvas.findByRole('button', { name: /^Supporter/ }),
    );
    await expect(
      await canvas.findByText('Supporter via Discord app'),
    ).toBeInTheDocument();
    expect(
      canvas.getByRole('link', { name: 'Manage in Discord' }),
    ).toBeInTheDocument();
    expect(
      canvas.queryByRole('link', { name: 'Subscribe in app' }),
    ).not.toBeInTheDocument();
  },
};

export const SupporterViaDiscordAppEnding: Story = {
  args: {
    premium: true,
    discordApp: { endsAt: '2099-12-18T12:00:00Z' },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));
    await expect(
      await canvas.findByText('Supporter via Discord app'),
    ).toBeInTheDocument();
    expect(canvas.getByText(/Access ends/)).toBeInTheDocument();
  },
};

export const SupporterViaServerAndApp: Story = {
  args: { premium: true, discordSupporter: {}, discordApp: {} },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(canvas.getByRole('button', { name: 'Supporter' }));
    await expect(
      await canvas.findByText('Supporter via Discord server'),
    ).toBeInTheDocument();
    expect(canvas.getByText('Supporter via Discord app')).toBeInTheDocument();
    expect(
      canvas.getAllByRole('link', { name: 'Manage in Discord' }),
    ).toHaveLength(2);
    expect(canvas.queryByText('Granted Supporter')).not.toBeInTheDocument();
  },
};

export const SupporterGrantedJapanese: Story = {
  ...SupporterGranted,
  globals: { locale: 'ja' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(canvas.getByRole('button', { name: 'サポーター' }));
    await expect(
      await canvas.findByText('\u7121\u511f\u7279\u5178'),
    ).toBeInTheDocument();
    expect(
      canvas.getByText(/\u7121\u511f\u7279\u5178\u306f/),
    ).toBeInTheDocument();
  },
};

export const MobileSupporterGrantedJapanese: Story = {
  ...SupporterGrantedJapanese,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      await canvas.findByRole('button', { name: /^サポーター/ }),
    );
    await expect(
      await canvas.findByText('\u7121\u511f\u7279\u5178'),
    ).toBeInTheDocument();
    expect(
      canvas.getByText(/\u7121\u511f\u7279\u5178\u306f/),
    ).toBeInTheDocument();
  },
};

export const SupporterLegacyLink: Story = {
  args: { premium: false },
  beforeEach: () => {
    const previous = window.location.hash;
    window.history.replaceState(null, '', '#premium');
    return () =>
      window.history.replaceState(
        null,
        '',
        previous || window.location.pathname + window.location.search,
      );
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('Time between bumps'),
    ).toBeInTheDocument();
    expect(
      canvas.getByText('$2.99 a month in the Polycord Discord server.'),
    ).toBeInTheDocument();
  },
};

export const MobileSupporterLegacyLink: Story = {
  ...SupporterLegacyLink,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
};

export const SupporterJapanese: Story = {
  globals: { locale: 'ja' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      canvas.getByRole('button', { name: '\u30b5\u30dd\u30fc\u30bf\u30fc' }),
    );
    await expect(
      await canvas.findByText('\u30d0\u30f3\u30d7\u306e\u9593\u9694'),
    ).toBeInTheDocument();
  },
};

export const MobileSupporterJapanese: Story = {
  ...SupporterJapanese,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await fireEvent.click(
      await canvas.findByRole('button', {
        name: /^\u30b5\u30dd\u30fc\u30bf\u30fc/,
      }),
    );
    await expect(
      await canvas.findByText('\u30d0\u30f3\u30d7\u306e\u9593\u9694'),
    ).toBeInTheDocument();
  },
};
