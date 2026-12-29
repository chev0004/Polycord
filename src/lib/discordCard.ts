import 'server-only';
import { createHash } from 'node:crypto';
import { resolveDiscordCard } from '@/constants/discordCards';
import { type getPublicProfileById, mapProfileToDiscoveryProfile } from '@/db';
import { getFreeCardTheme } from '@/features/Discovery/cardTheme';
import {
  discordCardExtension,
  discordCardOf,
} from '@/features/Profile/DiscordCard/card';
import {
  ARABIC,
  BUNDLED_SCRIPT_TEXT,
  cardText,
  languageFont,
} from '@/features/Profile/DiscordCard/image/scripts';

export type PublicProfileRow = NonNullable<
  Awaited<ReturnType<typeof getPublicProfileById>>
>;

export const discordCardFor = (row: PublicProfileRow, now = new Date()) => {
  const profile = mapProfileToDiscoveryProfile(row);

  return discordCardOf(
    resolveDiscordCard(row.profile.discordCard, Boolean(profile.premium)),
    profile.cardTheme ?? getFreeCardTheme(0),
    { ...profile, avatarUrl: row.user.avatarUrl ?? undefined },
    now,
  );
};

const DISCORD_CARD_DESIGN = 5;

export const discordCardVersion = (row: PublicProfileRow) => {
  const updated = Math.max(
    row.profile.updatedAt.getTime(),
    row.user.updatedAt.getTime(),
  );
  const { layout, banner, accent, data } = discordCardFor(row);
  const shaped = ARABIC.test(JSON.stringify(data)) ? ['shaped'] : [];
  if (cardText(data).some((text) => BUNDLED_SCRIPT_TEXT.test(text)))
    shaped.push('complex-text-v1');
  if (
    [data.native, ...data.targets].some(
      ({ code }) => languageFont(code) !== 'Zen',
    )
  )
    shaped.push('chinese-font-v1');
  const look = createHash('sha256')
    .update(JSON.stringify([banner, accent, data.avatarUrl, ...shaped]))
    .digest('base64url')
    .slice(0, 8);
  return `${updated.toString(36)}-${layout}-${look}-${DISCORD_CARD_DESIGN}`;
};

export { discordCardExtension };

export const discordCardFilePath = (row: PublicProfileRow, file: string) =>
  `/api/discord-card/${row.profile.id}/${discordCardVersion(row)}/${file}`;

export const discordCardImagePath = (row: PublicProfileRow, now = new Date()) =>
  discordCardFilePath(
    row,
    `${Math.floor(now.getTime() / 60000)}.${discordCardExtension(discordCardFor(row))}`,
  );
