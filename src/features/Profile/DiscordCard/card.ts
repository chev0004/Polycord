import type { AvailabilityPattern } from '@/constants/availability';
import type { DiscordCardLayout } from '@/constants/discordCards';
import { formatCurrentTime } from '@/constants/languages';
import type { CardTheme } from '@/features/Discovery/cardTheme';
import type { TagSpellings } from '@/lib/defaultTags';
import { buildDiscordCardData, ENGLISH_CARD_LABELS } from './data';

export type CardProfile = {
  displayName: string;
  discordUsername?: string;
  avatarUrl?: string;
  primaryLanguage: string;
  targetLanguages: { language: string; level?: string }[];
  tags: string[];
  tagSpellings?: TagSpellings;
  country?: string;
  timezone?: string;
  availability?: AvailabilityPattern | null;
};

const imageAvatar = (url?: string) =>
  url?.replace(/\.gif\?/, '.png?').replace(/size=\d+/, 'size=512');

export const discordCardOf = (
  layout: DiscordCardLayout,
  theme: CardTheme,
  profile: CardProfile,
  now: Date,
) => ({
  layout,
  banner: theme.banner,
  accent: theme.accent,
  data: buildDiscordCardData({
    name: profile.displayName,
    handle: profile.discordUsername,
    avatarUrl: imageAvatar(profile.avatarUrl),
    primaryLanguage: profile.primaryLanguage,
    targetLanguages: profile.targetLanguages,
    tags: profile.tags,
    tagSpellings: profile.tagSpellings,
    availability: profile.availability,
    country: profile.country,
    time: profile.timezone
      ? formatCurrentTime(profile.timezone, '24hr', 'en', now)
      : undefined,
    locale: 'en',
    labels: ENGLISH_CARD_LABELS,
  }),
});

export const discordCardExtension = ({
  layout,
  data,
}: ReturnType<typeof discordCardOf>) =>
  layout === 'now-playing' || data.targets.length > 1 ? 'gif' : 'png';
