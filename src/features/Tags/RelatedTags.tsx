'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { MdAdd } from 'react-icons/md';
import { tagLabel } from '@/lib/defaultTags';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';
import { chineseLang } from '@/utils/chineseLang';
import { chipClasses } from './chipClasses';

const FETCH_DELAY_MS = 200;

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

  if (result?.key !== key) return [];
  const picked = new Set(seeds.map((seed) => seed.toLowerCase()));
  return result.tags.filter((tag) => !picked.has(tag.toLowerCase()));
};

type RelatedTagsProps = {
  seeds: string[];
  onPick: (tag: string) => void;
  disabled?: boolean;
};

export const RelatedTags = ({ seeds, onPick, disabled }: RelatedTagsProps) => {
  const t = useTranslations('Tags');
  const locale = useLocale();
  useDefaultTagsVersion();
  const tags = useRelatedTags(seeds);
  if (seeds.length === 0 || tags.length === 0) return null;

  return (
    <fieldset className="flex min-w-0 shrink-0 flex-wrap items-center gap-1.5">
      <legend className="sr-only">{t('related')}</legend>
      <span aria-hidden className="text-subtle text-xs">
        {t('related')}
      </span>
      {tags.map((tag) => {
        const label = tagLabel(tag, locale);
        return (
          <button
            key={tag}
            type="button"
            disabled={disabled}
            onClick={() => onPick(tag)}
            className={chipClasses(false)}
          >
            <MdAdd size={14} aria-hidden />
            <span lang={chineseLang(label)}>{label}</span>
          </button>
        );
      })}
    </fieldset>
  );
};
