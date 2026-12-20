import 'server-only';

import { getUserByDiscordId } from '@/db';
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
  const viewer = await getUserByDiscordId(viewerDiscordUserId);
  await receiveProfileView({
    ownerUserId,
    synthetic,
    viewer: viewer && {
      name: viewer.displayName,
      avatarUrl: viewer.avatarUrl ?? undefined,
      accountId: viewer.id,
    },
  });
};
