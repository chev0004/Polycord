import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { TagsPanel } from './TagsPanel';
import 'src/app/globals.css';

const snapshotId = '00000000-0000-4000-8000-000000000000';

const respond = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status });

const stubFetch = (errors: unknown[]) => {
  window.fetch = Object.assign(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url.endsWith('/export'))
      return respond(200, {
        snapshotId,
        tags: [{ tag: 'VALO', profiles: 3, related: [] }],
      });
    return respond(errors.length ? 422 : 200, { errors });
  }, window.fetch);
};

const result = JSON.stringify({
  snapshotId,
  groups: [
    {
      kind: 'default',
      id: 'quilting',
      category: 'creative',
      labelEn: 'Quilting',
      labelJa: 'キルト',
      readingJa: 'きると',
      tags: ['VALO'],
    },
  ],
});

const reviewResult = JSON.stringify({
  snapshotId,
  categories: [{ id: 'wellness', labelEn: 'Wellness', labelJa: 'ウェルネス' }],
  groups: [
    {
      kind: 'default',
      id: 'yoga',
      category: 'wellness',
      labelEn: 'Yoga',
      labelJa: 'ヨガ',
      readingJa: 'よが',
      tags: ['yoga', 'ヨガ'],
    },
    { kind: 'alias', default: 'valorant', tags: ['VALO', 'ヴァロ'] },
    { kind: 'merge', into: '留学', tags: ['留学', 'study abroad'] },
    { kind: 'keep', tags: ['Night owls'] },
  ],
});

const review = async (canvasElement: HTMLElement) => {
  stubFetch([]);
  const canvas = within(canvasElement);
  await userEvent.click(canvas.getByLabelText('Organized result'));
  await userEvent.paste(reviewResult);
  await userEvent.click(canvas.getByRole('button', { name: 'Check result' }));
  await expect(
    await canvas.findByRole('heading', { name: 'Yoga' }),
  ).toBeVisible();
  await userEvent.click(canvas.getByRole('button', { name: /VALORANT/ }));
  await expect(canvas.getByText('ヴァロ')).toBeVisible();
  await userEvent.click(canvas.getByRole('button', { name: /留学/ }));
  await expect(canvas.getByText('study abroad')).toBeVisible();
  await userEvent.click(canvas.getByRole('button', { name: /Unchanged/ }));
  await expect(canvas.getByText('Night owls')).toBeVisible();
};

const meta: Meta<typeof TagsPanel> = {
  title: 'Features/Admin/TagsPanel',
  component: TagsPanel,
  parameters: { layout: 'padded' },
};

export default meta;
type Story = StoryObj<typeof TagsPanel>;

export const Default: Story = {
  play: async ({ canvasElement }) => {
    stubFetch([{ code: 'missing', tag: 'Chess' }]);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Export tags' }));
    await expect(await canvas.findByText('1 tag exported')).toBeVisible();
    await userEvent.click(canvas.getByLabelText('Organized result'));
    await userEvent.paste(result);
    await userEvent.click(canvas.getByRole('button', { name: 'Check result' }));
    await expect(await canvas.findByRole('alert')).toHaveTextContent(
      'Missing from the result: Chess',
    );
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeDisabled();
  },
};

export const Saves: Story = {
  play: async ({ canvasElement }) => {
    stubFetch([]);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByLabelText('Organized result'));
    await userEvent.paste(result);
    await userEvent.click(canvas.getByRole('button', { name: 'Check result' }));
    await expect(
      await canvas.findByText(/1 new default tag, 0 aliases, 0 merges/),
    ).toBeVisible();
    await userEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(canvas.getByText(/Saved\./)).toBeVisible());
  },
};

export const Review: Story = {
  play: async ({ canvasElement }) => review(canvasElement),
};

export const ReviewMobile: Story = {
  args: { mobile: true },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => review(canvasElement),
};

export const EmptyResult: Story = {
  play: async ({ canvasElement }) => {
    stubFetch([]);
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByLabelText('Organized result'));
    await userEvent.paste(JSON.stringify({ snapshotId, groups: [] }));
    await userEvent.click(canvas.getByRole('button', { name: 'Check result' }));
    await expect(await canvas.findByText(/0 new default tags/)).toBeVisible();
    await expect(canvas.getByRole('button', { name: 'Save' })).toBeEnabled();
  },
};

export const NeedsReauth: Story = {
  play: async ({ canvasElement }) => {
    window.fetch = Object.assign(
      async () => respond(401, { error: 'Reauthenticate' }),
      window.fetch,
    );
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Export tags' }));
    await expect(await canvas.findByRole('link')).toHaveAttribute(
      'href',
      expect.stringContaining('/api/auth/discord'),
    );
  },
};
