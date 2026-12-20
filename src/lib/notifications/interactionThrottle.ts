import 'server-only';

import { createHmac } from 'node:crypto';
import { consumeRateLimit } from '@/db';
import { getRateLimit } from '@/lib/rateLimit';

const allowNotification = async (
  kind: 'copy' | 'share' | 'discord-view',
  subject: string,
): Promise<boolean> => {
  const perKind = getRateLimit('notify-kind');
  const perActor = getRateLimit('notify-actor');
  const kindResult = await consumeRateLimit(
    `notify-kind:${kind}`,
    subject,
    perKind.max,
    perKind.windowMs,
  );

  if (!kindResult.allowed) {
    return false;
  }

  const actorResult = await consumeRateLimit(
    'notify-actor',
    subject,
    perActor.max,
    perActor.windowMs,
  );

  return actorResult.allowed;
};

export const allowInteractionNotification = ({
  kind,
  ownerUserId,
  actorUserId,
  ip,
}: {
  kind: 'copy' | 'share';
  ownerUserId: string;
  actorUserId?: string;
  ip: string | null;
}) =>
  allowNotification(
    kind,
    `${actorUserId ? `user:${actorUserId}` : `ip:${ip ?? 'unknown'}`}>${ownerUserId}`,
  );

export const allowDiscordViewNotification = (
  ownerUserId: string,
  viewerDiscordUserId: string,
) => {
  const key = process.env.POLYCORD_BOT_KEY;
  if (!key) return false;
  const subject = createHmac('sha256', key)
    .update(`discord-view:${ownerUserId}:${viewerDiscordUserId}`)
    .digest('hex');
  return allowNotification('discord-view', `discord:${subject}`);
};
