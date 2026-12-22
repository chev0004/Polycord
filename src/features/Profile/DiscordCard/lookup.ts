import { resolveDiscordCard } from '@/constants/discordCards';
import { toAvailabilityPattern, toCardTheme } from '@/lib/cardProfile';
import { normalizeTags, type TagSpellings } from '@/lib/defaultTags';
import { entitlementLimit } from '@/lib/entitlements';
import { isPremiumAccount } from '@/lib/premiumAccount';
import { discordCardOf } from './card';

export type BotCardLookup = {
  profileId: string;
  discordUserId: string;
  displayName: string;
  discordUsername: string;
  avatarUrl: string | null;
  premiumGrantedUntil: string | null;
  discordSupporterRole: boolean;
  discordPaidUntil: string | null;
  discordAppSubscribed: boolean;
  discordAppUntil: string | null;
  allowAnonymousCopy: boolean;
  displayTimezone: boolean;
  displayAvailability: boolean;
  primaryLanguage: string;
  targetLanguage: string;
  proficiencyLevel: string;
  targetLanguages: { language: string; level: string }[];
  tags: string[];
  tagSpellings: TagSpellings;
  country: string | null;
  timezone: string | null;
  availability: string;
  availabilityDays: string | null;
  availabilityFrom: string | null;
  availabilityTo: string | null;
  availabilityAnyTime: boolean;
  cardColor: string | null;
  customGradientFrom: string | null;
  customGradientTo: string | null;
  accentOverride: string | null;
  discordCard: string | null;
};

const dateOf = (value: string | null) => (value ? new Date(value) : null);

export const discordCardFromLookup = (
  lookup: BotCardLookup,
  now = new Date(),
) => {
  const premium = isPremiumAccount({
    discordUserId: lookup.discordUserId,
    premiumGrantedUntil: dateOf(lookup.premiumGrantedUntil),
    discordSupporterRole: lookup.discordSupporterRole,
    discordPaidUntil: dateOf(lookup.discordPaidUntil),
    discordAppSubscribed: lookup.discordAppSubscribed,
    discordAppUntil: dateOf(lookup.discordAppUntil),
  });
  const targets = lookup.targetLanguages.length
    ? lookup.targetLanguages
    : [{ language: lookup.targetLanguage, level: lookup.proficiencyLevel }];

  return discordCardOf(
    resolveDiscordCard(lookup.discordCard, premium),
    toCardTheme(lookup, premium),
    {
      displayName: lookup.displayName,
      discordUsername: lookup.allowAnonymousCopy
        ? lookup.discordUsername
        : undefined,
      avatarUrl: lookup.avatarUrl ?? undefined,
      primaryLanguage: lookup.primaryLanguage,
      targetLanguages: targets.slice(
        0,
        entitlementLimit('profile.targetLanguages', premium),
      ),
      tags: normalizeTags(
        lookup.tags.slice(0, entitlementLimit('profile.tags', premium)),
      ),
      tagSpellings: lookup.tagSpellings,
      country: lookup.country ?? undefined,
      timezone: lookup.displayTimezone
        ? (lookup.timezone ?? undefined)
        : undefined,
      availability: lookup.displayAvailability
        ? toAvailabilityPattern(lookup)
        : undefined,
    },
    now,
  );
};
