import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  recordDiscordPurchase,
  replaceDiscordSupporterRoles,
  setDiscordSupporterRole,
} from '@/db';
import { scopedRoute } from '@/db/client';
import { botUnauthorized, isBotRequest } from '@/lib/botAuth';

export const dynamic = 'force-dynamic';

const noStore = { 'Cache-Control': 'no-store' };

const snowflake = z.string().regex(/^\d{1,20}$/);

const eventSchema = z.discriminatedUnion('type', [
  z.object({
    type: z.literal('role'),
    discordUserId: snowflake,
    held: z.boolean(),
  }),
  z.object({
    type: z.literal('members'),
    discordUserIds: z.array(snowflake),
  }),
  z.object({
    type: z.literal('purchase'),
    discordUserId: snowflake,
    messageId: snowflake,
  }),
]);

const DISCORD_EPOCH_MS = 1420070400000;

const messageDate = (messageId: string) =>
  new Date(Number(BigInt(messageId) >> BigInt(22)) + DISCORD_EPOCH_MS);

const apply = (event: z.infer<typeof eventSchema>) => {
  switch (event.type) {
    case 'role':
      return setDiscordSupporterRole(event.discordUserId, event.held);
    case 'members':
      return replaceDiscordSupporterRoles(event.discordUserIds);
    case 'purchase':
      return recordDiscordPurchase({
        ...event,
        purchasedAt: messageDate(event.messageId),
      });
  }
};

export const POST = scopedRoute(async (request: Request) => {
  if (!isBotRequest(request)) return botUnauthorized();

  const event = eventSchema.safeParse(await request.json().catch(() => null));
  if (!event.success) {
    return NextResponse.json(
      { error: 'Invalid request' },
      { status: 400, headers: noStore },
    );
  }

  try {
    await apply(event.data);
  } catch (error) {
    console.error('Bot supporter event failed', (error as Error).cause);
    return NextResponse.json(
      { error: 'Update failed' },
      { status: 500, headers: noStore },
    );
  }

  return new NextResponse(null, { status: 204, headers: noStore });
});
