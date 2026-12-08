import { useTranslations } from 'next-intl';
import { InfoTip } from '@/components/InfoTip';

export const HiddenItemsTooltip = ({
  kind,
  cap,
}: {
  kind: 'tags' | 'languages';
  cap: number;
}) => {
  const t = useTranslations('Profile');

  return (
    <span className={kind === 'languages' ? 'self-end' : undefined}>
      <InfoTip
        content={t(kind === 'tags' ? 'hiddenTagsNote' : 'hiddenLanguagesNote', {
          cap,
        })}
      />
    </span>
  );
};
