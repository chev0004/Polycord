import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, within } from '@storybook/test';
import { InfoTip } from './InfoTip';

const text = 'Guests who are not signed in can copy your Discord username.';

const meta: Meta<typeof InfoTip> = {
  title: 'Components/InfoTip',
  component: InfoTip,
  decorators: [
    (Story) => (
      <p className="w-56 p-20 text-foreground">
        匿名でプロフィールを閲覧
        <Story />
      </p>
    ),
  ],
  args: { content: text },
};

export default meta;
type Story = StoryObj<typeof InfoTip>;

export const Closed: Story = {
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement.ownerDocument.body).queryByRole('dialog'),
    ).toBeNull();
  },
};

export const IconStaysOnLastLine: Story = {
  play: async ({ canvasElement }) => {
    const button = within(canvasElement).getByRole('button', { name: text });
    const label = canvasElement.querySelector('p')?.firstChild as Text;
    const last = document.createRange();
    last.setStart(label, label.length - 1);
    last.setEnd(label, label.length);
    await expect(
      Math.abs(
        button.getBoundingClientRect().top - last.getBoundingClientRect().top,
      ),
    ).toBeLessThan(8);
  },
};

export const Tapped: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: text }),
    );
    await expect(await body.findByRole('dialog')).toHaveTextContent(text);
  },
};
