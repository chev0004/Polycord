import {
  getProfileByDiscordUserId,
  getUserSettingsByDiscordUserId,
  isPremiumAccount,
  toCardTheme,
} from '@/db';
import { withRenderPool } from '@/db/client';
import { AppShell } from '@/features/Navigation/AppShell';
import { RouteProgressProvider } from '@/features/Navigation/RouteProgress';
import { getBumpReadyAt } from '@/features/Profile/bumpProfile';
import { LanguageDisplayProvider } from '@/features/Settings/LanguageDisplay';
import { TimeFormatProvider } from '@/features/Settings/TimeFormat';
import { loadStaffNav } from '@/lib/admin';
import { getCurrentUser } from '@/lib/auth';
import { measureLoad } from '@/lib/loadTrace';
import { createPageLoadTrace } from '@/lib/pageLoadTrace';

type AppFrameProps = {
  children: React.ReactNode;
  params: Promise<{ lang: string }>;
};

export const AppFrame = (props: AppFrameProps) =>
  withRenderPool(() => renderFrame(props));

async function renderFrame({ children, params }: AppFrameProps) {
  const { lang } = await params;
  const trace = await createPageLoadTrace();
  const measure = trace?.measure ?? measureLoad;
  const user = await measure('layout-account', getCurrentUser);
  const [settings, profile, staffNav] = user
    ? await Promise.all([
        measure('layout-settings', () =>
          getUserSettingsByDiscordUserId(user.id),
        ),
        measure('layout-theme', () => getProfileByDiscordUserId(user.id)),
        measure('layout-staff', () => loadStaffNav(user)),
      ])
    : [null, undefined, null];

  const premium = profile ? isPremiumAccount(profile.user) : false;
  const cardTheme = profile ? toCardTheme(profile.profile, premium) : undefined;
  const publicProfile = profile?.profile.isPublic ? profile.profile : undefined;

  return (
    <LanguageDisplayProvider value={settings?.languageDisplay ?? 'long'}>
      {trace && (
        <script id="polycord-load-trace" type="application/json">
          {JSON.stringify({
            spans: trace.spans,
            transport:
              process.env.POLYCORD_DIRECT_BAN_CHECK === 'true'
                ? 'direct'
                : 'https',
          }).replaceAll('<', '\\u003c')}
        </script>
      )}
      <TimeFormatProvider value={settings?.timeFormat ?? '24hr'}>
        <RouteProgressProvider theme={cardTheme}>
          <AppShell
            locale={lang}
            isLoggedIn={Boolean(user)}
            viewerUserId={user?.accountId}
            userAvatarUrl={user?.avatarUrl}
            pendingCases={staffNav?.pendingCases}
            currentProfileId={publicProfile?.id}
            bumpReadyAt={getBumpReadyAt(
              publicProfile?.lastMemberBumpAt,
              premium,
            )}
          >
            {children}
          </AppShell>
        </RouteProgressProvider>
      </TimeFormatProvider>
    </LanguageDisplayProvider>
  );
}
