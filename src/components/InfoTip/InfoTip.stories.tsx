import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, within } from '@storybook/test';
import { InfoTip } from './InfoTip';

const text = 'Guests who are not signed in can copy your Discord username.';

const meta: Meta<typeof InfoTip> = {
  title: 'Components/InfoTip',
  component: InfoTip,
  decorators: [
    (Story) => (
      <div className="p-20 text-foreground">
        Allow guest copies
        <Story />
      </div>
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

export const Tapped: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: text }),
    );
    await expect(await body.findByRole('dialog')).toHaveTextContent(text);
  },
};
