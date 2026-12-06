import type { Meta, StoryObj } from '@storybook/react';
import { expect, fn, userEvent, within } from '@storybook/test';
import { ReportDialog } from './ReportDialog';
import 'src/app/globals.css';

const meta: Meta<typeof ReportDialog> = {
  title: 'Discovery/ReportDialog',
  component: ReportDialog,
  args: {
    open: true,
    onOpenChange: fn(),
    profileName: 'User 1',
    onSubmit: fn(),
  },
};

export default meta;
type Story = StoryObj<typeof ReportDialog>;

export const Default: Story = {};

export const ReasonSelected: Story = {
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      await body.findByText('Harassment or hateful conduct'),
    );
    await userEvent.type(
      await body.findByPlaceholderText(
        'Add any context that will help us review this report.',
      ),
      'They keep sending unsolicited promotional links.',
    );
  },
};

export const AlsoBlockSubmitted: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      await body.findByRole('radio', { name: 'Spam or scam' }),
    );
    const block = body.getByRole('checkbox', {
      name: /Also block this user/,
    });
    await expect(block).not.toBeChecked();
    await userEvent.click(block);
    await userEvent.click(body.getByRole('button', { name: 'Submit report' }));
    await expect(args.onSubmit).toHaveBeenCalledWith('spam', '', true);
  },
};

export const ReportOnlySubmitted: Story = {
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      await body.findByRole('radio', { name: 'Harassment or hateful conduct' }),
    );
    await userEvent.click(body.getByRole('button', { name: 'Submit report' }));
    await expect(args.onSubmit).toHaveBeenCalledWith('harassment', '', false);
  },
};

export const Mobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ args, canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);

    await expect(await body.findByRole('dialog')).toHaveClass('SheetContent');
    await userEvent.click(
      body.getByRole('radio', { name: 'Impersonation or fake profile' }),
    );
    await userEvent.click(
      body.getByRole('checkbox', { name: /Also block this user/ }),
    );
    await userEvent.click(body.getByRole('button', { name: 'Submit report' }));
    await expect(args.onSubmit).toHaveBeenCalledWith('impersonation', '', true);
  },
};

export const OpensWithTransition: Story = {
  play: async ({ canvasElement }) => {
    const doc = canvasElement.ownerDocument;
    const dialog = await within(doc.body).findByRole('dialog');
    const overlay = doc.querySelector('.DialogOverlay') as HTMLElement;
    await expect(getComputedStyle(overlay).animationName).toBe('sheetFadeIn');
    await expect(getComputedStyle(dialog).animationName).toBe('popIn');
    const box = dialog.getBoundingClientRect();
    const view = doc.defaultView as Window;
    await expect(
      Math.abs(box.left + box.width / 2 - view.innerWidth / 2),
    ).toBeLessThan(2);
    await expect(
      Math.abs(box.top + box.height / 2 - view.innerHeight / 2),
    ).toBeLessThan(2);
  },
};

const submitDisruptiveReport: Story['play'] = async ({
  args,
  canvasElement,
}) => {
  const body = within(canvasElement.ownerDocument.body);

  await userEvent.click(
    await body.findByRole('radio', {
      name: 'Disruptive or troll profile content',
    }),
  );
  await userEvent.click(body.getByRole('button', { name: 'Submit report' }));
  await expect(args.onSubmit).toHaveBeenCalledWith(
    'disruptive_profile',
    '',
    false,
  );
};

export const DisruptiveProfileContent: Story = {
  play: submitDisruptiveReport,
};

export const MobileDisruptiveProfileContent: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: submitDisruptiveReport,
};

const submitOfftopicReport: Story['play'] = async ({ args, canvasElement }) => {
  const body = within(canvasElement.ownerDocument.body);

  await userEvent.click(
    await body.findByRole('radio', {
      name: 'Dating or unrelated to language learning',
    }),
  );
  await userEvent.type(
    body.getByRole('textbox', { name: 'Additional details (optional)' }),
    'Asks for dates in every message.',
  );
  await userEvent.click(body.getByRole('button', { name: 'Submit report' }));
  await expect(args.onSubmit).toHaveBeenCalledWith(
    'offtopic',
    'Asks for dates in every message.',
    false,
  );
};

export const OfftopicReport: Story = {
  play: submitOfftopicReport,
};

export const MobileOfftopicReport: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: submitOfftopicReport,
};
