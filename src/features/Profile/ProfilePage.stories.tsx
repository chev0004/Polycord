import type { Meta, StoryObj } from '@storybook/react';
import {
  expect,
  fireEvent,
  fn,
  screen,
  userEvent,
  waitFor,
  within,
} from '@storybook/test';
import { ProfileRouteClient } from '@/app/[lang]/(app)/profile/ProfileRouteClient';
import { DEFAULT_DISCORD_CARD } from '@/constants/discordCards';
import { MOCK_USER_AVATAR_URL } from '@/constants/mock-data';
import { DEFAULT_CARD_COLOR } from '@/features/Discovery/cardTheme';
import { clips, stubPlayback } from '@/features/Discovery/voicePlaybackStub';
import { AppShell } from '@/features/Navigation/AppShell';
import { RouteProgressProvider } from '@/features/Navigation/RouteProgress';
import { FieldValidationError } from '@/lib/formErrors';
import { BoostProfileError } from './boostProfileRequest';
import { ProfilePage } from './ProfilePage';
import type { ProfileFormValues } from './schema';

const meta: Meta<typeof ProfilePage> = {
  title: 'Features/Profile/ProfilePage',
  component: ProfilePage,
  parameters: {
    layout: 'fullscreen',
    nextjs: { appDirectory: true },
  },
  decorators: [
    (Story) => (
      <RouteProgressProvider>
        <div className="min-h-screen bg-background-main">
          <Story />
        </div>
      </RouteProgressProvider>
    ),
  ],
  args: {
    onSubmit: fn(),
    userDisplayName: 'Kenji Ito',
  },
};

export default meta;
type Story = StoryObj<typeof ProfilePage>;

const sampleProfile: ProfileFormValues = {
  primaryLanguage: 'ja',
  targetLanguages: [{ language: 'en', level: 'intermediate' }],
  country: 'JP',
  timezone: 'Asia/Tokyo',
  isPublic: true,
  allowAnonymousCopy: true,
  displayTimezone: true,
  displayAvailability: true,
  availability: { days: 'weekdays', from: '06:00', to: '09:00' },
  bio: 'I am a graphic designer in Osaka looking for a patient partner to practice everyday English with.',
  tags: ['Anime', 'Cooking', 'Photography'],
  cardColor: DEFAULT_CARD_COLOR,
  discordCard: DEFAULT_DISCORD_CARD,
  voiceIntroSeconds: 0,
};

const twoLanguages = [
  { language: 'en', level: 'intermediate' },
  { language: 'ko', level: 'beginner' },
];

const premiumLanguages = [
  'en',
  'ko',
  'fr',
  'de',
  'es',
  'it',
  'pt',
  'ru',
  'zh',
  'ar',
].map((language) => ({ language, level: 'beginner' }));

const setFieldValue = (
  field: HTMLInputElement | HTMLTextAreaElement,
  value: string,
) => {
  const prototype =
    field instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  Object.getOwnPropertyDescriptor(prototype, 'value')?.set?.call(field, value);
  field.dispatchEvent(new Event('input', { bubbles: true }));
};

const selectTimezone = async (
  input: HTMLInputElement,
  query: string,
  option: RegExp,
) => {
  setFieldValue(input, query);
  fireEvent.mouseDown(await screen.findByRole('option', { name: option }));
};

const addTag = async (canvas: ReturnType<typeof within>, value: string) => {
  const input = canvas.getByPlaceholderText(
    'Type a tag and press Enter',
  ) as HTMLInputElement;
  setFieldValue(input, value);
  await waitFor(() => expect(input).toHaveValue(value));
  fireEvent.click(canvas.getByRole('button', { name: 'Add tag' }));
};

export const Default: Story = {
  args: {
    onBumpProfile: fn(),
    onViewPublicProfile: fn(),
    onDeleteProfile: fn(),
  },
};

export const BioLineLimit: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    setFieldValue(
      canvas.getByLabelText('Bio') as HTMLTextAreaElement,
      'a\n'.repeat(250),
    );
    await expect(
      await canvas.findByText('499/500 · 250/9 lines'),
    ).toBeVisible();
    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await expect(
      await canvas.findByText('Please keep your bio to 9 lines or fewer.'),
    ).toBeVisible();
  },
};

export const WithProfile: Story = {
  args: {
    initialValues: sampleProfile,
    onBumpProfile: fn(),
    onViewPublicProfile: fn(),
    onDeleteProfile: fn(),
  },
};

export const SupporterInsights: Story = {
  args: {
    initialValues: sampleProfile,
    premium: true,
    stats: { views30d: 12, copies30d: 5, shares30d: 3, saves: 7 },
    onBumpProfile: fn(),
    onViewPublicProfile: fn(),
    onDeleteProfile: fn(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    for (const [label, value] of [
      ['Views (30d)', '12'],
      ['Username copies (30d)', '5'],
      ['Shares (30d)', '3'],
      ['Saves', '7'],
    ]) {
      await expect(
        canvas.getByText(label).previousElementSibling,
      ).toHaveTextContent(value);
    }
  },
};

export const DiscordCardSection: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const cardStyle = canvas.getByRole('heading', { name: 'Card style' });
    const discordCard = canvas.getByRole('heading', { name: 'Discord card' });
    await expect(
      cardStyle.compareDocumentPosition(discordCard) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    await expect(
      canvas.getByRole('button', { name: 'Classic card' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(
      canvas.getByRole('img', { name: 'Classic card card preview' }),
    ).toBeInTheDocument();
  },
};

export const SaveDiscordCard: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Rank card' }));

    await waitFor(() =>
      expect(canvas.getByRole('button', { name: 'Rank card' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    );
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ discordCard: 'rank' }),
        null,
        false,
      ),
    );
  },
};

export const DiscardDiscordCard: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Rank card' }));
    fireEvent.click(await canvas.findByRole('button', { name: 'Discard' }));

    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: 'Classic card' }),
      ).toHaveAttribute('aria-pressed', 'true'),
    );
    await waitFor(() =>
      expect(
        canvas.queryByRole('button', { name: 'Discard' }),
      ).not.toBeInTheDocument(),
    );
  },
};

export const FreeCannotSaveSupporterDiscordCard: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(
      canvas.getByRole('button', { name: 'Metal card (Supporter)' }),
    );

    await expect(
      await canvas.findByText(/layout is (only )?available with/),
    ).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Classic card' }),
    ).toHaveAttribute('aria-pressed', 'false');
    await expect(
      canvas.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const SupporterSavesSupporterDiscordCard: Story = {
  args: { initialValues: sampleProfile, premium: true },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(canvas.getByRole('button', { name: 'Metal card' }));
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ discordCard: 'metal' }),
        null,
        false,
      ),
    );
  },
};

const openDeleteDialog = async (canvasElement: HTMLElement) => {
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: 'Profile options' }),
  );
  await userEvent.click(
    await screen.findByRole('button', { name: 'Delete profile' }),
  );
  return screen.findByRole('dialog');
};

export const DeleteProfileCancel: Story = {
  args: {
    initialValues: sampleProfile,
    onDeleteProfile: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const dialog = await openDeleteDialog(canvasElement);
    await expect(
      within(dialog).getByText(/You can’t restore a deleted profile/),
    ).toBeInTheDocument();
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Cancel' }),
    );
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await expect(args.onDeleteProfile).not.toHaveBeenCalled();
  },
};

export const MobileDeleteProfileCancel: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: {
    initialValues: sampleProfile,
    onDeleteProfile: fn(),
  },
  play: async ({ canvasElement }) => {
    const options = await within(canvasElement).findByRole('button', {
      name: 'Profile options',
    });
    await userEvent.click(options);
    await userEvent.click(
      await screen.findByRole('button', { name: 'Delete profile' }),
    );
    await userEvent.click(
      within(
        await screen.findByRole('dialog', { name: 'Delete profile' }),
      ).getByRole('button', { name: 'Cancel' }),
    );
    await waitFor(() => expect(options).toHaveFocus());
  },
};

export const DeleteProfileConfirm: Story = {
  args: {
    initialValues: sampleProfile,
    onDeleteProfile: fn(),
  },
  play: async ({ canvasElement, args }) => {
    const dialog = await openDeleteDialog(canvasElement);
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Delete profile' }),
    );
    await waitFor(() => expect(args.onDeleteProfile).toHaveBeenCalledTimes(1));
  },
};

export const OptionsMenuTransition: Story = {
  args: {
    initialValues: sampleProfile,
    onBumpProfile: fn(),
    onViewPublicProfile: fn(),
    onDeleteProfile: fn(),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Profile options' }),
    );
    const menu = (
      await screen.findByRole('button', { name: 'View public profile' })
    ).closest('.PopoverContent') as HTMLElement;
    await expect(getComputedStyle(menu).animationName).toBe('slideUpAndFade');
  },
};

const supporterBoostArgs = {
  initialValues: sampleProfile,
  premium: true,
  boostsRemaining: 3,
  onBoostProfile: fn(async () => ({
    boostedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
    remaining: 2,
  })),
};

const openBoostDialog = async (canvasElement: HTMLElement) => {
  await userEvent.click(
    within(canvasElement).getByRole('button', { name: 'Profile options' }),
  );
  await userEvent.click(await screen.findByRole('button', { name: /^Boost/ }));
  return within(await screen.findByRole('dialog', { name: 'Boost' }));
};

export const BoostLivePreview: Story = {
  args: {
    ...supporterBoostArgs,
    boostsRemaining: 2,
    boostedUntil: new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString(),
  },
  play: async ({ canvasElement }) => {
    await expect(
      await within(canvasElement).findByText('Boosted'),
    ).toBeInTheDocument();
  },
};

export const BoostDialogBefore: Story = {
  args: supporterBoostArgs,
  play: async ({ canvasElement }) => {
    const dialog = await openBoostDialog(canvasElement);

    await expect(
      dialog.getByRole('button', { name: 'Boost now' }),
    ).toBeEnabled();
    const modal = screen.getByRole('dialog', { name: 'Boost' });
    await waitFor(() =>
      expect(modal).toContainElement(document.activeElement as HTMLElement),
    );
    await userEvent.tab();
    await userEvent.tab();
    await userEvent.tab();
    await expect(modal).toContainElement(document.activeElement as HTMLElement);
  },
};

export const BoostDialogOpensFromMenu: Story = {
  args: supporterBoostArgs,
  play: async ({ args, canvasElement }) => {
    const dialog = await openBoostDialog(canvasElement);

    await expect(args.onBoostProfile).not.toHaveBeenCalled();
    await expect(dialog.getAllByText('Unused')).toHaveLength(3);
    await expect(dialog.getByText('This month’s boosts')).toBeInTheDocument();
    await expect(dialog.getByText(/^Back to 3 on/)).toBeInTheDocument();
    await userEvent.click(dialog.getByRole('button', { name: 'Boost now' }));
    await waitFor(() => expect(args.onBoostProfile).toHaveBeenCalledOnce());
    await expect(
      await dialog.findByRole('button', { name: 'Boost running' }),
    ).toBeDisabled();
    await expect(await dialog.findByRole('timer')).toBeInTheDocument();
    await expect(dialog.getAllByText('Unused')).toHaveLength(2);
    await expect(dialog.getAllByText('Active')).toHaveLength(1);
    await expect(
      dialog.getByText(/^Ends (today|tomorrow) at/),
    ).toBeInTheDocument();
    await expect(
      within(canvasElement).getByText('Boosted'),
    ).toBeInTheDocument();
  },
};

export const BoostActive: Story = {
  args: {
    ...supporterBoostArgs,
    boostsRemaining: 2,
    boostedUntil: new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString(),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Profile options' }),
    );
    const item = await screen.findByRole('button', { name: /^Boost/ });
    await expect(within(item).getByText('Active')).toBeInTheDocument();
    await userEvent.click(item);
    const dialog = within(await screen.findByRole('dialog', { name: 'Boost' }));
    await expect(
      dialog.getByRole('button', { name: 'Boost running' }),
    ).toBeDisabled();
    await expect(dialog.getByRole('timer')).toBeInTheDocument();
    await expect(
      within(canvasElement).getByText('Boosted'),
    ).toBeInTheDocument();
  },
};

export const BoostFinalAllowanceRunning: Story = {
  args: {
    ...supporterBoostArgs,
    boostsRemaining: 0,
    boostedUntil: new Date(Date.now() + 10 * 60 * 60 * 1000).toISOString(),
  },
  play: async ({ canvasElement }) => {
    await userEvent.click(
      within(canvasElement).getByRole('button', { name: 'Profile options' }),
    );
    await userEvent.click(
      await screen.findByRole('button', { name: /^Boost/ }),
    );
    const dialog = within(await screen.findByRole('dialog', { name: 'Boost' }));
    await expect(dialog.getByRole('timer')).toBeInTheDocument();
    await expect(
      dialog.getByRole('button', { name: 'Boost running' }),
    ).toBeDisabled();
  },
};

export const BoostDepleted: Story = {
  args: { ...supporterBoostArgs, boostsRemaining: 0 },
  play: async ({ canvasElement }) => {
    const dialog = await openBoostDialog(canvasElement);

    await expect(
      dialog.getByRole('button', { name: 'No boosts left this month' }),
    ).toBeDisabled();
    await expect(dialog.getAllByText('Used')).toHaveLength(3);
    await expect(dialog.getByText(/^Back to 3 on/)).toBeInTheDocument();
    await expect(dialog.queryByRole('timer')).toBeNull();
    await expect(within(canvasElement).queryByText('Boosted')).toBeNull();
  },
};

export const BoostError: Story = {
  args: {
    ...supporterBoostArgs,
    onBoostProfile: fn(async () => {
      throw new BoostProfileError('No boosts remaining', 429);
    }),
  },
  play: async ({ canvasElement }) => {
    const dialog = await openBoostDialog(canvasElement);

    await userEvent.click(dialog.getByRole('button', { name: 'Boost now' }));
    await expect(await dialog.findByRole('alert')).toHaveTextContent(
      'You’ve used all your boosts this month.',
    );
    await expect(
      dialog.getByRole('button', { name: 'Boost now' }),
    ).toBeEnabled();
  },
};

export const MobileBoostDialog: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: supporterBoostArgs,
  play: async ({ canvasElement }) => {
    fireEvent.click(
      await within(canvasElement).findByRole('button', {
        name: 'Profile options',
      }),
    );
    const menu = within(
      await screen.findByRole('dialog', { name: 'Profile options' }),
    );
    fireEvent.click(menu.getByRole('button', { name: /^Boost/ }));
    await waitFor(
      () =>
        expect(
          screen.getByRole('dialog', { name: 'Boost' }),
        ).toBeInTheDocument(),
      { timeout: 4000 },
    );
  },
};

export const LastBump: Story = {
  args: {
    initialValues: sampleProfile,
    lastBumpedAt: new Date(Date.now() - 2 * 60 * 60 * 1000).toISOString(),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(await canvas.findByText('2 hours ago')).toBeInTheDocument();
    await expect(canvas.queryByText('just now')).not.toBeInTheDocument();
  },
};

export const NeverBumped: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await canvas.findByText('Copy username');
    await expect(canvas.queryByText('just now')).not.toBeInTheDocument();
  },
};

export const RestoredDraft: Story = {
  args: { initialValues: sampleProfile, userId: 'profile-draft-story' },
  loaders: [
    async () => {
      sessionStorage.setItem(
        'polycord:profile:profile-draft-story',
        JSON.stringify({
          bio: 'Recovered edits for my next language exchange.',
        }),
      );
      return {};
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(canvas.getByLabelText('Bio')).toHaveValue(
        'Recovered edits for my next language exchange.',
      ),
    );
    await expect(
      canvas.getByText(
        'Your unsaved draft has been restored. Review it, then Save or Discard.',
      ),
    ).toBeInTheDocument();
  },
};

export const UnsavedEditsWithoutTopWarning: Story = {
  args: { initialValues: sampleProfile, userId: 'profile-unsaved-story' },
  loaders: [
    async () => {
      sessionStorage.removeItem('polycord:profile:profile-unsaved-story');
      return {};
    },
  ],
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bio = (await canvas.findByLabelText('Bio')) as HTMLTextAreaElement;

    setFieldValue(bio, 'Fresh edits that are not saved yet.');

    await canvas.findByText('You have unsaved changes');
    await expect(
      canvas.queryByText(/Your draft is temporarily saved in this tab/),
    ).not.toBeInTheDocument();
  },
};

export const HiddenTimezone: Story = {
  args: { initialValues: { ...sampleProfile, displayTimezone: false } },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await waitFor(() =>
      expect(
        (canvas.getByLabelText('Timezone') as HTMLInputElement).value,
      ).toMatch(/Asia\/Tokyo$/),
    );
  },
};

export const LivePreviewUpdates: Story = {
  args: {
    initialValues: {
      ...sampleProfile,
      tags: [],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const updatedBio =
      'I want relaxed evening chats about design, food, and Japanese idioms.';
    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;

    setFieldValue(bio, updatedBio);

    await waitFor(() =>
      expect(canvas.getByText(updatedBio)).toBeInTheDocument(),
    );

    await addTag(canvas, 'Gardening');

    await waitFor(() =>
      expect(canvas.getAllByText('Gardening').length).toBeGreaterThanOrEqual(2),
    );
  },
};

export const EmptyPreview: Story = {
  args: {
    initialValues: {
      ...sampleProfile,
      primaryLanguage: '',
      targetLanguages: [{ language: '', level: '' }],
      country: '',
      timezone: '',
      displayTimezone: false,
      availability: null,
      bio: '',
      tags: [],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('Your bio preview will appear here.'),
    ).toBeInTheDocument();
    await expect(canvas.getByText('No tags yet')).toBeInTheDocument();
    await expect(canvas.getAllByText('Native language')[0]).toBeInTheDocument();
  },
};

const detectTokyoTimezone = () => {
  const { resolvedOptions } = Intl.DateTimeFormat.prototype;
  Intl.DateTimeFormat.prototype.resolvedOptions = function () {
    return { ...resolvedOptions.call(this), timeZone: 'Asia/Tokyo' };
  };
  return () => {
    Intl.DateTimeFormat.prototype.resolvedOptions = resolvedOptions;
  };
};

export const TimezoneRequiredForFreeTime: Story = {
  args: { initialValues: { ...sampleProfile, timezone: '' } },
  beforeEach: detectTokyoTimezone,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const timezone = canvas.getByLabelText('Timezone') as HTMLInputElement;
    const toggle = canvas.getByRole('switch', { name: 'Free time' });
    await waitFor(() => expect(timezone.value).toMatch(/Asia\/Tokyo$/));
    await waitFor(() => expect(toggle).toBeEnabled());
    await expect(
      canvas.getByRole('textbox', { name: 'From hour' }),
    ).toBeEnabled();
    setFieldValue(timezone, '');
    await waitFor(() => expect(toggle).toBeDisabled());
    await expect(timezone).toHaveValue('');
    await expect(
      canvas.getByRole('textbox', { name: 'From hour' }),
    ).toBeDisabled();
  },
};

export const LanguageSearchByAnyName: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const primary = canvas.getByLabelText(
      'Native language',
    ) as HTMLInputElement;

    setFieldValue(primary, '日本語');
    await expect(
      await screen.findByRole('option', { name: 'Japanese' }),
    ).toBeInTheDocument();
    setFieldValue(primary, 'espanol');
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Spanish' }));
    await waitFor(() => expect(primary).toHaveValue('Spanish'));

    const target = canvas.getByLabelText(
      'Target languages 1',
    ) as HTMLInputElement;
    setFieldValue(target, 'e');
    await expect(
      await screen.findByRole('option', { name: 'Estonian' }),
    ).toBeInTheDocument();
    await expect(screen.queryByRole('option', { name: 'Greek' })).toBeNull();
    fireEvent.mouseDown(
      await screen.findByRole('option', { name: 'Estonian' }),
    );

    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          primaryLanguage: 'es',
          targetLanguages: [
            expect.objectContaining({ language: 'et', level: 'intermediate' }),
          ],
        }),
        null,
        false,
      ),
    );
  },
};

export const MobileLanguageSearchByAnyName: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(
      (await canvas.findAllByRole('button', { name: /^English/ }))[0],
    );
    const sheet = within(await screen.findByRole('dialog'));
    fireEvent.click(sheet.getByRole('button', { name: 'Japanese' }));
    setFieldValue(
      await sheet.findByRole('textbox', { name: 'Choose a language' }),
      'espanol',
    );
    fireEvent.click(await sheet.findByRole('button', { name: 'Spanish' }));
    await waitFor(() =>
      expect(
        sheet.queryByRole('textbox', { name: 'Choose a language' }),
      ).toBeNull(),
    );
    await expect(sheet.getByRole('button', { name: 'Spanish' })).toBeVisible();
    await expect(sheet.queryByRole('button', { name: 'Japanese' })).toBeNull();
  },
};

export const CountrySearchAcrossLocales: Story = {
  globals: { locale: 'ja' },
  args: { initialValues: { ...sampleProfile, country: 'US' } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const country = canvas.getByLabelText('国・地域') as HTMLInputElement;

    setFieldValue(country, 'Japan');
    await expect(
      await screen.findAllByRole('option', { name: '日本' }),
    ).toHaveLength(1);
    setFieldValue(country, 'jap');
    fireEvent.mouseDown(await screen.findByRole('option', { name: '日本' }));
    await waitFor(() => expect(country).toHaveValue('日本'));

    fireEvent.click(canvas.getByRole('button', { name: '保存' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ country: 'JP' }),
        null,
        false,
      ),
    );
  },
};

export const CountrySearchByJapaneseName: Story = {
  args: { initialValues: { ...sampleProfile, country: 'US' } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const country = canvas.getByLabelText('Country') as HTMLInputElement;

    setFieldValue(country, '日本');
    fireEvent.mouseDown(await screen.findByRole('option', { name: 'Japan' }));
    await waitFor(() => expect(country).toHaveValue('Japan'));

    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ country: 'JP' }),
        null,
        false,
      ),
    );
  },
};

export const MobileCountrySearchAcrossLocales: Story = {
  globals: { locale: 'ja' },
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: { ...sampleProfile, country: 'US' } },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^国・地域/ }));
    const sheet = within(await screen.findByRole('dialog'));
    fireEvent.click(sheet.getByRole('button', { name: 'アメリカ合衆国' }));
    setFieldValue(
      await sheet.findByRole('textbox', { name: '国・地域' }),
      'Japan',
    );
    await expect(
      await sheet.findAllByRole('button', { name: '日本' }),
    ).toHaveLength(1);
    setFieldValue(sheet.getByRole('textbox', { name: '国・地域' }), 'jap');
    fireEvent.click(await sheet.findByRole('button', { name: '日本' }));
    await waitFor(() =>
      expect(sheet.queryByRole('textbox', { name: '国・地域' })).toBeNull(),
    );
    fireEvent.click(await sheet.findByRole('button', { name: '完了' }));
    fireEvent.click(await canvas.findByRole('button', { name: '保存' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ country: 'JP' }),
        null,
        false,
      ),
    );
  },
};

export const MobileDetectedTimezone: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: { ...sampleProfile, timezone: '' } },
  beforeEach: detectTokyoTimezone,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    fireEvent.click(await canvas.findByRole('button', { name: /^Country/ }));
    const sheet = within(await screen.findByRole('dialog'));
    await expect(
      await sheet.findByRole('button', { name: /Asia\/Tokyo$/ }),
    ).toBeVisible();
  },
};

export const TimezoneSearch: Story = {
  args: { initialValues: { ...sampleProfile, timezone: '' } },
  beforeEach: detectTokyoTimezone,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const timezone = canvas.getByLabelText('Timezone') as HTMLInputElement;

    await waitFor(() => expect(timezone.value).toMatch(/Asia\/Tokyo$/));
    const detected = timezone.value;
    setFieldValue(timezone, 'Not a timezone');
    await expect(
      await screen.findByText(/^No results found/),
    ).toBeInTheDocument();
    fireEvent.focusOut(timezone);
    await waitFor(() => expect(timezone).toHaveValue(detected));

    await selectTimezone(timezone, 'new york', /America\/New_York$/);
    await waitFor(() => expect(timezone.value).toMatch(/America\/New_York$/));
    await selectTimezone(timezone, 'Europe/Paris', /Europe\/Paris$/);
    await waitFor(() => expect(timezone.value).toMatch(/Europe\/Paris$/));

    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ timezone: 'Europe/Paris' }),
        null,
        false,
      ),
    );
  },
};

export const CreateModeDetectedTimezone: Story = {
  args: { mode: 'create', userId: 'create-mode-timezone-story' },
  beforeEach: detectTokyoTimezone,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const timezone = canvas.getByLabelText('Timezone') as HTMLInputElement;

    await waitFor(() => expect(timezone.value).toMatch(/Asia\/Tokyo$/));
    await expect(
      canvas.queryByRole('button', { name: 'Publish profile' }),
    ).not.toBeInTheDocument();
  },
};

export const AddLanguage: Story = {
  args: {
    premium: false,
    initialValues: sampleProfile,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getAllByRole('button', { name: 'Remove language' }),
    ).toHaveLength(1);
    await expect(canvas.getByText('1/2 languages')).toBeInTheDocument();

    fireEvent.click(canvas.getByRole('button', { name: 'Add a language' }));

    await waitFor(() =>
      expect(
        canvas.getAllByRole('button', { name: 'Remove language' }),
      ).toHaveLength(2),
    );
    await expect(canvas.getByText('2/2 languages')).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Add a language' }),
    ).toBeDisabled();
  },
};

export const RemoveLanguage: Story = {
  args: {
    premium: true,
    initialValues: {
      ...sampleProfile,
      targetLanguages: twoLanguages,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const removeButtons = canvas.getAllByRole('button', {
      name: 'Remove language',
    });
    await expect(removeButtons).toHaveLength(2);

    fireEvent.click(removeButtons[1]);

    await waitFor(() =>
      expect(
        canvas.getAllByRole('button', { name: 'Remove language' }),
      ).toHaveLength(1),
    );
    await expect(
      canvas.getByRole('button', { name: 'Remove language' }),
    ).toBeDisabled();
  },
};

export const FreeLanguageCap: Story = {
  args: {
    premium: false,
    initialValues: {
      ...sampleProfile,
      targetLanguages: twoLanguages,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('2/2 languages')).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Add a language' }),
    ).toBeDisabled();
    await expect(
      canvas.getByText('2 languages').parentElement,
    ).toHaveTextContent('You can add up to 2 languages you’re learning.');
  },
};

export const SupporterLanguageCap: Story = {
  args: {
    premium: true,
    initialValues: {
      ...sampleProfile,
      targetLanguages: premiumLanguages,
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText('10/10 languages')).toBeInTheDocument();
    await expect(
      canvas.getByRole('button', { name: 'Add a language' }),
    ).toBeDisabled();
    expect(canvas.queryByText(/to raise the limit to/)).not.toBeInTheDocument();
  },
};

export const FreeTagCap: Story = {
  args: {
    premium: false,
    initialValues: {
      ...sampleProfile,
      tags: ['Anime', 'Cooking', 'Photography', 'Travel', 'Music'],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText(/5\/5 tags/)).toBeInTheDocument();
    await expect(canvas.getByText(/to raise the limit to/)).toBeInTheDocument();

    await addTag(canvas, 'Gaming');

    await waitFor(
      () =>
        expect(
          canvas.getByText('You can add up to 5 tags on your current plan.'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );
  },
};

export const SupporterTagCap: Story = {
  args: {
    premium: true,
    initialValues: {
      ...sampleProfile,
      tags: [
        'Anime',
        'Cooking',
        'Photography',
        'Travel',
        'Music',
        'Gaming',
        'Cinema',
        'Hiking',
      ],
    },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText(/8\/8 tags/)).toBeInTheDocument();
    expect(canvas.queryByText(/to raise the limit to/)).not.toBeInTheDocument();
  },
};

const lapsedProfile: ProfileFormValues = {
  ...sampleProfile,
  targetLanguages: ['en', 'ko', 'fr'].map((language) => ({
    language,
    level: 'beginner',
  })),
  tags: [
    'Anime',
    'Cooking',
    'Photography',
    'Travel',
    'Music',
    'Gaming',
    'Cinema',
    'Hiking',
  ],
};

export const LapsedOverLimit: Story = {
  args: { premium: false, initialValues: lapsedProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(canvas.getByText(/5\/5 tags/)).toBeInTheDocument();
    await expect(canvas.getByText(/2\/2 languages/)).toBeInTheDocument();
    await expect(canvas.queryByText('Hidden', { exact: true })).toBeNull();
    await expect(canvas.queryByText('Show on profile')).toBeNull();
    const language = canvas.getByRole('combobox', {
      name: 'Target languages 3',
    });
    const level = canvas.getAllByRole('combobox', {
      name: 'Proficiency level',
    })[2];
    await expect(language).toBeDisabled();
    await expect(language).toHaveValue('French');
    await expect(level).toBeDisabled();
    await expect(level).toHaveTextContent('Beginner');

    fireEvent.change(canvas.getByRole('textbox', { name: 'Bio' }), {
      target: { value: 'Updated bio' },
    });
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tags: [
            'Anime',
            'Cooking',
            'Photography',
            'Travel',
            'Music',
            'Gaming',
            'Cinema',
            'Hiking',
          ],
          targetLanguages: ['en', 'ko', 'fr'].map((language) => ({
            language,
            level: 'beginner',
          })),
        }),
        null,
        false,
      ),
    );
  },
};

export const MobileLapsedOverLimit: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { premium: false, initialValues: lapsedProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const hiddenLanguage = await canvas.findByRole('button', {
      name: /^French/,
    });
    await expect(hiddenLanguage).toHaveClass('opacity-60');
    await expect(canvas.getByText('2/2')).toBeInTheDocument();
    await expect(canvas.getByText('5/5')).toBeInTheDocument();

    fireEvent.click(hiddenLanguage);
    const sheet = within(await screen.findByRole('dialog'));
    await expect(sheet.getByRole('button', { name: 'French' })).toBeDisabled();
    await expect(
      sheet.getAllByRole('button', { name: 'Beginner' })[2],
    ).toBeDisabled();
    await expect(sheet.queryByText('Hidden', { exact: true })).toBeNull();
    await expect(sheet.queryByText('Show on profile')).toBeNull();
  },
};

export const ValidationErrors: Story = {
  args: {
    initialValues: sampleProfile,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await addTag(canvas, 'a');
    await waitFor(
      () =>
        expect(
          canvas.getByText('Tags must be at least 2 characters.'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );
    const tagInput = canvas.getByPlaceholderText('Type a tag and press Enter');
    await expect(tagInput).toHaveAttribute('aria-invalid', 'true');
    await expect(tagInput).toHaveAccessibleDescription(
      'Tags must be at least 2 characters.',
    );

    await addTag(canvas, 'anime');
    await waitFor(
      () =>
        expect(
          canvas.getByText('This tag has already been added'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );
  },
};

export const ServerFieldErrors: Story = {
  args: {
    initialValues: sampleProfile,
    onSubmit: fn(async () => {
      throw new FieldValidationError([
        { path: ['bio'], message: 'bioTooShort' },
        { path: ['tags'], message: 'maxTags' },
      ]);
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;
    setFieldValue(bio, `${sampleProfile.bio} Updated for the server check.`);
    await canvas.findByText('You have unsaved changes');

    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(bio).toHaveAccessibleDescription(
        'Please enter at least 10 characters for your bio.',
      ),
    );
    await expect(bio).toHaveAttribute('aria-invalid', 'true');
    await expect(
      canvas.getByPlaceholderText('Type a tag and press Enter'),
    ).toHaveAccessibleDescription(
      'You can add up to 5 tags on your current plan.',
    );
    await expect(
      canvas.queryByText('Profile could not be saved. Please try again.'),
    ).not.toBeInTheDocument();
  },
};

export const SaveError: Story = {
  args: {
    initialValues: sampleProfile,
    onSubmit: fn(async () => {
      throw new Error('save failed');
    }),
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;
    setFieldValue(bio, `${sampleProfile.bio} Updated for the error path.`);

    await waitFor(
      () =>
        expect(
          canvas.getByText('You have unsaved changes'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );

    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));

    await waitFor(
      () =>
        expect(
          canvas.getByText('Profile could not be saved. Please try again.'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );
    await expect(
      canvas.getByText('You have unsaved changes'),
    ).toBeInTheDocument();
  },
};

export const DirtySaveFlow: Story = {
  args: {
    initialValues: sampleProfile,
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument();

    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;
    setFieldValue(
      bio,
      `${sampleProfile.bio} I can help with Japanese in return.`,
    );

    await waitFor(
      () =>
        expect(
          canvas.getByText('You have unsaved changes'),
        ).toBeInTheDocument(),
      { timeout: 5000 },
    );
    const saveButton = canvas.getByRole('button', { name: 'Save' });
    await expect(saveButton).toBeEnabled();

    fireEvent.click(saveButton);

    await waitFor(() => expect(args.onSubmit).toHaveBeenCalledTimes(1), {
      timeout: 5000,
    });
    await waitFor(
      () =>
        expect(
          canvas.queryByRole('button', { name: 'Save' }),
        ).not.toBeInTheDocument(),
      { timeout: 5000 },
    );

    setFieldValue(bio, `${sampleProfile.bio} Weekends work best for me.`);
    await expect(
      await canvas.findByRole('button', { name: 'Save' }),
    ).toBeEnabled();
  },
};

export const DiscardAndRevert: Story = {
  args: {
    initialValues: sampleProfile,
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;
    const expectBarHidden = () =>
      waitFor(
        () =>
          expect(
            canvas.queryByRole('button', { name: 'Discard' }),
          ).not.toBeInTheDocument(),
        { timeout: 5000 },
      );
    const expectBarShown = () =>
      waitFor(
        () =>
          expect(
            canvas.getByRole('button', { name: 'Discard' }),
          ).toBeInTheDocument(),
        { timeout: 5000 },
      );

    setFieldValue(bio, `${sampleProfile.bio} Discard me.`);
    await expectBarShown();
    fireEvent.click(canvas.getByRole('button', { name: 'Discard' }));
    await expectBarHidden();
    await expect(bio).toHaveValue(sampleProfile.bio);

    setFieldValue(bio, `${sampleProfile.bio} Revert me.`);
    await expectBarShown();
    setFieldValue(bio, sampleProfile.bio);
    await expectBarHidden();
  },
};

export const Mobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^Native/ }));
    const sheet = within(await screen.findByRole('dialog'));
    fireEvent.click(sheet.getByRole('button', { name: 'Advanced' }));
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: /^English/ }),
      ).toHaveTextContent('Advanced'),
    );
    fireEvent.click(canvas.getByRole('button', { name: 'Preview' }));
    const preview = (await canvas.findByText('Copy username')).closest(
      'article',
    ) as HTMLElement;
    await expect(within(preview).getByText(/\/ Advanced$/)).toBeInTheDocument();
    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          targetLanguages: [{ language: 'en', level: 'advanced' }],
        }),
        null,
        false,
      ),
    );
  },
};

const mockBumpResponse = () => ({
  lastBumpedAt: new Date().toISOString(),
  nextBumpAt: new Date(Date.now() + 3 * 60 * 60 * 1000).toISOString(),
  premium: false,
});

export const MobileDockBump: Story = {
  parameters: {
    viewport: { defaultViewport: 'mobile1' },
    nextjs: { appDirectory: true, navigation: { pathname: '/en/profile' } },
  },
  args: { initialValues: sampleProfile, onBumpProfile: fn() },
  render: (args) => (
    <AppShell
      locale="en"
      isLoggedIn
      userAvatarUrl={MOCK_USER_AVATAR_URL}
      currentProfileId="mobile-dock-bump"
      bumpRequest={async () => {
        await args.onBumpProfile?.();
        return mockBumpResponse();
      }}
    >
      <ProfilePage {...args} />
    </AppShell>
  ),
  play: async ({ args }) => {
    const dock = within(
      await screen.findByRole('navigation', { name: 'Main' }),
    );
    await userEvent.click(dock.getByRole('button', { name: 'Bump profile' }));
    await waitFor(() => expect(args.onBumpProfile).toHaveBeenCalledOnce());
  },
};

let finishEditorBump = () => {};
const requestEditorBump = fn(
  () =>
    new Promise<ReturnType<typeof mockBumpResponse>>((resolve) => {
      finishEditorBump = () => resolve(mockBumpResponse());
    }),
);

export const SharedBumpPending: Story = {
  parameters: {
    nextjs: { appDirectory: true, navigation: { pathname: '/en/profile' } },
  },
  render: () => (
    <AppShell
      locale="en"
      isLoggedIn
      currentProfileId="shared-editor-bump"
      bumpRequest={requestEditorBump}
    >
      <ProfileRouteClient
        locale="en"
        userId="shared-editor-bump"
        userDisplayName="Kenji Ito"
        profileId="shared-editor-bump"
        initialValues={sampleProfile}
      />
    </AppShell>
  ),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(
      await canvas.findByRole('button', { name: 'Profile options' }),
    );
    const options = within(
      await screen.findByRole('dialog', { name: 'Profile options' }),
    );
    await userEvent.click(options.getByRole('button', { name: /^Bump$/ }));
    await expect(canvas.getByRole('button', { name: /^Bump$/ })).toBeDisabled();
    finishEditorBump();
    await expect(
      await canvas.findByRole('button', { name: /^Next bump in / }),
    ).toBeDisabled();
    await expect(requestEditorBump).toHaveBeenCalledOnce();
  },
};

export const CreateMode: Story = {
  args: { mode: 'create', userId: 'create-mode-story' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.getByText('Create your language profile'),
    ).toBeInTheDocument();
    await expect(
      canvas.queryByRole('button', { name: 'Profile options' }),
    ).not.toBeInTheDocument();

    await expect(
      canvas.queryByRole('button', { name: 'Publish profile' }),
    ).not.toBeInTheDocument();

    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;
    setFieldValue(bio, sampleProfile.bio);

    await expect(
      await canvas.findByRole('button', { name: 'Publish profile' }),
    ).toBeEnabled();
  },
};

export const CreateModeMobile: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { mode: 'create', userId: 'create-mode-mobile-story' },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    const guide = await screen.findByRole('dialog', {
      name: 'Native language',
    });
    await userEvent.click(within(guide).getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    await expect(
      canvas.queryByRole('button', { name: 'Profile options' }),
    ).not.toBeInTheDocument();

    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;
    setFieldValue(bio, sampleProfile.bio);

    await expect(
      await canvas.findByRole('button', { name: 'Publish' }),
    ).toBeInTheDocument();
  },
};

export const GuideFromPreview: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const draft = Array(9).fill('I am learning Japanese.').join('\n');
    setFieldValue(
      (await canvas.findByLabelText('Bio')) as HTMLTextAreaElement,
      draft,
    );
    await userEvent.click(canvas.getByRole('button', { name: 'Preview' }));
    await userEvent.click(canvas.getByRole('button', { name: 'Guide' }));
    const dialog = await screen.findByRole('dialog', {
      name: 'Native language',
    });
    await expect(
      canvasElement.querySelector('[data-guide="native"]'),
    ).toBeInTheDocument();
    for (let step = 1; step < 10; step++) {
      await userEvent.click(
        within(dialog).getByRole('button', { name: 'Next' }),
      );
      if (step === 2) {
        const section = canvasElement
          .querySelector('[data-guide="bio"]')
          ?.closest('section');
        await waitFor(() => {
          expect(section).toBeInTheDocument();
          expect(Number(getComputedStyle(dialog).zIndex)).toBeGreaterThan(
            Number(getComputedStyle(section as HTMLElement).zIndex),
          );
        });
      }
    }
    await expect(
      within(dialog).getByText(/Only public profiles/),
    ).toBeInTheDocument();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await expect(canvas.getByLabelText('Bio')).toHaveValue(draft);
  },
};

export const PreviewVoicePlayback: Story = {
  args: {
    premium: true,
    profileId: 'voice-preview-story',
    initialValues: { ...sampleProfile, voiceIntroSeconds: 8 },
  },
  beforeEach: stubPlayback(),
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(
      (await canvas.findAllByRole('button', { name: 'Play voice intro' })).at(
        -1,
      ) as HTMLElement,
    );

    await expect(
      await canvas.findByRole('button', { name: 'Stop voice intro' }),
    ).toBeInTheDocument();
    await expect(
      canvasElement.querySelectorAll('.animate-voiceBar').length,
    ).toBeGreaterThan(0);

    fireEvent.click(canvas.getByRole('button', { name: 'Stop voice intro' }));

    await waitFor(() =>
      expect(
        canvas.getAllByRole('button', { name: 'Play voice intro' }),
      ).toHaveLength(2),
    );
    await expect(canvasElement.querySelector('.animate-voiceBar')).toBeNull();
  },
};

export const RemovingVoiceIntroIsADraft: Story = {
  args: {
    premium: true,
    profileId: 'voice-draft-story',
    initialValues: { ...sampleProfile, voiceIntroSeconds: 8 },
  },
  beforeEach: stubPlayback(),
  play: async ({ canvasElement, args }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.queryByRole('button', { name: 'Discard' }),
    ).not.toBeInTheDocument();
    fireEvent.click(
      await canvas.findByRole('button', { name: 'Remove voice intro' }),
    );
    await expect(
      await canvas.findByText(
        'Record a short voice intro up to 20 seconds long.',
      ),
    ).toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();

    fireEvent.click(await canvas.findByRole('button', { name: 'Discard' }));
    await expect(
      await canvas.findByText('Your 8-second intro is live on your card.'),
    ).toBeInTheDocument();

    fireEvent.click(
      await canvas.findByRole('button', { name: 'Remove voice intro' }),
    );
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ voiceIntroSeconds: 0 }),
        null,
        true,
      ),
    );
  },
};

const mockVoiceRecording = () => {
  const restorePlayback = stubPlayback()();
  const { mediaDevices } = navigator;
  let audio: AudioContext | undefined;
  Object.defineProperty(navigator, 'mediaDevices', {
    value: {
      getUserMedia: async () => {
        audio = new AudioContext();
        const destination = audio.createMediaStreamDestination();
        const oscillator = audio.createOscillator();
        oscillator.connect(destination);
        oscillator.start();
        await audio.resume();
        return destination.stream;
      },
    },
    configurable: true,
  });
  return () => {
    void audio?.close();
    restorePlayback();
    Object.defineProperty(navigator, 'mediaDevices', {
      value: mediaDevices,
      configurable: true,
    });
  };
};

export const PreviewPlaysPendingVoiceClip: Story = {
  args: {
    premium: true,
    initialValues: sampleProfile,
    onSubmit: fn(() => new Promise<void>(() => {})),
  },
  beforeEach: mockVoiceRecording,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    await expect(
      canvas.queryByRole('button', { name: 'Play voice intro' }),
    ).not.toBeInTheDocument();

    fireEvent.click(
      (await canvas.findAllByRole('button', { name: 'Record voice intro' }))[0],
    );
    await new Promise((resolve) => setTimeout(resolve, 1200));
    fireEvent.click(
      (await canvas.findAllByRole('button', { name: 'Stop recording' }))[0],
    );

    fireEvent.click(
      (await canvas.findAllByRole('button', { name: 'Play voice intro' })).at(
        -1,
      ) as HTMLElement,
    );

    await expect(
      await canvas.findByRole('button', { name: 'Stop voice intro' }),
    ).toBeInTheDocument();
    await expect(
      canvasElement.querySelectorAll('.animate-voiceBar').length,
    ).toBeGreaterThan(0);
    await expect(
      [...clips].some((clip) => clip.src.startsWith('data:audio/')),
    ).toBe(true);

    const discardButtons = canvas.getAllByRole('button', { name: 'Discard' });
    await expect(discardButtons).toHaveLength(2);
    for (const button of discardButtons) await expect(button).toBeEnabled();
    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(async () => {
      for (const button of discardButtons) await expect(button).toBeDisabled();
    });
    await expect(
      canvas.getByRole('button', { name: 'Record voice intro' }),
    ).toBeDisabled();
  },
};

export const MobileVoiceDraftSurvivesSheetClose: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { premium: true, initialValues: sampleProfile },
  beforeEach: mockVoiceRecording,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const openVoice = () =>
      fireEvent.click(canvas.getByRole('button', { name: /^Voice intro/ }));
    openVoice();
    const dialog = await screen.findByRole('dialog', { name: 'Voice intro' });
    const editor = within(dialog);
    fireEvent.click(editor.getByRole('button', { name: 'Record voice intro' }));
    const stop = await editor.findByRole('button', { name: 'Stop recording' });
    await new Promise((resolve) => setTimeout(resolve, 1200));
    fireEvent.click(stop);
    await editor.findByRole('button', { name: 'Play voice intro' });
    fireEvent.click(editor.getByRole('button', { name: 'Done' }));
    await waitFor(() => expect(dialog).not.toBeInTheDocument());

    openVoice();
    const reopened = within(
      await screen.findByRole('dialog', { name: 'Voice intro' }),
    );
    await userEvent.click(
      await reopened.findByRole('button', { name: 'Play voice intro' }),
    );
    await expect(
      await reopened.findByRole('button', { name: 'Pause voice intro' }),
    ).toBeInTheDocument();
    const [clip] = clips;
    await waitFor(() => expect(clip.readyState).toBeGreaterThan(0));
    const response = await fetch(clip.src);
    await expect(response.ok).toBe(true);
    await expect((await response.blob()).size).toBeGreaterThan(0);
  },
};

export const MobilePreviewTap: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: {
    premium: true,
    initialValues: { ...sampleProfile, voiceIntroSeconds: 8 },
  },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: 'Preview' }));
    fireEvent.click(
      await canvas.findByRole('button', { name: 'Play voice intro' }),
    );
    await new Promise((resolve) => setTimeout(resolve, 500));
    await expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    fireEvent.click(canvas.getByText(sampleProfile.bio));
    await expect(await screen.findByRole('dialog')).toBeInTheDocument();
  },
};

export const MobilePickListSearchCover: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^Country/ }));
    const sheet = within(await screen.findByRole('dialog'));
    fireEvent.click(sheet.getByRole('button', { name: 'Japan' }));
    const search = await sheet.findByRole('textbox', { name: 'Country' });
    const bar = search.closest('label')?.parentElement as HTMLElement;

    await waitFor(
      () => {
        (bar.parentElement as HTMLElement).scrollTop = 600;
        const { left, top } = bar.getBoundingClientRect();
        expect(document.elementFromPoint(left + 40, top - 2)).toBe(bar);
      },
      { timeout: 5000 },
    );
  },
};

export const MobileFreeTimeSurvivesSheetClose: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const openFreeTime = async () => {
      fireEvent.click(
        await canvas.findByRole('button', { name: /^Free time/ }),
      );
      return within(await screen.findByRole('dialog'));
    };

    let sheet = await openFreeTime();
    fireEvent.click(sheet.getByRole('switch', { name: 'Free time' }));
    await waitFor(() =>
      expect(
        sheet.getByRole('switch', { name: 'Free time' }),
      ).not.toBeChecked(),
    );
    fireEvent.click(sheet.getByRole('button', { name: 'Close' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );

    sheet = await openFreeTime();
    fireEvent.click(sheet.getByRole('switch', { name: 'Free time' }));
    await waitFor(() =>
      expect(sheet.getByRole('switch', { name: 'Free time' })).toBeChecked(),
    );
    await expect(
      sheet.getByRole('button', { name: 'Weekdays' }),
    ).toHaveAttribute('aria-pressed', 'true');
    await expect(sheet.getByRole('button', { name: 'From' })).toHaveTextContent(
      '06:00',
    );
  },
};

export const MobileTimezonePicker: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: {
    initialValues: {
      ...sampleProfile,
      timezone: '',
      displayTimezone: false,
      availability: null,
    },
  },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(
      await canvas.findByRole('switch', { name: 'Show my local time' }),
    );
    const sheet = within(await screen.findByRole('dialog'));
    setFieldValue(
      await sheet.findByRole('textbox', { name: 'Timezone' }),
      'Tokyo',
    );
    fireEvent.click(await sheet.findByRole('button', { name: /Asia\/Tokyo$/ }));
    await waitFor(() =>
      expect(
        sheet.queryByRole('textbox', { name: 'Timezone' }),
      ).not.toBeInTheDocument(),
    );
    await expect(
      sheet.getByRole('switch', { name: 'Display timezone' }),
    ).toBeChecked();
    const row = sheet.getByRole('button', { name: /Asia\/Tokyo$/ });

    fireEvent.click(row);
    setFieldValue(
      await sheet.findByRole('textbox', { name: 'Timezone' }),
      'London',
    );
    fireEvent.click(
      await sheet.findByRole('button', { name: /Europe\/London$/ }),
    );
    fireEvent.click(await sheet.findByRole('button', { name: 'Done' }));
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          timezone: 'Europe/London',
          displayTimezone: true,
        }),
        null,
        false,
      ),
    );
  },
};

const openMobileDiscordCard = async (canvas: ReturnType<typeof within>) => {
  fireEvent.click(await canvas.findByRole('button', { name: /^Layout/ }));
  return within(await screen.findByRole('dialog'));
};

export const MobileSaveDiscordCard: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const sheet = await openMobileDiscordCard(canvas);

    await expect(
      sheet.getByRole('button', { name: 'Classic card' }),
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(sheet.getByRole('button', { name: 'Rank card' }));
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ discordCard: 'rank' }),
        null,
        false,
      ),
    );
  },
};

export const MobileFreePreviewsSupporterDiscordCard: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const sheet = await openMobileDiscordCard(canvas);

    fireEvent.click(
      sheet.getByRole('button', { name: 'Metal card (Supporter)' }),
    );
    await expect(
      await sheet.findByText(/layout is (only )?available with/),
    ).toBeInTheDocument();
    await expect(
      sheet.getByRole('button', { name: 'See Supporter' }),
    ).toBeInTheDocument();
    fireEvent.click(sheet.getByRole('button', { name: 'Cancel preview' }));
    await waitFor(() =>
      expect(
        sheet.queryByText(/layout is (only )?available with/),
      ).not.toBeInTheDocument(),
    );
    await expect(
      sheet.getByRole('button', { name: 'Classic card' }),
    ).toHaveAttribute('aria-pressed', 'true');
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    await expect(
      canvas.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();
  },
};

export const MobileSupporterSavesSupporterDiscordCard: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile, premium: true },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const sheet = await openMobileDiscordCard(canvas);

    fireEvent.click(sheet.getByRole('button', { name: 'Metal card' }));
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    await waitFor(() =>
      expect(screen.queryByRole('dialog')).not.toBeInTheDocument(),
    );
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ discordCard: 'metal' }),
        null,
        false,
      ),
    );
  },
};

const PREVIEW_ONLY_NOTE = 'Preview only. Saving this needs Supporter.';

const pickColour = async (
  canvasElement: HTMLElement,
  pickerName: string,
  hex: string,
) => {
  const body = within(canvasElement.ownerDocument.body);
  await userEvent.click(body.getByRole('button', { name: pickerName }));
  setFieldValue(
    (await body.findByLabelText('Hex colour code')) as HTMLInputElement,
    hex,
  );
  await waitFor(() =>
    expect(body.getByLabelText('Hex colour code')).toHaveValue(hex),
  );
  return body;
};

const previewFreeColours = async (canvasElement: HTMLElement) => {
  const canvas = within(canvasElement);
  const gradient = await pickColour(
    canvasElement,
    'Choose gradient colours',
    '22cc88',
  );
  await waitFor(() =>
    expect(gradient.getByText(PREVIEW_ONLY_NOTE)).toBeVisible(),
  );
  await userEvent.keyboard('{Escape}');
  const accent = await pickColour(
    canvasElement,
    'Choose accent colour',
    '00ffaa',
  );
  await waitFor(() =>
    expect(accent.getByText(PREVIEW_ONLY_NOTE)).toBeVisible(),
  );
  await userEvent.keyboard('{Escape}');
  await waitFor(() =>
    expect(
      canvas.getByRole('button', { name: 'Choose gradient colours' }),
    ).toHaveAttribute('aria-pressed', 'true'),
  );
  await expect(canvas.getByText('custom gradient')).toBeInTheDocument();
  await expect(
    canvas.getByRole('button', { name: /reset to auto/i }),
  ).toBeInTheDocument();
};

export const FreeCustomColourPreview: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await previewFreeColours(canvasElement);

    await expect(
      canvas.queryByRole('button', { name: 'Save' }),
    ).not.toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();

    fireEvent.click(canvas.getByRole('button', { name: 'Sky banner colour' }));
    await waitFor(() =>
      expect(
        canvas.getByRole('button', { name: 'Choose gradient colours' }),
      ).toHaveAttribute('aria-pressed', 'false'),
    );
  },
};

export const FreeCustomColourPreviewBlocksSave: Story = {
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await previewFreeColours(canvasElement);
    fireEvent.click(canvas.getByRole('button', { name: 'Mirror (Supporter)' }));
    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;
    setFieldValue(bio, 'Short');
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));

    const error = 'Preview only. Clear it or choose a Free option to save.';
    await expect(
      await canvas.findByText(
        'Please enter at least 10 characters for your bio.',
      ),
    ).toBeInTheDocument();
    await waitFor(() => expect(canvas.getAllByText(error)).toHaveLength(3));
    await expect(args.onSubmit).not.toHaveBeenCalled();

    setFieldValue(bio, 'A bio edited while previewing custom colours.');
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() => expect(canvas.getAllByText(error)).toHaveLength(3));
    await expect(args.onSubmit).not.toHaveBeenCalled();

    fireEvent.click(canvas.getByRole('button', { name: 'Sky banner colour' }));
    await waitFor(() => expect(canvas.getAllByText(error)).toHaveLength(2));
    fireEvent.click(canvas.getByRole('button', { name: /reset to auto/i }));
    await waitFor(() => expect(canvas.getAllByText(error)).toHaveLength(1));
    fireEvent.click(canvas.getByRole('button', { name: 'Classic card' }));
    await waitFor(() =>
      expect(canvas.queryByText(error)).not.toBeInTheDocument(),
    );

    fireEvent.click(canvas.getByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          bio: 'A bio edited while previewing custom colours.',
          cardColor: DEFAULT_CARD_COLOR,
        }),
        null,
        false,
      ),
    );
    const submitted = JSON.stringify(
      (args.onSubmit as ReturnType<typeof fn>).mock.calls[0],
    );
    await expect(submitted).not.toContain('22cc88');
    await expect(submitted).not.toContain('00ffaa');
  },
};

export const MobileFreeCustomColourPreview: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: 'Card style' }));
    await screen.findByRole('dialog');
    const gradient = await pickColour(
      canvasElement,
      'Choose gradient colours',
      '22cc88',
    );
    await waitFor(() =>
      expect(gradient.getByText(PREVIEW_ONLY_NOTE)).toBeVisible(),
    );
    await userEvent.keyboard('{Escape}');
    await waitFor(() =>
      expect(
        gradient.getByRole('button', { name: 'Choose gradient colours' }),
      ).toHaveAttribute('aria-pressed', 'true'),
    );
    await expect(gradient.getByText('custom gradient')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    const bio = canvas.getByLabelText('Bio') as HTMLTextAreaElement;
    fireEvent.focusIn(bio);
    setFieldValue(bio, 'Short');
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await expect(
      await canvas.findByText(
        'Please enter at least 10 characters for your bio.',
      ),
    ).toBeInTheDocument();
    await expect(
      await canvas.findByText(
        'Preview only. Clear it or choose a Free option to save.',
      ),
    ).toBeInTheDocument();
    await expect(args.onSubmit).not.toHaveBeenCalled();

    setFieldValue(bio, 'A mobile edit that should be kept.');
    fireEvent.click(canvas.getByRole('button', { name: 'Card style' }));
    fireEvent.click(
      await screen.findByRole('button', { name: 'Sky banner colour' }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Done' }));
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));
    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({ bio: 'A mobile edit that should be kept.' }),
        null,
        false,
      ),
    );
  },
};

export const SupporterSavesCustomColours: Story = {
  args: { initialValues: sampleProfile, premium: true },
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await pickColour(canvasElement, 'Choose gradient colours', '22cc88');
    await userEvent.keyboard('{Escape}');
    await pickColour(canvasElement, 'Choose accent colour', '00ffaa');
    await userEvent.keyboard('{Escape}');
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          cardColor: 'custom',
          customGradient: expect.objectContaining({ from: '#22cc88' }),
          accentOverride: '#00ffaa',
        }),
        null,
        false,
      ),
    );
  },
};

const mockTagApi = ({
  parameters,
}: {
  parameters: { relatedTags?: string[] };
}) => {
  const original = globalThis.fetch;
  globalThis.fetch = Object.assign(
    async (...args: Parameters<typeof fetch>) => {
      const url = String(args[0]);
      if (!url.startsWith('/api/tags')) return original(...args);
      return new Response(
        JSON.stringify({
          tags: url.includes('related=')
            ? (parameters.relatedTags ?? [])
            : [
                { tag: 'gaming', count: 40 },
                { tag: 'travel', count: 27 },
              ],
        }),
      );
    },
    { preconnect: original.preconnect },
  );
  return () => {
    globalThis.fetch = original;
  };
};

export const TypedAliasSavesTheDefaultTag: Story = {
  args: { initialValues: sampleProfile },
  beforeEach: mockTagApi,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await addTag(canvas, 'ヴァロ');
    await waitFor(() =>
      expect(canvas.getAllByText('VALORANT').length).toBeGreaterThanOrEqual(1),
    );
    await addTag(canvas, 'valo');
    await waitFor(() =>
      expect(canvas.getByText('This tag has already been added')).toBeVisible(),
    );
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tags: ['Anime', 'Cooking', 'Photography', 'valorant'],
        }),
        null,
        false,
      ),
    );
  },
};

export const TypedSpellingCanBeKept: Story = {
  args: { initialValues: sampleProfile },
  beforeEach: mockTagApi,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const page = within(canvasElement.ownerDocument.body);

    await userEvent.type(
      canvas.getByRole('combobox', { name: 'Tags' }),
      'VALO',
    );
    await userEvent.click(
      await page.findByRole('option', { name: 'Use "VALO" as typed' }),
    );
    await expect(
      canvas.getByRole('button', { name: 'Remove VALO' }),
    ).toBeInTheDocument();
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tags: ['Anime', 'Cooking', 'Photography', 'valorant'],
          tagSpellings: { valorant: { text: 'VALO', locale: 'en' } },
        }),
        null,
        false,
      ),
    );
  },
};

export const AddsARelatedTag: Story = {
  args: { initialValues: sampleProfile },
  parameters: { relatedTags: ['cooking', 'hiking', 'karaoke'] },
  beforeEach: mockTagApi,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);
    const finder = () =>
      within(canvas.getByRole('group', { name: 'Find more tags' }));

    await expect(
      canvas.queryByRole('group', { name: 'Find more tags' }),
    ).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole('combobox', { name: 'Tags' }));
    await expect(
      await within(
        await canvas.findByRole('group', { name: 'Find more tags' }),
      ).findByRole('button', { name: /^Hiking/ }),
    ).toBeVisible();
    await expect(
      finder().queryByRole('button', { name: /^Cooking/ }),
    ).toBeNull();
    await userEvent.click(finder().getByRole('button', { name: /^Hiking/ }));

    await expect(canvas.getByText(/4\/5 tags/)).toBeInTheDocument();
    await waitFor(() =>
      expect(finder().queryByRole('button', { name: /^Hiking/ })).toBeNull(),
    );
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tags: ['Anime', 'Cooking', 'Photography', 'hiking'],
        }),
        null,
        false,
      ),
    );
  },
};

export const SuggestsExistingTags: Story = {
  args: { initialValues: sampleProfile },
  beforeEach: mockTagApi,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    await userEvent.type(
      canvas.getByPlaceholderText('Type a tag and press Enter'),
      'gaming',
    );
    await userEvent.click(
      await screen.findByRole('option', { name: /^Gaming/ }),
    );

    await waitFor(() =>
      expect(canvas.getAllByText('Gaming').length).toBeGreaterThanOrEqual(2),
    );
    await expect(canvas.getByText(/4\/5 tags/)).toBeInTheDocument();
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tags: ['Anime', 'Cooking', 'Photography', 'gaming'],
        }),
        null,
        false,
      ),
    );
  },
};

export const BrowsesTagsWithKeyboard: Story = {
  args: { initialValues: sampleProfile },
  beforeEach: mockTagApi,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    const input = canvas.getByRole('combobox', { name: 'Tags' });
    input.focus();

    const browse = await canvas.findByRole('button', {
      name: 'Browse all tags',
    });
    await userEvent.tab();
    await expect(canvas.getByRole('button', { name: 'Add tag' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('tab', { name: 'Related' })).toHaveFocus();
    await userEvent.tab();
    await expect(canvas.getByRole('tab', { name: 'Popular' })).toHaveFocus();
    await userEvent.tab();
    await expect(browse).toHaveFocus();
    await userEvent.keyboard('{Enter}');

    await expect(
      await canvas.findByRole('button', { name: 'Back' }),
    ).toBeInTheDocument();
    await expect(input).toHaveFocus();
  },
};

export const MobileSuggestsExistingTags: Story = {
  parameters: { viewport: { defaultViewport: 'mobile1' } },
  args: { initialValues: sampleProfile },
  beforeEach: mockTagApi,
  play: async ({ args, canvasElement }) => {
    const canvas = within(canvasElement);

    fireEvent.click(await canvas.findByRole('button', { name: /^Tags/ }));
    const sheet = within(await screen.findByRole('dialog'));
    await userEvent.click(
      sheet.getByPlaceholderText('Type a tag and press Enter'),
    );
    await userEvent.click(
      await screen.findByRole('option', { name: /^Travel/ }),
    );
    await waitFor(() =>
      expect(sheet.getAllByText('Travel').length).toBeGreaterThanOrEqual(1),
    );
    fireEvent.click(sheet.getByRole('button', { name: 'Done' }));
    fireEvent.click(await canvas.findByRole('button', { name: 'Save' }));

    await waitFor(() =>
      expect(args.onSubmit).toHaveBeenCalledWith(
        expect.objectContaining({
          tags: ['Anime', 'Cooking', 'Photography', 'travel'],
        }),
        null,
        false,
      ),
    );
  },
};
