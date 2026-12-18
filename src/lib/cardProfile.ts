import {
  type AvailabilityPattern,
  availabilityPresetToPattern,
} from '@/constants/availability';
import { isValidAvailability } from '@/constants/languages';
import {
  type CardTheme,
  CUSTOM_CARD_THEME_ID,
  findCardTheme,
  getCustomCardTheme,
  getFreeCardTheme,
  PREMIUM_CARD_THEMES,
} from '@/features/Discovery/cardTheme';

type ThemeFields = {
  cardColor: string | null;
  customGradientFrom: string | null;
  customGradientTo: string | null;
  accentOverride: string | null;
};

type AvailabilityFields = {
  availability: string;
  availabilityDays: string | null;
  availabilityFrom: string | null;
  availabilityTo: string | null;
  availabilityAnyTime: boolean;
};

export const toCardTheme = (
  profile: ThemeFields,
  premium: boolean,
): CardTheme => {
  let theme: CardTheme | undefined;

  if (profile.cardColor === CUSTOM_CARD_THEME_ID) {
    theme =
      premium && profile.customGradientFrom && profile.customGradientTo
        ? getCustomCardTheme({
            from: profile.customGradientFrom,
            to: profile.customGradientTo,
          })
        : undefined;
  } else if (
    profile.cardColor &&
    (premium ||
      !PREMIUM_CARD_THEMES.some(
        (candidate) => candidate.id === profile.cardColor,
      ))
  ) {
    theme = findCardTheme(profile.cardColor);
  }

  theme ??= getFreeCardTheme(0);

  if (premium && profile.accentOverride) {
    return { ...theme, accent: profile.accentOverride };
  }

  return theme;
};

export const toAvailabilityPattern = (
  profile: AvailabilityFields,
): AvailabilityPattern | undefined => {
  if (profile.availabilityDays) {
    return {
      days: profile.availabilityDays as AvailabilityPattern['days'],
      from: profile.availabilityFrom ?? '',
      to: profile.availabilityTo ?? '',
      anyTime: profile.availabilityAnyTime || undefined,
    };
  }

  if (
    isValidAvailability(profile.availability) &&
    profile.availability !== 'flexible'
  ) {
    return availabilityPresetToPattern(profile.availability);
  }

  return undefined;
};
