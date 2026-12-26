'use client';

import Image from 'next/image';
import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { FaDiscord } from 'react-icons/fa';
import { MdOutlineImage } from 'react-icons/md';
import {
  pageContainerClass,
  pageHeaderClass,
  pageTitleClass,
} from '@/components/Container';
import { ReturnLink } from '@/features/Navigation/ReturnLink';
import type { DiscordGuild } from '@/lib/discordGuild';
import { PARTNERS } from './partners';

const buttonClass =
  'flex min-h-11 items-center justify-center gap-2 rounded-control px-2 py-2.5 font-semibold text-sm sm:px-5';

const Stat = ({
  dotClass,
  children,
}: {
  dotClass: string;
  children: ReactNode;
}) => (
  <span className="flex items-center gap-[7px] whitespace-nowrap">
    <span
      aria-hidden
      className={`size-[9px] shrink-0 rounded-full ${dotClass}`}
    />
    {children}
  </span>
);

const Stats = ({
  members,
  online,
}: {
  members: ReactNode;
  online: ReactNode;
}) => (
  <div className="flex flex-col gap-1 text-sm text-soft">
    <Stat dotClass="bg-[#80848e]">{members}</Stat>
    <Stat dotClass="bg-[#23a55a]">{online}</Stat>
  </div>
);

const PartnerCard = ({
  partner: { id, name, invite, tileClass, iconClass },
  guild,
}: {
  partner: (typeof PARTNERS)[number];
  guild: DiscordGuild | null;
}) => {
  const t = useTranslations('Partners');
  return (
    <article className="flex overflow-hidden rounded-[22px] bg-background-darker sm:min-h-60 sm:rounded-[28px]">
      <div
        className={`flex w-[116px] shrink-0 items-center justify-center overflow-hidden sm:w-[300px] ${tileClass}`}
      >
        {guild ? (
          <Image
            src={guild.icon}
            alt=""
            width={232}
            height={232}
            unoptimized
            className={`max-w-none shrink-0 ${iconClass}`}
          />
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col justify-center gap-2.5 p-4 sm:gap-3.5 sm:px-8 sm:py-7">
        <h2 className="text-balance font-bold text-[17px] text-foreground leading-tight sm:text-2xl">
          {name}
        </h2>
        {guild ? (
          <Stats
            members={t('members', { count: guild.members })}
            online={t('online', { count: guild.online })}
          />
        ) : null}
        <p className="text-balance text-[15px] text-muted leading-normal [word-break:auto-phrase] max-sm:hidden">
          {t(`${id}Description`)}
        </p>
        <a
          href={`https://discord.gg/${invite}`}
          target="_blank"
          rel="noopener noreferrer"
          className={`bg-discord-blue text-white transition-[filter,transform] duration-200 hover:brightness-110 active:scale-[0.98] sm:mt-1 sm:w-fit sm:min-w-[220px] ${buttonClass}`}
        >
          <FaDiscord size={18} className="shrink-0" />
          {t('join')}
        </a>
      </div>
    </article>
  );
};

const SampleCard = () => {
  const t = useTranslations('Partners');
  return (
    <div
      aria-hidden
      className="flex overflow-hidden rounded-[22px] bg-background-main md:w-[450px] md:shrink-0"
    >
      <div className="flex w-[104px] shrink-0 items-center justify-center bg-primary-darker sm:w-[172px]">
        <span className="flex size-[68px] items-center justify-center rounded-[20px] border-2 border-primary border-dashed text-primary sm:size-[104px] sm:rounded-[28px]">
          <MdOutlineImage className="size-9 sm:size-[52px]" />
        </span>
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-2.5 p-4 sm:p-[22px]">
        <span className="font-bold text-[17px] text-foreground leading-tight sm:text-xl">
          {t('sampleName')}
        </span>
        <Stats members={t('sampleMembers')} online={t('sampleOnline')} />
        <span className="text-muted text-sm max-sm:hidden">
          {t('sampleDescription')}
        </span>
        <span className={`mt-1 bg-discord-blue text-white ${buttonClass}`}>
          <FaDiscord size={18} className="shrink-0" />
          {t('join')}
        </span>
      </div>
    </div>
  );
};

export const PartnersPage = ({
  guilds,
  inviteUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL,
}: {
  guilds: (DiscordGuild | null)[];
  inviteUrl?: string;
}) => {
  const t = useTranslations('Partners');

  return (
    <main className="flex-1">
      <div className={`${pageContainerClass} font-figtree`}>
        <ReturnLink />
        <div className={pageHeaderClass}>
          <h1 className={pageTitleClass}>{t('title')}</h1>
          <p className="mt-3 text-[15px] text-muted leading-relaxed">
            {t('intro')}
          </p>
        </div>

        <div className="grid auto-rows-fr gap-4 sm:gap-6">
          {PARTNERS.map((partner, index) => (
            <PartnerCard
              key={partner.id}
              partner={partner}
              guild={guilds[index]}
            />
          ))}
        </div>

        <section className="mt-8 flex flex-col gap-6 rounded-[28px] border border-primary-darker bg-background-darker p-[22px] sm:mt-12 md:flex-row md:items-center md:gap-12 md:px-10 md:py-9">
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <h2 className="font-bold text-[22px] text-foreground leading-tight md:text-[26px]">
              {t('becomeTitle')}
            </h2>
            <p className="max-w-[50ch] text-pretty text-[15px] text-muted leading-relaxed">
              {t('becomeDescription')}
            </p>
            {inviteUrl ? (
              <a
                href={inviteUrl}
                target="_blank"
                rel="noopener noreferrer"
                className={`mt-2 bg-primary text-on-primary transition-colors duration-200 hover:bg-primary-light focus-visible:bg-primary-light sm:w-fit ${buttonClass}`}
              >
                <FaDiscord size={18} className="shrink-0" />
                {t('openTicket')}
              </a>
            ) : null}
          </div>
          <SampleCard />
        </section>
      </div>
    </main>
  );
};
