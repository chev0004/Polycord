'use client';

import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { MdAdd, MdChevronRight, MdGridView } from 'react-icons/md';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { isTypedSpelling, resolveTag, tagLabel } from '@/lib/defaultTags';
import { TAG_MAX, TAG_MIN } from '@/lib/profileFields';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';
import { chineseLang } from '@/utils/chineseLang';
import { BrowseTags } from './BrowseTags';
import { Segmented } from './Segmented';
import { TagPicker } from './TagPicker';
import { prefetchAllTags, useAllTags } from './useAllTags';

type Tab = 'related' | 'popular';

const SUGGESTION_COUNT = 10;
const FETCH_DELAY_MS = 200;
const TABS: Tab[] = ['related', 'popular'];

const useRelatedTags = (seeds: string[]) => {
  const key = JSON.stringify([...seeds].sort());
  const [result, setResult] = useState<string[]>();

  useEffect(() => {
    const params = new URLSearchParams();
    for (const seed of JSON.parse(key) as string[])
      params.append('related', seed);
    if (!params.has('related')) {
      setResult(undefined);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/tags?${params}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : Promise.reject()))
        .then(({ tags }: { tags: string[] }) => {
          if (!controller.signal.aborted) setResult(tags);
        })
        .catch(() => undefined);
    }, FETCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  return result;
};

const BrowseTagsLink = ({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    onPointerEnter={() => prefetchAllTags().catch(() => {})}
    onFocus={() => prefetchAllTags().catch(() => {})}
    className="inline-flex items-center gap-1 font-semibold text-[13px] text-primary transition-colors duration-150 hover:text-primary-light focus-visible:text-primary-light"
  >
    <MdGridView size={15} aria-hidden />
    {label}
    <MdChevronRight size={16} aria-hidden />
  </button>
);

type FindMoreTagsProps = {
  selected: string[];
  limit: number;
  onAdd: (tag: string, asTyped?: boolean) => void;
  onChange: (tags: string[]) => void;
  browsing: boolean;
  onBrowsingChange: (browsing: boolean) => void;
  filter: string;
};

export const FindMoreTags = ({
  selected,
  limit,
  onAdd,
  onChange,
  browsing,
  onBrowsingChange,
  filter,
}: FindMoreTagsProps) => {
  const t = useTranslations('Tags');
  const tProfile = useTranslations('Profile');
  const locale = useLocale();
  const format = useFormatter();
  const mobile = useIsMobile();
  useDefaultTagsVersion();
  const all = useAllTags();
  const hasSelection = selected.length > 0;
  const [tab, setTab] = useState<Tab>(hasSelection ? 'related' : 'popular');

  useEffect(() => {
    setTab(hasSelection ? 'related' : 'popular');
  }, [hasSelection]);
  const [height, setHeight] = useState<number>();
  const contentRef = useRef<HTMLDivElement>(null);
  const related = useRelatedTags(selected);
  const tags = Array.isArray(all) ? all : [];
  const counts = new Map(
    tags.map(({ tag, count }) => [tag.toLowerCase(), count]),
  );
  const picked = new Set(selected.map((tag) => tag.toLowerCase()));
  const open = (names: string[]) =>
    names.filter((tag) => !picked.has(tag.toLowerCase()));

  const suggestions = (() => {
    if (tab === 'related' && selected.length > 0) return open(related ?? []);
    const rest = tags.filter(({ tag }) => !picked.has(tag.toLowerCase()));
    return rest.filter(({ count }) => count > 0).map(({ tag }) => tag);
  })().slice(0, SUGGESTION_COUNT);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(() => setHeight(content.offsetHeight));
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const toggle = (tag: string) => {
    const next = selected.filter(
      (entry) => entry.toLowerCase() !== tag.toLowerCase(),
    );
    if (next.length === selected.length) {
      if (selected.length >= limit) return;
      next.push(tag);
    }
    onChange(next);
  };

  const typed = filter.trim();
  const lowered = typed.toLowerCase();
  const creatable =
    Array.isArray(all) &&
    typed.length >= TAG_MIN &&
    typed.length <= TAG_MAX &&
    !picked.has(lowered) &&
    !tags.some(
      ({ tag }) =>
        tag.toLowerCase() === lowered ||
        tagLabel(tag, locale).toLowerCase() === lowered,
    );

  const asTyped =
    isTypedSpelling(typed, locale) && !picked.has(resolveTag(typed));

  const total = Array.isArray(all) ? (
    <span className="text-[12px] text-subtle">
      {t('tagCount', { count: all.length })}
    </span>
  ) : null;

  const noRelated =
    tab === 'related' &&
    selected.length > 0 &&
    related !== undefined &&
    suggestions.length === 0;

  const inline = browsing && mobile === false;
  const fade = 'animate-[popoverFade_0.25s_ease-out]';

  return (
    <div
      style={{ height }}
      className="overflow-hidden transition-[height] duration-300 ease-[cubic-bezier(0.16,1,0.3,1)]"
    >
      <div ref={contentRef}>
        <fieldset className="m-0 min-w-0 rounded-xl border border-line bg-background-darker p-4">
          <legend className="sr-only">{t('findMore')}</legend>
          {inline ? (
            <div key="browse" className={fade}>
              <TagPicker
                variant="panel"
                selected={selected}
                isSelected={(tag) => picked.has(tag.toLowerCase())}
                limit={limit}
                onToggle={toggle}
                onBack={() => onBrowsingChange(false)}
                filter={filter}
                create={
                  asTyped || creatable
                    ? {
                        label: tProfile(asTyped ? 'tagAsTyped' : 'tagCreate', {
                          tag: typed,
                        }),
                        onClick: () => onAdd(typed, asTyped),
                      }
                    : undefined
                }
              />
            </div>
          ) : (
            <div key="find" className={`flex flex-col gap-3 ${fade}`}>
              {mobile ? (
                <div className="flex items-center justify-between gap-3">
                  <span className="font-semibold text-[15px] text-foreground">
                    {t('findMore')}
                  </span>
                  {total}
                </div>
              ) : null}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <Segmented
                  tabs={TABS.map((id) => ({ id, label: t(id) }))}
                  value={tab}
                  onChange={setTab}
                  full={mobile === true}
                />
                {mobile ? null : total}
              </div>
              {tab === 'related' &&
              selected.length > 0 &&
              suggestions.length > 0 ? (
                <p className="text-[13px] text-muted">
                  {t.rich('pairedWith', {
                    tags: format.list(
                      selected.map((tag) => tagLabel(tag, locale)),
                    ),
                    b: (chunks) => (
                      <span className="text-foreground">{chunks}</span>
                    ),
                  })}
                </p>
              ) : null}
              {noRelated ? (
                <p className="text-[13px] text-muted">{t('noRelated')}</p>
              ) : null}
              <div className="flex flex-wrap gap-2">
                {suggestions.map((tag) => {
                  const label = tagLabel(tag, locale);
                  const count = counts.get(tag.toLowerCase());
                  return (
                    <button
                      key={tag}
                      type="button"
                      disabled={selected.length >= limit}
                      onClick={() => onAdd(tag)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-[13px] text-soft transition-colors duration-150 hover:border-line-strong disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <MdAdd
                        size={14}
                        aria-hidden
                        className="text-primary-light"
                      />
                      <span lang={chineseLang(label)}>{label}</span>
                      {count ? (
                        <span className="text-subtle text-xs">({count})</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
              {mobile ? (
                <BrowseTags
                  selected={selected}
                  limit={limit}
                  onApply={onChange}
                  caseInsensitive
                  live
                  trigger="row"
                />
              ) : (
                <div className="flex items-center justify-between gap-3 border-line border-t pt-3 text-[13px]">
                  <span className="text-subtle">{t('createHint')}</span>
                  <BrowseTagsLink
                    label={t('browseAll')}
                    onClick={() => onBrowsingChange(true)}
                  />
                </div>
              )}
            </div>
          )}
        </fieldset>
      </div>
    </div>
  );
};
