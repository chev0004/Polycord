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
import { discoveryCache } from '@/features/Discovery/discoveryCache';
import { clearCases } from './caseCache';
import { moderationSnapshot } from './moderationFixtures';
import { TakeActionPanel } from './TakeActionPanel';

const actionFetch = fn();

const mockPanelApi =
  (userId: string, failures = 0) =>
  () => {
    const original = globalThis.fetch;
    let remaining = failures;
    clearCases();
    actionFetch.mockReset();
    globalThis.fetch = Object.assign(
      async (...args: Parameters<typeof fetch>) => {
        const url = String(args[0]);
        if (url.startsWith('/api/admin/case')) {
          if (remaining > 0) {
            remaining -= 1;
            return new Response('{}', { status: 500 });
          }
          return new Response(
            JSON.stringify({
              userId,
              users: moderationSnapshot.users,
              reports: moderationSnapshot.reports.filter(
                (report) => report.userId === userId,
              ),
              log: moderationSnapshot.log.filter(
                (entry) => entry.userId === userId,
              ),
            }),
          );
        }
        if (url !== '/api/admin/moderation') return original(...args);
        const body = JSON.parse(String(args[1]?.body));
        actionFetch(body);
        const target = moderationSnapshot.users.find(
          (user) => user.id === userId,
        );
        return new Response(
          JSON.stringify({
            users: [{ ...target, hidden: body.action === 'hide_profile' }],
            reports: [],
            log: [
              {
                id: `action-${actionFetch.mock.calls.length}`,
                action: body.action,
                userId,
                staffId: 'kenji',
                note: body.note,
                createdAt: new Date().toISOString(),
              },
            ],
          }),
        );
      },
      { preconnect: original.preconnect },
    );
    return () => {
      globalThis.fetch = original;
    };
  };

const meta: Meta<typeof TakeActionPanel> = {
  title: 'Features/Admin/TakeActionPanel',
  component: TakeActionPanel,
  parameters: { layout: 'fullscreen' },
  args: {
    profileId: 'profile-ryan',
    displayName: 'Ryan Mercer',
    meId: 'kenji',
    meRole: 'owner',
    onClose: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof TakeActionPanel>;

export const Owner: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(
      await screen.findByRole('dialog', { name: 'Moderate Ryan Mercer' }),
    );
    await expect(
      await panel.findByRole('button', { name: 'Ban' }),
    ).toBeInTheDocument();
    await expect(
      panel.getByRole('heading', { name: 'Ryan Mercer' }),
    ).toBeInTheDocument();
    await expect(panel.getByText('2 pending reports')).toBeInTheDocument();
    await userEvent.click(panel.getByRole('button', { name: 'Hide profile' }));
    const confirmation = within(
      await screen.findByRole('dialog', {
        name: "Hide Ryan Mercer's profile?",
      }),
    );
    await expect(actionFetch).not.toHaveBeenCalled();
    fireEvent.change(confirmation.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Removed unsolicited advertising.' },
    });
    await userEvent.click(
      confirmation.getByRole('button', { name: 'Hide profile' }),
    );
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'ryan',
          action: 'hide_profile',
          note: 'Removed unsolicited advertising.',
        }),
      ),
    );
    await expect(
      await panel.findByRole('button', { name: 'Unhide profile' }),
    ).toBeInTheDocument();
    await expect(
      panel.getByRole('heading', { name: 'Ryan Mercer' }),
    ).toBeInTheDocument();
    await userEvent.click(
      panel.getByRole('button', { name: 'Unhide profile' }),
    );
    const unhide = within(
      await screen.findByRole('dialog', {
        name: "Unhide Ryan Mercer's profile?",
      }),
    );
    await expect(unhide.getByRole('textbox', { name: 'Note' })).toHaveValue('');
    await userEvent.click(
      unhide.getByRole('button', { name: 'Unhide profile' }),
    );
    await waitFor(() => expect(actionFetch).toHaveBeenCalledTimes(2));
    await expect(actionFetch).toHaveBeenLastCalledWith(
      expect.objectContaining({ userId: 'ryan', action: 'unhide_profile' }),
    );
    await expect(actionFetch.mock.lastCall?.[0].note).toBeUndefined();
  },
};

export const ConfirmButtonsHaveNoIcons: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await panel.findByRole('heading', { name: 'Ryan Mercer' });
    for (const [action, title, confirm] of [
      ['Warn', 'Warn Ryan Mercer', 'Send warning'],
      ['Suspend', 'Suspend Ryan Mercer', /^Suspend for/],
      ['Ban', 'Ban Ryan Mercer?', 'Ban Ryan Mercer'],
    ] as const) {
      await userEvent.click(panel.getByRole('button', { name: action }));
      const dialog = within(await screen.findByRole('dialog', { name: title }));
      await expect(
        dialog.getByRole('button', { name: confirm }).querySelector('svg'),
      ).toBeNull();
      await userEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
      await waitFor(() =>
        expect(screen.queryByRole('dialog', { name: title })).toBeNull(),
      );
    }
    await expect(
      panel.getByRole('button', { name: /^Dismiss 2/ }).querySelector('svg'),
    ).toBeNull();
  },
};

export const BanNeedsReason: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(await panel.findByRole('button', { name: 'Ban' }));
    const ban = within(
      await screen.findByRole('dialog', { name: 'Ban Ryan Mercer?' }),
    );
    const confirm = ban.getByRole('button', { name: 'Ban Ryan Mercer' });
    await expect(confirm).toBeDisabled();
    await expect(
      ban.queryByRole('button', { name: 'Custom message' }),
    ).toBeNull();
    await userEvent.click(ban.getByRole('button', { name: 'Harassment' }));
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'ryan',
          action: 'ban',
          category: 'harassment',
        }),
      ),
    );
  },
};

export const DeleteContent: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    discoveryCache.clear();
    const refreshed = fn();
    window.addEventListener('polycord:profiles-changed', refreshed, {
      once: true,
    });
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(
      await panel.findByRole('button', { name: 'Delete content' }),
    );
    const dialog = within(
      await screen.findByRole('dialog', {
        name: "Delete content from Ryan Mercer's profile?",
      }),
    );
    const confirm = dialog.getByRole('button', { name: 'Delete content' });
    await expect(confirm).toBeDisabled();
    await userEvent.click(dialog.getByRole('checkbox', { name: 'Tags' }));
    await userEvent.click(
      dialog.getByRole('checkbox', { name: 'Target languages' }),
    );
    await userEvent.click(
      dialog.getByRole('checkbox', { name: 'Voice recording' }),
    );
    await userEvent.click(confirm);
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'ryan',
          action: 'delete_profile_content',
          fields: ['tags', 'targetLanguages', 'voice'],
        }),
      ),
    );
    await waitFor(() => expect(refreshed).toHaveBeenCalledTimes(1));
    await expect(discoveryCache.changed()).toBe(true);
  },
};

export const DeleteEntireProfile: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(
      await panel.findByRole('button', { name: 'Delete content' }),
    );
    const dialog = within(
      await screen.findByRole('dialog', {
        name: "Delete content from Ryan Mercer's profile?",
      }),
    );
    await userEvent.click(dialog.getByRole('checkbox', { name: 'Tags' }));
    await userEvent.click(
      dialog.getByRole('checkbox', { name: 'Entire profile' }),
    );
    await expect(
      dialog.getByRole('checkbox', { name: 'Description' }),
    ).toBeDisabled();
    await userEvent.click(
      dialog.getByRole('button', { name: 'Delete content' }),
    );
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'ryan',
          action: 'delete_profile_content',
          fields: ['profile'],
        }),
      ),
    );
  },
};

export const BumpProfile: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(
      await panel.findByRole('button', { name: 'Bump profile' }),
    );
    const dialog = within(
      await screen.findByRole('dialog', {
        name: "Bump Ryan Mercer's profile?",
      }),
    );
    await userEvent.click(dialog.getByRole('button', { name: 'Bump profile' }));
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'ryan',
          action: 'bump_profile',
          reportIds: [],
        }),
      ),
    );
  },
};

export const WarnOfftopic: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(await panel.findByRole('button', { name: 'Warn' }));
    const warn = within(
      await screen.findByRole('dialog', { name: 'Warn Ryan Mercer' }),
    );
    await userEvent.click(
      warn.getByRole('button', { name: 'Dating or off-topic use' }),
    );
    const preset = warn.getByText(
      /^We reviewed a report and found that you're using/,
    );
    await waitFor(() => expect(preset).toBeVisible());
    await userEvent.click(warn.getByRole('button', { name: 'Send warning' }));
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'ryan',
          action: 'warn',
          category: 'offtopic',
        }),
      ),
    );
  },
};

export const WarnOtherPreset: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(await panel.findByRole('button', { name: 'Warn' }));
    const warn = within(
      await screen.findByRole('dialog', { name: 'Warn Ryan Mercer' }),
    );
    await expect(warn.queryByRole('button', { name: 'Bump abuse' })).toBeNull();
    const other = warn.getByRole('button', { name: 'Other' });
    await expect(other).toHaveAttribute('aria-expanded', 'false');
    await userEvent.click(other);
    await expect(other).toHaveAttribute('aria-expanded', 'true');
    await expect(
      warn.getByRole('button', { name: 'Report abuse' }),
    ).toBeInTheDocument();
    await expect(
      warn.getByRole('button', { name: 'Username scraping' }),
    ).toBeInTheDocument();
    await userEvent.click(warn.getByRole('button', { name: 'Bump abuse' }));
    const preset = warn.getByText(
      /^We found an unusually large number of bump attempts/,
    );
    await waitFor(() => expect(preset).toBeVisible());
    await expect(preset.textContent).toContain(
      'a fair chance in Discovery.\n\nBump only after your cooldown ends',
    );
    await userEvent.click(warn.getByRole('button', { name: 'Send warning' }));
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'ryan',
          action: 'warn',
          category: 'bumpAbuse',
        }),
      ),
    );
  },
};

export const BanOtherReason: Story = {
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(await panel.findByRole('button', { name: 'Ban' }));
    const ban = within(
      await screen.findByRole('dialog', { name: 'Ban Ryan Mercer?' }),
    );
    await userEvent.click(ban.getByRole('button', { name: 'Other' }));
    await userEvent.click(
      ban.getByRole('button', { name: 'Username scraping' }),
    );
    await userEvent.click(ban.getByRole('button', { name: 'Ban Ryan Mercer' }));
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'ryan',
          action: 'ban',
          category: 'scraping',
        }),
      ),
    );
  },
};

export const Moderator: Story = {
  args: { meId: 'tomas', meRole: 'moderator' },
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await panel.findByRole('heading', { name: 'Ryan Mercer' });
    await expect(
      panel.queryByRole('button', { name: 'Ban' }),
    ).not.toBeInTheDocument();
    await expect(
      panel.queryByRole('button', { name: 'Bump profile' }),
    ).not.toBeInTheDocument();
    await expect(
      panel.getByRole('button', { name: 'Delete content' }),
    ).toBeInTheDocument();
    await expect(panel.queryByText('Supporter')).not.toBeInTheDocument();
  },
};

export const OwnerModeratesModerator: Story = {
  args: { displayName: 'Tomás Ruiz' },
  beforeEach: mockPanelApi('tomas'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await panel.findByRole('heading', { name: 'Tomás Ruiz' });
    await expect(
      panel.queryByText(/Moderator account/),
    ).not.toBeInTheDocument();
    await expect(
      panel.getByRole('button', { name: 'Warn' }),
    ).toBeInTheDocument();
    await expect(
      panel.getByRole('button', { name: 'Ban' }),
    ).toBeInTheDocument();
    await expect(
      panel.getByRole('button', { name: /^Dismiss/ }),
    ).toBeInTheDocument();
  },
};

export const ModeratorProtectedFromModerator: Story = {
  args: { meId: 'amara', meRole: 'moderator', displayName: 'Tomás Ruiz' },
  beforeEach: mockPanelApi('tomas'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await expect(
      await panel.findByText(/Only owners can take action on moderators/),
    ).toBeInTheDocument();
    await expect(
      panel.queryByRole('button', { name: 'Warn' }),
    ).not.toBeInTheDocument();
    await expect(
      panel.queryByRole('button', { name: /^Dismiss/ }),
    ).not.toBeInTheDocument();
  },
};

export const ModeratorProtectedFromOwner: Story = {
  args: { meId: 'tomas', meRole: 'moderator', displayName: 'Kenji Ito' },
  beforeEach: mockPanelApi('kenji'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await expect(
      await panel.findByText(/Owners can't be moderated/),
    ).toBeInTheDocument();
    await expect(
      panel.queryByRole('button', { name: 'Warn' }),
    ).not.toBeInTheDocument();
  },
};

export const OwnerProtectedFromOwner: Story = {
  args: { meId: 'amara', meRole: 'owner', displayName: 'Kenji Ito' },
  beforeEach: mockPanelApi('kenji'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await expect(
      await panel.findByText(/Owners can't be moderated/),
    ).toBeInTheDocument();
    await expect(
      panel.queryByRole('button', { name: 'Ban' }),
    ).not.toBeInTheDocument();
  },
};

export const OwnerOwnAccount: Story = {
  args: { meId: 'ryan', displayName: 'Ryan Mercer' },
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    const toolbar = within(await panel.findByRole('toolbar'));
    for (const name of ['Warn', 'Hide profile', 'Suspend', 'Ban']) {
      await expect(toolbar.getByRole('button', { name })).toBeDisabled();
    }
    await expect(
      panel.getByRole('heading', { name: 'Supporter' }),
    ).toBeInTheDocument();
    await expect(
      panel.getByRole('button', { name: 'Grant Supporter' }),
    ).toBeEnabled();
  },
};

export const LoadFailed: Story = {
  beforeEach: mockPanelApi('ryan', 1),
  play: async () => {
    const panel = within(await screen.findByRole('dialog'));
    await userEvent.click(await panel.findByRole('button', { name: 'Retry' }));
    await expect(
      await panel.findByRole('heading', { name: 'Ryan Mercer' }),
    ).toBeInTheDocument();
  },
};

export const BottomSheet: Story = {
  parameters: { viewport: { defaultViewport: 'tablet' } },
  beforeEach: mockPanelApi('ryan'),
  play: async () => {
    const dialog = await screen.findByRole('dialog');
    await within(dialog).findByRole('heading', { name: 'Ryan Mercer' });
    const sheet = window.innerWidth <= 860;
    await waitFor(() => {
      const box = dialog.getBoundingClientRect();
      expect(box.bottom).toBeCloseTo(window.innerHeight, 0);
      expect(box.width).toBe(sheet ? window.innerWidth : 460);
      expect(box.top === 0).toBe(!sheet);
    });
  },
};

export const LiftSuspensionConfirmation: Story = {
  args: { profileId: 'profile-dmitri', displayName: 'Dmitri Volkov' },
  beforeEach: mockPanelApi('dmitri'),
  play: async () => {
    const panel = within(
      await screen.findByRole('dialog', { name: 'Moderate Dmitri Volkov' }),
    );
    await userEvent.click(
      await panel.findByRole('button', { name: 'Lift suspension' }),
    );
    const lift = within(
      await screen.findByRole('dialog', {
        name: "Lift Dmitri Volkov's suspension?",
      }),
    );
    await expect(lift.getByText(/is suspended until/)).toBeInTheDocument();
    await expect(actionFetch).not.toHaveBeenCalled();
    await userEvent.click(
      lift.getByRole('button', { name: 'Lift suspension' }),
    );
    await waitFor(() =>
      expect(actionFetch).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'dmitri', action: 'unsuspend' }),
      ),
    );
  },
};
