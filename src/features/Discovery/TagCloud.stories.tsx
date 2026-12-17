import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, waitFor, within } from '@storybook/test';
import { useState } from 'react';
import { type DiscoveryTagCount, MAX_SELECTED_TAGS } from './discoveryTags';
import { type AppliedFilter, TagCloud } from './TagCloud';
import 'src/app/globals.css';

const sampleTags: DiscoveryTagCount[] = [
  { tag: 'Gaming', count: 4 },
  { tag: 'Anime', count: 3 },
  { tag: 'Coding', count: 2 },
  { tag: 'Music', count: 2 },
  { tag: 'Travel', count: 2 },
  { tag: 'Art', count: 1 },
  { tag: 'Movies', count: 1 },
  { tag: 'Cooking', count: 1 },
  { tag: 'Books', count: 1 },
  { tag: 'Fitness', count: 1 },
  { tag: 'Photography', count: 1 },
];

const meta: Meta<typeof TagCloud> = {
  title: 'Discovery/TagCloud',
  component: TagCloud,
  decorators: [
    (Story) => (
      <div className="max-w-3xl bg-background-main p-6">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof TagCloud>;

const ControlledTagCloud = ({
  applied,
  initial = [],
  collapsible,
  onMatchChange,
}: {
  applied?: AppliedFilter[];
  initial?: string[];
  collapsible?: boolean;
  onMatchChange?: (matchAll: boolean) => void;
}) => {
  const [selected, setSelected] = useState(initial);
  const [matchAll, setMatchAll] = useState(false);

  const toggle = (tag: string) =>
    setSelected((previous) =>
      previous.includes(tag)
        ? previous.filter((value) => value !== tag)
        : [...previous, tag],
    );

  return (
    <TagCloud
      tags={sampleTags}
      selected={selected}
      onToggle={toggle}
      onClear={() => setSelected([])}
      onApply={setSelected}
      matchAll={matchAll}
      onMatchChange={(next) => {
        setMatchAll(next);
        onMatchChange?.(next);
      }}
      applied={applied}
      collapsible={collapsible}
    />
  );
};

export const Default: Story = {
  render: () => <ControlledTagCloud />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    expect(canvas.queryByText(/selected/)).not.toBeInTheDocument();

    const gaming = canvas.getByRole('button', { name: 'Gaming (4)' });
    await expect(gaming).toHaveAttribute('aria-pressed', 'false');

    await userEvent.click(gaming);
    await expect(gaming).toHaveAttribute('aria-pressed', 'true');

    await userEvent.click(canvas.getByRole('button', { name: 'Anime (3)' }));
    await expect(canvas.getByText('2 selected')).toBeInTheDocument();
    expect(
      canvas.queryByRole('button', { name: /selected/ }),
    ).not.toBeInTheDocument();

    await userEvent.click(canvas.getByRole('button', { name: 'Clear' }));

    await expect(gaming).toHaveAttribute('aria-pressed', 'false');
    expect(canvas.queryByText(/selected/)).not.toBeInTheDocument();
  },
};

export const MobileAtLimit: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => (
    <ControlledTagCloud
      collapsible
      initial={sampleTags.slice(0, MAX_SELECTED_TAGS).map(({ tag }) => tag)}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('8 selected')).toBeInTheDocument();
    await expect(canvas.getByRole('button', { name: 'Clear' })).toBeVisible();
  },
};

export const MatchToggle: Story = {
  args: { onMatchChange: fn() },
  render: ({ onMatchChange }) => (
    <ControlledTagCloud onMatchChange={onMatchChange} />
  ),
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    const group = within(canvas.getByRole('group', { name: 'Tag matching' }));
    await expect(group.getByRole('button', { name: 'Any' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    const all = group.getByRole('button', { name: 'All' });
    await userEvent.dblClick(all);
    await expect(all).toHaveAttribute('aria-pressed', 'true');
    await expect(args.onMatchChange).toHaveBeenCalledTimes(1);
  },
};

const appliedFilters = [
  'Japanese',
  'English',
  'French',
  'Korean',
  'Portuguese',
  'Mandarin Chinese',
  'United States',
  'United Kingdom',
  'Spain',
  'Australia',
].map((label) => ({ key: label, label, onRemove: () => {} }));

export const MobileMoreButton: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  render: () => (
    <ControlledTagCloud
      collapsible
      applied={appliedFilters}
      initial={sampleTags.slice(0, 2).map(({ tag }) => tag)}
    />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const more = await canvas.findByRole('button', { name: /more$/ });
    const cloud = more.parentElement as HTMLElement;

    await expect(more).toHaveAttribute('aria-expanded', 'false');
    const visibleFilters = canvas.getAllByRole('button', { name: /^Remove / });
    expect(visibleFilters.length).toBeLessThan(appliedFilters.length);
    expect(
      Math.round(
        cloud.getBoundingClientRect().right -
          more.getBoundingClientRect().right,
      ),
    ).toBeLessThanOrEqual(4);

    more.focus();
    await userEvent.keyboard('{Enter}');
    await expect(more).toHaveAttribute('aria-expanded', 'true');
    const expandedFilters = canvas.getAllByRole('button', { name: /^Remove / });
    expect(expandedFilters).toHaveLength(appliedFilters.length);
    await expect(expandedFilters[visibleFilters.length]).toHaveFocus();
  },
};

export const BrowsePillEndsLastRow: Story = {
  render: () => <ControlledTagCloud />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const pill = (await canvas.findByRole('button', { name: /browse all/i }))
      .parentElement as HTMLElement;
    const wrapper = canvasElement.firstElementChild as HTMLElement;

    for (let width = 320; width <= 760; width += 23) {
      wrapper.style.width = `${width}px`;
      await new Promise((resolve) => setTimeout(resolve, 50));
      const chips = pill.parentElement?.querySelectorAll(':scope > button');
      const last = chips?.[chips.length - 1] as HTMLElement;
      await expect(pill.offsetTop).toBe(last.offsetTop);
    }
  },
};

export const SelectedTagStaysVisible: Story = {
  render: () => <ControlledTagCloud initial={['Photography']} />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const browse = await canvas.findByRole('button', { name: /browse all/i });
    const wrapper = canvasElement.firstElementChild as HTMLElement;
    wrapper.style.width = '620px';

    await waitFor(async () => {
      const selected = canvas.getByRole('button', { name: 'Photography (1)' });
      await expect(selected).toHaveAttribute('aria-pressed', 'true');
      await expect(browse.parentElement?.offsetTop).toBe(selected.offsetTop);
    });
    await userEvent.click(
      canvas.getByRole('button', { name: 'Photography (1)' }),
    );
    await expect(canvas.queryByText('1 selected')).not.toBeInTheDocument();
  },
};
