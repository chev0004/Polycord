import * as Popover from '@radix-ui/react-popover';
import { useTranslations } from 'next-intl';
import { Fragment, useEffect, useState } from 'react';
import type { IconType } from 'react-icons';
import { Avatar } from '@/components/Avatar';
import { menuContentClass, menuItemClass } from '@/components/Menu';

import {
  type AccountMenuActions,
  useAccountMenuItems,
} from './useAccountMenuItems';

type UserMenuProps = AccountMenuActions & { iconUrl?: string };

const MenuItem = ({
  icon: Icon,
  onClick,
  disabled = false,
  children,
}: {
  icon?: IconType;
  onClick?: () => void;
  disabled?: boolean;
  children: React.ReactNode;
}) => {
  const button = (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className={`${menuItemClass} text-foreground enabled:hover:bg-background-main`}
    >
      {Icon && <Icon size={20} className="text-muted" />}
      {children}
    </button>
  );

  return disabled ? button : <Popover.Close asChild>{button}</Popover.Close>;
};

export const UserMenu: React.FC<UserMenuProps> = ({ iconUrl, ...actions }) => {
  const t = useTranslations('UserMenu');
  const [isMounted, setIsMounted] = useState(false);
  const items = useAccountMenuItems(actions);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const triggerButton = (
    <button
      type="button"
      aria-label={t('accountMenu')}
      className="rounded-full transition-opacity duration-200 hover:opacity-80 focus-visible:opacity-80"
    >
      <Avatar avatarUrl={iconUrl} size="sm" />
    </button>
  );

  if (!isMounted) {
    return (
      <button
        type="button"
        aria-hidden="true"
        className="rounded-full"
        tabIndex={-1}
      >
        <Avatar avatarUrl={iconUrl} size="sm" />
      </button>
    );
  }

  return (
    <Popover.Root>
      <Popover.Trigger asChild>{triggerButton}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={t('accountMenu')}
          className={`${menuContentClass} w-[200px]`}
          side="bottom"
          align="end"
          sideOffset={8}
        >
          <div className="flex flex-col">
            {items.map(({ key, icon, onSelect, disabled, label }) => (
              <Fragment key={key}>
                {key === 'logout' && (
                  <div className="my-1 h-[1px] bg-gray-500/50" />
                )}
                <MenuItem icon={icon} onClick={onSelect} disabled={disabled}>
                  {label}
                </MenuItem>
              </Fragment>
            ))}
          </div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};
