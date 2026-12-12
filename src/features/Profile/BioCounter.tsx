import { useTranslations } from 'next-intl';
import { BIO_MAX, BIO_MAX_LINES, normalizeBio } from '@/lib/profileFields';

export const BioCounter = ({ bio }: { bio: string }) => {
  const t = useTranslations('Profile');
  const text = normalizeBio(bio);
  const lines = text ? text.split('\n').length : 0;
  return (
    <span
      className={`text-xs ${text.length > BIO_MAX || lines > BIO_MAX_LINES ? 'text-danger' : 'text-subtle'}`}
    >
      {t('bioCounter', {
        count: text.length,
        max: BIO_MAX,
        lines,
        maxLines: BIO_MAX_LINES,
      })}
    </span>
  );
};
