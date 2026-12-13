import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { ClampedText } from './ClampedText';

const meta: Meta<typeof ClampedText> = {
  title: 'Components/ClampedText',
  component: ClampedText,
  decorators: [
    (Story) => (
      <div className="flex w-96 flex-col p-10 text-foreground">
        <Story />
      </div>
    ),
  ],
  args: {
    moreLabel: 'Read more',
    lessLabel: 'Read less',
    className: 'whitespace-pre-wrap break-words text-sm leading-normal',
  },
};

export default meta;
type Story = StoryObj<typeof ClampedText>;

export const Short: Story = {
  args: { children: 'Looking for a patient English partner.\nThanks!' },
  play: async ({ canvasElement }) => {
    await expect(
      within(canvasElement).queryByRole('button'),
    ).not.toBeInTheDocument();
  },
};

export const ManyLines: Story = {
  args: { children: 'a\n'.repeat(250).trim() },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const text = canvasElement.querySelector('p') as HTMLElement;
    const clampedHeight = text.getBoundingClientRect().height;
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Read more' })).toBeVisible(),
    );
    await expect(clampedHeight).toBeLessThan(200);
    await userEvent.click(canvas.getByRole('button', { name: 'Read more' }));
    await waitFor(() =>
      expect(text.getBoundingClientRect().height).toBeGreaterThan(
        clampedHeight * 10,
      ),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Read less' }));
    await waitFor(() =>
      expect(text.getBoundingClientRect().height).toBe(clampedHeight),
    );
  },
};

export const JapaneseBio: Story = {
  args: {
    moreLabel: 'もっと見る',
    lessLabel: '閉じる',
    lang: 'ja',
    children:
      '我的 中文 真的 真的 不好；- ;\nはじめまして、Ronです。中国語を勉強中で、日本語と英語なら話せます。原神とVALORANTが好きで、毎晩ゆるく通話しています。イラストも描くので、猫の絵を描いている人と話したいです。\n気軽に声をかけてください。\n週末は長めに通話できます。\nよろしくお願いします。\nお互いの言語を教え合いましょう。\n間違いを直してもらえると嬉しいです。\n',
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'もっと見る' })).toBeVisible(),
    );
    await userEvent.click(canvas.getByRole('button', { name: 'もっと見る' }));
    await expect(canvas.getByRole('button', { name: '閉じる' })).toBeVisible();
  },
};
