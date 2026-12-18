import { expect, mock, test } from 'bun:test';

process.env.DATABASE_URL = 'postgresql://localhost/unused';
process.env.POLYCORD_PREMIUM_USER_IDS = 'override-id';
mock.module('server-only', () => ({}));
const { discordCardFor } = await import('../src/lib/discordCard');
const { discordCardFromLookup } = await import(
  '../src/features/Profile/DiscordCard/lookup'
);

const NOW = new Date('2026-12-18T03:04:05Z');
const hour = 3_600_000;
const later = new Date(NOW.getTime() + hour);
const earlier = new Date(NOW.getTime() - hour);

const user = (extra = {}) => ({
  id: 'u1',
  discordUserId: '100',
  discordUsername: 'alex',
  displayName: 'Alex Smith',
  avatarUrl: 'https://cdn.discordapp.com/avatars/100/abc.gif?size=128',
  suspendedUntil: null,
  bannedAt: null,
  isSynthetic: false,
  premiumGrantedUntil: null,
  discordSupporterRole: false,
  discordPaidUntil: null,
  discordAppSubscribed: false,
  discordAppUntil: null,
  ...extra,
});

const profile = (extra = {}) => ({
  id: 'p1',
  userId: 'u1',
  allowAnonymousCopy: true,
  displayTimezone: true,
  displayAvailability: true,
  primaryLanguage: 'en',
  targetLanguage: 'es',
  proficiencyLevel: 'intermediate',
  availability: 'flexible',
  availabilityDays: 'weekdays',
  availabilityFrom: '18:00',
  availabilityTo: '22:00',
  availabilityAnyTime: false,
  tags: [
    'Cooking',
    'Travel',
    'Hiking',
    'Anime',
    'Gaming',
    'Music',
    'Art',
    'Film',
  ],
  cardColor: null,
  customGradientFrom: null,
  customGradientTo: null,
  accentOverride: null,
  discordCard: null,
  country: 'US',
  timezone: 'America/New_York',
  boostedUntil: null,
  voiceIntroSeconds: null,
  bio: 'private biography text',
  lastBumpedAt: null,
  ...extra,
});

const targets = [
  { language: 'es', level: 'intermediate' },
  { language: 'ja', level: 'beginner' },
  { language: 'fr', level: 'advanced' },
];

const lookupOf = ({ user, profile, targetLanguages }) => ({
  profileId: profile.id,
  discordUserId: user.discordUserId,
  displayName: user.displayName,
  discordUsername: user.discordUsername,
  avatarUrl: user.avatarUrl,
  premiumGrantedUntil: user.premiumGrantedUntil?.toISOString() ?? null,
  discordSupporterRole: user.discordSupporterRole,
  discordPaidUntil: user.discordPaidUntil?.toISOString() ?? null,
  discordAppSubscribed: user.discordAppSubscribed,
  discordAppUntil: user.discordAppUntil?.toISOString() ?? null,
  allowAnonymousCopy: profile.allowAnonymousCopy,
  displayTimezone: profile.displayTimezone,
  displayAvailability: profile.displayAvailability,
  primaryLanguage: profile.primaryLanguage,
  targetLanguage: profile.targetLanguage,
  proficiencyLevel: profile.proficiencyLevel,
  targetLanguages: targetLanguages ?? [],
  tags: profile.tags,
  country: profile.country,
  timezone: profile.timezone,
  availability: profile.availability,
  availabilityDays: profile.availabilityDays,
  availabilityFrom: profile.availabilityFrom,
  availabilityTo: profile.availabilityTo,
  availabilityAnyTime: profile.availabilityAnyTime,
  cardColor: profile.cardColor,
  customGradientFrom: profile.customGradientFrom,
  customGradientTo: profile.customGradientTo,
  accentOverride: profile.accentOverride,
  discordCard: profile.discordCard,
});

const cases = {
  'free member with three targets': {},
  'legacy single target without target rows': { rows: [] },
  'granted Premium with a custom theme': {
    user: { premiumGrantedUntil: later },
    profile: {
      cardColor: 'custom',
      customGradientFrom: '#112233',
      customGradientTo: '#445566',
      accentOverride: '#abcdef',
      discordCard: 'now-playing',
    },
  },
  'expired grant falls back to free limits': {
    user: { premiumGrantedUntil: earlier },
    profile: { discordCard: 'orbit' },
  },
  'supporter role': {
    user: { discordSupporterRole: true },
    profile: { discordCard: 'split-flap' },
  },
  'paid purchase still running': { user: { discordPaidUntil: later } },
  'app subscription': { user: { discordAppSubscribed: true } },
  'app subscription ended': { user: { discordAppUntil: earlier } },
  'configured override id': {
    user: { discordUserId: 'override-id' },
    profile: { discordCard: 'greeting' },
  },
  'hidden handle timezone and availability': {
    profile: {
      allowAnonymousCopy: false,
      displayTimezone: false,
      displayAvailability: false,
    },
  },
  'legacy availability preset': {
    profile: {
      availabilityDays: null,
      availabilityFrom: null,
      availabilityTo: null,
      availability: 'weeknights',
    },
  },
  'any time availability': {
    profile: {
      availabilityAnyTime: true,
      availabilityFrom: null,
      availabilityTo: null,
    },
  },
  'no country and no timezone': { profile: { country: null, timezone: null } },
  'unknown tags and duplicates': {
    profile: { tags: ['cooking', 'Cooking', 'unlisted tag'] },
  },
  'static avatar and missing avatar': { user: { avatarUrl: null } },
};

for (const [
  name,
  { user: userExtra, profile: profileExtra, rows },
] of Object.entries(cases)) {
  test(`bot lookup builds the same card as the website for ${name}`, () => {
    const row = {
      user: user(userExtra),
      profile: profile(profileExtra),
      targetLanguages: rows ?? targets,
    };
    const lookup = lookupOf({ ...row, targetLanguages: rows ?? targets });
    const legacy = rows
      ? {
          ...row,
          targetLanguages: [
            {
              language: row.profile.targetLanguage,
              level: row.profile.proficiencyLevel,
            },
          ],
        }
      : row;
    expect(discordCardFromLookup(lookup, NOW)).toEqual(
      discordCardFor(legacy, NOW),
    );
  });
}
