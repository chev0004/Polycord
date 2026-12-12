import { describe, expect, it } from 'bun:test';
import type { ProfileFormValues } from './schema';
import { profileSchema } from './schema';

const validProfile: ProfileFormValues = {
  isPublic: true,
  allowAnonymousCopy: true,
  displayTimezone: true,
  displayAvailability: true,
  primaryLanguage: 'ja',
  targetLanguages: [{ language: 'en', level: 'intermediate' }],
  bio: 'I am looking for a patient English partner.',
  tags: ['Anime', 'Cooking'],
  country: 'JP',
  timezone: 'Asia/Tokyo',
};

const issueMessages = (values: unknown) => {
  const result = profileSchema.safeParse(values);
  return result.success
    ? []
    : result.error.issues.map((issue) => issue.message);
};

describe('profileSchema', () => {
  it('accepts a valid profile', () => {
    expect(profileSchema.safeParse(validProfile).success).toBe(true);
  });

  it('accepts three-letter language codes', () => {
    expect(
      profileSchema.safeParse({
        ...validProfile,
        primaryLanguage: 'ceb',
        targetLanguages: [{ language: 'yue', level: 'beginner' }],
      }).success,
    ).toBe(true);
  });

  it('requires a known primary language', () => {
    expect(issueMessages({ ...validProfile, primaryLanguage: '' })).toContain(
      'primaryLanguageRequired',
    );
    expect(issueMessages({ ...validProfile, primaryLanguage: 'xx' })).toContain(
      'primaryLanguageInvalid',
    );
  });

  it('requires at least one valid target language', () => {
    expect(issueMessages({ ...validProfile, targetLanguages: [] })).toContain(
      'targetLanguageRequired',
    );
    expect(
      issueMessages({
        ...validProfile,
        targetLanguages: [
          { language: 'en', level: 'intermediate' },
          { language: 'en', level: 'beginner' },
        ],
      }),
    ).toContain('duplicateLanguage');
  });

  it('enforces bio length limits', () => {
    expect(issueMessages({ ...validProfile, bio: 'short' })).toContain(
      'bioTooShort',
    );
    expect(issueMessages({ ...validProfile, bio: 'a'.repeat(501) })).toContain(
      'bioTooLong',
    );
  });

  it('validates and returns the normalized bio', () => {
    expect(issueMessages({ ...validProfile, bio: '12345\n\n\n67' })).toContain(
      'bioTooShort',
    );
    expect(
      issueMessages({ ...validProfile, bio: '\u200b'.repeat(10) }),
    ).toContain('bioRequired');
    expect(
      profileSchema.parse({ ...validProfile, bio: 'hello\r\n\n\nworld' }).bio,
    ).toBe('hello\n\nworld');
  });

  it('limits a bio to nine lines after normalising', () => {
    const lines = (count: number) => Array(count).fill('hello').join('\n');
    expect(issueMessages({ ...validProfile, bio: lines(250) })).toContain(
      'bioTooManyLines',
    );
    expect(issueMessages({ ...validProfile, bio: lines(10) })).toContain(
      'bioTooManyLines',
    );
    expect(issueMessages({ ...validProfile, bio: lines(9) })).not.toContain(
      'bioTooManyLines',
    );
    expect(
      issueMessages({
        ...validProfile,
        bio: `hello\n${'\n'.repeat(60)}there friend`,
      }),
    ).not.toContain('bioTooManyLines');
  });

  it('enforces tag rules', () => {
    expect(issueMessages({ ...validProfile, tags: ['a'] })).toContain(
      'tagTooShort',
    );
    expect(
      issueMessages({ ...validProfile, tags: ['anime', 'Anime'] }),
    ).toContain('duplicateTag');
  });

  it('rejects invalid timezones', () => {
    expect(
      profileSchema.safeParse({ ...validProfile, timezone: 'Not/AZone' })
        .success,
    ).toBe(false);
  });

  it('accepts known discord card layouts and rejects unknown ones', () => {
    expect(
      profileSchema.safeParse({ ...validProfile, discordCard: 'metal' })
        .success,
    ).toBe(true);
    expect(
      profileSchema.safeParse({ ...validProfile, discordCard: 'unknown' })
        .success,
    ).toBe(false);
  });

  it('treats the discord card as optional', () => {
    const { discordCard } = profileSchema.parse(validProfile);

    expect(discordCard).toBeUndefined();
  });
});
