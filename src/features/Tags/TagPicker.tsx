'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { useEffect, useRef, useState } from 'react';
import { MdAdd, MdArrowBack, MdCheck, MdClose } from 'react-icons/md';
import { SearchField } from '@/components/Form';
import {
  categoryLabel,
  tagCategory,
  tagLabel,
  tagSearchText,
  tagSortKey,
} from '@/lib/defaultTags';
import { normalizeSearch } from '@/lib/normalizeSearch';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';
import { chineseLang } from '@/utils/chineseLang';
import { chipClasses } from './chipClasses';
import { Segmented } from './Segmented';
import { groupByCategory } from './tagCategories';
import { groupTags, tagIndex } from './tagIndex';
import { type TagCount, useAllTags } from './useAllTags';

type Tab = 'popular' | 'categories' | 'az';

type TagPickerProps = {
  variant: 'panel' | 'page';
  selected: string[];
  isSelected: (tag: string) => boolean;
  limit: number;
  onToggle: (tag: string) => void;
  onClose?: () => void;
  onBack?: () => void;
  filter?: string;
  create?: { label: string; onClick: () => void };
  footer?: ReactNode;
};

export const TagPicker = ({
  variant,
  selected,
  isSelected,
  limit,
  onToggle,
  onClose,
  onBack,
  filter,
  create,
  footer,
}: TagPickerProps) => {
  const t = useTranslations('Tags');
  const locale = useLocale();
  useDefaultTagsVersion();
  const all = useAllTags();
  const [ownQuery, setQuery] = useState('');
  const query = filter ?? ownQuery;
  const [tab, setTab] = useState<Tab>('popular');
  const [atEnd, setAtEnd] = useState(false);
  const [visible, setVisible] = useState<string[]>([]);
  const listRef = useRef<HTMLDivElement>(null);
  const page = variant === 'page';
  const tags = Array.isArray(all) ? all : [];
  const needle = normalizeSearch(query.trim());
  const matches = tags.filter(({ tag }) =>
    normalizeSearch(tagSearchText(tag)).includes(needle),
  );
  const tabs: Tab[] = tags.some(({ tag }) => tagCategory(tag))
    ? ['popular', 'categories', 'az']
    : ['popular', 'az'];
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
          title: category
            ? categoryLabel(category, locale)
            : t('addedByPeople'),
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
        tags: needle ? matches : matches.filter(({ count }) => count > 0),
      },
    ];
  };
  const sections = sectionsFor();
  const index = tagIndex(locale);
  const present = sections.map(({ key }) => key);
  const bandStart = Math.min(...visible.map((key) => index.indexOf(key)));
  const bandEnd = Math.max(...visible.map((key) => index.indexOf(key)));
  const full = selected.length >= limit;

  const syncVisible = () => {
    const box = listRef.current;
    if (!box) return;
    const bottom = box.scrollTop + box.clientHeight;
    setAtEnd(bottom >= box.scrollHeight - 1);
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

  const letterState = (key: string) => {
    const position = index.indexOf(key);
    if (position < bandStart || position > bandEnd) return 'out';
    return (
      `${position === bandStart ? 'start' : ''}${position === bandEnd ? 'end' : ''}` ||
      'in'
    );
  };

  const search =
    filter !== undefined ? null : (
      <SearchField
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        onClear={() => setQuery('')}
        placeholder={t('find')}
        aria-label={t('find')}
        className={`${page ? 'h-[46px]' : 'h-[38px] flex-1'} border-line pr-2 pl-3 focus-within:border-line-strong`}
        inputClassName={page ? 'text-[15px]' : 'text-sm'}
      />
    );

  const segmented = (
    <Segmented
      tabs={tabs.map((id) => ({ id, label: t(id) }))}
      value={tab}
      onChange={setTab}
      full={page}
    />
  );

  const status =
    all === undefined ? (
      <output className="block py-6 text-center text-sm text-subtle">
        {t('loading')}
      </output>
    ) : all === 'error' ? (
      <p className="py-6 text-center text-sm text-subtle">{t('error')}</p>
    ) : sections.length === 0 || sections[0].tags.length === 0 ? (
      create ? null : (
        <p className="py-6 text-center text-sm text-subtle">{t('empty')}</p>
      )
    ) : null;

  const chip = ({ tag, count }: TagCount) => {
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
        <span lang={chineseLang(label)} className="whitespace-nowrap">
          {label}{' '}
          {count > 0 ? (
            <span
              className={`text-[12px] ${on ? 'text-primary-lighter' : 'text-subtle'}`}
            >
              ({count})
            </span>
          ) : null}
        </span>
        {on ? <MdCheck size={15} aria-hidden /> : null}
      </button>
    );
  };

  const row = ({ tag, count }: TagCount) => {
    const on = isSelected(tag);
    const label = tagLabel(tag, locale);
    return (
      <button
        key={tag}
        type="button"
        aria-pressed={on}
        disabled={!on && full}
        onClick={() => onToggle(tag)}
        className={`flex min-h-12 w-full items-center gap-3 rounded-full px-3 text-left text-[15px] transition-colors duration-150 disabled:opacity-40 ${
          on ? 'bg-background-main text-primary-light' : 'text-foreground'
        }`}
      >
        <span
          aria-hidden
          className={`flex h-[18px] w-[18px] flex-shrink-0 items-center justify-center rounded-[5px] border text-on-primary ${
            on ? 'border-primary bg-primary' : 'border-line-strong'
          }`}
        >
          {on ? <MdCheck size={14} /> : null}
        </span>
        <span lang={chineseLang(label)} className="min-w-0 flex-1 truncate">
          {label}
        </span>
        {count > 0 ? (
          <span className="text-sm text-subtle">{count}</span>
        ) : null}
      </button>
    );
  };

  if (page)
    return (
      <div className="flex h-full min-h-0 flex-col gap-3">
        {search}
        {segmented}
        {selected.length > 0 ? (
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
              {t('selectedLabel')}
            </span>
            {selected.map((tag) => {
              const label = tagLabel(tag, locale);
              return (
                <button
                  key={tag}
                  type="button"
                  onClick={() => onToggle(tag)}
                  aria-label={t('remove', { tag: label })}
                  className="inline-flex h-8 items-center gap-1 rounded-full border border-primary-dark bg-primary-dark px-3 font-semibold text-[13px] text-foreground"
                >
                  <span lang={chineseLang(label)}>{label}</span>
                  <MdClose size={14} aria-hidden />
                </button>
              );
            })}
          </div>
        ) : null}
        <div className="relative min-h-0 flex-1">
          <div
            ref={listRef}
            onScroll={syncVisible}
            className="absolute inset-0 overflow-y-auto overscroll-contain pr-[18px] [scrollbar-width:none]"
          >
            {status ??
              sections.map(({ key, title, tags: group }) => (
                <section key={key} data-group={key}>
                  {title ? (
                    <h3 className="px-1 pt-3 pb-2 font-semibold text-subtle text-xs uppercase tracking-[0.06em]">
                      {title}
                    </h3>
                  ) : null}
                  {group.map(row)}
                </section>
              ))}
          </div>
          {indexed ? (
            <div
              aria-hidden
              className="absolute top-1.5 right-[-8px] bottom-1.5 flex w-[18px] flex-col justify-between"
            >
              {index.map((key) => (
                <button
                  key={key}
                  type="button"
                  tabIndex={-1}
                  disabled={!present.includes(key)}
                  onClick={() => jump(key)}
                  className={`block text-center font-semibold text-[10px] leading-none ${
                    letterState(key) === 'out'
                      ? 'text-subtle'
                      : 'text-primary-light'
                  }`}
                >
                  {key}
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </div>
    );

  return (
    <div className="flex h-full min-h-0 flex-col gap-3">
      <div className="flex shrink-0 items-center gap-3">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 font-semibold text-[13px] text-primary transition-colors duration-150 hover:text-primary-light focus-visible:text-primary-light"
          >
            <MdArrowBack size={16} aria-hidden />
            {t('back')}
          </button>
        ) : null}
        <span className="font-medium text-muted text-sm">{t('allTags')}</span>
        {Array.isArray(all) ? (
          <span className="text-subtle text-xs">
            {t('tagCount', { count: all.length })}
          </span>
        ) : null}
        {onBack ? null : (
          <button
            type="button"
            onClick={onClose}
            aria-label={t('close')}
            className="ml-auto text-muted transition-colors duration-150 hover:text-foreground focus-visible:text-foreground"
          >
            <MdClose size={20} aria-hidden />
          </button>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {search}
        {segmented}
      </div>
      {indexed ? (
        <div className="flex shrink-0 flex-wrap" aria-hidden>
          {index.map((key) => {
            const state = letterState(key);
            return (
              <button
                key={key}
                type="button"
                tabIndex={-1}
                disabled={!present.includes(key)}
                onClick={() => jump(key)}
                className={`inline-flex h-[26px] w-[22px] items-center justify-center font-semibold text-xs transition-colors duration-150 ${
                  state === 'out'
                    ? 'text-subtle'
                    : `bg-primary-darker text-primary-light ${
                        state.startsWith('start') ? 'rounded-l-md' : ''
                      } ${state.endsWith('end') ? 'rounded-r-md' : ''}`
                }`}
              >
                {key}
              </button>
            );
          })}
        </div>
      ) : null}
      <div className="relative min-h-0 flex-1">
        <div
          ref={listRef}
          onScroll={syncVisible}
          className={`flex max-h-[250px] flex-col gap-3 overflow-y-auto overscroll-contain [scrollbar-width:none] ${filter === undefined ? 'min-h-[120px]' : ''}`}
        >
          {status ??
            sections.map(({ key, title, tags: group }) => (
              <section
                key={key}
                data-group={key}
                className={tab === 'az' ? 'flex items-start gap-3.5' : ''}
              >
                {title ? (
                  <h3
                    className={`font-semibold text-primary text-sm ${tab === 'az' ? 'w-5 flex-none pt-1.5' : 'pb-1.5'}`}
                  >
                    {title}
                  </h3>
                ) : null}
                <div className="flex flex-wrap gap-2">{group.map(chip)}</div>
              </section>
            ))}
          {create ? (
            <button
              type="button"
              onClick={create.onClick}
              className="inline-flex items-center gap-1.5 self-start rounded-full border border-line border-dashed px-[13px] py-1.5 text-[13px] text-soft transition-colors duration-150 hover:border-line-strong"
            >
              <MdAdd size={14} aria-hidden className="text-primary-light" />
              {create.label}
            </button>
          ) : null}
        </div>
        <div
          aria-hidden
          className={`pointer-events-none absolute inset-x-0 bottom-0 h-8 transition-opacity duration-150 ${atEnd ? 'opacity-0' : ''}`}
          style={{
            background:
              'linear-gradient(transparent, var(--color-background-dark))',
          }}
        />
      </div>
      {footer}
    </div>
  );
};
