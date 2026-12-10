'use client';

import { useMessages } from 'next-intl';
import { useEffect } from 'react';
import { countries, languages } from '@/constants';

export const JapaneseFontPreload = () => {
  const messages = useMessages();

  useEffect(() => {
    const text = JSON.stringify([messages, countries, languages]);
    for (const weight of [400, 500, 700])
      document.fonts.load(`${weight} 1em "Zen Kaku Japanese"`, text);
  }, [messages]);

  return null;
};
