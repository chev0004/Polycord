import { useLocale, useTranslations } from 'next-intl';

export type DiscordSupporter = { endsAt?: string };

const MANAGE_URL = 'https://support.discord.com/hc/articles/4415163187607';

export const useSupporterSources = (
  discord?: DiscordSupporter,
  grantedUntil?: string,
) => {
  const t = useTranslations('Settings');
  const locale = useLocale();
  const date = (value: string) => new Date(value).toLocaleDateString(locale);
  return [
    ...(discord
      ? [
          {
            id: 'discord',
            title: t('supporterViaDiscord'),
            detail: discord.endsAt
              ? t('supporterDiscordEnds', { date: date(discord.endsAt) })
              : t('supporterDiscordBilling'),
          },
        ]
      : []),
    ...(!discord || grantedUntil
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

export const ManageInDiscord = () => {
  const t = useTranslations('Settings');
  return (
    <a
      href={MANAGE_URL}
      target="_blank"
      rel="noopener noreferrer"
      className="flex h-10 shrink-0 items-center justify-center whitespace-nowrap rounded-control border border-primary-dark px-4 text-primary-light text-sm transition-colors hover:bg-primary-darker focus:outline-none focus-visible:bg-primary-darker"
    >
      {t('manageInDiscordButton')}
    </a>
  );
};

export const SupporterSources = ({
  discord,
  grantedUntil,
}: {
  discord?: DiscordSupporter;
  grantedUntil?: string;
}) => {
  const sources = useSupporterSources(discord, grantedUntil);
  return (
    <div className="flex flex-col gap-4">
      {sources.map((source) => (
        <div
          key={source.id}
          className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center sm:gap-6"
        >
          <div className="min-w-0">
            <p className="font-bold text-[22px] text-foreground leading-tight tracking-[-0.01em]">
              {source.title}
            </p>
            {source.detail ? (
              <p className="mt-1 text-[12.5px] text-subtle leading-snug">
                {source.detail}
              </p>
            ) : null}
          </div>
          {source.id === 'discord' ? <ManageInDiscord /> : null}
        </div>
      ))}
    </div>
  );
};
