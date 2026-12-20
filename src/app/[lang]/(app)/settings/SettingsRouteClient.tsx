'use client';

import { discoveryCache } from '@/features/Discovery/discoveryCache';
import { useRouteProgressRouter } from '@/features/Navigation/RouteProgress';
import { BlockedUsers } from '@/features/Settings/BlockedUsers';
import {
  type SettingsFormValues,
  SettingsPage,
  type SettingsPageProps,
} from '@/features/Settings/SettingsPage';
import { SessionExpiredError } from '@/lib/formErrors';
import { isLocale, localizePath } from '@/utils/localePaths';

type SettingsRouteClientProps = {
  userId: string;
  initialPrivacySettings?: Pick<
    SettingsFormValues,
    'allowAnonymousCopy' | 'displayTimezone' | 'isPublic'
  > & { requiresProfileSave?: boolean };
  initialSettings?: Pick<
    SettingsFormValues,
    | 'profileInteractionAlert'
    | 'profileViewAlert'
    | 'hideProfileVisits'
    | 'productAnalytics'
    | 'loadTracing'
    | 'discoverySkeleton'
    | 'pushNotifications'
    | 'timeFormat'
    | 'languageDisplay'
  >;
  locale: string;
  owner?: boolean;
  premium?: boolean;
  premiumGrantedUntil?: string;
  discordSupporter?: SettingsPageProps['discordSupporter'];
  discordApp?: SettingsPageProps['discordApp'];
  userAvatarUrl?: string;
  userDisplayName: string;
};

const saveSettings = async (
  { hideProfileVisits, profileViewAlert, ...data }: SettingsFormValues,
  initial: Pick<SettingsFormValues, 'hideProfileVisits' | 'profileViewAlert'>,
) => {
  const response = await fetch('/api/settings', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      ...data,
      browsingPrivacy:
        hideProfileVisits === initial.hideProfileVisits
          ? undefined
          : hideProfileVisits,
      profileViewAlert:
        profileViewAlert === initial.profileViewAlert
          ? undefined
          : profileViewAlert,
    }),
  });

  if (!response.ok) {
    if (response.status === 401) throw new SessionExpiredError();
    throw new Error('Settings save failed');
  }

  discoveryCache.expire();
};

const downloadAccountData = async () => {
  const response = await fetch('/api/account/export');

  if (!response.ok) {
    throw new Error('Account export failed');
  }

  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'polycord-account-export.json';
  document.body.append(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
};

export const SettingsRouteClient = ({
  userId,
  initialPrivacySettings,
  initialSettings,
  locale,
  owner = false,
  premium = false,
  premiumGrantedUntil,
  discordSupporter,
  discordApp,
  userAvatarUrl,
  userDisplayName,
}: SettingsRouteClientProps) => {
  const router = useRouteProgressRouter();
  const defaultSettings: SettingsFormValues = {
    isPublic: initialPrivacySettings?.isPublic ?? true,
    allowAnonymousCopy: initialPrivacySettings?.allowAnonymousCopy ?? true,
    displayTimezone: initialPrivacySettings?.displayTimezone ?? true,
    pushNotifications: initialSettings?.pushNotifications ?? true,
    profileInteractionAlert: initialSettings?.profileInteractionAlert ?? true,
    profileViewAlert: initialSettings?.profileViewAlert ?? premium,
    hideProfileVisits: initialSettings?.hideProfileVisits ?? false,
    productAnalytics: initialSettings?.productAnalytics ?? true,
    ...(owner && {
      loadTracing: initialSettings?.loadTracing ?? false,
      discoverySkeleton: initialSettings?.discoverySkeleton ?? false,
    }),
    applicationLanguage: isLocale(locale) ? locale : 'en',
    timeFormat: initialSettings?.timeFormat ?? '24hr',
    languageDisplay: initialSettings?.languageDisplay ?? 'long',
  };

  return (
    <SettingsPage
      key={userId}
      requiresProfileSave={initialPrivacySettings?.requiresProfileSave}
      userId={userId}
      owner={owner}
      blockedUsers={<BlockedUsers onChange={() => router.refresh()} />}
      defaultValues={defaultSettings}
      userAvatarUrl={userAvatarUrl}
      userDisplayName={userDisplayName}
      onDeleteAccount={async () => {
        const response = await fetch('/api/account', {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ confirmation: 'DELETE' }),
        });

        if (!response.ok) {
          throw new Error('Account delete failed');
        }

        router.push(`/${locale}`);
        router.refresh();
      }}
      onExportData={downloadAccountData}
      onSubmit={async (data) => {
        await saveSettings(data, defaultSettings);
        const currentPath = `${window.location.pathname}${window.location.search}${window.location.hash}`;
        const nextPath = localizePath(currentPath, data.applicationLanguage);

        if (nextPath === currentPath) {
          router.refresh();
        } else {
          router.replace(nextPath);
        }
      }}
      onUpdateDiscordConnection={() =>
        window.location.assign(`/api/auth/discord?locale=${locale}`)
      }
      premium={premium}
      premiumGrantedUntil={premiumGrantedUntil}
      discordSupporter={discordSupporter}
      discordApp={discordApp}
    />
  );
};
