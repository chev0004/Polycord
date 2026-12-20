import 'server-only';

import { getUserByDiscordId, isBlockedEitherWay } from '@/db';
import { receiveProfileView } from './profileView';

export const receiveBotProfileView = async ({
  ownerUserId,
  synthetic,
  viewerDiscordUserId,
}: {
  ownerUserId: string;
  synthetic: boolean;
  viewerDiscordUserId: string;
}) => {
  if (synthetic) return;
  const viewer = await getUserByDiscordId(viewerDiscordUserId);
  if (
    viewer &&
    (viewer.id === ownerUserId ||
      (await isBlockedEitherWay(viewer.id, ownerUserId)))
  )
    return;
  await receiveProfileView({
    ownerUserId,
    synthetic,
    viewerDiscordUserId,
    viewer: viewer && {
      name: viewer.displayName,
      avatarUrl: viewer.avatarUrl ?? undefined,
      accountId: viewer.id,
    },
  });
};
