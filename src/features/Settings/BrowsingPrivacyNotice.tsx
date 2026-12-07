'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { Button } from '@/components/Button';

export const BrowsingPrivacyNotice = ({
  onSaved,
}: {
  onSaved?: () => void;
}) => {
  const t = useTranslations('Settings');
  const pathname = usePathname();
  const router = useRouter();
  const [status, setStatus] = useState<'idle' | 'saving' | 'saved' | 'error'>(
    'idle',
  );

  if (status === 'saved' || pathname.split('/')[2] === 'settings') return null;

  const save = async (hideProfileVisits: boolean) => {
    setStatus('saving');
    try {
      const response = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ hideProfileVisits }),
      });
      if (!response.ok) throw new Error('Browsing privacy save failed');
      setStatus('saved');
      if (onSaved) onSaved();
      else router.refresh();
    } catch {
      setStatus('error');
    }
  };

  return (
    <section
      aria-labelledby="browsing-privacy-title"
      className="mx-auto mb-2 grid w-[calc(100%-2rem)] max-w-[1100px] gap-3 rounded-panel border border-line bg-background-dark p-4 sm:grid-cols-[1fr_auto] sm:items-center"
    >
      <div>
        <h2 id="browsing-privacy-title" className="font-semibold text-sm">
          {t('browsingPrivacyTitle')}
        </h2>
        <p className="text-muted text-sm">{t('browsingPrivacyDescription')}</p>
        {status === 'error' && (
          <p role="alert" className="text-danger text-sm">
            {t('saveError')}
          </p>
        )}
      </div>
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          disabled={status === 'saving'}
          onClick={() => void save(false)}
        >
          {t('browsingPrivacyVisible')}
        </Button>
        <Button disabled={status === 'saving'} onClick={() => void save(true)}>
          {t('browsingPrivacyAnonymous')}
        </Button>
      </div>
    </section>
  );
};
