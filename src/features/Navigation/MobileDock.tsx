'use client';

import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { type ReactNode, useLayoutEffect, useRef, useState } from 'react';
import {
  MdExplore,
  MdInbox,
  MdOutlineExplore,
  MdOutlineInbox,
  MdOutlineSettings,
  MdSettings,
} from 'react-icons/md';
import { Avatar } from '@/components/Avatar';
import { ActionSheet } from '@/components/Sheet';
import { BumpButton } from '@/features/Navbar/BumpButton';
import { useAccountMenuItems } from '@/features/Navbar/useAccountMenuItems';
import { useBumpCountdown } from '@/features/Navbar/useBumpCountdown';
import { useScrollCollapsed } from './useScrollCollapsed';

type DockTab = 'discover' | 'inbox' | 'settings' | 'profile';

type MobileDockProps = {
  locale: string;
  unreadCount?: number;
  userAvatarUrl?: string;
  onNavigate: (href: string) => void;
  onBump?: () => void;
  bumpReadyAt?: string;
  bumpPending?: boolean;
  bumpHintOpen?: boolean;
  expanded?: boolean;
  onBumpHintClose?: () => void;
  onLogout: () => void;
};

const routeTab = (route: string): DockTab | null => {
  if (route === '') return 'discover';
  if (route.startsWith('/inbox')) return 'inbox';
  if (route.startsWith('/settings')) return 'settings';
  if (route.startsWith('/profile') || route.startsWith('/saved'))
    return 'profile';
  return null;
};

const compactShift: Record<DockTab, number> = {
  discover: -10,
  inbox: -30,
  settings: 30,
  profile: 10,
};

const shiftEase = (compact: boolean) =>
  compact
    ? 'ease-[cubic-bezier(0.1335,1.0313,0.2838,0.9947)]'
    : 'ease-[cubic-bezier(0.1921,0.9787,0.3167,1)]';

const surfaceClassName =
  'pointer-events-auto absolute inset-x-12 rounded-[32px] bg-background-darker shadow-[0_0_0_1px_var(--color-line-strong),0_14px_30px_-6px_rgba(0,0,0,0.7)]';

const dockButtonClassName = (on: boolean) =>
  `relative flex h-12 w-12 items-center justify-center rounded-full transition-[color,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.92] ${
    on ? 'text-on-primary' : 'text-muted focus-visible:text-foreground'
  }`;

export const MobileDock = ({
  locale,
  unreadCount = 0,
  userAvatarUrl,
  onNavigate,
  onBump,
  bumpReadyAt,
  bumpPending,
  bumpHintOpen,
  expanded,
  onBumpHintClose,
  onLogout,
}: MobileDockProps) => {
  const t = useTranslations('Navigation');
  const pathname = usePathname();
  const menuItems = useAccountMenuItems({
    onProfileClick: () => onNavigate(`/${locale}/profile`),
    onSavedClick: () => onNavigate(`/${locale}/saved`),
    onSettingsClick: () => onNavigate(`/${locale}/settings`),
    onLogoutClick: onLogout,
  });
  const scrolled = useScrollCollapsed();
  const cooling = useBumpCountdown(bumpReadyAt) !== null;
  const compact =
    Boolean(onBump) && !expanded && (cooling || (scrolled && !bumpHintOpen));
  const [menuOpen, setMenuOpen] = useState(false);
  const [indicator, setIndicator] = useState<{
    left: number;
    width: number;
    stretch: boolean;
  } | null>(null);
  const [tip, setTip] = useState<DockTab | null>(null);
  const rowRef = useRef<HTMLDivElement>(null);
  const indicatorRef = useRef<HTMLSpanElement>(null);
  const items = useRef<Partial<Record<DockTab, HTMLElement | null>>>({});
  const previous = useRef<{ left: number; width: number } | null>(null);

  const tab = routeTab(pathname.slice(locale.length + 1));

  useLayoutEffect(() => {
    const element = tab ? items.current[tab] : null;
    const row = rowRef.current;
    if (!element || !row) {
      previous.current = null;
      setIndicator(null);
      return;
    }

    const measure = () => ({
      left:
        (element.offsetParent as HTMLElement).offsetLeft + element.offsetLeft,
      width: element.offsetWidth,
    });
    if (indicatorRef.current) indicatorRef.current.style.transition = '';
    const to = measure();
    const from = previous.current;
    previous.current = to;

    let settle: ReturnType<typeof setTimeout> | undefined;
    let hide: ReturnType<typeof setTimeout> | undefined;
    if (from && from.left !== to.left) {
      const left = Math.min(from.left, to.left);
      const right = Math.max(from.left + from.width, to.left + to.width);
      setIndicator({ left, width: right - left, stretch: true });
      setTip(tab);
      settle = setTimeout(() => setIndicator({ ...to, stretch: false }), 170);
      hide = setTimeout(
        () => setTip((current) => (current === tab ? null : current)),
        1300,
      );
    } else {
      setIndicator({ ...to, stretch: false });
    }

    const observer = new ResizeObserver(() => {
      const next = measure();
      if (
        previous.current?.left === next.left &&
        previous.current.width === next.width
      )
        return;
      clearTimeout(settle);
      previous.current = next;
      const bar = indicatorRef.current;
      if (bar) {
        bar.style.transition = 'none';
        bar.style.left = `${next.left}px`;
        bar.style.width = `${next.width}px`;
      }
      setIndicator({ ...next, stretch: false });
    });
    observer.observe(row);

    return () => {
      observer.disconnect();
      clearTimeout(settle);
      clearTimeout(hide);
    };
  }, [tab]);

  const labels: Record<DockTab, string> = {
    discover: t('dockDiscover'),
    inbox: t('dockInbox'),
    settings: t('dockSettings'),
    profile: t('dockYourCard'),
  };

  const tipBubble = (id: DockTab) => (
    <span
      aria-hidden
      className={`-translate-x-1/2 pointer-events-none absolute bottom-[calc(100%+12px)] left-1/2 whitespace-nowrap rounded-full bg-primary px-2.5 py-[5px] font-bold text-on-primary text-xs transition-[opacity,transform] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)] ${
        tip === id ? 'translate-y-0 opacity-100' : 'translate-y-1.5 opacity-0'
      }`}
    >
      {labels[id]}
    </span>
  );

  const dockButton = (
    id: DockTab,
    onClick: () => void,
    icon: ReactNode,
    label = labels[id],
    menu = false,
  ) => (
    <div
      className={`relative z-[2] flex flex-1 basis-0 justify-center transition-transform duration-500 ${shiftEase(compact)}`}
      style={{
        transform: compact ? `translateX(${compactShift[id]}%)` : undefined,
      }}
    >
      <button
        ref={(element) => {
          items.current[id] = element;
        }}
        type="button"
        onClick={onClick}
        aria-label={label}
        aria-current={tab === id ? 'page' : undefined}
        aria-haspopup={menu ? 'dialog' : undefined}
        aria-expanded={menu ? menuOpen : undefined}
        className={`z-[2] ${dockButtonClassName(tab === id)}`}
      >
        {icon}
        {tipBubble(id)}
      </button>
    </div>
  );

  return (
    <nav
      aria-label={t('dockLabel')}
      className={`-translate-x-1/2 pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom)+14px)] left-1/2 flex w-[min(320px,calc(100vw-32px))] flex-col p-2 font-figtree [--bump-drop:58px] ${bumpHintOpen ? 'z-[70]' : 'z-40'}`}
    >
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[-48px] top-[-48px] bottom-8 overflow-hidden"
      >
        <div
          className={`${surfaceClassName} top-12 h-40 transition-transform duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] will-change-transform ${onBump && compact ? 'translate-y-[var(--bump-drop)]' : ''}`}
        />
      </div>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-[-48px] top-[calc(100%-32px)] bottom-[-64px] overflow-hidden"
      >
        <div className={`${surfaceClassName} -top-8 h-16`} />
      </div>
      <div className="relative">
        {onBump ? (
          <>
            <div aria-hidden className="h-[var(--bump-drop)]" />
            <div className="pointer-events-none absolute top-0 left-0 z-[2] h-[52px] w-full">
              <BumpButton
                wide
                compact={compact}
                onBump={onBump}
                readyAt={bumpReadyAt}
                pending={bumpPending}
                hintOpen={bumpHintOpen}
                onHintClose={onBumpHintClose}
              />
            </div>
          </>
        ) : null}
        <div
          ref={rowRef}
          className="pointer-events-auto relative flex items-center"
        >
          {indicator ? (
            <span
              className={`pointer-events-none absolute inset-0 z-[1] transition-transform duration-500 ${shiftEase(compact)}`}
              style={{
                transform:
                  compact && tab
                    ? `translateX(${compactShift[tab] / 4}%)`
                    : undefined,
              }}
            >
              <span
                aria-hidden
                ref={indicatorRef}
                className={`absolute top-0 h-12 rounded-full bg-primary ease-[cubic-bezier(0.16,1,0.3,1)] ${
                  indicator.stretch
                    ? 'scale-y-[0.82] transition-[left,width,transform] duration-[170ms]'
                    : 'transition-[left,width,transform] duration-[340ms]'
                }`}
                style={{ left: indicator.left, width: indicator.width }}
              />
            </span>
          ) : null}
          {dockButton(
            'discover',
            () => onNavigate(`/${locale}`),
            tab === 'discover' ? (
              <MdExplore size={24} />
            ) : (
              <MdOutlineExplore size={24} />
            ),
          )}
          {dockButton(
            'inbox',
            () => onNavigate(`/${locale}/inbox`),
            <>
              {tab === 'inbox' ? (
                <MdInbox size={24} />
              ) : (
                <MdOutlineInbox size={24} />
              )}
              {unreadCount > 0 ? (
                <span
                  className={`absolute top-1.5 right-1.5 flex h-[17px] min-w-[17px] items-center justify-center rounded-full bg-discord-blue px-[5px] font-bold text-[10px] text-white ring-2 ${
                    tab === 'inbox' ? 'ring-primary' : 'ring-background-darker'
                  }`}
                >
                  {unreadCount}
                </span>
              ) : null}
            </>,
            unreadCount > 0
              ? t('dockInboxUnread', { count: unreadCount })
              : labels.inbox,
          )}
          {dockButton(
            'settings',
            () => onNavigate(`/${locale}/settings`),
            tab === 'settings' ? (
              <MdSettings size={24} />
            ) : (
              <MdOutlineSettings size={24} />
            ),
          )}
          {dockButton(
            'profile',
            () => setMenuOpen(true),
            <span
              className={`rounded-full transition-shadow duration-300 ${
                tab === 'profile' ? 'ring-2 ring-primary' : ''
              }`}
            >
              <Avatar avatarUrl={userAvatarUrl} size="sm" />
            </span>,
            labels.profile,
            true,
          )}
        </div>
      </div>
      <ActionSheet
        open={menuOpen}
        onOpenChange={setMenuOpen}
        title={labels.profile}
        items={menuItems}
      />
    </nav>
  );
};
