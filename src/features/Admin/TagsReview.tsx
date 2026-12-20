'use client';

import { useLocale, useTranslations } from 'next-intl';
import { useState } from 'react';
import { categoryLabel, getDefaultTags } from '@/lib/defaultTags';
import type { Curation } from '@/lib/tagCuration';
import { useDefaultTagsVersion } from '@/lib/useDefaultTags';

type Group = Curation['groups'][number];

const kindKey = {
  default: 'tagsKindDefault',
  alias: 'tagsKindAlias',
  merge: 'tagsKindMerge',
  keep: 'tagsKindKeep',
} as const;

const kindChip: Record<Group['kind'], string> = {
  default: 'bg-primary-darker text-primary-light',
  alias: 'bg-[rgba(74,222,128,0.12)] text-green-400',
  merge: 'bg-[rgba(240,177,51,0.12)] text-[#f4c35c]',
  keep: 'bg-white/[0.06] text-subtle',
};

const kindDot: Record<Group['kind'], string> = {
  default: 'bg-primary-light',
  alias: 'bg-green-400',
  merge: 'bg-[#f4c35c]',
  keep: 'bg-subtle',
};

const pill =
  'inline-flex min-h-6 min-w-0 items-center rounded-xl px-2.5 py-0.5 text-[12.5px] [overflow-wrap:anywhere]';

const KindChip = ({ kind }: { kind: Group['kind'] }) => {
  const t = useTranslations('Admin');
  return (
    <span
      className={`inline-flex h-[22px] shrink-0 items-center rounded-full px-2.5 font-semibold text-[11px] ${kindChip[kind]}`}
    >
      {t(kindKey[kind])}
    </span>
  );
};

type Detail = {
  title?: string;
  target?: string;
  fields: [string, string][];
  newCategory?: boolean;
};

const useDescribe = (result: Curation) => {
  const locale = useLocale();
  useDefaultTagsVersion();
  const pick = (labels: { labelEn: string; labelJa: string }) =>
    locale === 'ja' ? labels.labelJa : labels.labelEn;

  return (group: Group): Detail => {
    if (group.kind === 'keep') return { fields: [] };
    if (group.kind === 'merge')
      return { title: group.into, target: group.into, fields: [] };
    const id = group.kind === 'alias' ? group.default : group.id;
    const defaultTag =
      group.kind === 'alias'
        ? getDefaultTags().find((tag) => tag.id === id)
        : group;
    if (!defaultTag) return { title: id, target: id, fields: [] };
    const created = result.categories.find(
      ({ id: key }) => key === defaultTag.category,
    );
    const fields: Detail['fields'] = [
      ['tagsReviewEnglish', defaultTag.labelEn],
      ['tagsReviewJapanese', defaultTag.labelJa],
    ];
    if ('readingJa' in defaultTag && defaultTag.readingJa)
      fields.push(['tagsReviewReading', defaultTag.readingJa]);
    fields.push([
      'tagsReviewCategory',
      created ? pick(created) : categoryLabel(defaultTag.category, locale),
    ]);
    return {
      title: pick(defaultTag),
      target: id,
      fields,
      newCategory: Boolean(created),
    };
  };
};

export const TagsReview = ({
  result,
  mobile,
}: {
  result: Curation;
  mobile: boolean;
}) => {
  const t = useTranslations('Admin');
  const describe = useDescribe(result);
  const [selected, setSelected] = useState(0);
  const group = result.groups[selected];
  const detail = describe(group);

  return (
    <div
      className={`grid overflow-hidden rounded-2xl border border-white/[0.07] bg-background-darker ${mobile ? 'grid-cols-1' : 'grid-cols-[250px_minmax(0,1fr)]'}`}
    >
      <ul
        className={`flex max-h-[420px] flex-col overflow-y-auto ${mobile ? 'border-white/[0.07] border-b' : 'border-white/[0.07] border-r'}`}
      >
        {result.groups.map((item, index) => {
          const info = describe(item);
          return (
            <li
              key={`${item.kind}-${item.tags[0]}`}
              className={index ? 'border-white/[0.07] border-t' : undefined}
            >
              <button
                type="button"
                aria-pressed={index === selected}
                onClick={() => setSelected(index)}
                className={`focus-visible:-outline-offset-2 flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left transition-colors duration-150 ${index === selected ? 'bg-white/[0.06]' : 'hover:bg-white/[0.03]'}`}
              >
                <span
                  aria-hidden
                  className={`h-2 w-2 shrink-0 rounded-full ${kindDot[item.kind]}`}
                />
                <span className="flex min-w-0 flex-1 flex-col">
                  <span
                    className={`truncate text-[13.5px] ${index === selected ? 'font-semibold text-foreground' : 'text-soft'}`}
                  >
                    {info.title ?? t('tagsReviewKept')}
                  </span>
                  <span className="text-[11.5px] text-subtle">
                    {t('tagsReviewSpellings', { count: item.tags.length })}
                  </span>
                </span>
                <KindChip kind={item.kind} />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="flex flex-col gap-4 p-4">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="font-bold text-[18px] text-foreground">
            {detail.title ?? t('tagsReviewKept')}
          </h3>
          <KindChip kind={group.kind} />
          {detail.newCategory ? (
            <span className="text-[12px] text-subtle">
              {t('tagsReviewNewCategory')}
            </span>
          ) : null}
        </div>

        {detail.fields.length ? (
          <dl
            className={`grid gap-2.5 ${mobile ? 'grid-cols-2' : 'grid-cols-2 min-[720px]:grid-cols-4'}`}
          >
            {detail.fields.map(([key, value]) => (
              <div
                key={key}
                className="rounded-xl border border-white/[0.07] bg-background-dark px-3 py-2"
              >
                <dt className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
                  {t(key)}
                </dt>
                <dd className="mt-1 text-[13.5px] text-foreground [overflow-wrap:anywhere]">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="flex flex-col gap-2.5">
          {group.kind === 'keep' ? null : (
            <p className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
              {t('tagsReviewSpellingsHeading')}
            </p>
          )}
          <ul className="flex flex-col overflow-hidden rounded-xl border border-white/[0.07] bg-background-dark">
            {group.tags.map((tag, index) => (
              <li
                key={tag}
                className={`flex items-center gap-3 px-3.5 py-2.5 ${index ? 'border-white/[0.07] border-t' : ''}`}
              >
                {detail.target === undefined || tag === detail.target ? (
                  <span className={`${pill} bg-white/[0.06] text-soft`}>
                    {tag}
                  </span>
                ) : (
                  <>
                    <span
                      className={`${pill} bg-[rgba(248,113,113,0.1)] text-red-400 line-through`}
                    >
                      {tag}
                    </span>
                    <span aria-hidden className="text-subtle">
                      →
                    </span>
                    <span
                      className={`${pill} bg-[rgba(74,222,128,0.12)] font-semibold text-green-400`}
                    >
                      {detail.target}
                    </span>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
