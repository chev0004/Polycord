import { z } from 'zod';
import {
  consumeRateLimit,
  getProfileAvatar,
  peekRateLimit,
  replaceProfileAvatar,
} from '@/db';
import { scopedRoute } from '@/db/client';
import { discordAvatarUrl, getSessionAccountId } from '@/lib/auth';
import { requestIp, withinRateLimit } from '@/lib/rateLimit';

const input = z.object({
  profileId: z.uuid(),
  avatarUrl: z
    .string()
    .regex(
      /^https:\/\/cdn\.discordapp\.com\/avatars\/\d{1,20}\/(?:a_)?[a-f0-9]{32}\.(?:gif|png)\?size=128$/,
    ),
});
const discordUser = z.object({
  id: z.string(),
  avatar: z
    .string()
    .regex(/^(?:a_)?[a-f0-9]{32}$/)
    .nullable(),
});
const cooldown = 15 * 60_000;
const reply = (avatarUrl: string | null, status = 200) =>
  Response.json(
    { avatarUrl },
    { status, headers: { 'Cache-Control': 'no-store' } },
  );

async function lookup(id: string, previous: string, token: string) {
  const options = {
    cache: 'no-store',
    redirect: 'error',
    signal: AbortSignal.timeout(5000),
  } as const;
  const check = await fetch(previous, { ...options, method: 'HEAD' });
  if (check.status !== 404) return check.ok ? previous : undefined;

  const response = await fetch(`https://discord.com/api/v10/users/${id}`, {
    ...options,
    headers: { Authorization: `Bot ${token}` },
  });
  if (!response.ok) return;
  const user = discordUser.parse(await response.json());
  if (user.id !== id) return;
  return user.avatar ? discordAvatarUrl(id, user.avatar) : null;
}

export const POST = scopedRoute(async (request: Request) => {
  const parsed = input.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return reply(null, 400);
  if (!(await withinRateLimit('avatar', { ip: requestIp(request) })))
    return reply(null, 429);

  const { profileId, avatarUrl } = parsed.data;
  const viewer = await getSessionAccountId();
  const user = await getProfileAvatar(profileId, viewer);
  if (!user) return reply(null, 404);
  if (user.avatarUrl !== avatarUrl) return reply(user.avatarUrl);
  const token = process.env.DISCORD_BOT_TOKEN;
  if (!token || avatarUrl.split('/')[4] !== user.discordUserId)
    return reply(null);

  const failure = await peekRateLimit('avatar-failure', user.id, 1, cooldown);
  if (!failure.allowed) return reply(null);
  const claim = await consumeRateLimit('avatar-repair', user.id, 1, 30_000);
  if (!claim.allowed) return reply(null, 202);

  const next = await lookup(user.discordUserId, avatarUrl, token).catch(
    () => undefined,
  );
  if (next === undefined || next === avatarUrl) {
    await consumeRateLimit('avatar-failure', user.id, 1, cooldown);
    return reply(next ?? null);
  }
  if (await replaceProfileAvatar(user.id, avatarUrl, next)) return reply(next);
  const current = await getProfileAvatar(profileId, viewer);
  return reply(current?.avatarUrl ?? null);
});
