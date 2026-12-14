import { useTranslations } from 'next-intl';
import {
  MdBookmarkBorder,
  MdHelpOutline,
  MdOutlineExitToApp,
  MdOutlineSettings,
  MdPersonOutline,
} from 'react-icons/md';
import type { ActionSheetItem } from '@/components/Sheet';

export type AccountMenuActions = {
  onProfileClick: () => void;
  onSavedClick?: () => void;
  onSettingsClick: () => void;
  onGuideClick: () => void;
  onLogoutClick: () => void;
};

export const useAccountMenuItems = ({
  onProfileClick,
  onSavedClick,
  onSettingsClick,
  onGuideClick,
  onLogoutClick,
}: AccountMenuActions): ActionSheetItem[] => {
  const t = useTranslations('UserMenu');
  const title = useTranslations('PageTitle');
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
      key: 'guide',
      icon: MdHelpOutline,
      label: title('guide'),
      onSelect: onGuideClick,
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
