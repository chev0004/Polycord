import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { useState } from 'react';
import { DEFAULT_LAYOUT, type DiscoveryLayout } from './discoveryLayout';
import { LayoutMenu, LayoutSheet } from './LayoutMenu';
import 'src/app/globals.css';

const meta: Meta<typeof LayoutMenu> = {
  title: 'Discovery/LayoutMenu',
  component: LayoutMenu,
  decorators: [
    (Story) => (
      <div className="flex max-w-3xl justify-end bg-background-main p-6">
        <Story />
      </div>
    ),
  ],
};

export default meta;
type Story = StoryObj<typeof LayoutMenu>;

const Controlled = ({ mobile = false }: { mobile?: boolean }) => {
  const [value, setValue] = useState<DiscoveryLayout>(DEFAULT_LAYOUT);
  const Control = mobile ? LayoutSheet : LayoutMenu;

  return <Control value={value} onChange={setValue} />;
};

const openPicker = async (canvas: ReturnType<typeof within>, doc: Document) => {
  await userEvent.click(canvas.getByRole('button', { name: 'Card layout' }));

  return within(
    await waitFor(() => {
      const content = doc.querySelector<HTMLElement>(
        '.PopoverContent, [role="dialog"]',
      );
      if (!content) throw new Error('Layout picker did not open');
      return content;
    }),
  );
};

const choose = async (canvasElement: HTMLElement, from: string, to: string) => {
  const canvas = within(canvasElement);
  const doc = canvasElement.ownerDocument;

  let picker = await openPicker(canvas, doc);
  await expect(picker.getByRole('button', { name: from })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
  await expect(picker.getByRole('button', { name: to })).toHaveAttribute(
    'aria-pressed',
    'false',
  );

  await userEvent.click(picker.getByRole('button', { name: to }));
  await waitFor(() =>
    expect(
      doc.querySelector('.PopoverContent, [role="dialog"]'),
    ).not.toBeInTheDocument(),
  );

  picker = await openPicker(canvas, doc);
  await expect(picker.getByRole('button', { name: to })).toHaveAttribute(
    'aria-pressed',
    'true',
  );
};

export const Default: Story = {
  render: () => <Controlled />,
  play: ({ canvasElement }) => choose(canvasElement, 'Packed', 'Aligned tops'),
};

export const Mobile: Story = {
  render: () => <Controlled mobile />,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: ({ canvasElement }) => choose(canvasElement, 'Packed', 'Aligned tops'),
};
