import { locales } from '@/utils/locales';

export const localeUrls = (publicUrl: string, path: string) => {
  const url = (locale: string) => new URL(`/${locale}${path}`, publicUrl).href;
  return Object.fromEntries([
    ...locales.map((locale) => [locale, url(locale)]),
    ['x-default', url('en')],
  ]);
};

export const localeAlternates = (lang: string, path: string) => {
  const publicUrl = process.env.POLYCORD_PUBLIC_URL;
  if (!publicUrl) return undefined;
  const languages = localeUrls(publicUrl, path);
  return { canonical: languages[lang], languages };
};
