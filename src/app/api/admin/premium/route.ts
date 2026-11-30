import { NextResponse } from 'next/server';
import { z } from 'zod';
import {
  extendPremiumGrant,
  listModerationUsers,
  logModerationAction,
  type ModerationAction,
  recordDiscordPurchase,
  revokePremiumGrant,
} from '@/db';
import { scopedRoute } from '@/db/client';
import { authorizeOwner, readBody } from '@/lib/admin';
import { toModLogEntry, toModUser } from '@/lib/moderation';
import {
  premiumGrantSchema,
  premiumPurchaseSchema,
  purchaseDate,
  purchaseExpiry,
} from '@/lib/premiumGrant';

const revokeSchema = z.object({ userId: z.uuid() });
const addSchema = z.union([premiumGrantSchema, premiumPurchaseSchema]);

const respond = async (targetUserId: string, entry: ModerationAction) => {
  const [target] = await listModerationUsers([targetUserId]);
  return NextResponse.json({
    users: [toModUser(target)],
    reports: [],
    log: [toModLogEntry(entry)],
  });
};

export const POST = scopedRoute(async (request: Request) => {
  const { currentUser, error } = await authorizeOwner(request);
  if (error) return error;

  const body = await readBody(request, addSchema);
  if (!body) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  if ('purchasedOn' in body) {
    const [target] = await listModerationUsers([body.userId]);
    if (!target) {
      return NextResponse.json({ error: 'User not found' }, { status: 404 });
    }
    await recordDiscordPurchase({
      discordUserId: target.user.discordUserId,
      purchasedAt: purchaseDate(body.purchasedOn),
    });
    return respond(
      body.userId,
      await logModerationAction({
        adminUserId: currentUser.accountId,
        targetUserId: body.userId,
        action: 'premium_purchase',
        expiresAt: purchaseExpiry(body.purchasedOn),
      }),
    );
  }

  const expiresAt = await extendPremiumGrant(
    body.userId,
    body.amount,
    body.unit,
    currentUser.accountId,
  );
  if (!expiresAt) {
    return NextResponse.json({ error: 'User not found' }, { status: 404 });
  }

  return respond(
    body.userId,
    await logModerationAction({
      adminUserId: currentUser.accountId,
      targetUserId: body.userId,
      action: 'premium_grant',
      grant: { amount: body.amount, unit: body.unit },
      expiresAt,
    }),
  );
});

export const DELETE = scopedRoute(async (request: Request) => {
  const { currentUser, error } = await authorizeOwner(request);
  if (error) return error;

  const body = await readBody(request, revokeSchema);
  if (!body) {
    return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
  }

  const revokedUntil = await revokePremiumGrant(body.userId);
  if (!revokedUntil) {
    return NextResponse.json({ error: 'No active grant' }, { status: 404 });
  }

  return respond(
    body.userId,
    await logModerationAction({
      adminUserId: currentUser.accountId,
      targetUserId: body.userId,
      action: 'premium_revoke',
      expiresAt: revokedUntil,
    }),
  );
});
