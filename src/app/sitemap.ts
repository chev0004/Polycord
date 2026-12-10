import type { MetadataRoute } from 'next';
import { localeUrls } from '@/lib/localeAlternates';
import { publicPaths } from '@/lib/publicPaths';
import { locales } from '@/utils/locales';

export default function sitemap(): MetadataRoute.Sitemap {
  const publicUrl = process.env.POLYCORD_PUBLIC_URL;

  if (!publicUrl) {
    return [];
  }

  return publicPaths.flatMap((path) => {
    const languages = localeUrls(publicUrl, path);
    return locales.map((locale) => ({
      url: languages[locale],
      alternates: { languages },
    }));
  });
}
