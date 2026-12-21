'use client';

import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { ToastStack } from '@/components/Toast';
import type { DiscoveryProfile } from '@/features/Discovery/ProfileCard';
import { recordProfileShare } from '@/features/Discovery/profileShareRequest';
import { ReportDialog } from '@/features/Discovery/ReportDialog';
import {
  blockProfileRequest,
  ReportProfileError,
  type ReportReason,
  reportProfileRequest,
} from '@/features/Discovery/safetyRequests';
import { buildPublicProfileUrl } from '@/features/Discovery/shareProfile';
import { notifyUsernameCopied } from '@/features/Inbox/notificationRequests';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useToastStack } from '@/hooks/useToast';
import { trackClientEvent } from '@/lib/analytics/client';
import { ANALYTICS_EVENTS } from '@/lib/analytics/events';
import { copyText } from '@/lib/clipboard';

export const useProfileActions = (
  locale: string,
  isLoggedIn: boolean,
  onBlocked: (id: string) => void,
) => {
  const t = useTranslations('Discovery');
  const mobile = useIsMobile();
  const { toasts, addToast, dismissToast } = useToastStack();
  const [reportTarget, setReportTarget] = useState<DiscoveryProfile | null>(
    null,
  );

  const report = (profile: DiscoveryProfile) => {
    if (!isLoggedIn) {
      addToast({
        title: t('reportLoginTitle'),
        variant: 'info',
        description: t('reportLoginDescription'),
        duration: 4000,
      });
      return;
    }
    setReportTarget(profile);
  };

  const submitReport = async (
    reason: ReportReason,
    details: string,
    alsoBlock: boolean,
  ) => {
    if (!reportTarget) return;
    try {
      await reportProfileRequest(reportTarget.id, reason, details || undefined);
      addToast({
        title: t('reportSuccessTitle'),
        variant: 'info',
        description: t('reportSuccessDescription'),
        duration: 4000,
      });
      if (alsoBlock) void block(reportTarget.id);
    } catch (error) {
      const limited =
        error instanceof ReportProfileError && error.status === 429;
      addToast({
        title: limited ? t('reportCooldownTitle') : t('reportErrorTitle'),
        variant: 'error',
        description: limited
          ? t('reportCooldownDescription')
          : t('reportErrorDescription'),
        mobileDescription: limited ? t('reportCooldownDescription') : undefined,
        duration: 4000,
      });
      throw error;
    }
  };

  const block = async (profileId: string) => {
    if (!isLoggedIn) {
      addToast({
        title: t('blockLoginTitle'),
        variant: 'info',
        description: t('blockLoginDescription'),
        duration: 4000,
      });
      return;
    }
    try {
      await blockProfileRequest(profileId, true);
      onBlocked(profileId);
      addToast({
        title: t('blockSuccessTitle'),
        variant: 'info',
        description: t('blockSuccessDescription'),
        duration: 4000,
      });
    } catch {
      addToast({
        title: t('blockErrorTitle'),
        variant: 'error',
        description: t('blockErrorDescription'),
        duration: 4000,
      });
    }
  };

  const share = async (profile: DiscoveryProfile) => {
    const copied = await copyText(buildPublicProfileUrl(locale, profile));
    if (copied) recordProfileShare(profile.id);
    addToast({
      title: t(copied ? 'shareCopiedTitle' : 'shareErrorTitle'),
      description: t(
        copied ? 'shareCopiedDescription' : 'shareErrorDescription',
      ),
      iconUrl: copied ? profile.avatarUrl : undefined,
      variant: copied ? 'info' : 'error',
      duration: 4000,
    });
  };

  const copyUsername = async (
    { id, discordUsername, avatarUrl }: DiscoveryProfile,
    own: boolean,
  ) => {
    if (!discordUsername) return false;
    const copiedToClipboard = await copyText(discordUsername);
    if (copiedToClipboard && !own) {
      trackClientEvent(ANALYTICS_EVENTS.profileUsernameCopy, { profileId: id });
      void notifyUsernameCopied(id).catch(() => {});
    }
    if (copiedToClipboard && !mobile) {
      addToast({
        title: t('copied'),
        variant: 'info',
        description: t('copiedToClipboard', {
          username: discordUsername,
        }),
        iconUrl: avatarUrl,
        duration: 4000,
      });
    }
    return copiedToClipboard;
  };

  return {
    report,
    block,
    share,
    copyUsername,
    addToast,
    feedback: (
      <>
        <ReportDialog
          open={reportTarget !== null}
          onOpenChange={(open) => {
            if (!open) setReportTarget(null);
          }}
          profileName={reportTarget?.displayName}
          onSubmit={submitReport}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    ),
  };
};
