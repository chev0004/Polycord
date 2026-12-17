'use client';

import { useEffect, useRef } from 'react';
import { discoveryCache } from '@/features/Discovery/discoveryCache';
import { useNavigationBump } from '@/features/Navigation/NavigationBump';
import { useRouteProgressRouter } from '@/features/Navigation/RouteProgress';
import { ProfilePage } from '@/features/Profile';
import { boostProfileRequest } from '@/features/Profile/boostProfileRequest';
import { profileSheetStore } from '@/features/Profile/profileSheetStore';
import type { ProfileFormValues } from '@/features/Profile/schema';
import {
  deleteVoiceIntroRequest,
  saveVoiceIntroRequest,
} from '@/features/Profile/VoiceIntroEditor';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { saveResponseError } from '@/lib/formErrors';

type ProfileRouteClientProps = {
  userId: string;
  boostedUntil?: string;
  boostsRemaining?: number;
  bumpReadyAt?: string;
  initialValues?: ProfileFormValues;
  lastBumpedAt?: string;
  locale: string;
  premium?: boolean;
  profileId?: string;
  stats?: {
    views30d: number;
    copies30d: number;
    shares30d: number;
    saves: number;
  };
  userAvatarUrl?: string;
  userDisplayName: string;
  userUsername?: string;
};

export const ProfileRouteClient = ({
  userId,
  boostedUntil,
  boostsRemaining,
  bumpReadyAt,
  initialValues,
  lastBumpedAt,
  locale,
  premium = false,
  profileId,
  stats,
  userAvatarUrl,
  userDisplayName,
  userUsername,
}: ProfileRouteClientProps) => {
  const router = useRouteProgressRouter();
  const mobile = useIsMobile();
  const navigationBump = useNavigationBump();
  const lastBump = navigationBump?.lastBump;
  const handledBump = useRef(lastBump);
  useEffect(() => {
    if (!lastBump || handledBump.current === lastBump) return;
    handledBump.current = lastBump;
    router.refresh();
  }, [lastBump, router]);

  return (
    <ProfilePage
      key={userId}
      userId={userId}
      boostedUntil={boostedUntil}
      boostsRemaining={boostsRemaining}
      bumpReadyAt={navigationBump?.readyAt ?? bumpReadyAt}
      bumpPending={navigationBump?.isBumping}
      initialValues={initialValues}
      lastBumpedAt={lastBumpedAt}
      onBoostProfile={
        premium && initialValues
          ? async () => {
              const result = await boostProfileRequest();
              router.refresh();
              return result;
            }
          : undefined
      }
      onBumpProfile={
        profileId && navigationBump
          ? async () => Boolean(await navigationBump.requestBump())
          : undefined
      }
      onViewSaved={() => router.push(`/${locale}/saved`)}
      premium={premium}
      profileId={profileId}
      stats={stats}
      userAvatarUrl={userAvatarUrl}
      userDisplayName={userDisplayName}
      userUsername={userUsername}
      onViewPublicProfile={
        profileId
          ? () =>
              mobile
                ? profileSheetStore.open(profileId)
                : router.push(
                    `/${locale}/u/${profileId}?from=${encodeURIComponent(`/${locale}/profile`)}`,
                  )
          : undefined
      }
      onSubmit={async (data, voiceClip, removeVoice) => {
        const response = await fetch('/api/profile', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(data),
        });

        if (!response.ok) {
          throw await saveResponseError(response, 'Profile save failed');
        }

        if (voiceClip) await saveVoiceIntroRequest(voiceClip);
        else if (removeVoice) await deleteVoiceIntroRequest();
        discoveryCache.expire();
        router.refresh();
      }}
      onDeleteProfile={
        initialValues
          ? async () => {
              const response = await fetch('/api/profile', {
                method: 'DELETE',
              });

              if (!response.ok) {
                throw new Error('Profile delete failed');
              }

              discoveryCache.expire();

              router.push(`/${locale}/onboarding`);
              router.refresh();
            }
          : undefined
      }
    />
  );
};
