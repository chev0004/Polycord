'use client';

import { useTranslations } from 'next-intl';
import { MdChevronLeft } from 'react-icons/md';
import { siteContainerClass } from '@/components/Container';
import { LanguageSwitcher } from '@/features/Navbar/LanguageSwitcher';
import { useRouteProgressRouter } from './RouteProgress';

export const StaffBackBar = ({ locale }: { locale: string }) => {
  const t = useTranslations();
  const router = useRouteProgressRouter();

  return (
    <nav className="w-full bg-background-main font-zen">
      <div
        className={`${siteContainerClass} grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-4`}
      >
        <button
          type="button"
          onClick={() => router.push(`/${locale}`)}
          className="-ml-1 flex h-11 select-none items-center gap-0.5 justify-self-start rounded-lg pr-2 font-figtree font-semibold text-foreground text-sm focus-visible:bg-primary-dark"
        >
          <MdChevronLeft size={22} />
          {t('Navigation.dockDiscover')}
        </button>
        <span className="font-bold font-figtree text-base">
          {t('Admin.title')}
        </span>
        <div className="justify-self-end">
          <LanguageSwitcher />
        </div>
      </div>
    </nav>
  );
};
