import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import {
  type CardTheme,
  findCardTheme,
  getCustomCardTheme,
  hexToRgb,
} from '@/features/Discovery/cardTheme';
import { RouteProgressProvider, useRouteProgress } from './RouteProgress';

const StartButton = () => {
  const { start } = useRouteProgress();
  return (
    <button
      type="button"
      className="m-8 text-foreground"
      onClick={() => start()}
    >
      Start
    </button>
  );
};

const RouteProgressDemo = ({ theme }: { theme?: CardTheme }) => (
  <RouteProgressProvider theme={theme}>
    <StartButton />
  </RouteProgressProvider>
);

const meta = {
  title: 'Navigation/RouteProgress',
  component: RouteProgressDemo,
  parameters: { layout: 'fullscreen', nextjs: { appDirectory: true } },
} satisfies Meta<typeof RouteProgressDemo>;

export default meta;
type Story = StoryObj<typeof meta>;

const rgbStops = (banner: string) =>
  banner.replace(/#[0-9a-f]{6}/g, (hex) => {
    const { r, g, b } = hexToRgb(hex) as { r: number; g: number; b: number };
    return `rgb(${r}, ${g}, ${b})`;
  });

const startAndExpect =
  (property: 'backgroundColor' | 'backgroundImage', value: string) =>
  async ({ canvasElement }: { canvasElement: HTMLElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Start' }),
    );
    const bar = canvasElement.querySelector<HTMLElement>('div.fixed');
    await waitFor(() => expect(bar).toHaveClass('opacity-100'));
    await expect(getComputedStyle(bar as HTMLElement)[property]).toBe(value);
  };

export const Default: Story = {
  play: startAndExpect('backgroundColor', 'rgb(193, 213, 233)'),
};

export const Gray: Story = {
  args: { theme: findCardTheme('slate') },
  play: startAndExpect('backgroundColor', 'rgb(70, 82, 95)'),
};

export const Pink: Story = {
  args: { theme: findCardTheme('pink') },
  play: startAndExpect('backgroundColor', 'rgb(249, 168, 207)'),
};

const gold = findCardTheme('gold') as CardTheme;
const customSolid = getCustomCardTheme({ from: '#2bb673', to: '#2bb673' });
const customGradient = getCustomCardTheme({ from: '#ff5f6d', to: '#ffc371' });

export const SupporterGradient: Story = {
  args: { theme: gold },
  play: startAndExpect('backgroundImage', rgbStops(gold.banner)),
};

export const CustomSolid: Story = {
  args: { theme: customSolid },
  play: startAndExpect('backgroundImage', rgbStops(customSolid.banner)),
};

export const CustomGradient: Story = {
  args: { theme: customGradient },
  play: startAndExpect('backgroundImage', rgbStops(customGradient.banner)),
};
