import type { Meta, StoryObj } from '@storybook/react';
import { expect, fireEvent, userEvent, waitFor, within } from '@storybook/test';
import { useState } from 'react';
import {
  blendHex,
  DEFAULT_CUSTOM_GRADIENT,
} from '@/features/Discovery/cardTheme';
import { CardColorPicker } from './CardColorPicker';

const PickerHarness = ({
  premium,
  initialValue,
}: {
  premium?: boolean;
  initialValue: string;
}) => {
  const [value, setValue] = useState(initialValue);
  const [tease, setTease] = useState<string | null>(null);
  const [customGradient, setCustomGradient] = useState(DEFAULT_CUSTOM_GRADIENT);
  const [accentOverride, setAccentOverride] = useState<string | null>(null);
  const autoAccent = blendHex(customGradient.from, customGradient.to);

  return (
    <div className="w-[420px] rounded-3xl bg-background-dark p-6">
      <CardColorPicker
        value={value}
        onChange={setValue}
        premium={premium}
        tease={tease}
        onTease={setTease}
        customGradient={customGradient}
        accentOverride={accentOverride}
        autoAccent={autoAccent}
        onCustomGradient={setCustomGradient}
        onAccentOverride={setAccentOverride}
      />
    </div>
  );
};

const meta: Meta<typeof PickerHarness> = {
  title: 'Features/Profile/CardColorPicker',
  component: PickerHarness,
};

export default meta;
type Story = StoryObj<typeof PickerHarness>;

export const Free: Story = {
  args: { premium: false, initialValue: 'sky' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const sky = canvas.getByRole('button', { name: 'Sky banner colour' });
    const pink = canvas.getByRole('button', { name: 'Pink banner colour' });
    await expect(sky).toHaveAttribute('aria-pressed', 'true');
    await expect(
      canvas.getByRole('button', { name: 'Indigo banner theme (Supporter)' }),
    ).toBeInTheDocument();

    await userEvent.click(pink);

    await waitFor(() => expect(pink).toHaveAttribute('aria-pressed', 'true'));
    await expect(sky).toHaveAttribute('aria-pressed', 'false');
  },
};

export const FreeTease: Story = {
  args: { premium: false, initialValue: 'sky' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const indigo = canvas.getByRole('button', {
      name: 'Indigo banner theme (Supporter)',
    });
    const sky = canvas.getByRole('button', { name: 'Sky banner colour' });

    await userEvent.click(indigo);

    await waitFor(() => expect(indigo).toHaveAttribute('aria-pressed', 'true'));
    await expect(sky).toHaveAttribute('aria-pressed', 'false');
    const upsell = canvas.getByText(/theme is only available with/);
    await expect(
      within(upsell).getByRole('link', { name: 'Supporter' }),
    ).toBeInTheDocument();

    await userEvent.click(indigo);

    await waitFor(() =>
      expect(indigo).toHaveAttribute('aria-pressed', 'false'),
    );
    await expect(sky).toHaveAttribute('aria-pressed', 'true');
  },
};

export const FreeCustomPreview: Story = {
  args: { premium: false, initialValue: 'sky' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);
    const sky = canvas.getByRole('button', { name: 'Sky banner colour' });
    const custom = canvas.getByRole('button', {
      name: 'Choose gradient colours',
    });

    await userEvent.click(custom);
    await expect(
      await body.findByText('Preview only. Saving this needs Supporter.'),
    ).toBeInTheDocument();

    const hexInput = body.getByLabelText('Hex colour code');
    await userEvent.clear(hexInput);
    await userEvent.type(hexInput, '22cc88');

    await waitFor(() => expect(custom).toHaveAttribute('aria-pressed', 'true'));
    await expect(sky).toHaveAttribute('aria-pressed', 'false');
    await expect(canvas.getByText('custom gradient')).toBeInTheDocument();
    await expect(canvas.getByText('Preview only')).toBeInTheDocument();

    await userEvent.keyboard('{Escape}');
    await userEvent.click(sky);

    await waitFor(() => expect(sky).toHaveAttribute('aria-pressed', 'true'));
    await expect(custom).toHaveAttribute('aria-pressed', 'false');
  },
};

export const FreeAccentPreview: Story = {
  args: { premium: false, initialValue: 'sky' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Choose accent colour' }),
    );
    const hexInput = await body.findByLabelText('Hex colour code');
    await userEvent.clear(hexInput);
    await userEvent.type(hexInput, '00ffaa');

    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: /reset to auto/i }),
      ).toBeInTheDocument(),
    );
    await userEvent.keyboard('{Escape}');
    await userEvent.click(
      canvas.getByRole('button', { name: /reset to auto/i }),
    );
    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: /reset to auto/i }),
      ).not.toBeInTheDocument(),
    );
  },
};

export const Supporter: Story = {
  args: { premium: true, initialValue: 'indigo' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const indigo = canvas.getByRole('button', { name: 'Indigo banner theme' });
    const gold = canvas.getByRole('button', { name: 'Gold banner theme' });
    await expect(indigo).toHaveAttribute('aria-pressed', 'true');
    await expect(
      canvas.queryByRole('button', {
        name: 'Indigo banner theme (Supporter)',
      }),
    ).not.toBeInTheDocument();

    await userEvent.click(gold);

    await waitFor(() => expect(gold).toHaveAttribute('aria-pressed', 'true'));
    await expect(indigo).toHaveAttribute('aria-pressed', 'false');
    await expect(
      canvas.queryByText(/theme is only available with/),
    ).not.toBeInTheDocument();
  },
};

export const SupporterCustomGradient: Story = {
  args: { premium: true, initialValue: 'indigo' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    const custom = canvas.getByRole('button', {
      name: 'Choose gradient colours',
    });

    await userEvent.click(custom);

    await waitFor(() =>
      expect(
        body.getByRole('button', { name: 'Start colour' }),
      ).toHaveAttribute('aria-pressed', 'true'),
    );
    await expect(custom).toHaveAttribute('aria-pressed', 'false');

    const board = body.getByLabelText('Colour saturation and brightness');
    fireEvent.pointerDown(board, { clientX: 160, clientY: 40 });
    fireEvent.pointerUp(board);

    await waitFor(() => expect(custom).toHaveAttribute('aria-pressed', 'true'));

    await userEvent.click(body.getByRole('button', { name: 'End colour' }));
    await waitFor(() =>
      expect(body.getByRole('button', { name: 'End colour' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );

    const hexInput = body.getByLabelText('Hex colour code');
    await userEvent.clear(hexInput);
    await userEvent.type(hexInput, '22cc88');

    await waitFor(() => expect(hexInput).toHaveValue('22cc88'));
  },
};

export const SupporterAccentOverride: Story = {
  args: { premium: true, initialValue: 'custom' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const body = within(canvasElement.ownerDocument.body);

    await userEvent.click(
      canvas.getByRole('button', { name: 'Choose accent colour' }),
    );

    const hexInput = body.getByLabelText('Hex colour code');
    await userEvent.clear(hexInput);
    await userEvent.type(hexInput, '00ffaa');

    await waitFor(() => expect(hexInput).toHaveValue('00ffaa'));
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: /reset to auto/i }),
      ).toBeInTheDocument(),
    );

    await userEvent.click(
      canvas.getByRole('button', { name: /reset to auto/i }),
    );

    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: /reset to auto/i }),
      ).not.toBeInTheDocument(),
    );
  },
};

export const CustomPickerTransition: Story = {
  args: { premium: true, initialValue: 'indigo' },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', {
        name: 'Choose gradient colours',
      }),
    );
    const picker = (
      await within(canvasElement.ownerDocument.body).findByLabelText(
        'Hex colour code',
      )
    ).closest('.PopoverContent') as HTMLElement;
    await expect(getComputedStyle(picker).animationName).toBe(
      picker.dataset.side === 'top' ? 'slideDownAndFade' : 'slideUpAndFade',
    );
  },
};

export const ColourBoardFollowsPointerPastEdges: Story = {
  args: { premium: true, initialValue: 'indigo' },
  play: async ({ canvasElement }) => {
    const body = within(canvasElement.ownerDocument.body);
    await userEvent.click(
      within(canvasElement).getByRole('button', {
        name: 'Choose gradient colours',
      }),
    );

    const board = await body.findByLabelText(
      'Colour saturation and brightness',
    );
    const handle = board.firstElementChild as HTMLElement;
    const hue = body.getByLabelText('Colour hue') as HTMLInputElement;
    const { left, width, bottom } = board.getBoundingClientRect();
    const hueBefore = hue.value;
    const x = (fraction: number) => left + width * fraction;

    fireEvent.pointerDown(board, { clientX: x(0.5), clientY: bottom + 40 });
    await waitFor(() => expect(handle.style.left).toBe('50%'));
    await expect(handle.style.top).toBe('100%');

    fireEvent.pointerDown(board, {
      pointerId: 2,
      clientX: x(0.1),
      clientY: bottom,
    });
    fireEvent.pointerMove(board, {
      pointerId: 2,
      clientX: x(0.9),
      clientY: bottom,
    });
    fireEvent.pointerUp(board, { pointerId: 2 });
    await expect(handle.style.left).toBe('50%');

    fireEvent.pointerMove(board, { clientX: x(0.8), clientY: bottom + 40 });
    await waitFor(() => expect(handle.style.left).toBe('80%'));

    fireEvent.pointerMove(board, { clientX: x(1.5), clientY: bottom + 90 });
    await waitFor(() => expect(handle.style.left).toBe('100%'));
    await expect(handle.style.top).toBe('100%');

    fireEvent.pointerMove(board, { clientX: x(0.2), clientY: bottom + 40 });
    await waitFor(() => expect(handle.style.left).toBe('20%'));
    await expect(hue.value).toBe(hueBefore);

    fireEvent.pointerCancel(board);
    fireEvent.pointerMove(board, { clientX: x(0.7), clientY: bottom });
    await expect(handle.style.left).toBe('20%');
  },
};
