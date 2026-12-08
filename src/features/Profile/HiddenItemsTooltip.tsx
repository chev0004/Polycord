import { useTranslations } from 'next-intl';
import { MdVisibilityOff } from 'react-icons/md';
import { Tooltip } from '@/components/Tooltip';

export const HiddenItemsTooltip = ({
  kind,
  cap,
}: {
  kind: 'tags' | 'languages';
  cap: number;
}) => {
  const t = useTranslations('Profile');

  return (
    <Tooltip
      content={t(kind === 'tags' ? 'hiddenTagsNote' : 'hiddenLanguagesNote', {
        cap,
      })}
      side="top"
      openOnClick
    >
      <button
        type="button"
        aria-label={t('hiddenOnFreeTitle')}
        className="flex size-8 items-center justify-center self-end rounded-full text-subtle hover:bg-overlay hover:text-foreground focus-visible:bg-overlay focus-visible:text-foreground"
      >
        <MdVisibilityOff size={16} aria-hidden />
      </button>
    </Tooltip>
  );
};
