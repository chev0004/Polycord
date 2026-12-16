import {
  formatTimezone,
  getLanguageName,
  proficiencyOptions,
} from '@/constants/languages';
import { matchDefaultTags, resolveTag } from '@/lib/defaultTags';
import { matchingLanguageCodes } from './languageSearch';
import type { DiscoveryProfile } from './ProfileCard';

export const buildProfileSearchText = (
  profile: DiscoveryProfile,
  locale: string,
): string => {
  const proficiencyLabels = new Map(
    proficiencyOptions(locale).map((option) => [option.value, option.label]),
  );

  const levelLabel = (level?: string) =>
    level ? (proficiencyLabels.get(level) ?? level) : '';

  return [
    profile.displayName,
    profile.discordUsername,
    getLanguageName(profile.primaryLanguage, locale),
    levelLabel(profile.primaryLanguageLevel),
    profile.country ?? '',
    profile.timezone ?? '',
    profile.timezone ? formatTimezone(profile.timezone) : '',
    profile.about ?? '',
    profile.tags.join(' '),
    profile.targetLanguages
      .map(
        (language) =>
          `${getLanguageName(language.language, locale)} ${levelLabel(language.level)}`,
      )
      .join(' '),
  ]
    .join(' ')
    .toLowerCase();
};

export const applyDiscoverySearch = (
  profiles: DiscoveryProfile[],
  query: string,
  locale: string,
): DiscoveryProfile[] => {
  const normalized = query.trim().toLowerCase();

  if (!normalized) {
    return profiles;
  }

  const codes = matchingLanguageCodes(normalized);
  const defaultIds = new Set(matchDefaultTags(normalized).map(({ id }) => id));
  return profiles.filter(
    (profile) =>
      codes.has(profile.primaryLanguage) ||
      profile.targetLanguages.some(({ language }) => codes.has(language)) ||
      profile.tags.some((tag) => defaultIds.has(resolveTag(tag))) ||
      buildProfileSearchText(profile, locale).includes(normalized),
  );
};
