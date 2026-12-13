import { useTranslations } from 'next-intl';
import {
  MdBookmarkBorder,
  MdOutlineExitToApp,
  MdOutlineSettings,
  MdPersonOutline,
} from 'react-icons/md';
import type { ActionSheetItem } from '@/components/Sheet';

export type AccountMenuActions = {
  onProfileClick: () => void;
  onSavedClick?: () => void;
  onSettingsClick: () => void;
  onLogoutClick: () => void;
};

export const useAccountMenuItems = ({
  onProfileClick,
  onSavedClick,
  onSettingsClick,
  onLogoutClick,
}: AccountMenuActions): ActionSheetItem[] => {
  const t = useTranslations('UserMenu');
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
