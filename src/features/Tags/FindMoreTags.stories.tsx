import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { useState } from 'react';
import { FindMoreTags } from './FindMoreTags';
import { installTagApi } from './tagApiMock';
import 'src/app/globals.css';

const Harness = () => {
  const [selected, setSelected] = useState<string[]>(['Anime']);
  const [browsing, setBrowsing] = useState(false);
  return (
    <div className="flex min-h-[560px] w-[640px] flex-col gap-3 p-6">
      <FindMoreTags
        selected={selected}
        limit={2}
        onAdd={(tag) => setSelected((previous) => [...previous, tag])}
        onChange={setSelected}
        browsing={browsing}
        onBrowsingChange={setBrowsing}
        filter=""
      />
      <output className="text-sm">{selected.join(', ')}</output>
    </div>
  );
};

const meta: Meta<typeof FindMoreTags> = {
  title: 'Tags/FindMoreTags',
  component: FindMoreTags,
  parameters: { layout: 'fullscreen' },
  beforeEach: installTagApi,
};

export default meta;
type Story = StoryObj<typeof FindMoreTags>;

export const FollowsTheSelection: Story = {
  render: () => <Harness />,
  parameters: { relatedTags: ['anime', 'valorant', 'voice-chat'] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: /^VALORANT/ })).toBeVisible(),
    );
    await expect(canvas.queryByRole('button', { name: /^Anime/ })).toBeNull();

    await userEvent.click(canvas.getByRole('button', { name: /^VALORANT/ }));
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('Anime, valorant'),
    );
    await expect(
      await canvas.findByRole('button', { name: /^Voice chat/ }),
    ).toBeDisabled();
  },
};

export const NoRelatedTags: Story = {
  render: () => <Harness />,
  parameters: { relatedTags: [] },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const message = await canvas.findByText('No relevant tags. Wow so unique.');
    await waitFor(() => expect(message).toBeVisible());

    await userEvent.click(canvas.getByRole('tab', { name: 'Popular' }));
    await waitFor(() =>
      expect(canvas.queryByText('No relevant tags. Wow so unique.')).toBeNull(),
    );
  },
};

export const PopularTab: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(await canvas.findByRole('tab', { name: 'Popular' }));
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: /^Gaming/ })).toBeVisible(),
    );
    await expect(canvas.queryByRole('button', { name: /^Anime/ })).toBeNull();
  },
};

export const BrowseAllUpdatesLive: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Browse all tags' }),
    );
    await userEvent.click(
      await canvas.findByRole('button', { name: /^Gaming/ }),
    );
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('Anime, Gaming'),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Back' }));
    await waitFor(() =>
      expect(canvas.getByRole('tab', { name: 'Related' })).toBeVisible(),
    );
  },
};
