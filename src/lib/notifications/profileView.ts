import 'server-only';

import {
  createNotification,
  getUserSettingsByUserId,
  hasRecentViewNotification,
  recordProfileInteraction,
} from '@/db';
import type { getCurrentUser } from '@/lib/auth';

const VIEW_DEDUPE_WINDOW_MS = 60 * 60 * 1000;

type ProfileViewActor = {
  id: string;
  name: string;
  avatarUrl: string | null;
};

export const notifyProfileView = async ({
  ownerUserId,
  actor,
  isGuest,
}: {
  ownerUserId: string;
  actor: ProfileViewActor | null;
  isGuest: boolean;
}): Promise<void> => {
  try {
    const windowStart = new Date(Date.now() - VIEW_DEDUPE_WINDOW_MS);
    const duplicate = await hasRecentViewNotification(
      ownerUserId,
      actor?.id ?? null,
      windowStart,
    );

    if (duplicate) {
      return;
    }

    await createNotification({
      userId: ownerUserId,
      kind: 'view',
      actorUserId: actor?.id ?? null,
      actorName: actor?.name ?? null,
      actorAvatarUrl: actor?.avatarUrl ?? null,
      isGuest,
    });
  } catch (error) {
    console.error('profile view notification failed', error);
  }
};

export type Viewer = Awaited<ReturnType<typeof getCurrentUser>>;

type ViewerIdentity = Pick<
  NonNullable<Viewer>,
  'accountId' | 'name' | 'avatarUrl'
>;

export const interactionActor = async (viewer: ViewerIdentity) => {
  const settings = await getUserSettingsByUserId(viewer.accountId);
  return settings?.hideProfileVisits
    ? null
    : {
        id: viewer.accountId,
        name: viewer.name,
        avatarUrl: viewer.avatarUrl ?? null,
      };
};

export const receiveProfileView = async ({
  ownerUserId,
  synthetic,
  viewer,
}: {
  ownerUserId: string;
  synthetic: boolean;
  viewer: ViewerIdentity | null;
}): Promise<void> => {
  if (synthetic || viewer?.accountId === ownerUserId) {
    return;
  }

  try {
    await recordProfileInteraction(ownerUserId, 'view');
    await notifyProfileView({
      ownerUserId,
      actor: viewer ? await interactionActor(viewer) : null,
      isGuest: viewer === null,
    });
  } catch (error) {
    console.error('profile view failed', error);
  }
};
