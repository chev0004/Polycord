'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useEffect, useRef, useState } from 'react';
import { MdCheck } from 'react-icons/md';
import { SearchField } from '@/components/Form';
import { tagLabel, tagSearchText, tagSortKey } from '@/lib/defaultTags';
import { normalizeSearch } from '@/lib/normalizeSearch';
import { chineseLang } from '@/utils/chineseLang';
import { groupByCategory } from './tagCategories';
import { groupTags, tagIndex } from './tagIndex';

type TagCount = { tag: string; count: number };
type Tab = 'popular' | 'categories' | 'az';

type TagPickerProps = {
  selectedCount: number;
  isSelected: (tag: string) => boolean;
  limit: number;
  onToggle: (tag: string) => void;
};

const useAllTags = () => {
  const [tags, setTags] = useState<TagCount[] | 'error'>();
  useEffect(() => {
    fetch('/api/tags?all=1')
      .then((response) => (response.ok ? response.json() : Promise.reject()))
      .then(({ tags }) => setTags(tags))
      .catch(() => setTags('error'));
  }, []);
  return tags;
};

const chipClasses = (on: boolean) =>
  `inline-flex min-h-8 items-center gap-1.5 rounded-full border px-3 py-1 text-sm transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] disabled:cursor-not-allowed disabled:opacity-40 ${
    on
      ? 'border-primary-dark bg-primary-dark text-foreground'
      : 'border-transparent bg-primary-darker text-primary-light hover:bg-primary-dark'
  }`;

export const TagPicker = ({
  selectedCount,
  isSelected,
  limit,
  onToggle,
}: TagPickerProps) => {
  const t = useTranslations('Tags');
  const locale = useLocale();
  const all = useAllTags();
  const [query, setQuery] = useState('');
  const [tab, setTab] = useState<Tab>('popular');
  const [visible, setVisible] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const tags = Array.isArray(all) ? all : [];
  const needle = normalizeSearch(query.trim());
  const matches = tags.filter(({ tag }) =>
    normalizeSearch(tagSearchText(tag)).includes(needle),
  );
  const indexed = tab === 'az';
  const sectionsFor = (): {
    key: string;
    title: string;
    tags: TagCount[];
  }[] => {
    if (tab === 'categories')
      return groupByCategory(matches, locale).map(
        ({ key, category, tags: group }) => ({
          key,
          title: category ? t(`category.${category}`) : t('addedByPeople'),
          tags: group,
        }),
      );
    if (tab === 'az')
      return groupTags(matches, locale, (tag) => tagSortKey(tag, locale)).map(
        ({ key, tags: group }) => ({ key, title: key, tags: group }),
      );
    return [
      {
        key: '',
        title: '',
        tags: matches.filter(({ count }) => count > 0),
      },
    ];
  };
  const sections = sectionsFor();
  const index = tagIndex(locale);
  const present = sections.map(({ key }) => key);
  const bandStart = Math.min(...visible.map((key) => index.indexOf(key)));
  const bandEnd = Math.max(...visible.map((key) => index.indexOf(key)));
  const full = selectedCount >= limit;

  const syncVisible = () => {
    const box = listRef.current;
    if (!box) return;
    const bottom = box.scrollTop + box.clientHeight;
    setVisible(
      [...box.querySelectorAll<HTMLElement>('[data-group]')]
        .filter(
          (el) =>
            el.offsetTop + el.offsetHeight > box.scrollTop &&
            el.offsetTop < bottom,
        )
        .map((el) => el.dataset.group as string),
    );
  };

  // biome-ignore lint/correctness/useExhaustiveDependencies: recompute when the list content changes
  useEffect(syncVisible, [all, tab, needle]);

  const jump = (key: string) =>
    listRef.current?.scrollTo({
      top: listRef.current.querySelector<HTMLElement>(`[data-group="${key}"]`)
        ?.offsetTop,
      behavior: 'smooth',
    });

  const tabClasses = (active: boolean) =>
    `h-8 rounded-full px-3.5 font-semibold text-sm transition-colors duration-150 ${
      active
        ? 'bg-primary-dark text-foreground'
        : 'text-subtle hover:text-primary-light'
    }`;

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <SearchField
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onClear={() => setQuery('')}
        placeholder={t('search')}
        aria-label={t('search')}
        className="h-11 shrink-0 border-line-strong pr-2 pl-4 focus-within:border-primary"
        inputClassName="text-[15px]"
      />
      <div className="flex shrink-0 items-center justify-between gap-2">
        <div className="flex gap-1" role="tablist">
          {(['popular', 'categories', 'az'] as const).map((id) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={tab === id}
              onClick={() => setTab(id)}
              className={tabClasses(tab === id)}
            >
              {t(id)}
            </button>
          ))}
        </div>
        <span className="text-primary text-xs">
          {t('selected', { count: selectedCount, limit })}
        </span>
      </div>
      {indexed ? (
        <div className="flex shrink-0 flex-wrap gap-0.5" aria-hidden>
          {index.map((key, position) => {
            const on = position >= bandStart && position <= bandEnd;
            return (
              <button
                key={key}
                type="button"
                tabIndex={-1}
                disabled={!present.includes(key)}
                onClick={() => jump(key)}
                className={`h-6 min-w-6 rounded px-1 text-xs transition-colors duration-150 disabled:text-line-strong ${
                  on ? 'bg-primary-dark text-foreground' : 'text-subtle'
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>
      ) : null}
      <div
        ref={listRef}
        onScroll={syncVisible}
        className="relative min-h-0 flex-1 overflow-y-auto overscroll-contain [scrollbar-width:thin]"
      >
        {all === undefined ? (
          <output className="block py-6 text-center text-sm text-subtle">
            {t('loading')}
          </output>
        ) : all === 'error' ? (
          <p className="py-6 text-center text-sm text-subtle">{t('error')}</p>
        ) : sections.length === 0 || sections[0].tags.length === 0 ? (
          <p className="py-6 text-center text-sm text-subtle">{t('empty')}</p>
        ) : (
          sections.map(({ key, title, tags: group }) => (
            <section key={key} data-group={key} className="pb-3">
              {title ? (
                <h3 className="pb-1.5 font-semibold text-subtle text-xs">
                  {title}
                </h3>
              ) : null}
              <div className="flex flex-wrap gap-1.5">
                {group.map(({ tag, count }) => {
                  const on = isSelected(tag);
                  const label = tagLabel(tag, locale);
                  return (
                    <button
                      key={tag}
                      type="button"
                      aria-pressed={on}
                      disabled={!on && full}
                      onClick={() => onToggle(tag)}
                      className={chipClasses(on)}
                    >
                      {on ? <MdCheck size={14} aria-hidden /> : null}
                      <span lang={chineseLang(label)}>{label}</span>
                      {count > 0 ? (
                        <span className="text-subtle text-xs">{count}</span>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </section>
          ))
        )}
      </div>
    </div>
  );
};
