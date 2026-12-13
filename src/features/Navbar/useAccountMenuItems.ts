import { useTranslations } from 'next-intl';
import {
  MdArrowUpward,
  MdBookmarkBorder,
  MdOutlineExitToApp,
  MdOutlineSettings,
  MdPersonOutline,
} from 'react-icons/md';
import type { ActionSheetItem } from '@/components/Sheet';
import { useBumpCountdown } from './useBumpCountdown';

export type AccountMenuActions = {
  onProfileClick: () => void;
  onSavedClick?: () => void;
  onBumpProfileClick?: () => void;
  bumpReadyAt?: string;
  bumpPending?: boolean;
  onSettingsClick: () => void;
  onLogoutClick: () => void;
};

export const useAccountMenuItems = ({
  onProfileClick,
  onSavedClick,
  onBumpProfileClick,
  bumpReadyAt,
  bumpPending,
  onSettingsClick,
  onLogoutClick,
}: AccountMenuActions): ActionSheetItem[] => {
  const t = useTranslations('UserMenu');
  const countdown = useBumpCountdown(bumpReadyAt);
  const items: ActionSheetItem[] = [
    {
      key: 'profile',
      icon: MdPersonOutline,
      label: t('profile'),
      onSelect: onProfileClick,
    },
  ];

  if (onSavedClick) {
    items.push({
      key: 'saved',
      icon: MdBookmarkBorder,
      label: t('saved'),
      onSelect: onSavedClick,
    });
  }
  if (onBumpProfileClick) {
    items.push({
      key: 'bump',
      icon: MdArrowUpward,
      label: countdown
        ? t('bumpProfileCooldown', { time: countdown })
        : t('bumpProfile'),
      disabled: bumpPending || countdown !== null,
      onSelect: onBumpProfileClick,
    });
  }

  items.push(
    {
      key: 'settings',
      icon: MdOutlineSettings,
      label: t('settings'),
      onSelect: onSettingsClick,
    },
    {
      key: 'logout',
      icon: MdOutlineExitToApp,
      label: t('logout'),
      onSelect: onLogoutClick,
    },
  );
  return items;
};
