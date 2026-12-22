'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { MdUndo } from 'react-icons/md';
import { categoryLabel, getDefaultTags } from '@/lib/defaultTags';
import type { Curation, Declined } from '@/lib/tagCuration';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';

type Group = Curation['groups'][number];
type Changing = Exclude<Group, { kind: 'keep' }>;

const kindKey = {
  default: 'tagsKindDefault',
  alias: 'tagsKindAlias',
  merge: 'tagsKindMerge',
} as const;

const kindText: Record<Changing['kind'], string> = {
  default: 'text-primary-light',
  alias: 'text-green-400',
  merge: 'text-[#f4c35c]',
};

const kindRule: Record<Changing['kind'], string> = {
  default: 'bg-primary-light',
  alias: 'bg-green-400',
  merge: 'bg-[#f4c35c]',
};

const row =
  'grid grid-cols-[minmax(0,1fr)_16px_minmax(0,1fr)_auto] items-center gap-x-2.5';

const toggled = <T,>(set: ReadonlySet<T>, value: T) => {
  const next = new Set(set);
  return next.delete(value) ? next : next.add(value);
};

const ReviewButton = ({
  label,
  undo = false,
  onClick,
}: {
  label: string;
  undo?: boolean;
  onClick: () => void;
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`inline-flex h-7 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg border border-white/[0.14] px-2.5 text-[12.5px] transition-colors duration-150 hover:bg-white/[0.04] ${undo ? 'text-primary-light' : 'text-soft'}`}
  >
    {undo ? null : <MdUndo aria-hidden className="h-3.5 w-3.5" />}
    {label}
  </button>
);

type Detail = {
  title?: string;
  target?: string;
  labels: [string, string][];
  category?: string;
  newCategory?: boolean;
};

const useDescribe = (result: Curation) => {
  const locale = useLocale();
  useDefaultTagsVersion();
  const pick = (labels: { labelEn: string; labelJa: string }) =>
    locale === 'ja' ? labels.labelJa : labels.labelEn;

  return (group: Group): Detail => {
    if (group.kind === 'keep') return { labels: [] };
    if (group.kind === 'merge')
      return { title: group.into, target: group.into, labels: [] };
    const id = group.kind === 'alias' ? group.default : group.id;
    const defaultTag =
      group.kind === 'alias'
        ? getDefaultTags().find((tag) => tag.id === id)
        : group;
    if (!defaultTag) return { title: id, target: id, labels: [] };
    const created = result.categories.find(
      ({ id: key }) => key === defaultTag.category,
    );
    const labels: Detail['labels'] = [
      ['tagsReviewEnglish', defaultTag.labelEn],
      ['tagsReviewJapanese', defaultTag.labelJa],
    ];
    if ('readingJa' in defaultTag && defaultTag.readingJa)
      labels.push(['tagsReviewReading', defaultTag.readingJa]);
    return {
      title: pick(defaultTag),
      target: id,
      labels,
      category: created
        ? pick(created)
        : categoryLabel(defaultTag.category, locale),
      newCategory: Boolean(created),
    };
  };
};

export const TagsReview = ({
  result,
  mobile,
  declined,
  onChange,
}: {
  result: Curation;
  mobile: boolean;
  declined: Declined;
  onChange: (declined: Declined) => void;
}) => {
  const t = useTranslations('Admin');
  const describe = useDescribe(result);
  const [selected, setSelected] = useState(0);
  const entries = result.groups.map((group, index) => ({ group, index }));
  const changing = entries.filter(
    (entry): entry is { group: Changing; index: number } =>
      entry.group.kind !== 'keep' && !declined.groups.has(entry.index),
  );
  const resting = entries.filter(
    ({ group, index }) => group.kind === 'keep' || declined.groups.has(index),
  );
  const open = changing.find(({ index }) => index === selected) ?? changing[0];
  const detail = open ? describe(open.group) : undefined;

  const toggleGroup = (index: number) =>
    onChange({
      ...declined,
      groups: toggled(declined.groups, index),
      tags: new Set(
        [...declined.tags].filter(
          (tag) => !result.groups[index].tags.includes(tag),
        ),
      ),
    });

  const toggleTag = (tag: string) =>
    onChange({ ...declined, tags: toggled(declined.tags, tag) });

  const renames = result.renames.length ? (
    <ul className="flex flex-col rounded-2xl border border-white/[0.07] bg-background-darker px-4">
      {result.renames.map(({ id, ...labels }) => {
        const current = getDefaultTags().find((tag) => tag.id === id);
        const skipped = declined.renames.has(id);
        return (
          <li
            key={id}
            className="flex items-center gap-3 border-white/[0.07] border-t py-2.5 first:border-t-0"
          >
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="text-[#f4c35c] text-[11.5px]">
                {t('tagsKindRename')}
              </span>
              {Object.entries(labels).map(([key, value]) => (
                <span
                  key={key}
                  className="text-[13.5px] [overflow-wrap:anywhere]"
                >
                  <span
                    className={
                      skipped ? 'text-soft' : 'text-muted line-through'
                    }
                  >
                    {current?.[key as keyof typeof labels]}
                  </span>
                  {skipped ? null : (
                    <>
                      <span aria-hidden className="text-subtle">
                        {' → '}
                      </span>
                      <span className="font-semibold text-foreground">
                        {value}
                      </span>
                    </>
                  )}
                </span>
              ))}
            </span>
            <ReviewButton
              undo={skipped}
              label={t(skipped ? 'tagsUndo' : 'tagsDecline')}
              onClick={() =>
                onChange({
                  ...declined,
                  renames: toggled(declined.renames, id),
                })
              }
            />
          </li>
        );
      })}
    </ul>
  ) : null;

  if (!result.groups.length) return renames;

  const groups = (
    <div
      className={`grid overflow-hidden rounded-2xl border border-white/[0.07] bg-background-darker ${open && !mobile ? 'grid-cols-[250px_minmax(0,1fr)]' : 'grid-cols-1'}`}
    >
      <ul
        className={`flex max-h-[420px] flex-col overflow-y-auto ${open ? (mobile ? 'border-white/[0.07] border-b' : 'border-white/[0.07] border-r') : ''}`}
      >
        {changing.map(({ group, index }, position) => (
          <li
            key={group.tags[0]}
            className={position ? 'border-white/[0.07] border-t' : undefined}
          >
            <button
              type="button"
              aria-pressed={index === open?.index}
              onClick={() => setSelected(index)}
              className={`focus-visible:-outline-offset-2 relative flex w-full items-center py-2.5 pr-3.5 pl-5 text-left transition-colors duration-150 ${index === open?.index ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}
            >
              <span
                aria-hidden
                className={`absolute inset-y-0 left-0 w-[3px] ${kindRule[group.kind]}`}
              />
              <span className="flex min-w-0 flex-1 flex-col">
                <span
                  className={`truncate text-[13.5px] ${index === open?.index ? 'font-semibold text-foreground' : 'text-soft'}`}
                >
                  {describe(group).title}
                </span>
                <span className="text-[11.5px] text-subtle">
                  <span className={kindText[group.kind]}>
                    {t(kindKey[group.kind])}
                  </span>
                  {' · '}
                  {t('tagsReviewSpellings', { count: group.tags.length })}
                </span>
              </span>
            </button>
          </li>
        ))}
        {resting.length ? (
          <li
            className={`px-3.5 pt-3 pb-1 text-[12px] text-subtle ${changing.length ? 'border-white/[0.07] border-t' : ''}`}
          >
            {t('tagsReviewNotChanging', { count: resting.length })}
          </li>
        ) : null}
        {resting.map(({ group, index }) => (
          <li
            key={group.tags[0]}
            className="relative flex items-center gap-2 py-2.5 pr-3.5 pl-5"
          >
            <span
              aria-hidden
              className="absolute inset-y-0 left-0 w-[3px] bg-white/[0.14]"
            />
            <span className="flex min-w-0 flex-1 flex-col">
              <span className="line-clamp-2 text-[13.5px] text-soft [overflow-wrap:anywhere]">
                {group.tags.join(', ')}
              </span>
              {group.kind === 'keep' ? null : (
                <span className="truncate text-[11.5px] text-subtle">
                  {describe(group).title}
                </span>
              )}
            </span>
            {group.kind === 'keep' ? null : (
              <ReviewButton
                undo
                label={t('tagsUndo')}
                onClick={() => toggleGroup(index)}
              />
            )}
          </li>
        ))}
      </ul>

      {open && detail ? (
        <div className="flex min-w-0 flex-col gap-4 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex min-w-0 flex-col gap-0.5">
              <h3 className="font-bold text-[18px] text-foreground [overflow-wrap:anywhere]">
                {detail.title}
              </h3>
              <p className="text-[13px] text-muted">
                <span className={kindText[open.group.kind]}>
                  {t(kindKey[open.group.kind])}
                </span>
                {detail.category ? ` · ${detail.category}` : null}
                {detail.newCategory ? ` · ${t('tagsReviewNewCategory')}` : null}
              </p>
            </div>
            <ReviewButton
              label={t('tagsDeclineGroup')}
              onClick={() => toggleGroup(open.index)}
            />
          </div>

          {detail.labels.length ? (
            <dl
              className={`grid border-white/[0.07] border-y ${mobile ? 'gap-3 py-3' : ''}`}
              style={{
                gridTemplateColumns: `repeat(${mobile ? 2 : detail.labels.length}, minmax(0, 1fr))`,
              }}
            >
              {detail.labels.map(([key, value]) => (
                <div
                  key={key}
                  className={
                    mobile
                      ? undefined
                      : 'border-white/[0.07] border-l px-4 py-3 first:border-l-0 first:pl-0'
                  }
                >
                  <dt className="text-[12px] text-subtle">{t(key)}</dt>
                  <dd className="mt-0.5 text-[14px] text-foreground [overflow-wrap:anywhere]">
                    {value}
                  </dd>
                </div>
              ))}
            </dl>
          ) : null}

          <div className="flex flex-col">
            <div
              className={`${row} border-white/20 border-b pb-2 text-[12px] text-subtle`}
            >
              <span>{t('tagsReviewTyped')}</span>
              <span />
              <span>{t('tagsReviewBecomes')}</span>
              <span />
            </div>
            {open.group.tags.map((tag, index) => {
              const unchanged = tag === detail.target;
              const skipped = declined.tags.has(tag);
              const settled = unchanged || skipped;
              return (
                <div
                  key={tag}
                  className={`${row} min-h-[45px] py-2 ${index ? 'border-white/[0.07] border-t' : ''}`}
                >
                  <span
                    className={`font-mono text-[12.5px] [overflow-wrap:anywhere] ${settled ? 'text-soft' : 'text-muted line-through'}`}
                  >
                    {tag}
                  </span>
                  <span aria-hidden className="text-subtle">
                    {settled ? null : '→'}
                  </span>
                  {settled ? (
                    <span className="text-[12.5px] text-subtle">
                      {t(
                        unchanged
                          ? 'tagsReviewNoChange'
                          : 'tagsReviewNotChanged',
                      )}
                    </span>
                  ) : (
                    <span className="font-mono font-semibold text-[12.5px] text-foreground [overflow-wrap:anywhere]">
                      {detail.target}
                    </span>
                  )}
                  {unchanged ? (
                    <span />
                  ) : (
                    <ReviewButton
                      undo={skipped}
                      label={t(skipped ? 'tagsUndo' : 'tagsDecline')}
                      onClick={() => toggleTag(tag)}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>
      ) : null}
    </div>
  );

  return (
    <>
      {renames}
      {groups}
    </>
  );
};
