'use client';

import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { FaDiscord } from 'react-icons/fa';
import {
  pageContainerClass,
  pageHeaderClass,
  pageTitleClass,
} from '@/components/Container';
import { countryOptions } from '@/constants/countries';
import { getLanguageName } from '@/constants/languages';
import {
  SPONSOR_BOOKING_DAYS,
  SPONSOR_IMAGE_SIZES,
  SPONSOR_LIMITS,
  SPONSOR_PRICES_USD,
  type SponsorTier,
} from '@/constants/sponsors';
import type { AudienceGroup, AudienceTotals } from '@/db/audience';
import { SkeletonCard } from '@/features/Discovery/ProfileGridSkeleton';
import { ReturnLink } from '@/features/Navigation/ReturnLink';

const IMAGE_RULES = [
  'imageRule1',
  'imageRule2',
  'imageRule3',
  'imageRule4',
  'imageRule5',
];
const CONTENT_RULES = ['contentRule1', 'contentRule2', 'contentRule3'];

const Section = ({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) => (
  <section className="mt-12 flex flex-col gap-4">
    <h2 className="font-bold text-2xl text-foreground">{title}</h2>
    {children}
  </section>
);

const Rules = ({ title, keys }: { title: string; keys: string[] }) => {
  const t = useTranslations('Advertise');
  return (
    <div>
      <h3 className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
        {title}
      </h3>
      <ul className="mt-3 flex list-disc flex-col gap-2 pl-5 text-[15px] text-muted leading-relaxed marker:text-primary">
        {keys.map((key) => (
          <li key={key}>{t(key)}</li>
        ))}
      </ul>
    </div>
  );
};

const Groups = ({
  title,
  groups,
  name,
}: {
  title: string;
  groups: AudienceGroup[];
  name: (code: string) => string;
}) => {
  const t = useTranslations('Advertise');
  return groups.length ? (
    <div className="rounded-panel border border-primary-darker bg-background-darker p-5">
      <h3 className="font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
        {title}
      </h3>
      <ol className="mt-3 flex flex-col gap-3">
        {groups.map(({ code, share }) => (
          <li key={code} className="flex flex-col gap-1.5">
            <span className="flex justify-between gap-3 text-[15px]">
              <span className="text-foreground">{name(code)}</span>
              <span className="text-muted tabular-nums">
                {t('share', { share })}
              </span>
            </span>
            <span className="block h-1.5 rounded-full bg-background-dark">
              <span
                className="block h-full rounded-full bg-primary"
                style={{ width: `${share}%` }}
              />
            </span>
          </li>
        ))}
      </ol>
    </div>
  ) : null;
};

const SponsoredLabel = () => {
  const t = useTranslations('Discovery');
  return (
    <span className="absolute top-1.5 right-1.5 rounded-full bg-black/60 px-1.5 py-0.5 font-semibold text-[8px] text-foreground uppercase tracking-wide">
      {t('sponsored')}
    </span>
  );
};

const MiniCard = () => (
  <div className="[zoom:0.36] [&_.skeleton-shimmer::after]:hidden">
    <SkeletonCard />
  </div>
);

const Preview = ({ tier }: { tier: SponsorTier }) => (
  <div
    aria-hidden
    className="mx-auto flex h-72 w-full max-w-[440px] flex-col gap-2 overflow-hidden rounded-2xl bg-background-main p-3"
  >
    {tier === 'banner' ? (
      <>
        <div className="flex gap-1.5">
          {['w-10', 'w-14', 'w-8', 'w-12', 'w-9'].map((width) => (
            <span
              key={width}
              className={`h-3 rounded-full bg-primary-darker ${width}`}
            />
          ))}
        </div>
        <span className="h-5 shrink-0 rounded-md border border-primary-darker" />
        <span className="relative mb-1 block aspect-[8/1] shrink-0 rounded-lg bg-primary">
          <SponsoredLabel />
        </span>
      </>
    ) : null}
    <div
      className={`grid grid-cols-3 items-start gap-2 ${tier === 'card' ? '-mt-14' : ''}`}
    >
      {[0, 1, 2].map((column) => (
        <div key={column} className="flex flex-col">
          <MiniCard />
          {tier === 'card' && column === 1 ? (
            <span className="relative mb-2 block aspect-[4/5] rounded-xl bg-primary">
              <SponsoredLabel />
            </span>
          ) : (
            <MiniCard />
          )}
          <MiniCard />
        </div>
      ))}
    </div>
  </div>
);

const ClearArea = () => (
  <div
    aria-hidden
    className="relative mx-auto aspect-[4/5] w-48 rounded-xl border border-primary-dark border-dashed bg-background-main"
  >
    <span className="absolute top-0 right-0 h-[9.6%] w-[37%] rounded-tr-xl rounded-bl-md border-primary-dark border-b border-l border-dashed bg-primary-darker">
      <SponsoredLabel />
    </span>
    <span className="absolute inset-x-4 bottom-4 flex flex-col gap-1.5">
      <span className="h-3 w-3/4 rounded bg-primary-darker" />
      <span className="h-3 w-1/2 rounded bg-primary-darker" />
    </span>
  </div>
);

const Placement = ({ tier }: { tier: SponsorTier }) => {
  const t = useTranslations('Advertise');
  const price = new Intl.NumberFormat(useLocale(), {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(SPONSOR_PRICES_USD[tier]);
  const { banner, phone, card } = SPONSOR_IMAGE_SIZES;
  return (
    <div className="flex flex-col gap-4 rounded-panel border border-primary-darker bg-background-darker p-5">
      <Preview tier={tier} />
      <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
        <h3 className="font-bold text-foreground text-xl">
          {t(tier === 'card' ? 'cardTitle' : 'bannerTitle')}
        </h3>
        <p className="font-semibold text-primary-light">
          {t('price', { price, days: SPONSOR_BOOKING_DAYS })}
        </p>
      </div>
      <p className="text-[15px] text-muted leading-relaxed">
        {tier === 'card'
          ? t('cardDescription', { limit: SPONSOR_LIMITS.card })
          : t('bannerDescription')}
      </p>
      <p className="text-sm text-soft">
        {tier === 'card'
          ? t('cardImage', card)
          : t('bannerImage', {
              wideWidth: banner.width,
              wideHeight: banner.height,
              phoneWidth: phone.width,
              phoneHeight: phone.height,
            })}
      </p>
    </div>
  );
};

export const AdvertisePage = ({
  audience,
  minGroup,
  inviteUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL,
}: {
  audience: AudienceTotals | null;
  minGroup: number;
  inviteUrl?: string;
}) => {
  const t = useTranslations('Advertise');
  const locale = useLocale();
  const countries = new Map(
    countryOptions(locale).map(({ value, label }) => [value, label]),
  );
  const language = (code: string) => getLanguageName(code, locale);

  return (
    <main className="flex-1">
      <div className={`${pageContainerClass} font-figtree`}>
        <ReturnLink />
        <div className={`${pageHeaderClass} max-w-2xl`}>
          <h1 className={pageTitleClass}>{t('title')}</h1>
          <p className="mt-3 text-[15px] text-muted leading-relaxed">
            {t('intro', { days: SPONSOR_BOOKING_DAYS })}
          </p>
        </div>

        <Section title={t('audienceTitle')}>
          {audience ? (
            <>
              <dl className="grid gap-4 sm:grid-cols-2">
                {(
                  [
                    ['profilesLabel', audience.profiles],
                    ['activeLabel', audience.active],
                  ] as const
                )
                  .filter(([, count]) => count > 0)
                  .map(([label, count]) => (
                    <div
                      key={label}
                      className="rounded-panel border border-primary-darker bg-background-darker p-5"
                    >
                      <dt className="text-muted text-sm">{t(label)}</dt>
                      <dd className="mt-1 font-black text-4xl text-foreground tabular-nums">
                        {t('count', { count })}
                      </dd>
                    </div>
                  ))}
              </dl>
              <div className="grid gap-4 md:grid-cols-3">
                <Groups
                  title={t('speakTitle')}
                  groups={audience.speak}
                  name={language}
                />
                <Groups
                  title={t('learnTitle')}
                  groups={audience.learn}
                  name={language}
                />
                <Groups
                  title={t('countriesTitle')}
                  groups={audience.countries}
                  name={(code) => countries.get(code) ?? code}
                />
              </div>
              <p className="text-sm text-subtle leading-relaxed">
                {t('audienceNote', { min: minGroup })}
              </p>
            </>
          ) : (
            <p className="text-[15px] text-muted leading-relaxed">
              {t('audienceEmpty')}
            </p>
          )}
        </Section>

        <Section title={t('placementsTitle')}>
          <div className="grid gap-4 md:grid-cols-2">
            <Placement tier="card" />
            <Placement tier="banner" />
          </div>
        </Section>

        <Section title={t('rulesTitle')}>
          <div className="grid items-center gap-6 rounded-panel border border-primary-darker bg-background-darker p-5 sm:grid-cols-[auto_1fr] sm:p-6 lg:grid-cols-[auto_1fr_1fr]">
            <ClearArea />
            <Rules title={t('imageRulesTitle')} keys={IMAGE_RULES} />
            <div className="border-primary-darker border-t pt-6 sm:col-span-2 lg:col-span-1 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
              <Rules title={t('contentRulesTitle')} keys={CONTENT_RULES} />
            </div>
          </div>
        </Section>

        <Section title={t('reportingTitle')}>
          <p className="max-w-2xl text-[15px] text-muted leading-relaxed">
            {t('reporting')}
          </p>
        </Section>

        <Section title={t('contactTitle')}>
          <p className="max-w-2xl text-[15px] text-muted leading-relaxed">
            {t('contact')}
          </p>
          {inviteUrl ? (
            <a
              href={inviteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex w-fit items-center gap-2 rounded-control bg-discord-blue px-4 py-2.5 font-semibold text-sm text-white transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98] max-sm:min-h-11"
            >
              <FaDiscord size={18} className="shrink-0" />
              {t('contactButton')}
            </a>
          ) : null}
        </Section>
      </div>
    </main>
  );
};
