'use client';

import { usePathname } from 'next/navigation';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { ToastStack } from '@/components/Toast';
import { StaffPill } from '@/features/Admin/StaffPill';
import type { BumpProfileResponse } from '@/features/Discovery/bumpProfileRequest';
import { useProfileBump } from '@/features/Discovery/useProfileBump';
import { Footer } from '@/features/Footer';
import { WarningNoticeHost } from '@/features/Inbox/WarningNoticeHost';
import { Navbar } from '@/features/Navbar';
import { ProfileSheetHost } from '@/features/Profile/ProfileSheetHost';
import { useProfileSheetLayout } from '@/features/Profile/ProfileSheetLayout';
import { profileSheetStore } from '@/features/Profile/profileSheetStore';
import { useLanguageDisplay } from '@/features/Settings/LanguageDisplay';
import { useTimeFormat } from '@/features/Settings/TimeFormat';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { useToastStack } from '@/hooks/useToast';
import { MobileNavigation } from './MobileNavigation';
import { NavigationBumpContext } from './NavigationBump';
import { useRouteProgressRouter } from './RouteProgress';
import { StaffBackBar } from './StaffBackBar';
import { signInHref } from './signIn';

const PendingCasesContext = createContext<(count: number) => void>(() => {});

export const useSyncPendingCases = (count: number) => {
  const setPendingCases = useContext(PendingCasesContext);

  useEffect(() => setPendingCases(count), [setPendingCases, count]);
};

type AppShellProps = {
  locale: string;
  isLoggedIn: boolean;
  viewerLoading?: boolean;
  viewerUserId?: string;
  userAvatarUrl?: string;
  pendingCases?: number;
  currentProfileId?: string;
  bumpReadyAt?: string;
  bumpRequest?: () => Promise<BumpProfileResponse>;
  children: React.ReactNode;
};

export const AppShell = ({
  locale,
  isLoggedIn,
  viewerLoading,
  viewerUserId,
  userAvatarUrl,
  pendingCases,
  currentProfileId,
  bumpReadyAt,
  bumpRequest,
  children,
}: AppShellProps) => {
  const router = useRouteProgressRouter();
  const persistentProfileSheet = useProfileSheetLayout();
  const languageDisplay = useLanguageDisplay();
  const timeFormat = useTimeFormat();
  useLayoutEffect(() => {
    if (!viewerLoading) {
      profileSheetStore.setViewer(viewerUserId ?? null);
      profileSheetStore.setPreferences({ languageDisplay, timeFormat });
    }
  }, [viewerLoading, viewerUserId, languageDisplay, timeFormat]);
  const { addToast, toasts, dismissToast } = useToastStack();
  const bump = useProfileBump({
    profileId: currentProfileId,
    readyAt: bumpReadyAt,
    avatarUrl: userAvatarUrl,
    addToast,
    request: bumpRequest,
    onMakePublic: () => router.push(`/${locale}/profile`),
  });
  const hintClose = useRef<(() => void) | undefined>(undefined);
  const [bumpHintOpen, setBumpHintOpen] = useState(false);
  const showBumpHint = useCallback((onClose: () => void) => {
    hintClose.current = onClose;
    setBumpHintOpen(true);
  }, []);
  const closeBumpHint = useCallback(() => {
    hintClose.current?.();
    hintClose.current = undefined;
    setBumpHintOpen(false);
  }, []);
  const onLogout = () =>
    window.location.assign(`/api/auth/logout?locale=${locale}`);
  const [liveCases, setLiveCases] = useState(pendingCases);

  useEffect(() => setLiveCases(pendingCases), [pendingCases]);

  const staff = pendingCases !== undefined;
  useEffect(() => {
    if (!staff) return;
    void window.cookieStore?.set({
      name: 'polycord_tz',
      value: Intl.DateTimeFormat().resolvedOptions().timeZone,
      path: '/',
      expires: Date.now() + 365 * 86400000,
      sameSite: 'lax',
    });
  }, [staff]);
  const pathname = usePathname();
  const onPublicProfileRoute = pathname.split('/')[2] === 'u';
  const mobile = useIsMobile();
  const staffArea = pathname.split('/')[2] === 'admin';
  const dockable = isLoggedIn && !staffArea;
  const docked = dockable && mobile === true;
  const staffMobile = staffArea && mobile === true;

  const shell = (
    <NavigationBumpContext.Provider value={{ ...bump, showHint: showBumpHint }}>
      <PendingCasesContext.Provider value={setLiveCases}>
        <div
          className={`flex min-h-screen flex-col bg-background-main pb-[var(--dock-space,0px)] text-foreground ${onPublicProfileRoute ? 'max-md:[&:not(:has(main))]:invisible' : ''}`}
          data-mobile-dock={docked || staffMobile || undefined}
        >
          {staffMobile ? (
            <StaffBackBar locale={locale} />
          ) : (
            <Navbar
              iconUrl={userAvatarUrl}
              isLoggedIn={isLoggedIn}
              viewerLoading={viewerLoading}
              dockable={dockable}
              badge={staffArea ? <StaffPill /> : undefined}
              notifications={[]}
              pendingCases={liveCases}
              onHomeClick={() => router.push(`/${locale}`)}
              onLoginClick={() => window.location.assign(signInHref(locale))}
              onProfileClick={() => router.push(`/${locale}/profile`)}
              onBumpProfileClick={isLoggedIn ? bump.bump : undefined}
              bumpReadyAt={bump.readyAt}
              onSavedClick={() => router.push(`/${locale}/saved`)}
              onGuideClick={() => router.push(`/${locale}/guide`)}
              onSettingsClick={() => router.push(`/${locale}/settings`)}
              bumpPending={bump.isBumping}
              bumpHintOpen={bumpHintOpen}
              onBumpHintClose={closeBumpHint}
              onLogoutClick={onLogout}
            />
          )}
          <div className="flex flex-1 flex-col">{children}</div>
          <Footer locale={locale} />
          {persistentProfileSheet ? null : <ProfileSheetHost />}
          {docked ? (
            <MobileNavigation
              locale={locale}
              userAvatarUrl={userAvatarUrl}
              onNavigate={(href) => router.push(href)}
              onBump={isLoggedIn ? bump.bump : undefined}
              bumpReadyAt={bump.readyAt}
              bumpPending={bump.isBumping}
              bumpHintOpen={bumpHintOpen}
              onBumpHintClose={closeBumpHint}
              onLogout={onLogout}
            />
          ) : null}
        </div>
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </PendingCasesContext.Provider>
    </NavigationBumpContext.Provider>
  );

  return <WarningNoticeHost enabled={isLoggedIn}>{shell}</WarningNoticeHost>;
};
