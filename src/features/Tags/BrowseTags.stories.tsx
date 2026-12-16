import type { Meta, StoryObj } from '@storybook/react';
import { expect, userEvent, waitFor, within } from '@storybook/test';
import { useState } from 'react';
import { BrowseTags } from './BrowseTags';
import { installTagApi } from './tagApiMock';
import 'src/app/globals.css';

const Harness = ({
  limit = 3,
  caseInsensitive,
  countResults,
}: Pick<
  React.ComponentProps<typeof BrowseTags>,
  'caseInsensitive' | 'countResults'
> & { limit?: number }) => {
  const [selected, setSelected] = useState<string[]>(['Anime']);
  return (
    <div className="flex min-h-[560px] flex-col items-start gap-3 p-6">
      <BrowseTags
        selected={selected}
        limit={limit}
        onApply={setSelected}
        caseInsensitive={caseInsensitive}
        countResults={countResults}
      />
      <output className="text-sm">{selected.join(', ')}</output>
    </div>
  );
};

const meta: Meta<typeof BrowseTags> = {
  title: 'Tags/BrowseTags',
  component: BrowseTags,
  parameters: { layout: 'fullscreen' },
  beforeEach: installTagApi,
};

export default meta;
type Story = StoryObj<typeof BrowseTags>;

export const Default: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const dialog = await within(document.body).findByRole('dialog');
    const panel = within(dialog);
    await panel.findByRole('button', { name: /^Gaming/ });
    await expect(panel.getByRole('button', { name: /^Anime/ })).toHaveAttribute(
      'aria-pressed',
      'true',
    );

    await userEvent.click(panel.getByRole('button', { name: /^Gaming/ }));
    await userEvent.click(panel.getByRole('button', { name: /^Music/ }));
    await expect(panel.getByRole('button', { name: /^Travel/ })).toBeDisabled();

    await userEvent.click(panel.getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent(
        'Anime, Gaming, Music',
      ),
    );
  },
};

export const CancelDiscardsChanges: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const panel = within(await within(document.body).findByRole('dialog'));
    await userEvent.click(
      await panel.findByRole('button', { name: /^Gaming/ }),
    );
    await userEvent.click(panel.getByRole('button', { name: 'Cancel' }));
    await expect(canvas.getByRole('status')).toHaveTextContent(/^Anime$/);
  },
};

export const SearchFiltersTheList: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const panel = within(await within(document.body).findByRole('dialog'));
    await userEvent.type(await panel.findByRole('textbox'), 'val');
    await expect(
      panel.getByRole('button', { name: /^Valorant/ }),
    ).toBeVisible();
    await expect(panel.queryByRole('button', { name: /^Gaming/ })).toBeNull();
  },
};

export const ProfileSelectionIgnoresCase: Story = {
  render: () => <Harness caseInsensitive />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const panel = within(await within(document.body).findByRole('dialog'));
    const variant = await panel.findByRole('button', { name: /^ANIME/ });
    await expect(variant).toHaveAttribute('aria-pressed', 'true');
    await userEvent.click(variant);
    await userEvent.click(panel.getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(canvas.getByRole('status')).toBeEmptyDOMElement(),
    );
  },
};

export const DiscoveryPreviewsResultCount: Story = {
  render: () => (
    <Harness countResults={async (tags) => (tags.length === 1 ? 3 : 1)} />
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const panel = within(await within(document.body).findByRole('dialog'));
    await panel.findByRole('button', { name: 'Show 3 profiles' });
    await userEvent.click(
      await panel.findByRole('button', { name: /^Gaming/ }),
    );
    await userEvent.click(
      await panel.findByRole('button', { name: 'Show 1 profile' }),
    );
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('Anime, Gaming'),
    );
  },
};

export const CategoriesTab: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const panel = within(await within(document.body).findByRole('dialog'));
    await panel.findByRole('button', { name: /^Voice chat/ });
    await expect(panel.queryByRole('button', { name: /^Karaoke/ })).toBeNull();

    await userEvent.click(panel.getByRole('tab', { name: 'Categories' }));
    const social = within(
      panel
        .getByRole('heading', { name: 'Social' })
        .closest('section') as HTMLElement,
    );
    await expect(
      social.getByRole('button', { name: /^Voice chat/ }),
    ).toBeVisible();
    await expect(
      social.getByRole('button', { name: /^Karaoke/ }),
    ).toBeVisible();

    const added = within(
      panel
        .getByRole('heading', { name: 'Added by people' })
        .closest('section') as HTMLElement,
    );
    await expect(added.getByRole('button', { name: /^Anime/ })).toBeVisible();
    await expect(
      added.queryByRole('button', { name: /^Voice chat/ }),
    ).toBeNull();
  },
};

export const SearchFindsDefaultsByAlias: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const panel = within(await within(document.body).findByRole('dialog'));
    const search = await panel.findByRole('textbox');
    await userEvent.type(search, 'valo');
    await expect(
      panel.getByRole('button', { name: /^VALORANT/ }),
    ).toBeVisible();
    await expect(panel.queryByRole('button', { name: /^Gaming/ })).toBeNull();

    await userEvent.clear(search);
    await userEvent.type(search, 'karaoke');
    await expect(panel.getByRole('button', { name: 'Karaoke' })).toBeVisible();
  },
};

export const MobilePage: Story = {
  render: () => <Harness countResults={async (tags) => tags.length + 2} />,
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const page = within(await within(document.body).findByRole('dialog'));
    await expect(page.getByRole('heading', { name: 'Tags' })).toBeVisible();
    await page.findByRole('button', { name: /^Gaming/ });
    await userEvent.click(page.getByRole('tab', { name: 'A–Z' }));
    await userEvent.click(page.getByRole('button', { name: /^Cooking/ }));
    await userEvent.click(
      await page.findByRole('button', { name: 'Show 4 profiles' }),
    );
    await waitFor(() =>
      expect(canvas.getByRole('status')).toHaveTextContent('Anime, Cooking'),
    );
  },
};

export const AlphabeticalTab: Story = {
  render: () => <Harness />,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      canvas.getByRole('button', { name: 'Browse all tags' }),
    );
    const panel = within(await within(document.body).findByRole('dialog'));
    await userEvent.click(await panel.findByRole('tab', { name: 'A–Z' }));
    await expect(panel.getByRole('heading', { name: 'A' })).toBeVisible();
    await expect(panel.getByRole('heading', { name: '#' })).toBeInTheDocument();
    await userEvent.type(panel.getByRole('textbox'), 'a');
    await expect(panel.getByRole('heading', { name: 'A' })).toBeInTheDocument();
    await expect(panel.getByRole('heading', { name: 'Z' })).toBeInTheDocument();
    await expect(panel.queryByRole('heading', { name: 'C' })).toBeNull();
  },
};
