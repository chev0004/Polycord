import { createTranslator } from 'next-intl';
import { countryOptions } from '@/constants';
import type {
  AvailabilityDays,
  AvailabilityPattern,
} from '@/constants/availability';
import {
  getLanguageGreeting,
  getLanguageName,
  getNativeLanguageName,
  Proficiency,
} from '@/constants/languages';
import type { TagSpellings } from '@/lib/defaultTags';
import { tagLabel } from '@/lib/defaultTags';
import en from '@/locales/en.json';
import type {
  DiscordCardAvailability,
  DiscordCardData,
  DiscordCardTarget,
} from './types';

export type DiscordCardLabels = {
  days: Record<AvailabilityDays, string>;
  daysShort: Record<AvailabilityDays, string>;
  anyTime: string;
  levels: Record<Proficiency, string>;
};

const tProfile = createTranslator({
  locale: 'en',
  messages: en,
  namespace: 'Profile',
});
const tCard = createTranslator({
  locale: 'en',
  messages: en,
  namespace: 'DiscordCard',
});

export const ENGLISH_CARD_LABELS: DiscordCardLabels = {
  days: {
    any: tProfile('availabilityDayAny'),
    weekdays: tProfile('availabilityDayWeekdays'),
    weekends: tProfile('availabilityDayWeekends'),
  },
  daysShort: {
    any: tCard('abbrAny'),
    weekdays: tCard('abbrWeekdays'),
    weekends: tCard('abbrWeekends'),
  },
  anyTime: tProfile('availabilityAnyTime'),
  levels: {
    [Proficiency.BEGINNER]: tProfile('proficiencyOptionBeginner'),
    [Proficiency.INTERMEDIATE]: tProfile('proficiencyOptionIntermediate'),
    [Proficiency.ADVANCED]: tProfile('proficiencyOptionAdvanced'),
    [Proficiency.NATIVE_LEVEL]: tProfile('proficiencyOptionNativeLevel'),
  },
};

type BuildDiscordCardDataInput = {
  name: string;
  handle?: string;
  avatarUrl?: string;
  primaryLanguage: string;
  targetLanguages: { language: string; level?: string }[];
  tags: string[];
  tagSpellings?: TagSpellings;
  availability?: AvailabilityPattern | null;
  country?: string;
  time?: string;
  locale: string;
  labels: DiscordCardLabels;
};

const LEVEL_STEPS: Record<Proficiency, number> = {
  [Proficiency.BEGINNER]: 1,
  [Proficiency.INTERMEDIATE]: 2,
  [Proficiency.ADVANCED]: 3,
  [Proficiency.NATIVE_LEVEL]: 4,
};

const isProficiency = (value: string): value is Proficiency =>
  value in LEVEL_STEPS;

export const getInitials = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

const buildAvailability = (
  pattern: AvailabilityPattern,
  labels: DiscordCardLabels,
): DiscordCardAvailability => {
  const days = labels.days[pattern.days] ?? labels.days.any;
  const range = pattern.anyTime
    ? labels.anyTime
    : `${pattern.from}–${pattern.to}`;

  return {
    days,
    range,
    text:
      pattern.anyTime && pattern.days === 'any'
        ? labels.anyTime
        : `${days} ${pattern.anyTime ? `· ${labels.anyTime}` : range}`,
    short: `${days} ${range}`,
    abbr: `${labels.daysShort[pattern.days] ?? labels.daysShort.any} ${range}`,
  };
};

const buildTarget = (
  row: { language: string; level?: string },
  locale: string,
  labels: DiscordCardLabels,
): DiscordCardTarget => ({
  name: getLanguageName(row.language, locale),
  script: getNativeLanguageName(row.language),
  code: row.language.toUpperCase(),
  greeting: getLanguageGreeting(row.language),
  level: row.level && isProficiency(row.level) ? labels.levels[row.level] : '',
  steps: row.level && isProficiency(row.level) ? LEVEL_STEPS[row.level] : 0,
});

export const buildDiscordCardData = ({
  name,
  handle,
  avatarUrl,
  primaryLanguage,
  targetLanguages,
  tags,
  tagSpellings,
  availability,
  country,
  time,
  locale,
  labels,
}: BuildDiscordCardDataInput): DiscordCardData => ({
  name,
  handle: handle ? `@${handle}` : '',
  avatarUrl,
  initials: getInitials(name),
  native: {
    name: primaryLanguage ? getLanguageName(primaryLanguage, locale) : '',
    script: primaryLanguage ? getNativeLanguageName(primaryLanguage) : '',
    code: primaryLanguage.toUpperCase(),
    greeting: primaryLanguage ? getLanguageGreeting(primaryLanguage) : '',
  },
  targets: targetLanguages
    .filter((row) => row.language)
    .map((row) => buildTarget(row, locale, labels)),
  tags: tags.map((tag) => tagLabel(tag, locale, tagSpellings)),
  availability: availability
    ? buildAvailability(availability, labels)
    : undefined,
  country: country
    ? (countryOptions(locale).find((option) => option.value === country)
        ?.label ?? country)
    : '',
  time: time ?? '',
});
