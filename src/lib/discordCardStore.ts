import 'server-only';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { getStore } from '@netlify/blobs';
import {
  discordCardFor,
  discordCardVersion,
  type PublicProfileRow,
} from '@/lib/discordCard';
import en from '@/locales/en.json';

const STORE_TIMEOUT_MS = 3000;

const cards = () =>
  getStore({
    name: 'discord-cards',
    fetch: (globalThis as Record<symbol, unknown>)[
      Symbol.for('nf-not-patched-fetch')
    ] as typeof fetch | undefined,
  });

const attempt = async <Result>(task: () => Promise<Result>) => {
  try {
    return await Promise.race([
      task(),
      delay(STORE_TIMEOUT_MS, null, { ref: false }),
    ]);
  } catch (error) {
    console.error(
      'Card storage failed:',
      error instanceof Error ? error.message : error,
    );
    return null;
  }
};

export const discordCardStoreKey = (row: PublicProfileRow, file: string) => {
  const { banner, accent, data } = discordCardFor(row, new Date(0));
  const drawing = createHash('sha256')
    .update(
      JSON.stringify([
        process.env.DISCORD_CARD_DRAWING,
        en.DiscordCard,
        banner,
        accent,
        data,
      ]),
    )
    .digest('base64url')
    .slice(0, 12);
  return `${row.user.id}/${discordCardVersion(row)}-${drawing}/${file}`;
};

export const readDiscordCardFile = (key: string) =>
  attempt(() => cards().get(key, { type: 'arrayBuffer' }));

export const removeDiscordCardFiles = (userId: string, keep?: string) =>
  attempt(async () => {
    const store = cards();
    const { blobs } = await store.list({ prefix: `${userId}/` });
    await Promise.all(
      blobs
        .filter(({ key }) => !keep || !key.startsWith(keep))
        .map(({ key }) => store.delete(key)),
    );
  });

export const saveDiscordCardFile = async (key: string, body: Uint8Array) => {
  await attempt(() => cards().set(key, new Uint8Array(body).buffer));
  const [userId] = key.split('/');
  await removeDiscordCardFiles(userId, key.slice(0, key.lastIndexOf('/') + 1));
};
