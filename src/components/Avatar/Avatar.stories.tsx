import type { Meta, StoryObj } from '@storybook/react';
import { expect, waitFor, within } from '@storybook/test';
import { Avatar } from './Avatar';

const meta: Meta<typeof Avatar> = {
  title: 'Components/Avatar',
  component: Avatar,
  decorators: [
    (Story) => (
      <div className="p-10">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof Avatar>;

export const Fallback: Story = {
  args: {
    size: 'md',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('?')).toBeInTheDocument();
  },
};

export const WithImage: Story = {
  args: {
    avatarUrl: '/icon-192.png',
    size: 'md',
    alt: 'Discord avatar',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByAltText('Discord avatar')).toHaveAttribute(
      'src',
      expect.stringContaining('/icon-192.png'),
    );
  },
};

export const Repair: Story = {
  args: {
    profileId: 'd13f3aef-dda1-49aa-aa0e-892ba70bed37',
    avatarUrl: '/missing-avatar.png',
    size: 'lg',
    alt: 'Discord avatar',
  },
  beforeEach: () => {
    const original = globalThis.fetch;
    let pending = true;
    globalThis.fetch = Object.assign(
      async (...args: Parameters<typeof fetch>) => {
        if (args[0] !== '/api/profile/avatar') return original(...args);
        if (pending) {
          pending = false;
          return new Response(null, { status: 202 });
        }
        return Response.json({ avatarUrl: '/icon-192.png' });
      },
      { preconnect: original.preconnect },
    );
    return () => {
      globalThis.fetch = original;
    };
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await canvas.findByText('?');
    await waitFor(
      () => {
        const image = canvas.getByAltText<HTMLImageElement>('Discord avatar');
        expect(new URL(image.src).pathname).toBe('/icon-192.png');
        expect(image.naturalWidth).toBeGreaterThan(0);
      },
      { timeout: 5000 },
    );
  },
};

export const Sizes: Story = {
  render: () => (
    <div className="flex items-end gap-4">
      <Avatar size="sm" />
      <Avatar size="md" />
      <Avatar size="lg" />
    </div>
  ),
};
