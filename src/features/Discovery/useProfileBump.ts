'use client';

import { useTranslations } from 'next-intl';
import { useSyncExternalStore } from 'react';
import type { ToastData } from '@/hooks/useToast';
import {
  BumpProfileError,
  type BumpProfileResponse,
  bumpProfileRequest,
} from './bumpProfileRequest';

const BUMP_TOAST_DURATION = 4000;
const bumpCooldown = (error: unknown) =>
  error instanceof BumpProfileError && error.status === 429
    ? error.remainingMs
    : undefined;

type BumpState = {
  isBumping: boolean;
  readyAt?: string;
  serverReadyAt?: string;
  lastBump?: BumpProfileResponse;
};

const sessionBumps = new Map<string, BumpState>();
const bumpListeners = new Set<() => void>();

const subscribeToBumps = (listener: () => void) => {
  bumpListeners.add(listener);
  return () => bumpListeners.delete(listener);
};

type UseProfileBumpOptions = {
  profileId?: string;
  readyAt?: string;
  avatarUrl?: string;
  addToast: (toast: Omit<ToastData, 'id'>) => void;
  request?: () => Promise<BumpProfileResponse>;
  onMakePublic?: () => void;
};

export const useProfileBump = ({
  profileId,
  readyAt: initialReadyAt,
  avatarUrl,
  addToast,
  request = bumpProfileRequest,
  onMakePublic,
}: UseProfileBumpOptions) => {
  const t = useTranslations('Discovery');
  const getBumpState = () =>
    profileId ? sessionBumps.get(profileId) : undefined;
  const sessionBump = useSyncExternalStore(
    subscribeToBumps,
    getBumpState,
    () => undefined,
  );
  const resolveDeadline = (state?: BumpState) =>
    state?.readyAt &&
    (!initialReadyAt || state.serverReadyAt === initialReadyAt)
      ? state.readyAt
      : initialReadyAt;
  const readyAt = resolveDeadline(sessionBump);

  const formatRemaining = (ms: number) => {
    const minutes = Math.max(1, Math.ceil(ms / 60000));
    const hours = Math.floor(minutes / 60);
    const rest = minutes % 60;

    if (hours && rest) {
      return t('bumpCooldownHoursMinutes', { hours, minutes: rest });
    }

    return hours
      ? t('bumpCooldownHours', { count: hours })
      : t('bumpCooldownMinutes', { count: minutes });
  };

  const showPublicProfileGuidance = () => {
    addToast({
      title: t('bumpNeedsProfileTitle'),
      variant: 'info',
      description: t('bumpNeedsProfileDescription'),
      action: onMakePublic
        ? { label: t('bumpMakePublicAction'), onClick: onMakePublic }
        : undefined,
      mobileDescription: t('bumpNeedsProfileDescription'),
      activity: onMakePublic
        ? { actionLabel: t('bumpMakePublicAction'), onOpen: onMakePublic }
        : undefined,
      duration: BUMP_TOAST_DURATION,
    });
  };

  const requestBump = async () => {
    const currentBump = getBumpState();
    const latestReadyAt = resolveDeadline(currentBump);
    if (
      !profileId ||
      currentBump?.isBumping ||
      (latestReadyAt && Date.parse(latestReadyAt) > Date.now())
    ) {
      return;
    }

    const updateBump = (state: BumpState) => {
      sessionBumps.set(profileId, state);
      for (const notify of bumpListeners) notify();
    };
    let deadline = latestReadyAt;
    let lastBump = currentBump?.lastBump;
    updateBump({ ...currentBump, isBumping: true });

    try {
      const result = await request();
      deadline = result.nextBumpAt;
      lastBump = result;
      return result;
    } catch (error) {
      const cooldown = bumpCooldown(error);
      if (cooldown) {
        deadline = new Date(Date.now() + cooldown).toISOString();
      }
      throw error;
    } finally {
      updateBump({
        isBumping: false,
        readyAt: deadline,
        serverReadyAt: initialReadyAt,
        lastBump,
      });
    }
  };

  const bump = async () => {
    if (!profileId) {
      showPublicProfileGuidance();
      return;
    }

    try {
      if (!(await requestBump())) return;
      addToast({
        title: t('bumpSuccessTitle'),
        variant: 'info',
        description: t('bumpSuccessDescription'),
        iconUrl: avatarUrl,
        duration: BUMP_TOAST_DURATION,
      });
    } catch (error) {
      if (error instanceof BumpProfileError && error.status === 404) {
        showPublicProfileGuidance();
        return;
      }
      const cooldown = bumpCooldown(error);
      addToast({
        title: cooldown ? t('bumpCooldownTitle') : t('bumpErrorTitle'),
        variant: 'error',
        description: cooldown
          ? t('bumpCooldownDescription', { time: formatRemaining(cooldown) })
          : t('bumpErrorDescription'),
        mobileDescription: cooldown
          ? t('bumpCooldownDescription', { time: formatRemaining(cooldown) })
          : undefined,
        duration: BUMP_TOAST_DURATION,
      });
    }
  };

  return {
    bump,
    requestBump,
    readyAt,
    lastBump: sessionBump?.lastBump,
    isBumping: sessionBump?.isBumping ?? false,
  };
};
