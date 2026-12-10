'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import {
  type CSSProperties,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { StaffPill } from '@/features/Admin/StaffPill';
import { Footer } from '@/features/Footer';
import { WarningNoticeHost } from '@/features/Inbox/WarningNoticeHost';
import { Navbar } from '@/features/Navbar';
import { ProfileSheetHost } from '@/features/Profile/ProfileSheetHost';
import { useProfileSheetLayout } from '@/features/Profile/ProfileSheetLayout';
import { profileSheetStore } from '@/features/Profile/profileSheetStore';
import { useLanguageDisplay } from '@/features/Settings/LanguageDisplay';
import { useTimeFormat } from '@/features/Settings/TimeFormat';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { MobileNavigation } from './MobileNavigation';
import { useRouteProgressRouter } from './RouteProgress';
import { signInHref } from './signIn';

type BumpAction = { onClick: () => void; readyAt?: string };

const BumpContext = createContext<(action: BumpAction | null) => void>(
  () => {},
);

export const useNavbarBump = (
  onClick: (() => void) | undefined,
  readyAt?: string,
) => {
  const setBump = useContext(BumpContext);
  const handler = useRef(onClick);
  const enabled = Boolean(onClick);

  const bump = useCallback(() => handler.current?.(), []);

  useEffect(() => {
    handler.current = onClick;
  });

  useEffect(() => {
    if (!enabled) return;
    setBump({ onClick: bump, readyAt });
    return () => setBump(null);
  }, [setBump, enabled, readyAt, bump]);

  return bump;
};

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
  children: React.ReactNode;
};

export const AppShell = ({
  locale,
  isLoggedIn,
  viewerLoading,
  viewerUserId,
  userAvatarUrl,
  pendingCases,
  children,
}: AppShellProps) => {
  const t = useTranslations();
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
  const [bump, setBump] = useState<BumpAction | null>(null);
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
  const dockable =
    isLoggedIn && !pathname.endsWith('/onboarding') && !staffArea;
  const docked = dockable && mobile === true;

  const shell = (
    <BumpContext.Provider value={setBump}>
      <PendingCasesContext.Provider value={setLiveCases}>
        <div
          className={`flex min-h-screen flex-col bg-background-main pb-[var(--dock-space,0px)] text-foreground ${onPublicProfileRoute ? 'max-md:[&:not(:has(main))]:invisible' : ''}`}
          style={
            docked
              ? ({
                  '--dock-space': 'calc(env(safe-area-inset-bottom) + 88px)',
                } as CSSProperties)
              : undefined
          }
        >
          <a
            href="#content"
            className="sr-only rounded-control bg-primary font-semibold text-on-primary text-sm focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:px-4 focus:py-2"
          >
            {t('skipToContent')}
          </a>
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
            onBumpProfileClick={bump?.onClick}
            bumpReadyAt={bump?.readyAt}
            onSavedClick={() => router.push(`/${locale}/saved`)}
            onSettingsClick={() => router.push(`/${locale}/settings`)}
            onLogoutClick={() =>
              window.location.assign(`/api/auth/logout?locale=${locale}`)
            }
          />
          <div
            id="content"
            tabIndex={-1}
            className="flex flex-1 flex-col outline-none"
          >
            {children}
          </div>
          <Footer locale={locale} />
          {persistentProfileSheet ? null : <ProfileSheetHost />}
          {docked ? (
            <MobileNavigation
              locale={locale}
              userAvatarUrl={userAvatarUrl}
              onNavigate={(href) => router.push(href)}
              onBump={bump?.onClick}
              bumpReadyAt={bump?.readyAt}
            />
          ) : null}
        </div>
      </PendingCasesContext.Provider>
    </BumpContext.Provider>
  );

  return <WarningNoticeHost enabled={isLoggedIn}>{shell}</WarningNoticeHost>;
};
