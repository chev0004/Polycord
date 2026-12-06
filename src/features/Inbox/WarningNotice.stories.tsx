import type { Meta, StoryObj } from '@storybook/react';
import {
  expect,
  fireEvent,
  fn,
  screen,
  userEvent,
  waitFor,
} from '@storybook/test';
import { WarningNotice } from './WarningNotice';

const meta = {
  title: 'Inbox/WarningNotice',
  component: WarningNotice,
  parameters: {
    layout: 'fullscreen',
    viewport: { defaultViewport: 'mobile1' },
  },
  args: {
    open: true,
    category: 'harassment',
    message:
      'Please stop insulting, harassing, or repeatedly contacting members who do not want contact. Respect their boundaries.',
    acknowledged: false,
    onAcknowledge: fn(),
    onClose: fn(),
  },
} satisfies Meta<typeof WarningNotice>;

export default meta;
type Story = StoryObj<typeof meta>;

const fillsViewport = (panel: HTMLElement) => {
  const rect = panel.getBoundingClientRect();
  if (window.innerWidth < 768) {
    expect(rect.width).toBe(window.innerWidth);
    expect(rect.height).toBe(window.innerHeight);
  } else {
    expect(rect.width).toBeLessThanOrEqual(540);
  }
  expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
    window.innerWidth,
  );
};

export const BeforeAcknowledgement: Story = {
  play: async ({ args }) => {
    const dialog = await screen.findByRole('alertdialog');
    const checkbox = screen.getByRole('checkbox', {
      name: "I've read and understood this warning",
    });
    const proceed = screen.getByRole('button', { name: 'Continue' });
    fillsViewport(dialog.firstElementChild as HTMLElement);

    await expect(screen.getByText('Note from moderation')).toBeInTheDocument();
    await expect(
      screen.getByRole('heading', { name: 'Harassment offense warning' }),
    ).toBeInTheDocument();
    await expect(
      screen.getByText(/^Please stop insulting, harassing/),
    ).toBeInTheDocument();
    await expect(
      screen.getByRole('link', { name: 'Community Guidelines' }),
    ).toHaveAttribute('href', '/en/legal/guidelines');
    await expect(
      screen.getByText(
        'This is only a warning. No other action has been taken. If this continues, your profile may be hidden and your account suspended or banned.',
      ),
    ).toBeInTheDocument();

    await expect(checkbox).not.toHaveFocus();
    await expect(dialog.contains(document.activeElement)).toBe(true);
    await expect(document.body).toHaveAttribute('data-scroll-locked');
    await expect(screen.queryByRole('button', { name: /close/i })).toBeNull();
    await expect(proceed).toBeDisabled();

    await userEvent.keyboard('{Escape}');
    await fireEvent.pointerDown(dialog);
    await expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    await expect(args.onClose).not.toHaveBeenCalled();

    for (let index = 0; index < 4; index += 1) await userEvent.tab();
    await expect(dialog.contains(document.activeElement)).toBe(true);

    await userEvent.click(checkbox);
    await expect(proceed).toBeEnabled();
    await userEvent.click(proceed);
    await waitFor(() => expect(args.onAcknowledge).toHaveBeenCalledOnce());
  },
};

export const AfterAcknowledgement: Story = {
  args: { acknowledged: true },
  play: async ({ args }) => {
    const dialog = await screen.findByRole('alertdialog');
    fillsViewport(dialog.firstElementChild as HTMLElement);

    await expect(screen.queryByRole('checkbox')).toBeNull();
    const note = screen.getByText(/^This is only a warning\. No other action/);
    await expect(note.className).not.toContain('pl-[34px]');

    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(args.onClose).toHaveBeenCalledOnce());
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(args.onClose).toHaveBeenCalledTimes(2));
  },
};

export const Impersonation: Story = {
  args: {
    category: 'impersonation',
    message:
      'Please remove misleading identity claims or content that impersonates someone else. Present yourself honestly.',
  },
  play: async () => {
    await expect(
      await screen.findByRole('heading', {
        name: 'Impersonation offense warning',
      }),
    ).toBeInTheDocument();
    await expect(
      screen.getByText(/^Please remove misleading identity claims/),
    ).toBeInTheDocument();
    await expect(
      screen.getByRole('button', { name: 'Continue' }),
    ).toBeDisabled();
  },
};

export const Offtopic: Story = {
  args: { category: 'offtopic', message: undefined },
  play: async () => {
    await expect(
      await screen.findByRole('heading', {
        name: 'Off-topic use offense warning',
      }),
    ).toBeInTheDocument();
    const body = screen.getByText(
      /^We reviewed a report and found that you're using Polycord for dating/,
    );
    await expect(body.textContent).toContain(
      'Guidelines and gets in the way of people looking for language partners.\n\nUpdate your profile to focus on language exchange.',
    );
    await expect(
      screen.getByRole('link', { name: 'Community Guidelines' }),
    ).toHaveAttribute('href', '/en/legal/guidelines');
  },
};

export const ReportAbuse: Story = {
  args: { category: 'reportAbuse', message: undefined },
  play: async () => {
    await expect(
      await screen.findByRole('heading', {
        name: 'Report abuse offense warning',
      }),
    ).toBeInTheDocument();
    const body = screen.getByText(/^We found that your account sent/);
    await expect(body.textContent).toContain(
      'slow down our review of real problems.\n\nOnly report profiles',
    );
    await expect(
      screen.getByRole('link', { name: 'Community Guidelines' }),
    ).toHaveAttribute('href', '/en/legal/guidelines');
  },
};

export const BumpAbuse: Story = {
  args: { category: 'bumpAbuse', message: undefined },
  play: async () => {
    await expect(
      await screen.findByRole('heading', {
        name: 'Bump abuse offense warning',
      }),
    ).toBeInTheDocument();
    await expect(
      screen.getByText(/^We found an unusually large number of bump attempts/)
        .textContent,
    ).toContain('a fair chance in Discovery.\n\nBump only after');
    await expect(screen.queryByRole('link')).toBeNull();
  },
};

export const ScrapingJapanese: Story = {
  args: { category: 'scraping', message: undefined },
  globals: { locale: 'ja' },
  play: async () => {
    await expect(
      await screen.findByRole('heading', {
        name: 'ユーザー名の大量収集に関する警告',
      }),
    ).toBeInTheDocument();
    await expect(
      screen.getByText(/^運営で確認したところ、短時間に大量のユーザー名/)
        .textContent,
    ).toContain('で禁止されています。\n\nユーザー名のコピーは');
    await expect(
      screen.getByRole('link', { name: 'コミュニティガイドライン' }),
    ).toHaveAttribute('href', '/ja/legal/guidelines');
  },
};

export const CustomMessage: Story = {
  args: {
    category: undefined,
    message: 'Your profile picture breaks the rules.\nPlease change it.',
  },
  play: async () => {
    await expect(
      await screen.findByRole('heading', { name: 'Warning' }),
    ).toBeInTheDocument();
    await expect(
      screen.getByText(/^Your profile picture breaks the rules\./),
    ).toBeInTheDocument();
  },
};

export const Preset: Story = {
  args: { message: undefined },
  play: async () => {
    await expect(
      await screen.findByRole('heading', {
        name: 'Harassment offense warning',
      }),
    ).toBeInTheDocument();
    await expect(
      screen.getByText(/^We reviewed a report and found that you insulted/),
    ).toBeInTheDocument();
    await expect(
      screen.getByText(/People come here from many countries/),
    ).toBeInTheDocument();
    await expect(
      screen.getAllByRole('link', { name: 'Community Guidelines' }),
    ).toHaveLength(1);
    await expect(
      screen.getByRole('link', { name: 'Community Guidelines' }),
    ).toHaveAttribute('href', '/en/legal/guidelines');
  },
};

export const Japanese: Story = {
  globals: { locale: 'ja' },
  args: { message: undefined },
  play: async () => {
    await expect(
      await screen.findByRole('heading', { name: '嫌がらせ行為に関する警告' }),
    ).toBeInTheDocument();
    await expect(
      screen.getByText(/^通報を受けて確認したところ、ほかのメンバーへの侮辱/),
    ).toBeInTheDocument();
    await expect(
      screen.getAllByRole('link', { name: 'コミュニティガイドライン' }),
    ).toHaveLength(1);
    await expect(
      screen.getByRole('link', { name: 'コミュニティガイドライン' }),
    ).toHaveAttribute('href', '/ja/legal/guidelines');
    await expect(
      screen.getByRole('checkbox', { name: '警告の内容を確認しました' }),
    ).toBeInTheDocument();
  },
};
