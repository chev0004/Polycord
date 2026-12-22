'use client';

import * as Popover from '@radix-ui/react-popover';
import { useLocale, useTranslations } from 'next-intl';
import { Fragment, useEffect, useLayoutEffect, useRef, useState } from 'react';
import {
  MdAdd,
  MdBlock,
  MdBookmark,
  MdBookmarkBorder,
  MdCheck,
  MdContentCopy,
  MdFlag,
  MdLocationOn,
  MdMoreVert,
  MdOutlineShield,
  MdPersonOutline,
  MdShare,
} from 'react-icons/md';
import { Avatar } from '@/components/Avatar';
import { Chip } from '@/components/Chip';
import { ClampedText } from '@/components/ClampedText';
import { InkCentered } from '@/components/InkCentered';
import {
  menuContentClass,
  menuDividerClass,
  menuItemClass,
} from '@/components/Menu';
import { ActionSheet, type ActionSheetItem } from '@/components/Sheet';
import type { AvailabilityPattern } from '@/constants/availability';
import { countryOptions } from '@/constants/countries';
import {
  capitalizeLanguageCode,
  formatCurrentTime,
  getLanguageName,
  getProficiencyTranslationKey,
  type IANATimezone,
  isValidLanguageCode,
  type LanguageCode,
  type Proficiency,
} from '@/constants/languages';
import {
  hasModeration,
  ModerationChips,
} from '@/features/Admin/ModerationChips';
import type { ModState } from '@/features/Admin/types';
import { useLanguageDisplay } from '@/features/Settings/LanguageDisplay';
import { useTimeFormat } from '@/features/Settings/TimeFormat';
import { useIsMobile } from '@/hooks/useMediaQuery';
import type { TagSpellings } from '@/lib/defaultTags';
import { tagLabel } from '@/lib/defaultTags';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';
import { chineseLang } from '@/utils/chineseLang';
import { AvailabilityRow } from './AvailabilityRow';
import { BlockDialog } from './BlockDialog';
import {
  type CardTheme,
  deriveCardAccent,
  FREE_ACCENT,
  getFreeCardTheme,
  tintedSurface,
} from './cardTheme';
import { DummyChip } from './DummyChip';
import { MobileNameCopy, MobileProfileSheet } from './MobileProfileSheet';
import { recordProfileView } from './profileViewRequest';
import { type CopyUsernameHandler, useUsernameCopy } from './useUsernameCopy';
import { ProfileVoiceChip } from './VoiceChip';

export type DiscoveryTargetLanguage = {
  language: LanguageCode | string;
  level?: Proficiency | string;
};

export type DiscoveryProfile = {
  id: string;
  displayName: string;
  discordUsername?: string;
  avatarUrl?: string;
  primaryLanguage: LanguageCode | string;
  primaryLanguageLevel?: Proficiency | string;
  targetLanguages: DiscoveryTargetLanguage[];
  about?: string;
  tags: string[];
  tagSpellings?: TagSpellings;
  country?: string;
  timezone?: IANATimezone | string;
  allowAnonymousCopy?: boolean;
  lastBumpRelative?: string;
  lastBumpedAt?: string;
  bumpedMinutesAgo?: number;
  boosted?: boolean;
  boostedUntil?: string;
  premium?: boolean;
  cardTheme?: CardTheme;
  availability?: AvailabilityPattern;
  voiceIntroSeconds?: number;
  voiceIntroSrc?: string;
  synthetic?: boolean;
  moderation?: ModState;
};

type ProfileCardProps = {
  profile: DiscoveryProfile;
  variant?: 'discovery' | 'preview';
  showBoostedBadge?: boolean;
  isLoggedIn?: boolean;
  isSaved?: boolean;
  viewerTimezone?: string;
  viewerAvailability?: AvailabilityPattern;
  bioFallback?: string;
  className?: string;
  emptyTagsLabel?: string;
  onCopyUsername?: CopyUsernameHandler;
  onTagClick?: (tag: string, profileId: string) => void;
  onLanguageClick?: (
    language: string,
    level: string | undefined,
    isPrimary: boolean,
    profileId: string,
  ) => void;
  onCountryClick?: (country: string, profileId: string) => void;
  onViewProfile?: (profileId: string) => void;
  onReport?: (profileId: string) => void;
  onBlock?: (profileId: string) => void | Promise<void>;
  onShare?: (profileId: string) => void;
  onModerate?: (profileId: string, trigger: HTMLElement | null) => void;
  onModerateIntent?: (profileId: string) => void;
  onToggleSave?: (profileId: string) => void;
};

const baseLanguagePillClasses =
  'rounded-md px-2.5 py-[5px] text-xs font-medium whitespace-nowrap flex-shrink-0';
const languagePillClasses = `${baseLanguagePillClasses} bg-background-darker text-soft`;
const MIN_VISIBLE_LANGUAGES = 2;
const morePillClasses =
  'inline-flex shrink-0 items-center gap-0.5 whitespace-nowrap rounded-md bg-background-darker px-[9px] py-[5px] font-medium text-[11px] text-soft transition-colors hover:bg-background-main hover:text-foreground focus-visible:text-foreground';
const languagePillData = (isPrimary: boolean) =>
  isPrimary ? { 'data-language-primary': '' } : { 'data-language-target': '' };
const primaryLanguagePillClasses = `${baseLanguagePillClasses} bg-[var(--ct-chip-bg,var(--color-primary-darker))] text-[var(--ct-chip-text,var(--color-foreground))]`;
const measuredLabelClass = 'after:content-[attr(data-language-label)]';

export const getBumpAge = (value?: string) => {
  if (!value) return null;

  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );

  if (minutes < 1) return { key: 'bumpedJustNow' as const };
  if (minutes < 60) return { key: 'bumpedMinutesAgo' as const, count: minutes };

  const hours = Math.floor(minutes / 60);
  if (hours < 24) return { key: 'bumpedHoursAgo' as const, count: hours };

  return { key: 'bumpedDaysAgo' as const, count: Math.floor(hours / 24) };
};

export const ProfileCard = ({
  profile,
  variant = 'discovery',
  showBoostedBadge = true,
  isLoggedIn = false,
  isSaved = false,
  viewerTimezone,
  viewerAvailability,
  bioFallback,
  className,
  emptyTagsLabel,
  onCopyUsername,
  onTagClick,
  onLanguageClick,
  onCountryClick,
  onViewProfile,
  onReport,
  onBlock,
  onShare,
  onModerate,
  onModerateIntent,
  onToggleSave,
}: ProfileCardProps) => {
  const t = useTranslations('Discovery');
  const tProfile = useTranslations('Profile');
  const locale = useLocale();
  useDefaultTagsVersion();
  const isPreview = variant === 'preview';
  const [boostExpired, setBoostExpired] = useState(() =>
    Boolean(
      profile.boostedUntil &&
        new Date(profile.boostedUntil).getTime() <= Date.now(),
    ),
  );
  useEffect(() => {
    if (!profile.boostedUntil) {
      setBoostExpired(false);
      return;
    }
    const remaining = new Date(profile.boostedUntil).getTime() - Date.now();
    setBoostExpired(remaining <= 0);
    if (remaining <= 0) return;
    const timer = setTimeout(() => setBoostExpired(true), remaining);
    return () => clearTimeout(timer);
  }, [profile.boostedUntil]);
  const [isPopoverOpen, setIsPopoverOpen] = useState(false);
  const languageTrigger = useRef<HTMLButtonElement>(null);
  const closedOutOfView = useRef(false);
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const menuTrigger = useRef<HTMLButtonElement>(null);
  const mobile = useIsMobile();
  const timeFormat = useTimeFormat();
  const languageDisplay = useLanguageDisplay();
  const [currentTime, setCurrentTime] = useState<string>('');
  const usernameCopy = useUsernameCopy(profile, onCopyUsername);
  const { copied, copyFailed } = usernameCopy;
  const [detailOpen, setDetailOpen] = useState(false);
  const [blockOpen, setBlockOpen] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const openSheet = () => {
    setDetailOpen(true);
    recordProfileView(profile.id);
  };

  const countryName =
    countryOptions(locale).find(({ value }) => value === profile.country)
      ?.label ?? profile.country;

  const canCopyUsername =
    isPreview || profile.allowAnonymousCopy !== false || isLoggedIn;

  const theme = profile.cardTheme ?? getFreeCardTheme(2);
  const tinted = Boolean(profile.premium && theme.tint);
  const accent = profile.premium ? theme.accent : FREE_ACCENT;
  const themeStyle = {
    ...deriveCardAccent(accent),
    ...(profile.premium && theme.tint
      ? { '--card-tint': theme.tint, background: tintedSurface }
      : {}),
  } as React.CSSProperties;
  const bumpAge = getBumpAge(profile.lastBumpedAt);
  const lastBumpRelative =
    profile.lastBumpRelative ??
    (bumpAge ? t(bumpAge.key, { count: bumpAge.count ?? 0 }) : undefined);

  const handleCopyUsername = () => {
    if (canCopyUsername) void usernameCopy.copy();
  };

  useEffect(() => {
    const updateTime = () => {
      if (profile.timezone) {
        const formatted = formatCurrentTime(
          profile.timezone,
          timeFormat,
          locale,
        );
        setCurrentTime(formatted);
      } else {
        setCurrentTime('');
      }
    };

    updateTime();
    const interval = setInterval(updateTime, 60000);
    return () => clearInterval(interval);
  }, [profile.timezone, timeFormat, locale]);

  const languageRow = useRef<HTMLDivElement>(null);
  const languageMeasurements = useRef<HTMLDivElement>(null);
  const dummyLanguageChip = useRef<HTMLSpanElement>(null);
  const languageCount = profile.targetLanguages.length;
  const languageKey = `${locale}|${languageDisplay}|${profile.synthetic}|${profile.primaryLanguage}|${profile.primaryLanguageLevel}|${profile.targetLanguages
    .map((lang) => `${lang.language}:${lang.level}`)
    .join(',')}`;
  const [fit, setFit] = useState<{ key: string; shown: number[] } | null>(null);
  const shownTargets = fit?.key === languageKey ? fit.shown : [];
  const displayedTargetLanguages = profile.targetLanguages.filter((_, index) =>
    shownTargets.includes(index),
  );
  const remainingTargetLanguages = profile.targetLanguages.filter(
    (_, index) => !shownTargets.includes(index),
  );
  const remainingLanguagesCount = remainingTargetLanguages.length;

  useLayoutEffect(() => {
    const row = languageRow.current;
    const measurements = languageMeasurements.current;
    if (!row || !measurements) return;
    const dummy = dummyLanguageChip.current;
    const pills = dummy
      ? [dummy, ...measurements.children]
      : [...measurements.children];
    const measure = () => {
      const availableWidth = row.getBoundingClientRect().width;
      if (!availableWidth) return;
      const gap =
        Number.parseFloat(getComputedStyle(measurements).columnGap) || 0;
      const widths = pills.map((pill) => pill.getBoundingClientRect().width);
      const overflowWidths = widths.splice(-languageCount);
      const firstTarget = widths.length - languageCount;
      const guaranteed = Math.min(MIN_VISIBLE_LANGUAGES, languageCount);
      const lineOf = (items: number[]) => {
        let line = 0;
        let used = 0;
        return items.map((width) => {
          if (used && used + gap + width > availableWidth) {
            line++;
            used = 0;
          }
          used += (used ? gap : 0) + width;
          return line;
        });
      };
      const base = widths.slice(0, firstTarget + guaranteed);
      const limit = Math.max(1, lineOf(base).at(-1) ?? 0);
      const extras = Array.from(
        { length: languageCount - guaranteed },
        (_, offset) => guaranteed + offset,
      );
      const bySize = [...extras].sort(
        (x, y) => widths[firstTarget + x] - widths[firstTarget + y] || x - y,
      );
      let chosen: number[] = [];
      for (let take = extras.length; take >= 0; take--) {
        chosen = bySize.slice(0, take).sort((x, y) => x - y);
        const hidden = extras.length - take;
        const lines = lineOf([
          ...base,
          ...chosen.map((index) => widths[firstTarget + index]),
          ...(hidden ? [overflowWidths[hidden - 1]] : []),
        ]);
        if (lines.every((line) => line <= limit)) break;
      }
      const shown = [
        ...Array.from({ length: guaranteed }, (_, index) => index),
        ...chosen,
      ];
      setFit((previous) =>
        previous?.key === languageKey && previous.shown.join() === shown.join()
          ? previous
          : { key: languageKey, shown },
      );
    };

    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(measurements);
    for (const pill of pills) observer.observe(pill);
    return () => observer.disconnect();
  }, [languageCount, languageKey]);

  useEffect(() => {
    if (!isPopoverOpen) return;
    const trigger = languageTrigger.current;
    if (!remainingLanguagesCount || !trigger) {
      setIsPopoverOpen(false);
      return;
    }
    closedOutOfView.current = false;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) {
        closedOutOfView.current = true;
        setIsPopoverOpen(false);
      }
    });
    observer.observe(trigger);
    return () => observer.disconnect();
  }, [isPopoverOpen, remainingLanguagesCount]);

  const handleTagClick = (tag: string) => {
    if (onTagClick) {
      onTagClick(tag, profile.id);
    }
  };

  const handleLanguageClick = (
    language: string,
    level: string | undefined,
    isPrimary: boolean,
  ) => {
    if (onLanguageClick) {
      onLanguageClick(language, level, isPrimary, profile.id);
    }
  };

  const handleCountryClick = () => {
    if (profile.country && onCountryClick) {
      onCountryClick(profile.country, profile.id);
    }
  };

  const moderateIntent = onModerateIntent
    ? () => onModerateIntent(profile.id)
    : undefined;

  const menuItems: ActionSheetItem[] = [
    onViewProfile && {
      key: 'view',
      icon: MdPersonOutline,
      label: t('viewProfile'),
      onSelect: mobile ? openSheet : () => onViewProfile(profile.id),
    },
    onToggleSave && {
      key: 'save',
      icon: isSaved ? MdBookmark : MdBookmarkBorder,
      label: isSaved ? t('unsaveProfile') : t('saveProfile'),
      onSelect: () => onToggleSave(profile.id),
    },
    onShare && {
      key: 'share',
      icon: MdShare,
      label: t('shareProfile'),
      onSelect: () => onShare(profile.id),
    },
    onReport && {
      key: 'report',
      icon: MdFlag,
      label: t('reportProfile'),
      danger: true,
      onSelect: () => onReport(profile.id),
    },
    onBlock && {
      key: 'block',
      icon: MdBlock,
      label: t('blockProfile'),
      danger: true,
      disabled: blocking,
      onSelect: () => setBlockOpen(true),
    },
    onModerate
      ? {
          key: 'moderate',
          icon: MdOutlineShield,
          label: t('moderateProfile'),
          onSelect: () => onModerate(profile.id, menuTrigger.current),
          onPointerDown: () => onModerateIntent?.(profile.id),
        }
      : undefined,
  ].filter((item) => item !== undefined);

  const renderTag = (value: string, key?: string) => (
    <Chip
      key={key}
      label={tagLabel(value, locale, profile.tagSpellings)}
      onClick={() => handleTagClick(value)}
    />
  );

  const languagePillLabel = (
    language: LanguageCode | string,
    level: Proficiency | string | undefined,
  ) => {
    const languageLabel =
      languageDisplay === 'short' && isValidLanguageCode(language)
        ? capitalizeLanguageCode(language)
        : getLanguageName(language, locale);
    return `${languageLabel}${
      level ? ` / ${tProfile(getProficiencyTranslationKey(level))}` : ''
    }`;
  };

  const renderLanguagePill = (
    language: LanguageCode | string,
    level: Proficiency | string | undefined,
    isPrimary: boolean,
    key?: string,
  ) => {
    const label = languagePillLabel(language, level);
    const classes = isPrimary
      ? primaryLanguagePillClasses
      : languagePillClasses;

    if (isPreview) {
      return (
        <span key={key} className={classes} {...languagePillData(isPrimary)}>
          {label}
        </span>
      );
    }

    return (
      <button
        key={key}
        type="button"
        onClick={() => handleLanguageClick(language, level, isPrimary)}
        className={`${classes} cursor-pointer transition-opacity hover:opacity-80 active:opacity-60`}
        {...languagePillData(isPrimary)}
      >
        {label}
      </button>
    );
  };

  const renderLocationContent = () => (
    <>
      <MdLocationOn
        className="flex-shrink-0 text-[var(--ct-accent,var(--color-primary))]"
        size={16}
      />
      <span>
        {countryName ? t('locationValue', { location: countryName }) : ''}
        {currentTime ? (
          <Fragment>
            {' · '}
            {t('currentlyTime', { time: currentTime })}
          </Fragment>
        ) : null}
      </span>
    </>
  );

  const opensProfile = Boolean(onViewProfile) && !isPreview && mobile === false;
  const opensSheet = !isPreview && mobile === true;
  const handleCardClick = (event: React.MouseEvent<HTMLElement>) => {
    const target = event.target as Element;
    if (
      !event.currentTarget.contains(target) ||
      target.closest('button, a, input, audio')
    )
      return;
    if (opensSheet) openSheet();
    else onViewProfile?.(profile.id);
  };

  const boostedVisible = showBoostedBadge && profile.boosted && !boostExpired;

  const cardClassName = [
    'relative flex w-full flex-col gap-4 rounded-t-panel rounded-b-profile-card bg-background-dark p-5 transition-[top] duration-200',
    (opensProfile || opensSheet) && 'group/card cursor-pointer',
    boostedVisible && 'mt-3',
    isPreview
      ? 'mb-0 border border-line shadow-none [--profile-card-border:1px]'
      : `mb-6 shadow-lg ${
          isPopoverOpen || isMenuOpen
            ? '-top-1 shadow-xl'
            : 'top-0 hover:-top-1 hover:shadow-xl'
        }`,
    className,
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <>
      {/* biome-ignore lint/a11y/useKeyWithClickEvents: the display name button opens the profile from the keyboard */}
      <article
        style={themeStyle}
        className={cardClassName}
        onClick={opensProfile || opensSheet ? handleCardClick : undefined}
      >
        <div className="-mx-5 -mt-5 relative h-[84px] flex-shrink-0">
          <div
            className="flex h-16 items-center justify-end rounded-t-profile-banner px-2.5"
            style={{ background: theme.banner }}
          >
            <div className="flex items-center gap-1.5">
              {lastBumpRelative && (
                <span
                  data-bump-pill
                  className="whitespace-nowrap rounded-full bg-black/60 px-[11px] py-[5px] font-semibold text-[11px] text-foreground uppercase tracking-wide"
                >
                  {lastBumpRelative}
                </span>
              )}
              {!isPreview && mobile ? (
                <>
                  <button
                    type="button"
                    onPointerDown={moderateIntent}
                    onClick={() => setIsMenuOpen(true)}
                    className="relative flex h-8 w-8 items-center justify-center rounded-full bg-black/30 text-white transition-colors active:bg-black/50"
                    aria-label={t('cardMenu')}
                  >
                    <MdMoreVert size={19} />
                  </button>
                  <ActionSheet
                    open={isMenuOpen}
                    onOpenChange={setIsMenuOpen}
                    title={profile.displayName}
                    items={menuItems}
                  />
                  <MobileProfileSheet
                    profile={profile}
                    open={detailOpen}
                    onOpenChange={setDetailOpen}
                    isLoggedIn={isLoggedIn}
                    viewerTimezone={viewerTimezone}
                    viewerAvailability={viewerAvailability}
                    onCopyUsername={onCopyUsername}
                    menuItems={menuItems.filter(
                      ({ key }) => key !== 'view' && key !== 'moderate',
                    )}
                  />
                </>
              ) : null}
              {!isPreview && !mobile && (
                <Popover.Root open={isMenuOpen} onOpenChange={setIsMenuOpen}>
                  <Popover.Trigger asChild>
                    <button
                      ref={menuTrigger}
                      type="button"
                      onPointerDown={moderateIntent}
                      onKeyDown={(event) => {
                        if (['Enter', ' ', 'ArrowDown'].includes(event.key))
                          moderateIntent?.();
                      }}
                      suppressHydrationWarning
                      className="after:-inset-2 relative flex h-[26px] w-[26px] items-center justify-center rounded-full bg-black/30 text-foreground transition-colors after:absolute after:content-[''] hover:bg-black/50 hover:text-foreground focus-visible:bg-black/50"
                      aria-label={t('cardMenu')}
                    >
                      <MdMoreVert size={17} />
                    </button>
                  </Popover.Trigger>
                  <Popover.Portal>
                    <Popover.Content
                      aria-label={t('cardMenu')}
                      className={`${menuContentClass} w-[200px]`}
                      side="bottom"
                      align="end"
                      sideOffset={5}
                      onOpenAutoFocus={(e) => e.preventDefault()}
                    >
                      <div className="flex flex-col">
                        {menuItems.map(
                          (
                            {
                              key,
                              icon: Icon,
                              label,
                              danger,
                              onSelect,
                              onPointerDown,
                            },
                            index,
                          ) => (
                            <Fragment key={key}>
                              {(danger && !menuItems[index - 1]?.danger) ||
                              key === 'moderate' ? (
                                <div className={menuDividerClass} />
                              ) : null}
                              <button
                                type="button"
                                onPointerDown={onPointerDown}
                                onClick={() => {
                                  onSelect();
                                  setIsMenuOpen(false);
                                }}
                                className={`${menuItemClass} hover:bg-background-main ${danger ? 'text-danger' : key === 'moderate' ? 'text-primary-light' : 'text-foreground'}`}
                              >
                                {Icon ? (
                                  <Icon
                                    size={20}
                                    className={
                                      danger
                                        ? 'text-danger'
                                        : key === 'moderate'
                                          ? 'text-primary'
                                          : key === 'save' && isSaved
                                            ? 'text-[var(--ct-accent,var(--color-primary))]'
                                            : 'text-muted'
                                    }
                                  />
                                ) : null}
                                {label}
                              </button>
                            </Fragment>
                          ),
                        )}
                      </div>
                      <Popover.Arrow className="fill-gray-500/50" />
                    </Popover.Content>
                  </Popover.Portal>
                </Popover.Root>
              )}
            </div>
          </div>

          {boostedVisible ? (
            <span
              style={{ background: tintedSurface }}
              className="-top-[26px] -right-3.5 absolute z-[2] inline-flex h-[30px] items-center whitespace-nowrap rounded-full px-3 font-bold text-[12px] text-[var(--ct-chip-text)] uppercase tracking-[0.06em] shadow-[inset_0_0_0_1px_rgba(255,255,255,0.14),0_0_0_8px_var(--color-background-main)]"
            >
              <InkCentered text={t('boostedBadge')} />
            </span>
          ) : null}

          <div
            className="absolute top-[29px] left-5 rounded-full bg-background-dark p-[7px]"
            style={
              profile.premium && theme.tint
                ? { background: tintedSurface }
                : undefined
            }
          >
            <Avatar
              profileId={profile.id}
              avatarUrl={profile.avatarUrl}
              size="md"
            />
          </div>
        </div>

        <div className="flex min-w-0 flex-col gap-[3px]">
          {opensSheet && canCopyUsername ? (
            <h3 className="min-w-0">
              <MobileNameCopy
                name={profile.displayName}
                copied={copied}
                onCopy={handleCopyUsername}
              />
            </h3>
          ) : (
            <>
              <h3
                lang={chineseLang(profile.displayName)}
                className="truncate font-figtree font-semibold text-foreground text-lg"
              >
                {opensProfile ? (
                  <button
                    type="button"
                    onClick={() => onViewProfile?.(profile.id)}
                    className="max-w-full truncate text-left transition-colors focus-visible:text-[var(--ct-chip-text)] group-hover/card:text-[var(--ct-chip-text)]"
                  >
                    {profile.displayName}
                  </button>
                ) : (
                  profile.displayName
                )}
              </h3>
              {isPreview ? (
                <span className="flex items-center gap-1.5 self-start text-muted text-xs">
                  <MdContentCopy size={14} />
                  <span>{t('copyUsername')}</span>
                </span>
              ) : canCopyUsername ? (
                <button
                  type="button"
                  onClick={handleCopyUsername}
                  className="-my-2 group flex items-center gap-1.5 self-start py-2 text-left transition-colors"
                  aria-label={t('copyUsername')}
                >
                  <div
                    className={`flex items-center justify-center transition-all duration-200 ${
                      copied
                        ? 'scale-110 text-discord-blue-light'
                        : 'text-muted group-hover:text-foreground group-focus-visible:text-foreground'
                    }`}
                  >
                    {copied ? (
                      <MdCheck size={14} />
                    ) : (
                      <MdContentCopy size={14} />
                    )}
                  </div>
                  <span
                    className={`truncate text-xs transition-colors duration-200 ${
                      copied
                        ? 'font-medium text-discord-blue-light'
                        : 'text-muted group-hover:text-foreground group-focus-visible:text-foreground'
                    }`}
                  >
                    {copied ? t('copied') : t('copyUsername')}
                  </span>
                </button>
              ) : (
                <span className="truncate text-subtle text-xs">
                  {t('signInToViewUsername')}
                </span>
              )}
            </>
          )}
          {!isPreview && hasModeration(profile.moderation) ? (
            <div data-moderation-chips className="mt-1.5 flex flex-wrap gap-1">
              <ModerationChips state={profile.moderation} />
            </div>
          ) : null}
        </div>
        {copyFailed && profile.discordUsername ? (
          <p role="alert" className="text-danger text-sm">
            {t('copyFailed', { username: profile.discordUsername })}
          </p>
        ) : null}
        <div
          ref={languageRow}
          className="relative flex flex-wrap items-center gap-2"
        >
          {languageCount > 0 && (
            <div
              aria-hidden="true"
              className="pointer-events-none invisible absolute size-0 overflow-hidden"
            >
              <div
                ref={languageMeasurements}
                data-language-measurements
                className="flex w-max items-center gap-2"
              >
                <span
                  className={`${primaryLanguagePillClasses} ${measuredLabelClass}`}
                  data-language-label={languagePillLabel(
                    profile.primaryLanguage,
                    profile.primaryLanguageLevel,
                  )}
                />
                {profile.targetLanguages.map(({ language, level }) => (
                  <span
                    key={language}
                    className={`${languagePillClasses} ${measuredLabelClass}`}
                    data-language-label={languagePillLabel(language, level)}
                  />
                ))}
                {profile.targetLanguages.map(({ language }, index) => (
                  <span
                    key={`overflow-${language}`}
                    className={`${morePillClasses} ${measuredLabelClass}`}
                    data-language-label={index + 1}
                  >
                    <MdAdd size={14} />
                  </span>
                ))}
              </div>
            </div>
          )}
          {profile.synthetic ? (
            <DummyChip className="shrink-0" ref={dummyLanguageChip} />
          ) : null}
          {renderLanguagePill(
            profile.primaryLanguage,
            profile.primaryLanguageLevel,
            true,
            `${profile.id}-primary`,
          )}
          {displayedTargetLanguages.map((lang) =>
            renderLanguagePill(
              lang.language,
              lang.level,
              false,
              `${profile.id}-${lang.language}-target`,
            ),
          )}
          {remainingLanguagesCount > 0 && (
            <Popover.Root open={isPopoverOpen} onOpenChange={setIsPopoverOpen}>
              <Popover.Trigger asChild>
                <button
                  type="button"
                  suppressHydrationWarning
                  className={morePillClasses}
                  ref={languageTrigger}
                  aria-label={t('showMoreLanguages', {
                    count: remainingLanguagesCount,
                  })}
                >
                  <MdAdd size={14} />
                  {remainingLanguagesCount}
                </button>
              </Popover.Trigger>
              <Popover.Portal>
                <Popover.Content
                  aria-label={t('showMoreLanguages', {
                    count: remainingLanguagesCount,
                  })}
                  className="PopoverContent z-50 w-[240px] rounded-menu border border-gray-500/50 bg-background-dark p-3 shadow-lg"
                  onCloseAutoFocus={(event) => {
                    if (closedOutOfView.current) event.preventDefault();
                  }}
                  style={
                    tinted
                      ? ({
                          '--card-tint': theme.tint,
                          background: tintedSurface,
                        } as React.CSSProperties)
                      : undefined
                  }
                  side="bottom"
                  align="start"
                  sideOffset={5}
                >
                  <div className="flex flex-wrap gap-2">
                    {remainingTargetLanguages.map((lang, index) =>
                      renderLanguagePill(
                        lang.language,
                        lang.level,
                        false,
                        `${profile.id}-remaining-${lang.language}-${index}`,
                      ),
                    )}
                  </div>
                  <Popover.Arrow className="fill-gray-500/50" />
                </Popover.Content>
              </Popover.Portal>
            </Popover.Root>
          )}
        </div>

        {profile.availability && (
          <AvailabilityRow
            availability={profile.availability}
            ownerTimezone={profile.timezone}
            viewerTimezone={viewerTimezone}
          />
        )}

        <ProfileVoiceChip profile={profile} />

        <div className="flex h-full flex-col gap-4 rounded-profile-details bg-background-darker p-4">
          {(profile.tags.length > 0 || isPreview) && (
            <section className="flex flex-col gap-2">
              <span className="font-semibold text-[11px] text-subtle uppercase tracking-wide">
                {t('tagsLabel')}
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {profile.tags.length > 0
                  ? profile.tags.map((tag) =>
                      renderTag(tag, `${profile.id}-tag-${tag}`),
                    )
                  : emptyTagsLabel && (
                      <span className="text-subtle text-xs">
                        {emptyTagsLabel}
                      </span>
                    )}
              </div>
            </section>
          )}

          {(profile.about || (isPreview && bioFallback)) && (
            <section className="flex flex-col gap-2">
              <span className="font-semibold text-[11px] text-subtle uppercase tracking-wide">
                {t('descriptionLabel')}
              </span>
              <ClampedText
                moreLabel={t('descriptionMore')}
                lessLabel={t('descriptionLess')}
                lang={chineseLang(profile.about ?? '')}
                className="whitespace-pre-wrap break-words font-light text-sm text-soft leading-normal"
              >
                {profile.about || bioFallback}
              </ClampedText>
            </section>
          )}

          <div className="mt-auto flex flex-wrap items-start justify-between gap-3 text-muted text-xs">
            <div className="flex flex-col gap-1">
              {profile.country && isPreview ? (
                <span className="flex items-center gap-1.5">
                  {renderLocationContent()}
                </span>
              ) : null}
              {profile.country && !isPreview ? (
                <button
                  type="button"
                  onClick={handleCountryClick}
                  className="-my-2 flex items-center gap-1.5 py-2 transition-opacity hover:opacity-80 focus-visible:opacity-80 active:opacity-60"
                >
                  {renderLocationContent()}
                </button>
              ) : null}
            </div>
          </div>
        </div>
      </article>
      {onBlock ? (
        <BlockDialog
          open={blockOpen}
          onOpenChange={setBlockOpen}
          profileName={profile.displayName}
          returnFocus={menuTrigger}
          onConfirm={async () => {
            if (mobile) setDetailOpen(false);
            setBlocking(true);
            try {
              await onBlock(profile.id);
            } finally {
              setBlocking(false);
            }
          }}
        />
      ) : null}
    </>
  );
};
