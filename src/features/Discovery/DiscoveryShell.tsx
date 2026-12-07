'use client';

import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/features/Navigation/AppShell';
import { RouteProgressProvider } from '@/features/Navigation/RouteProgress';
import { BrowsingPrivacyNotice } from '@/features/Settings/BrowsingPrivacyNotice';
import { LanguageDisplayProvider } from '@/features/Settings/LanguageDisplay';
import { TimeFormatProvider } from '@/features/Settings/TimeFormat';
import { DiscoveryPage } from './DiscoveryPage';
import { discoveryCache } from './discoveryCache';
import type { DiscoveryViewer } from './discoveryViewer';
import { commitPageNavigation, disableLoadTrace } from './loadTrace';
import { DiscoverySkeletonContext } from './skeletonContext';

export const DiscoveryShell = ({ locale }: { locale: string }) => {
  const [viewer, setViewer] = useState<DiscoveryViewer | null>(() =>
    discoveryCache.viewer(),
  );
  const onViewer = useCallback((data: DiscoveryViewer) => {
    if (data.staff?.role !== 'owner') disableLoadTrace();
    setViewer(data);
  }, []);

  useEffect(() => {
    commitPageNavigation(`/${locale}`);
  }, [locale]);

  useEffect(() => {
    if (viewer && viewer.staff?.role !== 'owner') disableLoadTrace();
  }, [viewer]);

  return (
    <DiscoverySkeletonContext.Provider value={viewer?.skeleton ?? true}>
      <LanguageDisplayProvider value={viewer?.languageDisplay ?? 'long'}>
        <TimeFormatProvider value={viewer?.timeFormat ?? '24hr'}>
          <RouteProgressProvider theme={viewer?.cardTheme}>
            <AppShell
              locale={locale}
              isLoggedIn={viewer?.isLoggedIn ?? false}
              viewerLoading={viewer === null}
              viewerUserId={viewer?.viewerUserId}
              userAvatarUrl={viewer?.userAvatarUrl}
              pendingCases={viewer?.pendingCases}
            >
              {viewer?.browsingPrivacyPending && (
                <BrowsingPrivacyNotice
                  key={viewer.viewerUserId}
                  onSaved={() => {
                    const next = { ...viewer, browsingPrivacyPending: false };
                    discoveryCache.setViewer(next);
                    onViewer(next);
                  }}
                />
              )}
              <DiscoveryPage
                {...viewer}
                locale={locale}
                isLoggedIn={viewer?.isLoggedIn ?? false}
                fetchOnMount
                onViewer={onViewer}
                isLoading={viewer === null}
              />
            </AppShell>
          </RouteProgressProvider>
        </TimeFormatProvider>
      </LanguageDisplayProvider>
    </DiscoverySkeletonContext.Provider>
  );
};
