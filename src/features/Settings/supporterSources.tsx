import { useLocale, useTranslations } from 'next-intl';

export type DiscordSupporter = { endsAt?: string };

export const useSupporterSources = (
  discord?: DiscordSupporter,
  app?: DiscordSupporter,
  grantedUntil?: string,
) => {
  const t = useTranslations('Settings');
  const locale = useLocale();
  const date = (value: string) => new Date(value).toLocaleDateString(locale);
  const subscription = (
    id: string,
    title: string,
    { endsAt }: DiscordSupporter,
  ) => ({
    id,
    title,
    detail: endsAt
      ? t('supporterDiscordEnds', { date: date(endsAt) })
      : t('supporterDiscordBilling'),
  });
  return [
    ...(discord
      ? [subscription('discord', t('supporterViaDiscord'), discord)]
      : []),
    ...(app ? [subscription('app', t('supporterViaApp'), app)] : []),
    ...((!discord && !app) || grantedUntil
      ? [
          {
            id: 'complimentary',
            title: t('supporterComplimentary'),
            detail:
              grantedUntil &&
              t('premiumGrantEnds', { date: date(grantedUntil) }),
          },
        ]
      : []),
  ];
};

export const SupporterOffer = ({
  inviteUrl,
  storeUrl,
}: {
  inviteUrl?: string;
  storeUrl?: string;
}) => {
  const t = useTranslations('Settings');
  return (
    <div className="flex flex-col items-center justify-between gap-3 sm:flex-row">
      <p className="text-[12px] text-subtle max-sm:text-center">
        {storeUrl ? t('premiumOfferNoteStore') : t('premiumOfferNote')}
      </p>
      <div className="flex shrink-0 gap-2 max-sm:w-full max-sm:flex-col">
        {inviteUrl ? (
          <a
            href={inviteUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-10 items-center justify-center whitespace-nowrap rounded-control bg-primary px-4 font-semibold text-on-primary text-sm transition-colors hover:bg-primary-light focus-visible:bg-primary-light"
          >
            {t('premiumSubscribeButton')}
          </a>
        ) : null}
        {storeUrl ? (
          <a
            href={storeUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="flex h-10 items-center justify-center whitespace-nowrap rounded-control border border-primary-dark px-4 text-primary-light text-sm transition-colors hover:bg-primary-darker focus-visible:bg-primary-darker"
          >
            {t('premiumStoreButton')}
          </a>
        ) : null}
      </div>
    </div>
  );
};

export const SupporterSources = ({
  discord,
  app,
  grantedUntil,
}: {
  discord?: DiscordSupporter;
  app?: DiscordSupporter;
  grantedUntil?: string;
}) => {
  const sources = useSupporterSources(discord, app, grantedUntil);
  return (
    <div className="flex flex-col gap-4">
      {sources.map((source) => (
        <div key={source.id}>
          <p className="font-bold text-[22px] text-foreground leading-tight tracking-[-0.01em]">
            {source.title}
          </p>
          {source.detail ? (
            <p className="mt-1 text-[12.5px] text-subtle leading-snug">
              {source.detail}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
};
