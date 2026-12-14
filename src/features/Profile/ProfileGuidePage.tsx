import { useTranslations } from 'next-intl';
import { MdExpandMore } from 'react-icons/md';
import {
  pageContainerClass,
  pageHeaderClass,
  pageTitleClass,
} from '@/components/Container';
import { ReturnLink } from '@/features/Navigation/ReturnLink';
import { PROFILE_GUIDE_STEPS } from './profileGuideSteps';

export const ProfileGuidePage = () => {
  const title = useTranslations('PageTitle');
  const t = useTranslations('ProfileGuide');

  return (
    <main className={pageContainerClass}>
      <div className="mx-auto max-w-2xl font-figtree">
        <ReturnLink />
        <header className={pageHeaderClass}>
          <h1 className={pageTitleClass}>{title('guide')}</h1>
          <a
            className="mt-3 inline-block text-primary-light text-sm hover:underline"
            href="#faq"
          >
            {t('faq.title')}
          </a>
        </header>
        <ol className="divide-y divide-line">
          {PROFILE_GUIDE_STEPS.map((id, index) => (
            <li key={id} className="flex gap-4 py-6 first:pt-0">
              <span
                aria-hidden
                className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-darker font-semibold text-primary-light text-sm"
              >
                {index + 1}
              </span>
              <div>
                <h2 className="font-semibold text-lg leading-8">
                  {t(`steps.${id}.title`)}
                </h2>
                <p className="mt-1 text-[15px] text-soft leading-relaxed">
                  {t(`steps.${id}.text`)}
                </p>
                {t.has(`steps.${id}.example`) ? (
                  <p className="mt-3 border-primary-dark border-l-2 pl-3 text-sm text-soft">
                    <span className="mb-1 block font-semibold text-muted text-xs">
                      {t('example')}
                    </span>
                    {t(`steps.${id}.example`)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
        <section id="faq" className="mt-6 scroll-mt-24">
          <h2 className="mb-3 font-bold text-2xl">{t('faq.title')}</h2>
          {['discovery', 'draft', 'time', 'limits'].map((id) => (
            <details key={id} className="group border-line border-b">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 py-4 font-semibold [&::-webkit-details-marker]:hidden">
                {t(`faq.${id}.question`)}
                <MdExpandMore
                  aria-hidden
                  size={22}
                  className="shrink-0 text-muted group-open:rotate-180"
                />
              </summary>
              <p className="pb-5 text-[15px] text-soft leading-relaxed">
                {t(`faq.${id}.answer`)}
              </p>
            </details>
          ))}
        </section>
      </div>
    </main>
  );
};
