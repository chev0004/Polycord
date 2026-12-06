// biome-ignore-all lint/a11y/noRedundantRoles: Safari drops table semantics once display is overridden
// biome-ignore-all lint/a11y/useSemanticElements: Safari drops table semantics once display is overridden

'use client';

import { useTranslations } from 'next-intl';
import { InfoTip } from '@/components/InfoTip';
import { DISCORD_CARDS, FREE_DISCORD_CARDS } from '@/constants/discordCards';
import { entitlementLimit } from '@/lib/entitlements';

const COLUMNS =
  'grid-cols-2 sm:grid-cols-[minmax(0,1fr)_110px_140px] min-[720px]:grid-cols-[minmax(0,1fr)_150px_170px]';

type CompareRow = {
  feature: string;
  info?: string;
  free: string | null;
  premium: string;
  values?: { free: number; premium: number };
};

const CMP_ROWS: CompareRow[] = [
  {
    feature: 'compareBumpFeature',
    info: 'compareBumpSub',
    free: 'compareBumpFree',
    premium: 'compareBumpPremium',
  },
  {
    feature: 'compareBoostsFeature',
    info: 'compareBoostsSub',
    free: 'compareBoostsFree',
    premium: 'compareBoostsPremium',
    values: {
      free: entitlementLimit('discovery.monthlyBoosts', false),
      premium: entitlementLimit('discovery.monthlyBoosts', true),
    },
  },
  {
    feature: 'compareLanguagesFeature',
    free: 'compareLanguagesFree',
    premium: 'compareLanguagesPremium',
  },
  {
    feature: 'compareTagsFeature',
    free: 'compareTagsFree',
    premium: 'compareTagsPremium',
  },
  {
    feature: 'compareColoursFeature',
    free: 'compareColoursFree',
    premium: 'compareColoursPremium',
  },
  {
    feature: 'compareCustomColoursFeature',
    free: null,
    premium: 'compareCustomColoursPremium',
  },
  {
    feature: 'compareLayoutsFeature',
    info: 'compareLayoutsSub',
    free: 'compareLayoutsFree',
    premium: 'compareLayoutsPremium',
    values: {
      free: FREE_DISCORD_CARDS.length,
      premium: DISCORD_CARDS.length,
    },
  },
  {
    feature: 'compareVoiceFeature',
    free: 'compareVoiceFree',
    premium: 'compareVoicePremium',
    values: {
      free: entitlementLimit('profile.voiceIntroSeconds', false),
      premium: entitlementLimit('profile.voiceIntroSeconds', true),
    },
  },
  {
    feature: 'compareCopyFeature',
    free: 'compareCopyFree',
    premium: 'compareCopyPremium',
  },
  {
    feature: 'compareViewFeature',
    free: null,
    premium: 'compareViewPremium',
  },
  {
    feature: 'compareHiddenFeature',
    info: 'compareHiddenSub',
    free: null,
    premium: 'compareHiddenPremium',
  },
  {
    feature: 'compareInsightsFeature',
    info: 'compareInsightsSub',
    free: null,
    premium: 'compareInsightsPremium',
  },
];

export const CompareTable = () => {
  const t = useTranslations('Settings');

  return (
    <table
      role="table"
      className="block overflow-hidden rounded-2xl border border-line text-left"
    >
      <caption className="sr-only">{t('compareTableLabel')}</caption>
      <thead role="rowgroup" className="block">
        <tr role="row" className={`grid items-center ${COLUMNS}`}>
          <th
            role="columnheader"
            className="sr-only font-semibold text-[11px] text-subtle uppercase tracking-[0.06em] sm:not-sr-only sm:px-4 sm:py-3"
          >
            {t('compareFeatureHeader')}
          </th>
          <th
            role="columnheader"
            className="px-4 py-3 font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]"
          >
            {t('compareFreeHeader')}
          </th>
          <th
            role="columnheader"
            className="flex h-full items-center bg-background-darker px-4 py-3 font-semibold text-[11px] text-foreground uppercase tracking-[0.06em]"
          >
            {t('comparePremiumHeader')}
          </th>
        </tr>
      </thead>
      <tbody role="rowgroup" className="block">
        {CMP_ROWS.map((row) => (
          <tr
            role="row"
            key={row.feature}
            className={`grid items-center border-line border-t ${COLUMNS}`}
          >
            <th
              scope="row"
              role="rowheader"
              className="col-span-2 px-4 pt-3.5 font-normal sm:col-span-1 sm:pb-3.5"
            >
              <p className="font-medium text-[14px] text-foreground">
                {t(row.feature)}
                {row.info ? <InfoTip content={t(row.info)} /> : null}
              </p>
            </th>
            <td
              role="cell"
              className="px-4 py-3.5 font-light text-[13.5px] text-muted"
            >
              {row.free ? (
                t(row.free, row.values)
              ) : (
                <span className="text-subtle">{t('compareNoValue')}</span>
              )}
            </td>
            <td
              role="cell"
              className="flex h-full items-center gap-[7px] bg-background-darker px-4 py-3.5 font-medium text-[13.5px] text-foreground"
            >
              <span aria-hidden="true" className="font-bold text-primary-light">
                ✓
              </span>
              {t(row.premium, row.values)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
};
