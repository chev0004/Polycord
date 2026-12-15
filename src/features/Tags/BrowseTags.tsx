'use client';

import * as Popover from '@radix-ui/react-popover';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { MdGridView } from 'react-icons/md';
import { Button } from '@/components/Button';
import { Sheet } from '@/components/Sheet';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { TagPicker } from './TagPicker';

type BrowseTagsProps = {
  selected: string[];
  limit: number;
  onApply: (tags: string[]) => void;
  countResults?: (tags: string[], signal: AbortSignal) => Promise<number>;
  caseInsensitive?: boolean;
  className?: string;
};

export const BrowseTags = ({
  selected,
  limit,
  onApply,
  countResults,
  caseInsensitive = false,
  className,
}: BrowseTagsProps) => {
  const t = useTranslations('Tags');
  const tDiscovery = useTranslations('Discovery');
  const mobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(selected);
  const [result, setResult] = useState<{
    tags: string[];
    count: number | null;
  }>();
  const count = result?.tags === draft ? result.count : undefined;

  useEffect(() => {
    if (!open || !countResults) return;
    const controller = new AbortController();
    const saveCount = (count: number | null) => {
      if (!controller.signal.aborted) setResult({ tags: draft, count });
    };
    const timer = setTimeout(() => {
      countResults(draft, controller.signal).then(saveCount, () =>
        saveCount(null),
      );
    }, 250);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [open, draft, countResults]);

  const change = (next: boolean) => {
    if (next) {
      setDraft(selected);
      setResult(undefined);
    }
    setOpen(next);
  };

  const tagKey = (tag: string) => (caseInsensitive ? tag.toLowerCase() : tag);

  const toggle = (tag: string) =>
    setDraft((previous) => {
      const next = previous.filter((entry) => tagKey(entry) !== tagKey(tag));
      if (next.length !== previous.length) return next;
      return previous.length < limit ? [...previous, tag] : previous;
    });

  const apply = () => {
    onApply(draft);
    setOpen(false);
  };

  const picker = (
    <TagPicker
      selectedCount={draft.length}
      isSelected={(tag) => draft.some((entry) => tagKey(entry) === tagKey(tag))}
      limit={limit}
      onToggle={toggle}
    />
  );

  let applyLabel = t('done');
  if (countResults) {
    applyLabel = tDiscovery('filterSheetShowResults');
    if (count === 0) applyLabel = tDiscovery('filterSheetNoMatches');
    else if (typeof count === 'number')
      applyLabel = tDiscovery('filterSheetShow', { count });
  }

  const footer = (
    <>
      <Button
        variant="outline"
        onClick={() => setOpen(false)}
        className="h-11 flex-1 rounded-full"
      >
        {t('cancel')}
      </Button>
      <Button
        weight="semibold"
        onClick={apply}
        disabled={Boolean(countResults && (count === undefined || count === 0))}
        className="h-11 flex-1 rounded-full"
      >
        {applyLabel}
      </Button>
    </>
  );

  const trigger = (
    <button
      type="button"
      onClick={mobile ? () => change(true) : undefined}
      className={`inline-flex min-h-8 items-center gap-1.5 rounded-full border border-primary-dark px-3 py-1 font-medium text-primary-light text-sm transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-primary-darker focus-visible:bg-primary-darker ${className ?? ''}`}
    >
      <MdGridView size={16} aria-hidden />
      {t('browseAll')}
    </button>
  );

  if (mobile)
    return (
      <>
        {trigger}
        <Sheet
          open={open}
          onOpenChange={change}
          title={t('title')}
          footer={footer}
          full
          flush
        >
          <div className="h-full px-5 pt-1">{picker}</div>
        </Sheet>
      </>
    );

  return (
    <Popover.Root open={open} onOpenChange={change}>
      <Popover.Trigger asChild>{trigger}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={t('title')}
          side="bottom"
          align="start"
          sideOffset={8}
          collisionPadding={16}
          className="PopoverContent z-50 flex h-[min(480px,var(--radix-popover-content-available-height))] w-[min(440px,calc(100vw-32px))] flex-col gap-3 rounded-list border border-gray-500/50 bg-background-dark p-4 shadow-lg"
        >
          <div className="min-h-0 flex-1">{picker}</div>
          <div className="flex shrink-0 gap-2">{footer}</div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};
