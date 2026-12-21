import type { Meta, StoryObj } from '@storybook/react';
import en from '@/locales/en.json';
import { Toast } from './Toast';

const meta: Meta<typeof Toast> = {
  title: 'Components/Toast Catalog',
  component: Toast,
  parameters: { layout: 'fullscreen' },
};

export default meta;
type Story = StoryObj<typeof Toast>;

type Variant = 'success' | 'done' | 'info' | 'error';

type Entry = {
  variant: Variant;
  title: string;
  description?: string;
  action?: string;
  where: string;
  avatar?: boolean;
  was?: Variant;
};

const { Discovery, Inbox, Admin, Settings, Deployment } = en;
const mika = (text: string) => text.replace('{name}', 'Mika');

const entries: Entry[] = [
  {
    variant: 'info',
    title: Discovery.reportSuccessTitle,
    description: Discovery.reportSuccessDescription,
    where: 'Report submitted',
  },
  {
    variant: 'info',
    title: Discovery.blockSuccessTitle,
    description: Discovery.blockSuccessDescription,
    action: Discovery.blockUndo,
    where: 'User blocked',
  },
  {
    variant: 'info',
    title: Settings.savedTitle,
    description: Settings.savedDescription,
    where: 'Settings saved',
  },
  {
    variant: 'done',
    title: mika(Admin.toast_warn),
    description: Admin.toastLogged,
    where: 'Moderation: warn',
    avatar: true,
  },
  {
    variant: 'done',
    title: mika(Admin.toast_ban),
    description: Admin.toastLogged,
    where: 'Moderation: ban',
    avatar: true,
  },
  {
    variant: 'done',
    title: mika(Admin.toast_hide_profile),
    description: Admin.toastLogged,
    where: 'Moderation: hide profile',
    avatar: true,
  },
  {
    variant: 'done',
    title: mika(Admin.toast_unban),
    description: Admin.toastLogged,
    where: 'Moderation: unban',
    avatar: true,
  },
  {
    variant: 'info',
    title: Inbox.newNotification,
    description: Inbox.userViewed.replace('{user}', 'Mika'),
    where: 'Inbox: view',
    avatar: true,
    was: 'success',
  },
  {
    variant: 'info',
    title: Inbox.newNotification,
    description: Inbox.userCopied.replace('{user}', 'Mika'),
    where: 'Inbox: copy',
    avatar: true,
    was: 'success',
  },
  {
    variant: 'info',
    title: Inbox.newNotification,
    description: Inbox.userShared.replace('{user}', 'Mika'),
    where: 'Inbox: share',
    avatar: true,
    was: 'success',
  },
  {
    variant: 'info',
    title: Inbox.newNotification,
    description: Inbox.anonymousCopyAlert,
    action: Inbox.seeWhoWithPremium,
    where: 'Inbox: non-premium',
    was: 'success',
  },
  {
    variant: 'info',
    title: Inbox.newNotification,
    description: Inbox.noteFromModeration,
    where: 'Inbox: warning',
  },
  {
    variant: 'info',
    title: Discovery.copied,
    description: Discovery.copiedToClipboard.replace('{username}', 'mika'),
    where: 'Username copied',
    avatar: true,
    was: 'success',
  },
  {
    variant: 'info',
    title: Discovery.shareCopiedTitle,
    description: Discovery.shareCopiedDescription,
    where: 'Profile link copied',
    avatar: true,
    was: 'success',
  },
  {
    variant: 'info',
    title: Discovery.bumpSuccessTitle,
    description: Discovery.bumpSuccessDescription,
    where: 'Profile bumped',
    avatar: true,
    was: 'success',
  },
  {
    variant: 'info',
    title: Discovery.saveLoginTitle,
    description: Discovery.saveLoginDescription,
    where: 'Log in to save',
  },
  {
    variant: 'info',
    title: Discovery.reportLoginTitle,
    description: Discovery.reportLoginDescription,
    where: 'Log in to report',
  },
  {
    variant: 'info',
    title: Discovery.blockLoginTitle,
    description: Discovery.blockLoginDescription,
    where: 'Log in to block',
  },
  {
    variant: 'info',
    title: Discovery.bumpNeedsProfileTitle,
    description: Discovery.bumpNeedsProfileDescription,
    action: Discovery.bumpMakePublicAction,
    where: 'Bump needs a public profile',
  },
  {
    variant: 'info',
    title: Discovery.bumpPrivateHintTitle,
    description: Discovery.bumpPrivateHintDescription,
    where: 'Bump private hint',
  },
  {
    variant: 'info',
    title: Deployment.title,
    description: Deployment.description,
    action: Deployment.reload,
    where: 'New version available',
  },
  {
    variant: 'error',
    title: Discovery.reportCooldownTitle,
    description: Discovery.reportCooldownDescription,
    where: 'Report cooldown',
  },
  {
    variant: 'error',
    title: Discovery.bumpCooldownTitle,
    description: Discovery.bumpCooldownDescription.replace('{time}', '2 hours'),
    where: 'Bump cooldown',
  },
  {
    variant: 'error',
    title: Discovery.saveError,
    description: Discovery.saveErrorDescription,
    where: 'Save failed',
  },
  {
    variant: 'error',
    title: Discovery.shareErrorTitle,
    description: Discovery.shareErrorDescription,
    where: 'Share failed',
  },
  {
    variant: 'error',
    title: Discovery.reportErrorTitle,
    description: Discovery.reportErrorDescription,
    where: 'Report failed',
  },
  {
    variant: 'error',
    title: Discovery.blockErrorTitle,
    description: Discovery.blockErrorDescription,
    where: 'Block failed',
  },
  {
    variant: 'error',
    title: Discovery.unblockErrorTitle,
    description: Discovery.unblockErrorDescription,
    where: 'Unblock failed',
  },
  {
    variant: 'error',
    title: Discovery.bumpErrorTitle,
    description: Discovery.bumpErrorDescription,
    where: 'Bump failed',
  },
  {
    variant: 'error',
    title: Settings.saveFailedTitle,
    description: Settings.saveError,
    where: 'Settings save failed',
  },
  {
    variant: 'error',
    title: en.Inbox.profileUnavailableTitle,
    description: en.Inbox.profileUnavailable,
    where: 'Profile unavailable',
  },
  {
    variant: 'error',
    title: Admin.actionFailed,
    where: 'Moderation action failed',
  },
];

const columns: { variant: Variant; label: string }[] = [
  { variant: 'done', label: 'Moderation (soft white)' },
  { variant: 'info', label: 'Neutral' },
  { variant: 'error', label: 'Error' },
];

export const AllToasts: Story = {
  render: () => (
    <div className="grid grid-cols-3 gap-8 p-8">
      {columns.map(({ variant, label }) => (
        <section key={variant} className="flex flex-col gap-4">
          <h2 className="font-figtree font-semibold text-foreground text-lg">
            {label}
          </h2>
          {entries
            .filter((entry) => entry.variant === variant)
            .map(({ title, description, action, where, avatar, was }) => (
              <div key={where} className="flex flex-col gap-1">
                <span
                  className={`font-figtree text-xs ${was ? 'text-primary-light' : 'text-muted'}`}
                >
                  {was ? `${where} (was ${was})` : where}
                </span>
                <Toast
                  variant={variant}
                  title={title}
                  description={description ?? ''}
                  action={
                    action ? { label: action, onClick: () => {} } : undefined
                  }
                  iconUrl={avatar ? '/icon-192.png' : undefined}
                  persistent
                />
              </div>
            ))}
        </section>
      ))}
    </div>
  ),
};
