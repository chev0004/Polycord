'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useLayoutEffect, useRef, useState } from 'react';
import { MdCheck, MdClose, MdExpandMore } from 'react-icons/md';
import { BrowseTags } from '@/features/Tags/BrowseTags';
import { tagLabel } from '@/lib/defaultTags';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';
import { chineseLang } from '@/utils/chineseLang';
import { type DiscoveryTagCount, MAX_SELECTED_TAGS } from './discoveryTags';

export type AppliedFilter = {
  key: string;
  label: string;
  onRemove: () => void;
};

type TagCloudProps = {
  tags: DiscoveryTagCount[];
  selected: string[];
  onToggle: (tag: string) => void;
  onClear: () => void;
  onApply: (tags: string[]) => void;
  matchAll: boolean;
  onMatchChange: (matchAll: boolean) => void;
  countResults?: (tags: string[], signal: AbortSignal) => Promise<number>;
  collapsible?: boolean;
  applied?: AppliedFilter[];
};

const CLOUD_ROWS = 3;
const MORE_RESERVE = 112;
const MORE_ROW = 38;

type MatchToggleProps = {
  matchAll: boolean;
  onChange: (matchAll: boolean) => void;
  fullWidth?: boolean;
};

const MatchToggle = ({ matchAll, onChange, fullWidth }: MatchToggleProps) => {
  const t = useTranslations('Discovery');
  const segment = (value: boolean, label: string) => (
    <button
      type="button"
      aria-pressed={matchAll === value}
      onClick={() => {
        if (matchAll !== value) onChange(value);
      }}
      className={`inline-flex h-[30px] items-center justify-center rounded-full px-3 font-medium text-[13px] transition-colors ${
        fullWidth ? 'flex-1' : ''
      } ${
        matchAll === value
          ? 'bg-primary-darker text-primary-light'
          : 'text-muted hover:text-foreground'
      }`}
    >
      {label}
    </button>
  );

  return (
    <fieldset
      aria-label={t('tagMatchLabel')}
      className={`m-0 gap-0.5 rounded-full border-0 bg-background-darker p-[3px] ${
        fullWidth ? 'flex w-full' : 'inline-flex'
      }`}
    >
      {segment(false, t('tagMatchAny'))}
      {segment(true, t('tagMatchAll'))}
    </fieldset>
  );
};

type CloudLayout = {
  cut: number;
  rows: number[];
  closedHeight: number;
  fullHeight: number;
};

export const TagCloud = ({
  tags,
  selected,
  onToggle,
  onClear,
  onApply,
  matchAll,
  onMatchChange,
  countResults,
  collapsible = false,
  applied = [],
}: TagCloudProps) => {
  const t = useTranslations('Discovery');
  const locale = useLocale();
  useDefaultTagsVersion();
  const cloudRef = useRef<HTMLDivElement>(null);
  const focusRevealed = useRef(false);
  const [open, setOpen] = useState(false);
  const [layout, setLayout] = useState<CloudLayout | null>(null);
  const [fit, setFit] = useState<{ signature: string; count: number } | null>(
    null,
  );
  const [cloudWidth, setCloudWidth] = useState(0);
  const limitReached = selected.length >= MAX_SELECTED_TAGS;

  const ordered = collapsible
    ? [
        ...tags.filter(({ tag }) => selected.includes(tag)),
        ...tags.filter(({ tag }) => !selected.includes(tag)),
      ]
    : tags;
  const signature = `${collapsible}|${applied.map(({ key }) => key).join()}|${ordered.map(({ tag }) => tag).join()}|${selected.join()}`;
  let remaining = fit?.count ?? 0;
  const shown =
    !collapsible && fit?.signature === signature
      ? ordered.filter(({ tag }) => selected.includes(tag) || remaining-- > 0)
      : ordered;

  // biome-ignore lint/correctness/useExhaustiveDependencies: signature captures every input that changes chip placement
  useLayoutEffect(() => {
    const cloud = cloudRef.current;
    if (!collapsible || !cloud) {
      setLayout(null);
      return;
    }

    const measure = () => {
      const chips = [...cloud.children].filter(
        (child) => !child.hasAttribute('data-more'),
      ) as HTMLElement[];
      const tops = [...new Set(chips.map((chip) => chip.offsetTop))].sort(
        (a, b) => a - b,
      );
      if (tops.length <= CLOUD_ROWS) {
        setLayout(null);
        return;
      }
      const rows = chips.map((chip) => tops.indexOf(chip.offsetTop));
      const limit = cloud.clientWidth - MORE_RESERVE;
      setLayout({
        cut: chips.findIndex(
          (chip, index) =>
            rows[index] >= CLOUD_ROWS ||
            (rows[index] === CLOUD_ROWS - 1 &&
              chip.offsetLeft + chip.offsetWidth > limit),
        ),
        rows,
        closedHeight: tops[CLOUD_ROWS - 1] + tops[0] + chips[0].offsetHeight,
        fullHeight:
          Math.max(...chips.map((chip) => chip.offsetTop + chip.offsetHeight)) +
          tops[0] +
          MORE_ROW,
      });
    };

    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [signature]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: signature captures every input that changes chip placement
  useLayoutEffect(() => {
    const cloud = cloudRef.current;
    if (collapsible || !cloud) return;
    setFit(null);
    let width = cloud.clientWidth;
    const observer = new ResizeObserver(() => {
      if (cloud.clientWidth === width) return;
      width = cloud.clientWidth;
      setFit(null);
      setCloudWidth(width);
    });
    observer.observe(cloud);
    return () => observer.disconnect();
  }, [signature]);

  // biome-ignore lint/correctness/useExhaustiveDependencies: signature captures every input that changes chip placement
  useLayoutEffect(() => {
    const cloud = cloudRef.current;
    const browse = cloud?.querySelector<HTMLElement>('[data-browse]');
    if (collapsible || !cloud || !browse) return;
    const chips = cloud.querySelectorAll<HTMLElement>(':scope > button');
    const last = chips[chips.length - 1];
    if (chips.length > 1 && browse.offsetTop > last.offsetTop) {
      const unselected = cloud.querySelectorAll(
        ':scope > button[aria-pressed="false"]',
      ).length;
      if (unselected > 0) setFit({ signature, count: unselected - 1 });
    }
  }, [signature, fit, cloudWidth]);

  useLayoutEffect(() => {
    if (!open || !layout || !focusRevealed.current) return;
    focusRevealed.current = false;
    const chips = cloudRef.current?.querySelectorAll<HTMLButtonElement>(
      ':scope > button:not([data-more])',
    );
    Array.from(chips ?? [])
      .slice(layout.cut)
      .find((chip) => !chip.disabled)
      ?.focus({ preventScroll: true });
  }, [open, layout]);

  const limitMessage = t('tagCloudLimit', { max: MAX_SELECTED_TAGS });

  const hiddenCount = layout ? applied.length + ordered.length - layout.cut : 0;

  const foldProps = (position: number) => {
    if (!layout || position < layout.cut) {
      return { className: 'transition-colors duration-150' };
    }
    return {
      'aria-hidden': !open || undefined,
      tabIndex: open ? undefined : -1,
      style: open
        ? {
            transitionDelay: `${Math.max(0, layout.rows[position] - CLOUD_ROWS) * 60 + (position % 6) * 18}ms`,
          }
        : undefined,
      className: `transition-[opacity,transform,background-color,border-color] duration-500 ${open ? '' : '-translate-y-2.5 pointer-events-none scale-90 opacity-0'}`,
    };
  };

  return (
    <div className="mt-1 flex flex-col gap-3">
      <div className="flex min-h-5 flex-wrap items-center gap-x-3 gap-y-1">
        <span className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
          {t('tagCloudLabel')}
        </span>
        {selected.length > 0 ? (
          <span
            className={`flex items-center gap-1.5 font-medium text-[13px] ${collapsible ? 'ml-auto' : ''}`}
          >
            <span className="text-primary-light">
              {t('tagCloudSelected', { count: selected.length })}
            </span>
            <span aria-hidden className="text-subtle">
              ·
            </span>
            <button
              type="button"
              onClick={onClear}
              className="text-red-300 transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:text-red-200 focus-visible:text-red-200"
            >
              {t('filterClear')}
            </button>
          </span>
        ) : null}
        {limitReached && !collapsible ? (
          <output className="text-[13px] text-subtle">{limitMessage}</output>
        ) : null}
        {collapsible ? null : (
          <span className="ml-auto">
            <MatchToggle matchAll={matchAll} onChange={onMatchChange} />
          </span>
        )}
      </div>
      {collapsible ? (
        <MatchToggle matchAll={matchAll} onChange={onMatchChange} fullWidth />
      ) : null}
      {limitReached && collapsible ? (
        <output className="text-[13px] text-subtle">{limitMessage}</output>
      ) : null}
      <div
        ref={cloudRef}
        className="-m-1 relative flex flex-wrap content-start gap-2 overflow-hidden p-1 transition-[height] duration-[550ms] ease-[cubic-bezier(0.16,1,0.3,1)]"
        style={
          layout
            ? { height: open ? layout.fullHeight : layout.closedHeight }
            : undefined
        }
      >
        {applied.map((filter, index) => {
          const { className: foldClass, ...fold } = foldProps(index);
          return (
            <button
              key={filter.key}
              type="button"
              lang={chineseLang(filter.label)}
              onClick={filter.onRemove}
              aria-label={t('removeFilter', { label: filter.label })}
              {...fold}
              className={`inline-flex items-center gap-1 rounded-full border border-primary bg-primary px-[13px] py-1.5 font-semibold text-[13px] text-on-primary focus-visible:bg-primary-light ${foldClass}`}
            >
              {filter.label}
              <MdClose size={15} aria-hidden />
            </button>
          );
        })}
        {shown.map(({ tag, count }, index) => {
          const label = tagLabel(tag, locale);
          const active = selected.includes(tag);
          const { className: foldClass, ...fold } = foldProps(
            index + applied.length,
          );

          return (
            <button
              key={tag}
              type="button"
              aria-pressed={active}
              disabled={limitReached && !active}
              onClick={() => onToggle(tag)}
              {...fold}
              className={`inline-flex items-center gap-1.5 rounded-full border px-[13px] py-1.5 ease-[cubic-bezier(0.16,1,0.3,1)] ${foldClass} ${
                limitReached && !active ? 'cursor-not-allowed opacity-50' : ''
              } ${
                collapsible
                  ? active
                    ? 'border-chip-ring bg-chip-active'
                    : 'border-transparent bg-chip focus-visible:bg-chip-active'
                  : active
                    ? 'border-primary-dark bg-primary-dark'
                    : 'border-transparent bg-primary-darker hover:bg-primary-dark'
              }`}
            >
              <span
                lang={chineseLang(label)}
                className={`whitespace-nowrap text-[13px] ${
                  collapsible
                    ? active
                      ? 'text-primary-light'
                      : 'text-soft'
                    : active
                      ? 'text-foreground'
                      : 'text-primary-light'
                }`}
              >
                {label}{' '}
                <span
                  className={
                    collapsible
                      ? `text-[11px] tabular-nums ${active ? 'text-primary' : 'text-subtle'}`
                      : `text-[12px] ${active ? 'text-primary-lighter' : 'text-subtle'}`
                  }
                >
                  ({count})
                </span>
              </span>
              {active ? (
                <MdCheck
                  size={15}
                  aria-hidden
                  className={
                    collapsible ? 'text-primary-light' : 'text-primary-lighter'
                  }
                />
              ) : null}
            </button>
          );
        })}
        {collapsible ? null : (
          <span data-browse>
            <BrowseTags
              selected={selected}
              limit={MAX_SELECTED_TAGS}
              onApply={onApply}
              countResults={countResults}
            />
          </span>
        )}
        {layout ? (
          <button
            type="button"
            data-more
            aria-expanded={open}
            onClick={(event) => {
              focusRevealed.current = !open && event.detail === 0;
              setOpen(!open);
            }}
            className="absolute right-1 bottom-1 inline-flex h-[34px] items-center gap-0.5 pl-2 font-semibold text-[13px] text-primary focus-visible:text-primary-light active:opacity-70"
          >
            {open
              ? t('tagCloudLess')
              : t('tagCloudMore', { count: hiddenCount })}
            <MdExpandMore
              size={18}
              aria-hidden
              className={`transition-transform duration-[450ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${open ? 'rotate-180' : ''}`}
            />
          </button>
        ) : null}
      </div>
    </div>
  );
};
