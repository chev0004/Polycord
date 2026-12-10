'use client';

import { useTranslations } from 'next-intl';
import { MdInfoOutline } from 'react-icons/md';
import type { LegalDocumentContent, LegalDocumentId } from './legalContent';

type LegalDocumentProps = {
  locale: string;
  documentId: LegalDocumentId;
  content: LegalDocumentContent;
  isFallback: boolean;
};

const ContactText = ({ text, url }: { text: string; url?: string }) => {
  const [before, label, after] = text.split(/<\/?link>/);

  return (
    <>
      {before}
      {url ? (
        <a
          href={url}
          className="text-primary underline hover:text-primary-lighter"
        >
          {label}
        </a>
      ) : (
        label
      )}
      {after}
    </>
  );
};

export const LegalDocument = ({
  locale,
  documentId,
  content,
  isFallback,
}: LegalDocumentProps) => {
  const t = useTranslations('Legal');
  const inviteUrl = process.env.NEXT_PUBLIC_DISCORD_INVITE_URL;
  const formattedDate = new Intl.DateTimeFormat(locale, {
    dateStyle: 'long',
    timeZone: 'UTC',
  }).format(new Date(content.lastUpdated));

  return (
    <main className="flex-1">
      <article className="mx-auto w-full max-w-3xl px-4 py-10 font-figtree sm:px-8">
        <p className="font-semibold text-primary text-sm uppercase tracking-wide">
          {t('eyebrow')}
        </p>
        <h1 className="mt-2 font-black text-3xl text-foreground tracking-[-0.01em] sm:text-4xl">
          {t(`${documentId}Title`)}
        </h1>
        <p className="mt-3 text-muted text-sm">
          {t('lastUpdated', { date: formattedDate })}
        </p>

        {isFallback ? (
          <div className="mt-6 flex items-start gap-2.5 rounded-md border border-primary-dark bg-background-darker px-4 py-3 text-sm text-soft">
            <MdInfoOutline className="mt-0.5 shrink-0 text-primary" size={18} />
            <p>{t('fallbackNotice')}</p>
          </div>
        ) : null}

        <p className="mt-8 text-[15px] text-soft leading-relaxed">
          {content.intro}
        </p>

        <div className="mt-10 flex flex-col gap-10">
          {content.sections.map((section) => (
            <section key={section.heading}>
              <h2 className="font-bold text-foreground text-xl tracking-[-0.01em]">
                {section.heading}
              </h2>
              {section.paragraphs?.map((paragraph) => (
                <p
                  key={paragraph}
                  className="mt-3 text-[15px] text-soft leading-relaxed"
                >
                  {paragraph}
                </p>
              ))}
              {section.contact ? (
                <p className="mt-3 text-[15px] text-soft leading-relaxed">
                  <ContactText text={section.contact} url={inviteUrl} />
                </p>
              ) : null}
              {section.list ? (
                <ul className="mt-3 flex flex-col gap-2">
                  {section.list.map((item) => (
                    <li
                      key={item}
                      className="flex gap-2.5 text-[15px] text-soft leading-relaxed"
                    >
                      <span
                        aria-hidden="true"
                        className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-primary"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              ) : null}
            </section>
          ))}
        </div>
      </article>
    </main>
  );
};
