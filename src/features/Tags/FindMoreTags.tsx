'use client';

import { useFormatter, useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { MdAdd } from 'react-icons/md';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { tagLabel, tagSortKey } from '@/lib/defaultTags';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';
import { chineseLang } from '@/utils/chineseLang';
import { BrowseTags } from './BrowseTags';
import { Segmented } from './Segmented';
import { useAllTags } from './useAllTags';

type Tab = 'related' | 'popular' | 'az';

const SUGGESTION_COUNT = 10;
const FETCH_DELAY_MS = 200;
const TABS: Tab[] = ['related', 'popular', 'az'];

const useRelatedTags = (seeds: string[]) => {
  const key = JSON.stringify(seeds);
  const [result, setResult] = useState<{ key: string; tags: string[] }>();

  useEffect(() => {
    const params = new URLSearchParams();
    for (const seed of JSON.parse(key) as string[])
      params.append('related', seed);
    if (!params.has('related')) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/tags?${params}`, { signal: controller.signal })
        .then((response) => (response.ok ? response.json() : Promise.reject()))
        .then(({ tags }: { tags: string[] }) => {
          if (!controller.signal.aborted) setResult({ key, tags });
        })
        .catch(() => undefined);
    }, FETCH_DELAY_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);

  return result?.key === key ? result.tags : [];
};

type FindMoreTagsProps = {
  selected: string[];
  limit: number;
  onAdd: (tag: string) => void;
  onChange: (tags: string[]) => void;
};

export const FindMoreTags = ({
  selected,
  limit,
  onAdd,
  onChange,
}: FindMoreTagsProps) => {
  const t = useTranslations('Tags');
  const locale = useLocale();
  const format = useFormatter();
  const mobile = useIsMobile();
  useDefaultTagsVersion();
  const all = useAllTags();
  const [tab, setTab] = useState<Tab>('related');
  const related = useRelatedTags(selected);
  const tags = Array.isArray(all) ? all : [];
  const counts = new Map(
    tags.map(({ tag, count }) => [tag.toLowerCase(), count]),
  );
  const picked = new Set(selected.map((tag) => tag.toLowerCase()));
  const open = (names: string[]) =>
    names.filter((tag) => !picked.has(tag.toLowerCase()));
  const collator = new Intl.Collator(locale);

  const suggestions = (() => {
    if (tab === 'related' && selected.length > 0) return open(related);
    const rest = tags.filter(({ tag }) => !picked.has(tag.toLowerCase()));
    if (tab === 'az')
      return rest
        .map(({ tag }) => tag)
        .sort((a, b) =>
          collator.compare(tagSortKey(a, locale), tagSortKey(b, locale)),
        );
    return rest.filter(({ count }) => count > 0).map(({ tag }) => tag);
  })().slice(0, SUGGESTION_COUNT);

  const total = Array.isArray(all) ? (
    <span className="text-[12px] text-subtle">
      {t('tagCount', { count: all.length })}
    </span>
  ) : null;

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-background-darker p-4">
      <legend className="sr-only">{t('findMore')}</legend>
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
      {tab === 'related' && selected.length > 0 && suggestions.length > 0 ? (
        <p className="text-[13px] text-muted">
          {t.rich('pairedWith', {
            tags: format.list(selected.map((tag) => tagLabel(tag, locale))),
            b: (chunks) => <span className="text-foreground">{chunks}</span>,
          })}
        </p>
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
              <MdAdd size={14} aria-hidden className="text-primary-light" />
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
          <BrowseTags
            selected={selected}
            limit={limit}
            onApply={onChange}
            caseInsensitive
            live
            trigger="link"
            label={t('browseAll')}
          />
        </div>
      )}
    </fieldset>
  );
};
