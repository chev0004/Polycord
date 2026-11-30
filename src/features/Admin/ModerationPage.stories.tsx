import type { Meta, StoryObj } from '@storybook/react';
import {
  expect,
  fireEvent,
  fn,
  screen,
  waitFor,
  within,
} from '@storybook/test';
import { ModerationPage } from './ModerationPage';
import {
  emptyModerationSnapshot,
  moderationSnapshot,
  moderatorSnapshot,
} from './moderationFixtures';
import type { ModLogEntry, ModSnapshot, ModUser, SeedStatus } from './types';

const seed: SeedStatus = {
  real: 17,
  dummies: 0,
  cap: 50000,
  label: 'Staging/Test Database',
  shared: true,
};

const seedFetch = fn();

const mockSeedApi =
  (start: number, delay = 0) =>
  () => {
    const original = globalThis.fetch;
    let dummies = start;
    seedFetch.mockReset();
    globalThis.fetch = Object.assign(
      async (...args: Parameters<typeof fetch>) => {
        if (String(args[0]) !== '/api/admin/seed') return original(...args);
        seedFetch(JSON.parse(String(args[1]?.body)));
        if (delay) await new Promise((resolve) => setTimeout(resolve, delay));
        const { target } = JSON.parse(String(args[1]?.body));
        dummies =
          target > dummies
            ? Math.min(target, dummies + 2000)
            : Math.max(target, dummies - 2000);
        return new Response(JSON.stringify({ ...seed, dummies }));
      },
      { preconnect: original.preconnect },
    );
    return () => {
      globalThis.fetch = original;
    };
  };

const recorded: ModLogEntry[] = [];

const activityPage = () =>
  new Response(
    JSON.stringify({
      users: [],
      reports: [],
      log: [...recorded, ...moderationSnapshot.log],
    }),
  );

const dayKey = (day: Date) =>
  `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, '0')}-${String(day.getDate()).padStart(2, '0')}`;

const mockListsApi =
  (source: ModSnapshot = moderationSnapshot) =>
  () => {
    const original = globalThis.fetch;
    globalThis.fetch = Object.assign(
      async (...args: Parameters<typeof fetch>) => {
        const url = new URL(String(args[0]), 'http://storybook.test');
        const { searchParams: params } = url;
        if (url.pathname === '/api/admin/reports') {
          const reason = params.get('reason');
          const reports = source.reports.filter(
            (report) =>
              (params.get('status') === 'pending') ===
                (report.status === 'pending') &&
              (!reason || report.reason === reason),
          );
          return new Response(
            JSON.stringify({ users: [], reports, log: [], page: reports }),
          );
        }
        if (url.pathname === '/api/admin/actioned') {
          const action = params.get('action');
          const actioned = source.log
            .filter(
              (entry, index, log) =>
                entry.userId &&
                (!action || entry.action === action) &&
                log.findIndex(
                  (other) =>
                    other.userId === entry.userId &&
                    (!action || other.action === action),
                ) === index,
            )
            .map((entry) => ({
              id: entry.id,
              userId: entry.userId,
              action: entry.action,
              count: 1,
              createdAt: entry.createdAt,
            }));
          return new Response(
            JSON.stringify({ users: [], reports: [], log: [], actioned }),
          );
        }
        if (url.pathname === '/api/admin/activity-days')
          return new Response(
            JSON.stringify({ days: { [dayKey(new Date())]: 7 } }),
          );
        if (url.pathname === '/api/admin/sponsors')
          return new Response(JSON.stringify({ sponsors: [] }));
        return original(...args);
      },
      { preconnect: original.preconnect },
    );
    return () => {
      globalThis.fetch = original;
    };
  };

const mockActivityApi = () => {
  const original = globalThis.fetch;
  recorded.length = 0;
  globalThis.fetch = Object.assign(
    async (...args: Parameters<typeof fetch>) => {
      const url = String(args[0]);
      if (url.startsWith('/api/admin/activity-log')) return activityPage();
      if (url.startsWith('/api/admin/activity-days'))
        return new Response(
          JSON.stringify({ days: { [dayKey(new Date())]: 7 } }),
        );
      return original(...args);
    },
    { preconnect: original.preconnect },
  );
  return () => {
    globalThis.fetch = original;
  };
};

const premiumFetch = fn();

const mockSupporterApi = () => {
  const original = globalThis.fetch;
  const ryan = moderationSnapshot.users.find(
    (user) => user.id === 'ryan',
  ) as ModUser;
  recorded.length = 0;
  premiumFetch.mockReset();
  globalThis.fetch = Object.assign(
    async (...args: Parameters<typeof fetch>) => {
      if (String(args[0]).startsWith('/api/admin/activity-log'))
        return activityPage();
      if (String(args[0]) !== '/api/admin/premium') return original(...args);
      const method = args[1]?.method;
      const request = JSON.parse(String(args[1]?.body));
      premiumFetch(method, request);
      const expiresAt = '2027-03-28T10:15:00.000Z';
      const purchase = Boolean(request.purchasedOn);
      const entry: ModLogEntry = {
        id: `premium-${premiumFetch.mock.calls.length}`,
        action: purchase
          ? 'premium_purchase'
          : method === 'POST'
            ? 'premium_grant'
            : 'premium_revoke',
        userId: 'ryan',
        staffId: 'kenji',
        grant:
          method === 'POST' && !purchase
            ? { amount: request.amount, unit: request.unit }
            : undefined,
        expiresAt,
        createdAt: new Date().toISOString(),
      };
      recorded.unshift(entry);
      return new Response(
        JSON.stringify({
          users: [
            {
              ...ryan,
              premium: {
                configured: false,
                discord: purchase,
                discordApp: false,
                discordPaidUntil: purchase ? expiresAt : undefined,
                grantedUntil:
                  method === 'POST' && !purchase ? expiresAt : undefined,
              },
            },
          ],
          reports: [],
          log: [entry],
        }),
      );
    },
    { preconnect: original.preconnect },
  );
  return () => {
    globalThis.fetch = original;
  };
};

const moderationFetch = fn();

const mockModerationApi = () => {
  const original = globalThis.fetch;
  const ryan = moderationSnapshot.users.find(
    (user) => user.id === 'ryan',
  ) as ModUser;
  recorded.length = 0;
  moderationFetch.mockReset();
  globalThis.fetch = Object.assign(
    async (...args: Parameters<typeof fetch>) => {
      if (String(args[0]).startsWith('/api/admin/activity-log'))
        return activityPage();
      if (String(args[0]) !== '/api/admin/moderation') return original(...args);
      const body = JSON.parse(String(args[1]?.body));
      moderationFetch(body);
      const entry: ModLogEntry = {
        id: `action-${moderationFetch.mock.calls.length}`,
        action: body.action,
        userId: 'ryan',
        staffId: 'kenji',
        note: body.note,
        category: body.category,
        createdAt: new Date().toISOString(),
      };
      recorded.unshift(entry);
      return new Response(
        JSON.stringify({
          users: [{ ...ryan, warnings: ryan.warnings + 1 }],
          reports: [],
          log: [entry],
          pendingCases:
            moderationSnapshot.pendingCases - (body.reportIds?.length ? 1 : 0),
        }),
      );
    },
    { preconnect: original.preconnect },
  );
  return () => {
    globalThis.fetch = original;
  };
};

const mockIpBlocksApi = () => {
  const original = globalThis.fetch;
  const ryan = moderationSnapshot.users.find(
    (user) => user.id === 'ryan',
  ) as ModUser;
  globalThis.fetch = Object.assign(
    async (...args: Parameters<typeof fetch>) => {
      const url = String(args[0]);
      if (url.startsWith('/api/admin/ip-bans'))
        return new Response(
          JSON.stringify({
            bans: [],
            observed: [
              { ip: '203.0.113.7', lastSeenAt: '2026-10-09T12:00:00.000Z' },
              { ip: '198.51.100.20', lastSeenAt: '2026-10-08T08:30:00.000Z' },
            ],
          }),
        );
      if (url.startsWith('/api/admin/users'))
        return new Response(
          JSON.stringify({
            results: ['ryan'],
            hasMore: false,
            users: [ryan],
            reports: [],
            log: [],
          }),
        );
      return original(...args);
    },
    { preconnect: original.preconnect },
  );
  return () => {
    globalThis.fetch = original;
  };
};

const meta: Meta<typeof ModerationPage> = {
  title: 'Features/Admin/ModerationPage',
  component: ModerationPage,
  parameters: { layout: 'fullscreen' },
  decorators: [
    (Story) => (
      <div className="min-h-screen bg-background-main">
        <Story />
      </div>
    ),
  ],
  args: { initial: moderationSnapshot },
  beforeEach: mockListsApi(),
};

export default meta;
type Story = StoryObj<typeof ModerationPage>;

const queueLoaded = () => screen.findByRole('button', { name: /Ryan Mercer/ });

export const Default: Story = {
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    const queue = canvas.getByRole('region', { name: 'Reports' });
    await expect(
      within(queue).getByRole('button', { name: /Ryan Mercer/ }),
    ).toHaveTextContent('2 reports');
    await expect(
      canvas.getByRole('button', { name: /^Dismiss 2/ }),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole('tab', { name: 'Dummy data' }),
    ).not.toBeInTheDocument();
  },
};

export const DummyData: Story = {
  args: { seed },
  beforeEach: mockSeedApi(0),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('tab', { name: 'Dummy data' }));
    const panel = within(
      await canvas.findByRole('region', { name: 'Dummy data' }),
    );
    await expect(
      panel.getByText('Affected database: Staging/Test Database'),
    ).toBeInTheDocument();
    await expect(panel.getByText(/share this database/)).toBeInTheDocument();
    fireEvent.click(panel.getByRole('button', { name: '5,000' }));
    const apply = panel.getByRole('button', { name: 'Apply' });
    await waitFor(() => expect(apply).toBeEnabled());
    fireEvent.click(apply);
    await waitFor(() =>
      expect(
        panel.getByText('Dummy profiles').nextElementSibling,
      ).toHaveTextContent('5,000'),
    );
    await expect(
      panel.getByText('Real accounts').nextElementSibling,
    ).toHaveTextContent('17');
    await expect(seedFetch).toHaveBeenCalledTimes(3);
    await expect(seedFetch).toHaveBeenCalledWith({ target: 5000 });
  },
};

export const DummyDataProgress: Story = {
  args: { seed },
  beforeEach: mockSeedApi(0, 600),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('tab', { name: 'Dummy data' }));
    const panel = within(
      await canvas.findByRole('region', { name: 'Dummy data' }),
    );
    fireEvent.click(panel.getByRole('button', { name: '5,000' }));
    const apply = panel.getByRole('button', { name: 'Apply' });
    await waitFor(() => expect(apply).toBeEnabled());
    fireEvent.click(apply);
    const bar = await panel.findByRole('progressbar', {
      name: 'Dummy data',
    });
    await expect(bar).toHaveAttribute('aria-valuemax', '5000');
    await waitFor(() => expect(bar).toHaveAttribute('aria-valuenow', '2000'));
    await expect(canvasElement.querySelector('progress')).toBeNull();
  },
};

export const Sponsors: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('tab', { name: 'Sponsors' }));
    const panel = within(
      await canvas.findByRole('region', { name: 'Sponsors' }),
    );
    await expect(await panel.findAllByText('No bookings yet.')).toHaveLength(2);
    await expect(
      panel.getByRole('button', { name: 'Add sponsor' }),
    ).toBeInTheDocument();
  },
};

export const SponsorsMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: 'Sponsors' }));
    const panel = within(
      await canvas.findByRole('region', { name: 'Sponsors' }),
    );
    await expect(await panel.findAllByText('No bookings yet.')).toHaveLength(2);
  },
};

export const DummyDataOverCap: Story = {
  args: { seed },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('tab', { name: 'Dummy data' }));
    const panel = within(
      await canvas.findByRole('region', { name: 'Dummy data' }),
    );
    fireEvent.change(panel.getByRole('spinbutton'), {
      target: { value: '50001' },
    });
    await expect(panel.getByRole('button', { name: 'Apply' })).toBeDisabled();
  },
};

export const DummyDataMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { seed: { ...seed, dummies: 3000 } },
  beforeEach: mockSeedApi(3000),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: 'Dummy data' }));
    const panel = within(
      await canvas.findByRole('region', { name: 'Dummy data' }),
    );
    fireEvent.click(panel.getByRole('button', { name: 'Remove all' }));
    await waitFor(() =>
      expect(
        panel.getByText('Dummy profiles').nextElementSibling,
      ).toHaveTextContent(/^0$/),
    );
    await expect(seedFetch).toHaveBeenCalledTimes(2);
    await expect(
      panel.getByRole('button', { name: 'Remove all' }),
    ).toBeDisabled();
  },
};

export const OwnerModeratesModerator: Story = {
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: /Tomás Ruiz/ }));
    await canvas.findByRole('button', { name: /^Warn/ });
    await expect(
      canvas.queryByText(/Only owners can take action on moderators/),
    ).not.toBeInTheDocument();
  },
};

export const SuspendDialog: Story = {
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: 'Suspend' }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Custom' }));
    const days = await dialog.findByRole('spinbutton');
    fireEvent.change(days, { target: { value: '120' } });
    await expect(
      dialog.getByText('Please enter a whole number of days from 1 to 90.'),
    ).toBeInTheDocument();
    await expect(
      dialog.getByRole('button', { name: 'Suspend for …' }),
    ).toBeDisabled();
  },
};

export const QueueClear: Story = {
  args: { initial: emptyModerationSnapshot },
  beforeEach: mockListsApi(emptyModerationSnapshot),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('No pending reports'),
    ).toBeInTheDocument();
  },
};

export const ReportReasonFilter: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const queue = within(
      await canvas.findByRole('region', { name: 'Reports' }),
    );
    await queue.findByRole('button', { name: /Ryan Mercer/ });
    fireEvent.click(queue.getByRole('button', { name: 'All reasons' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Harassment' }));
    await waitFor(() =>
      expect(
        queue.queryByRole('button', { name: /Ryan Mercer/ }),
      ).not.toBeInTheDocument(),
    );
    await expect(
      await queue.findByRole('button', { name: /Tomás Ruiz/ }),
    ).toBeInTheDocument();
    fireEvent.click(queue.getByRole('button', { name: 'Clear' }));
    await expect(
      await queue.findByRole('button', { name: /Ryan Mercer/ }),
    ).toBeInTheDocument();
  },
};

export const ResolvedReports: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const queue = within(
      await canvas.findByRole('region', { name: 'Reports' }),
    );
    fireEvent.click(queue.getByRole('tab', { name: 'Resolved' }));
    await expect(
      await queue.findByRole('button', { name: /Dmitri Volkov/ }),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(
        queue.queryByRole('button', { name: /Ryan Mercer/ }),
      ).not.toBeInTheDocument(),
    );
  },
};

export const RecentlyActioned: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('tab', { name: 'Users' }));
    const list = within(await canvas.findByRole('region', { name: 'Users' }));
    await expect(
      await list.findByRole('button', { name: /Dmitri Volkov/ }),
    ).toHaveTextContent('Suspended user');
    fireEvent.click(list.getByRole('button', { name: 'All actions' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Banned user' }));
    await expect(
      await list.findByText('No matching actions'),
    ).toBeInTheDocument();
  },
};

export const MobileReportReasonFilter: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('button', { name: /Ryan Mercer/ });
    fireEvent.click(canvas.getByRole('button', { name: 'All reasons' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Harassment' }));
    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: /Ryan Mercer/ }),
      ).not.toBeInTheDocument(),
    );
    await expect(
      await canvas.findByRole('button', { name: /Tomás Ruiz/ }),
    ).toBeInTheDocument();
  },
};

export const MobileRecentlyActioned: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: 'Users' }));
    await expect(
      await canvas.findByRole('button', { name: /Dmitri Volkov/ }),
    ).toHaveTextContent('Suspended user');
  },
};

export const ActivityLog: Story = {
  beforeEach: mockActivityApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('tab', { name: 'Activity log' }));
    await expect(
      await canvas.findByText('Suspended user · 7 days'),
    ).toBeInTheDocument();
  },
};

export const ActivityCalendar: Story = {
  beforeEach: mockActivityApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('tab', { name: 'Activity log' }));
    const log = within(
      await canvas.findByRole('region', { name: 'Activity log' }),
    );
    fireEvent.click(await log.findByRole('button', { name: 'Select a date' }));
    await expect(
      await screen.findByRole('button', { name: /, 7 actions$/ }),
    ).toBeInTheDocument();
    await expect(screen.getByText('actions this month')).toBeInTheDocument();
    await expect(
      screen.getByText(/Full ring: 7\+ in a day/),
    ).toBeInTheDocument();
  },
};

export const SuspiciousHeaderMatchesLog: Story = {
  beforeEach: mockActivityApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('tab', { name: /^Suspicious activity/ }));
    const region = within(
      await canvas.findByRole('region', { name: 'Suspicious activity' }),
    );
    await expect(
      region.getByRole('button', { name: 'Select a date' }),
    ).toBeInTheDocument();
    await expect(
      region.getByRole('button', { name: 'Previous day' }),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByText(/Events flagged automatically/),
    ).not.toBeInTheDocument();
    fireEvent.click(region.getByRole('button', { name: 'Select a date' }));
    await expect(
      await screen.findByText('flagged events this month'),
    ).toBeInTheDocument();
  },
};

export const Mobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('2 cases need review'),
    ).toBeInTheDocument();
    fireEvent.click(canvas.getByRole('button', { name: /Ryan Mercer/ }));
    await expect(
      await canvas.findByRole('button', { name: /Take action/ }),
    ).toBeInTheDocument();
  },
};

export const MobileQueueClear: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initial: emptyModerationSnapshot },
  beforeEach: mockListsApi(emptyModerationSnapshot),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('No pending reports'),
    ).toBeInTheDocument();
  },
};

export const ManageStaff: Story = {
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: 'Manage staff' }));
    await expect(await screen.findByText('Tomás Ruiz')).toBeInTheDocument();
    await expect(
      screen.getByRole('button', { name: 'Remove Tomás Ruiz as moderator' }),
    ).toBeInTheDocument();
    await expect(
      screen.getByRole('button', { name: 'Add moderator' }),
    ).toBeInTheDocument();
  },
};

export const IpBlockSelection: Story = {
  beforeEach: mockIpBlocksApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: 'IP blocks' }));
    const search = await screen.findByRole('combobox');
    fireEvent.change(search, { target: { value: 'ryan' } });
    fireEvent.click(await screen.findByRole('option', { name: /Ryan Mercer/ }));
    const address = await screen.findByRole('checkbox', {
      name: /203\.0\.113\.7/,
    });
    await expect(address).not.toBeChecked();
    fireEvent.click(address);
    await waitFor(() => expect(address).toBeChecked());
    await waitFor(() =>
      expect(
        screen.getByRole('button', { name: 'Block 1 IP address' }),
      ).toBeEnabled(),
    );
  },
};

const bannedUser = moderationSnapshot.users.find(
  (user) => user.id === 'ryan',
) as ModUser;

const mockBanReferenceApi = () => {
  const original = globalThis.fetch;
  globalThis.fetch = Object.assign(
    async (...args: Parameters<typeof fetch>) => {
      const url = String(args[0]);
      if (url.startsWith('/api/admin/activity-log')) return activityPage();
      if (!url.startsWith('/api/admin/ban-reference')) return original(...args);
      return Response.json({
        ban: url.includes('PC-7K2M-41QX')
          ? {
              kind: 'account',
              bannedAt: '2026-11-20T09:30:00.000Z',
              note: 'Repeated spam after a warning',
              discordUserId: bannedUser.discordId,
              user: bannedUser,
            }
          : null,
      });
    },
    { preconnect: original.preconnect },
  );
  return () => {
    globalThis.fetch = original;
  };
};

export const BanReferenceLookup: Story = {
  beforeEach: mockBanReferenceApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(
      await canvas.findByRole('button', { name: 'Ban reference' }),
    );
    const panel = within(await screen.findByRole('dialog'));
    const input = panel.getByLabelText('Reference from the banned screen');

    fireEvent.change(input, { target: { value: 'PC-0000-0000' } });
    fireEvent.click(panel.getByRole('button', { name: 'Look up' }));
    await expect(
      await panel.findByText('No ban matches this reference.'),
    ).toBeInTheDocument();

    fireEvent.change(input, { target: { value: 'PC-7K2M-41QX' } });
    fireEvent.click(panel.getByRole('button', { name: 'Look up' }));
    await expect(await panel.findByText('Account ban')).toBeInTheDocument();
    await expect(
      panel.getByText('Repeated spam after a warning'),
    ).toBeInTheDocument();
    await expect(panel.getByText(bannedUser.displayName)).toBeInTheDocument();
  },
};

export const ModeratorView: Story = {
  args: { initial: moderatorSnapshot },
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    await expect(canvas.getByText('Moderator')).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: /^Warn/ }),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: /^Ban(?! reference)/ }),
    ).not.toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Ban reference' }),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: 'Manage staff' }),
    ).not.toBeInTheDocument();
    await expect(canvas.queryByText('Supporter')).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: 'Grant Supporter' }),
    ).not.toBeInTheDocument();
    await expect(
      canvas.queryByRole('tab', { name: 'Sponsors' }),
    ).not.toBeInTheDocument();
  },
};

export const SupporterGrant: Story = {
  beforeEach: mockSupporterApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('No complimentary Supporter.'),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByText('Supporter', { selector: 'span' }),
    ).toBeNull();
    const amount = canvas.getByRole('spinbutton', { name: 'Grant length' });
    fireEvent.change(amount, { target: { value: '0' } });
    await expect(
      canvas.getByText('Enter a whole number from 1 to 24.'),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Grant Supporter' }),
    ).toBeDisabled();
    fireEvent.change(amount, { target: { value: '25' } });
    await expect(
      canvas.getByText('Enter a whole number from 1 to 24.'),
    ).toBeInTheDocument();
    fireEvent.change(amount, { target: { value: '2' } });
    fireEvent.click(canvas.getByRole('button', { name: 'Years' }));
    await expect(canvas.getByText(/^Ends/)).toBeInTheDocument();
    fireEvent.click(canvas.getByRole('button', { name: 'Grant Supporter' }));
    await expect(
      await canvas.findByText(/^Complimentary Supporter until/),
    ).toBeInTheDocument();
    await expect(premiumFetch).toHaveBeenCalledWith('POST', {
      userId: 'ryan',
      amount: 2,
      unit: 'years',
    });
    await expect(canvas.getByText('Extend by')).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Extend Supporter' }),
    ).toBeInTheDocument();
    await expect(
      canvas.getAllByText('Supporter', { selector: 'span' }),
    ).not.toHaveLength(0);
    fireEvent.click(canvas.getByRole('tab', { name: 'Activity log' }));
    await waitFor(() =>
      expect(
        canvas.getByText('Granted Supporter, 2 years'),
      ).toBeInTheDocument(),
    );
    fireEvent.click(canvas.getByRole('tab', { name: /^Reports/ }));
    fireEvent.click(await canvas.findByRole('button', { name: 'Revoke' }));
    await expect(
      await canvas.findByText('No complimentary Supporter.'),
    ).toBeInTheDocument();
    await expect(premiumFetch).toHaveBeenCalledWith('DELETE', {
      userId: 'ryan',
    });
  },
};

export const SupporterOtherSources: Story = {
  args: {
    initial: {
      ...moderationSnapshot,
      users: moderationSnapshot.users.map((user) =>
        user.id === 'ryan'
          ? {
              ...user,
              premium: {
                configured: true,
                discord: false,
                discordApp: false,
                grantedUntil: new Date(
                  Date.now() + 86400000 * 30,
                ).toISOString(),
              },
            }
          : user,
      ),
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText(
        'Supporter through the configured Supporter list.',
      ),
    ).toBeInTheDocument();
    await expect(
      canvas.getByText(/won't end Supporter while another source is active/),
    ).toBeInTheDocument();
  },
};

const discordSupporter = {
  initial: {
    ...moderationSnapshot,
    users: moderationSnapshot.users.map((user) =>
      user.id === 'ryan'
        ? {
            ...user,
            premium: { configured: false, discord: true, discordApp: false },
          }
        : user,
    ),
  },
};

export const SupporterViaDiscord: Story = {
  args: discordSupporter,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('Supporter via Discord server.'),
    ).toBeInTheDocument();
    await expect(
      canvas.getByText('No complimentary Supporter.'),
    ).toBeInTheDocument();
    await expect(
      canvas.getAllByText('Supporter', { selector: 'span' }),
    ).not.toHaveLength(0);
    await expect(canvas.queryByRole('button', { name: 'Revoke' })).toBeNull();
  },
};

export const SupporterViaDiscordMobile: Story = {
  args: discordSupporter,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: /Ryan Mercer/ }));
    await expect(await canvas.findByText('Via Discord')).toBeInTheDocument();
  },
};

const discordAppSupporter = (discordAppUntil?: string) => ({
  initial: {
    ...moderationSnapshot,
    users: moderationSnapshot.users.map((user) =>
      user.id === 'ryan'
        ? {
            ...user,
            premium: {
              configured: false,
              discord: false,
              discordApp: true,
              discordAppUntil,
            },
          }
        : user,
    ),
  },
});

export const SupporterViaDiscordApp: Story = {
  args: discordAppSupporter(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText('Supporter via Discord app.'),
    ).toBeInTheDocument();
    await expect(
      canvas.getByText('No complimentary Supporter.'),
    ).toBeInTheDocument();
  },
};

export const SupporterViaDiscordAppEnding: Story = {
  args: discordAppSupporter('2099-12-18T12:00:00Z'),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(
      await canvas.findByText(/^Supporter via Discord app, ends/),
    ).toBeInTheDocument();
  },
};

export const SupporterViaDiscordAppMobile: Story = {
  args: discordAppSupporter(),
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: /Ryan Mercer/ }));
    await expect(await canvas.findByText('Via Discord')).toBeInTheDocument();
  },
};

export const MissedPurchase: Story = {
  beforeEach: mockSupporterApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const add = await canvas.findByRole('button', {
      name: 'Add Discord purchase',
    });
    await expect(canvas.getByText(/^Supporter until/)).toBeInTheDocument();
    fireEvent.click(add);
    await expect(
      await canvas.findByText(/^Supporter via Discord server, paid until/),
    ).toBeInTheDocument();
    await expect(premiumFetch).toHaveBeenCalledWith('POST', {
      userId: 'ryan',
      purchasedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
    });
  },
};

export const MissedPurchaseMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  beforeEach: mockSupporterApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: /Ryan Mercer/ }));
    fireEvent.click(await canvas.findByRole('button', { name: /Take action/ }));
    fireEvent.click(
      await screen.findByRole('button', { name: /^Add Discord purchase/ }),
    );
    const sheet = within(
      await screen.findByRole('dialog', { name: 'Add Discord purchase' }),
    );
    await expect(sheet.getByText(/^Supporter until/)).toBeInTheDocument();
    fireEvent.click(
      sheet.getByRole('button', { name: 'Add Discord purchase' }),
    );
    await waitFor(() =>
      expect(premiumFetch).toHaveBeenCalledWith('POST', {
        userId: 'ryan',
        purchasedOn: expect.stringMatching(/^\d{4}-\d{2}-\d{2}$/),
      }),
    );
    await expect(await canvas.findByText('Via Discord')).toBeInTheDocument();
  },
};

export const SupporterMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  beforeEach: mockSupporterApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: /Ryan Mercer/ }));
    await expect(await canvas.findByText('Supporter')).toBeInTheDocument();
    await expect(canvas.getByText('None')).toBeInTheDocument();
    fireEvent.click(await canvas.findByRole('button', { name: /Take action/ }));
    fireEvent.click(
      await screen.findByRole('button', { name: /^Grant Supporter/ }),
    );
    const sheet = within(
      await screen.findByRole('dialog', { name: 'Grant Supporter' }),
    );
    const weeks = sheet.getByRole('button', { name: 'Weeks' });
    fireEvent.click(weeks);
    await waitFor(() => expect(weeks).toHaveAttribute('aria-pressed', 'true'));
    await expect(sheet.getByText(/^Ends/)).toBeInTheDocument();
    fireEvent.click(sheet.getByRole('button', { name: 'Grant Supporter' }));
    await waitFor(() =>
      expect(premiumFetch).toHaveBeenCalledWith('POST', {
        userId: 'ryan',
        amount: 1,
        unit: 'weeks',
      }),
    );
    await expect(await canvas.findByText(/^Until /)).toBeInTheDocument();
    fireEvent.click(await canvas.findByRole('button', { name: /Take action/ }));
    await expect(
      await screen.findByRole('button', { name: /^Extend Supporter/ }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Revoke Supporter/ }));
    await waitFor(() =>
      expect(premiumFetch).toHaveBeenCalledWith('DELETE', { userId: 'ryan' }),
    );
  },
};

export const PendingCasesBeyondLoaded: Story = {
  args: { initial: { ...moderationSnapshot, pendingCases: 5 } },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).getByRole('tab', { name: 'Reports 5' }),
    ).toBeInTheDocument();
  },
};

export const WarnComposer: Story = {
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: /^Warn/ }));
    const dialog = within(await screen.findByRole('dialog'));
    await expect(moderationFetch).not.toHaveBeenCalled();
    await expect(
      dialog.getByRole('button', { name: 'Send warning' }),
    ).toBeDisabled();
    await expect(
      dialog.queryAllByRole('button', { pressed: true }),
    ).toHaveLength(0);
    await expect(
      dialog.getAllByRole('button', { pressed: false }),
    ).toHaveLength(7);
    await expect(
      dialog.getByText('Pick a preset or write a custom message.'),
    ).toBeInTheDocument();
    fireEvent.click(
      dialog.getByRole('button', { name: 'Spam or advertising' }),
    );
    await expect(
      await dialog.findByText(
        /^After a review of a report, we found that you posted spam/,
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(dialog.queryByRole('textbox')).toBeNull());
    await expect(dialog.queryByText('What Ryan Mercer will see')).toBeNull();
    fireEvent.click(
      await dialog.findByRole('button', { name: 'Edit as custom message' }),
    );
    const message = await dialog.findByRole('textbox', {
      name: 'Custom message',
    });
    await waitFor(() =>
      expect((message as HTMLTextAreaElement).value).toMatch(
        /^After a review of a report, we found that you posted spam/,
      ),
    );
    await waitFor(() => expect(message).toHaveFocus());
    fireEvent.change(message, { target: { value: '   ' } });
    await waitFor(() =>
      expect(
        dialog.getByRole('button', { name: 'Send warning' }),
      ).toBeDisabled(),
    );
    fireEvent.change(message, {
      target: { value: '  Please stop posting ads.  ' },
    });
    await waitFor(() =>
      expect(
        dialog.getByRole('button', { name: 'Send warning' }),
      ).toBeEnabled(),
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Send warning' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'warn',
          userId: 'ryan',
          note: 'Please stop posting ads.',
        }),
      ),
    );
    fireEvent.click(canvas.getByRole('tab', { name: 'Activity log' }));
    await waitFor(() =>
      expect(canvas.getByText('Please stop posting ads.')).toBeInTheDocument(),
    );
  },
};

export const WarnPreset: Story = {
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: /^Warn/ }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(
      dialog.getByRole('button', { name: 'Spam or advertising' }),
    );
    await waitFor(() =>
      expect(
        dialog.getByRole('button', { name: 'Send warning' }),
      ).toBeEnabled(),
    );
    await waitFor(() => expect(dialog.queryByRole('textbox')).toBeNull());
    fireEvent.click(dialog.getByRole('button', { name: 'Send warning' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'warn',
          userId: 'ryan',
          category: 'spam',
        }),
      ),
    );
    await expect(moderationFetch.mock.calls[0][0].note).toBeUndefined();
    fireEvent.click(canvas.getByRole('tab', { name: 'Activity log' }));
    await expect(
      await canvas.findByText(
        /^After a review of a report, we found that you posted spam/,
      ),
    ).toBeInTheDocument();
  },
};

export const WarnEditedPreset: Story = {
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: /^Warn/ }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(
      dialog.getByRole('button', { name: 'Spam or advertising' }),
    );
    fireEvent.click(
      await dialog.findByRole('button', { name: 'Edit as custom message' }),
    );
    const message = await dialog.findByRole('textbox', {
      name: 'Custom message',
    });
    await waitFor(() => expect(message).not.toHaveValue(''));
    await expect(
      dialog.getByRole('button', { name: 'Custom message', pressed: true }),
    ).toBeInTheDocument();
    fireEvent.click(
      dialog.getByRole('button', { name: 'Spam or advertising' }),
    );
    await waitFor(() => expect(dialog.queryByRole('textbox')).toBeNull());
    fireEvent.click(
      await dialog.findByRole('button', { name: 'Edit as custom message' }),
    );
    fireEvent.change(
      await dialog.findByRole('textbox', { name: 'Custom message' }),
      {
        target: { value: 'Edited by a moderator.' },
      },
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Send warning' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'warn',
          note: 'Edited by a moderator.',
        }),
      ),
    );
    await expect(moderationFetch.mock.calls[0][0].category).toBeUndefined();
  },
};

export const WarnCustomFromStart: Story = {
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: /^Warn/ }));
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Custom message' }));
    const message = await dialog.findByRole('textbox', {
      name: 'Custom message',
    });
    await expect(message).toHaveValue('');
    await waitFor(() => expect(message).toHaveFocus());
    await expect(
      dialog.queryByRole('button', { name: 'Edit as custom message' }),
    ).toBeNull();
    await expect(
      dialog.getByRole('button', { name: 'Send warning' }),
    ).toBeDisabled();
    fireEvent.change(message, { target: { value: 'Written from scratch.' } });
    fireEvent.click(dialog.getByRole('button', { name: 'Custom message' }));
    await expect(message).toHaveValue('Written from scratch.');
    fireEvent.click(dialog.getByRole('button', { name: 'Send warning' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'warn',
          note: 'Written from scratch.',
        }),
      ),
    );
    await expect(moderationFetch.mock.calls[0][0].category).toBeUndefined();
  },
};

export const WarnJapanese: Story = {
  beforeEach: mockModerationApi,
  globals: { locale: 'ja' },
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: /^警告/ }));
    const dialog = within(await screen.findByRole('dialog'));
    await expect(
      dialog.getByText(
        'プリセットを選ぶか、カスタムメッセージを入力してください。',
      ),
    ).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'スパム・宣伝' }));
    await waitFor(() => expect(dialog.queryByRole('textbox')).toBeNull());
    fireEvent.click(
      await dialog.findByRole('button', {
        name: 'カスタムメッセージとして編集',
      }),
    );
    const message = await dialog.findByRole('textbox', {
      name: 'カスタムメッセージ',
    });
    await waitFor(() =>
      expect((message as HTMLTextAreaElement).value).toMatch(
        /^報告を確認した結果、スパム/,
      ),
    );
  },
};

export const HideConfirmation: Story = {
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    await expect(canvas.queryByRole('textbox', { name: 'Note' })).toBeNull();
    fireEvent.keyDown(document.body, { key: 'h' });
    let dialog = within(
      await screen.findByRole('dialog', {
        name: "Hide Ryan Mercer's profile?",
      }),
    );
    fireEvent.change(dialog.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Cancelled note' },
    });
    await expect(moderationFetch).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(canvas.getByRole('button', { name: 'Hide profile' }));
    dialog = within(
      await screen.findByRole('dialog', {
        name: "Hide Ryan Mercer's profile?",
      }),
    );
    await expect(dialog.getByRole('textbox', { name: 'Note' })).toHaveValue('');
    fireEvent.change(dialog.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Visibility reviewed.' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Hide profile' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'hide_profile',
          note: 'Visibility reviewed.',
        }),
      ),
    );
    fireEvent.click(canvas.getByRole('tab', { name: 'Activity log' }));
    await expect(
      await canvas.findByText('Visibility reviewed.'),
    ).toBeInTheDocument();
  },
};

export const DismissConfirmation: Story = {
  beforeEach: mockModerationApi,
  play: async () => {
    await queueLoaded();
    fireEvent.keyDown(document.body, { key: 'd' });
    let dialog = within(
      await screen.findByRole('dialog', { name: 'Dismiss 2 reports?' }),
    );
    await expect(moderationFetch).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.keyDown(document.body, { key: 'd' });
    dialog = within(
      await screen.findByRole('dialog', { name: 'Dismiss 2 reports?' }),
    );
    fireEvent.change(dialog.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'No violation found.' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Dismiss 2 reports' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'dismiss',
          reportIds: ['r1', 'r2'],
          note: 'No violation found.',
        }),
      ),
    );
  },
};

export const DismissStaffReport: Story = {
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: /Tomás Ruiz/ }));
    fireEvent.click(
      await canvas.findByRole('button', { name: /^Dismiss(?!\s\d)/ }),
    );
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Dismiss report?' }),
    );
    await expect(moderationFetch).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Dismiss report' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'dismiss',
          userId: 'tomas',
          reportIds: ['r3'],
        }),
      ),
    );
    await expect(moderationFetch.mock.lastCall?.[0].note).toBeUndefined();
  },
};

export const DismissMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: /Ryan Mercer/ }));
    const dismiss = await canvas.findByRole('button', { name: 'Dismiss 2' });
    await expect(dismiss.querySelector('svg')).toBeNull();
    fireEvent.click(dismiss);
    let dialog = within(
      await screen.findByRole('dialog', { name: 'Dismiss 2 reports?' }),
    );
    await expect(moderationFetch).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    fireEvent.click(canvas.getByRole('button', { name: 'Dismiss 2' }));
    dialog = within(
      await screen.findByRole('dialog', { name: 'Dismiss 2 reports?' }),
    );
    fireEvent.change(dialog.getByRole('textbox', { name: 'Note' }), {
      target: { value: 'Reviewed both reports.' },
    });
    fireEvent.click(dialog.getByRole('button', { name: 'Dismiss 2 reports' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'dismiss',
          note: 'Reviewed both reports.',
        }),
      ),
    );
  },
};

export const DismissSwipe: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByRole('button', { name: /Ryan Mercer/ });
    fireEvent.click(canvas.getByLabelText('Dismiss reports on Ryan Mercer'));
    const dialog = within(
      await screen.findByRole('dialog', { name: 'Dismiss 2 reports?' }),
    );
    await expect(moderationFetch).not.toHaveBeenCalled();
    fireEvent.click(dialog.getByRole('button', { name: 'Dismiss 2 reports' }));
    await waitFor(() => expect(moderationFetch).toHaveBeenCalledTimes(1));
    await expect(moderationFetch.mock.lastCall?.[0].note).toBeUndefined();
  },
};

export const WarnCancelled: Story = {
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    fireEvent.keyDown(document.body, { key: 'w' });
    const dialog = within(await screen.findByRole('dialog'));
    fireEvent.click(dialog.getByRole('button', { name: 'Custom message' }));
    fireEvent.change(
      await dialog.findByRole('textbox', { name: 'Custom message' }),
      {
        target: { value: 'Draft that is never sent' },
      },
    );
    fireEvent.click(dialog.getByRole('button', { name: 'Cancel' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await expect(moderationFetch).not.toHaveBeenCalled();
    await expect(
      canvas.getByRole('button', { name: /^Warn/ }),
    ).toBeInTheDocument();
  },
};

export const WarnMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  beforeEach: mockModerationApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: /Ryan Mercer/ }));
    fireEvent.click(await canvas.findByRole('button', { name: /Take action/ }));
    const sheet = within(await screen.findByRole('dialog'));
    fireEvent.click(sheet.getByRole('button', { name: /^Warn/ }));
    await expect(moderationFetch).not.toHaveBeenCalled();
    const warning = within(
      await screen.findByRole('dialog', { name: /^Warn Ryan/ }),
    );
    await expect(
      warning.getByRole('button', { name: 'Send warning' }),
    ).toBeDisabled();
    await expect(
      warning
        .getByRole('button', { name: 'Send warning' })
        .querySelector('svg'),
    ).toBeNull();
    fireEvent.click(warning.getByRole('button', { name: 'Harassment' }));
    await waitFor(() => expect(warning.queryByRole('textbox')).toBeNull());
    fireEvent.click(
      await warning.findByRole('button', { name: 'Edit as custom message' }),
    );
    fireEvent.change(
      await warning.findByRole('textbox', { name: 'Custom message' }),
      {
        target: { value: 'Stop contacting members who said no.' },
      },
    );
    fireEvent.click(warning.getByRole('button', { name: 'Send warning' }));
    await waitFor(() =>
      expect(moderationFetch).toHaveBeenCalledWith(
        expect.objectContaining({
          action: 'warn',
          note: 'Stop contacting members who said no.',
        }),
      ),
    );
  },
};

export const ActionStrip: Story = {
  play: async ({ canvasElement }) => {
    await queueLoaded();
    const canvas = within(canvasElement);
    const strip = within(
      canvas.getByRole('toolbar', { name: 'Moderation actions' }),
    );
    await expect(
      strip.getAllByRole('button').map((button) => button.ariaLabel),
    ).toEqual(['Warn', 'Hide profile', 'Suspend', 'Ban']);
    await expect(canvas.getByText('2 pending reports')).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: /^Dismiss 2/ }),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: /^Dismiss 2/ }).querySelector('svg'),
    ).toBeNull();
    fireEvent.click(canvas.getByRole('tab', { name: /^Resolved/ }));
    await waitFor(() =>
      expect(canvas.queryByText(/pending reports?$/)).not.toBeInTheDocument(),
    );
    await expect(
      canvas.queryByRole('button', { name: /^Dismiss/ }),
    ).not.toBeInTheDocument();
  },
};
