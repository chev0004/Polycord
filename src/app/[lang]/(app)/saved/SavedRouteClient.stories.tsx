import { getRouter } from '@storybook/nextjs/navigation.mock';
import type { Meta, StoryObj } from '@storybook/react';
import {
  expect,
  fireEvent,
  screen,
  userEvent,
  waitFor,
  within,
} from '@storybook/test';
import { useTranslations } from 'next-intl';
import { useLayoutEffect, useState } from 'react';
import { MOCK_USER_AVATAR_URL } from '@/constants/mock-data';
import { createSampleProfiles } from '@/features/Discovery/profileFixtures';
import { AppShell } from '@/features/Navigation/AppShell';
import { RouteProgressProvider } from '@/features/Navigation/RouteProgress';
import { SavedRouteClient } from './SavedRouteClient';

const RetryExample = () => {
  const [failed, setFailed] = useState(true);
  const t = useTranslations('DiscoveryStories');

  useLayoutEffect(() => {
    getRouter().refresh.mockImplementation(() => setFailed(false));
    return () => {
      getRouter().refresh.mockReset();
    };
  }, []);

  return (
    <RouteProgressProvider>
      <SavedRouteClient
        locale="en"
        profiles={failed ? [] : createSampleProfiles(t).slice(0, 1)}
        loadError={failed}
      />
    </RouteProgressProvider>
  );
};

const SavedExample = () => {
  const t = useTranslations('DiscoveryStories');

  return (
    <RouteProgressProvider>
      <SavedRouteClient locale="en" profiles={createSampleProfiles(t)} />
    </RouteProgressProvider>
  );
};

const meta: Meta<typeof SavedRouteClient> = {
  title: 'Routes/Saved',
  component: SavedRouteClient,
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true, navigation: { pathname: '/en/saved' } },
  },
};

export default meta;
type Story = StoryObj<typeof SavedRouteClient>;

export const RetrySuccess: Story = {
  render: () => <RetryExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    expect(canvas.getByRole('alert')).toBeInTheDocument();
    fireEvent.click(canvas.getByRole('button', { name: 'Try again' }));
    await waitFor(() =>
      expect(canvas.queryByRole('alert')).not.toBeInTheDocument(),
    );
    expect(canvas.getAllByText('Yuki').length).toBeGreaterThan(0);
    expect(getRouter().refresh).toHaveBeenCalledTimes(1);
  },
};

export const SearchFilterAndSort: Story = {
  render: () => <SavedExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const doc = canvasElement.ownerDocument;
    const search = canvas.getByRole('textbox', { name: 'Search profiles' });
    const openPopover = async (name: string) => {
      await userEvent.click(canvas.getByRole('button', { name }));
      return within(
        await waitFor(() => {
          const content = doc.querySelector<HTMLElement>(
            '.dropdown-menu-animated, .PopoverContent',
          );
          if (!content) throw new Error(`${name} popover did not open`);
          return content;
        }),
      );
    };
    const precedes = (before: string, after: string) =>
      Boolean(
        canvas
          .getAllByText(before)[0]
          .compareDocumentPosition(canvas.getAllByText(after)[0]) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      );

    await expect(canvas.getByText('9 partners')).toBeInTheDocument();
    expect(canvas.queryByText('Popular tags')).toBeNull();

    await userEvent.type(search, 'IELTS');
    await waitFor(() =>
      expect(canvas.getByText('1 partner')).toBeInTheDocument(),
    );
    expect(canvas.getAllByText('Yuki').length).toBeGreaterThan(0);
    await userEvent.clear(search);

    const language = await openPopover('Native language');
    await userEvent.click(
      await language.findByRole('button', { name: 'Japanese' }),
    );
    await userEvent.click(language.getByRole('button', { name: 'Apply' }));
    await waitFor(() =>
      expect(canvas.getByText('2 partners')).toBeInTheDocument(),
    );

    expect(precedes('Yuki', 'Haruto')).toBe(true);
    const sort = await openPopover('Sort');
    await userEvent.click(sort.getByRole('button', { name: 'Name (A-Z)' }));
    await waitFor(() => expect(precedes('Haruto', 'Yuki')).toBe(true));

    await userEvent.type(search, 'no such partner');
    await waitFor(() =>
      expect(
        canvas.getByText(
          'No saved profiles match. Try a different search or change your filters.',
        ),
      ).toBeInTheDocument(),
    );
    await userEvent.clear(search);
    await userEvent.click(canvas.getByRole('button', { name: 'Clear' }));
    await waitFor(() =>
      expect(canvas.getByText('9 partners')).toBeInTheDocument(),
    );
  },
};

export const BackToDiscovery: Story = {
  render: () => <SavedExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Back to Discovery' }),
    );
    await waitFor(() => expect(getRouter().push).toHaveBeenCalledWith('/en'));
  },
};

export const MobileFilters: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => <SavedExample />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await expect(canvas.getByText('9 partners')).toBeInTheDocument();
    await userEvent.click(canvas.getByRole('button', { name: 'Filters' }));
    const sheet = within(await screen.findByRole('dialog'));
    expect(sheet.queryByText('Tags')).toBeNull();
    await userEvent.click(
      sheet.getByRole('button', { name: /^Native language/ }),
    );
    await userEvent.click(
      await sheet.findByRole('button', { name: 'Japanese' }),
    );
    await userEvent.click(
      await sheet.findByRole('button', { name: 'Show 2 profiles' }),
    );
    await waitFor(() =>
      expect(canvas.getByText('2 partners')).toBeInTheDocument(),
    );
  },
};

const DockExample = () => {
  const t = useTranslations('DiscoveryStories');
  const currentProfileId = 'own-profile';

  return (
    <RouteProgressProvider>
      <AppShell
        locale="en"
        isLoggedIn
        userAvatarUrl={MOCK_USER_AVATAR_URL}
        currentProfileId={currentProfileId}
      >
        <SavedRouteClient
          locale="en"
          profiles={createSampleProfiles(t)}
          currentProfileId={currentProfileId}
        />
      </AppShell>
    </RouteProgressProvider>
  );
};

export const MobileDockBump: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  beforeEach: () => {
    const original = globalThis.fetch;
    globalThis.fetch = Object.assign(
      (...args: Parameters<typeof fetch>) =>
        String(args[0]) === '/api/profile/bump'
          ? Promise.resolve(
              Response.json({
                lastBumpedAt: new Date().toISOString(),
                nextBumpAt: new Date(Date.now() + 3 * 3600000).toISOString(),
                premium: false,
              }),
            )
          : original(...args),
      { preconnect: original.preconnect },
    );
    return () => {
      globalThis.fetch = original;
    };
  },
  render: () => <DockExample />,
  play: async () => {
    const openMenu = async () => {
      await userEvent.click(
        await screen.findByRole('button', { name: 'Your card' }),
      );
      return within(await screen.findByRole('dialog', { name: 'Your card' }));
    };

    await userEvent.click(
      (await openMenu()).getByRole('button', { name: 'Bump' }),
    );
    await expect(await screen.findByText('Profile bumped')).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await expect(
      (await openMenu()).getByRole('button', { name: /^Next bump in/ }),
    ).toBeDisabled();
  },
};
