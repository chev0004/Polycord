'use client';

import { useTranslations } from 'next-intl';
import type { Ref } from 'react';

export const DummyChip = ({
  className = '',
  ref,
}: {
  className?: string;
  ref?: Ref<HTMLSpanElement>;
}) => {
  const t = useTranslations('Discovery');

  return (
    <span
      ref={ref}
      className={`inline-flex h-6 items-center rounded-full border border-line-strong border-dashed px-2.5 font-semibold text-[11px] text-muted uppercase tracking-wide ${className}`}
    >
      {t('dummyChip')}
    </span>
  );
};
