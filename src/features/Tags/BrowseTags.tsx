'use client';

import * as Popover from '@radix-ui/react-popover';
import { useTranslations } from 'next-intl';
import { useEffect, useState } from 'react';
import { MdArrowBack, MdChevronRight, MdGridView } from 'react-icons/md';
import { Button } from '@/components/Button';
import { Sheet, SheetIconButton } from '@/components/Sheet';
import { useIsMobile } from '@/hooks/useMediaQuery';
import { TagPicker } from './TagPicker';
import { prefetchAllTags, useAllTags } from './useAllTags';

type Trigger = 'pill' | 'link' | 'row';

type BrowseTagsProps = {
  selected: string[];
  limit: number;
  onApply: (tags: string[]) => void;
  countResults?: (tags: string[], signal: AbortSignal) => Promise<number>;
  caseInsensitive?: boolean;
  live?: boolean;
  trigger?: Trigger;
  label?: string;
};

const BrowseRow = ({
  label,
  onClick,
}: {
  label: string;
  onClick: () => void;
}) => {
  const all = useAllTags();
  return (
    <div className="overflow-hidden rounded-3xl bg-background-darker">
      <button
        type="button"
        onClick={onClick}
        className="flex min-h-14 w-full items-center gap-3.5 px-4 py-2.5 text-left text-[15px] transition-colors duration-150 hover:bg-overlay focus-visible:bg-overlay active:bg-overlay"
      >
        <MdGridView
          size={22}
          aria-hidden
          className="flex-shrink-0 text-primary"
        />
        <span className="min-w-0 flex-1 font-semibold text-primary">
          {label}
        </span>
        {Array.isArray(all) ? (
          <span className="text-muted text-sm">{all.length}</span>
        ) : null}
        <MdChevronRight size={20} aria-hidden className="text-subtle" />
      </button>
    </div>
  );
};

const triggerClasses = {
  pill: 'inline-flex items-center gap-1.5 rounded-full border border-primary bg-primary-darker px-[13px] py-1.5 font-semibold text-[13px] text-primary-light transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-primary-dark focus-visible:bg-primary-dark',
  link: 'inline-flex items-center gap-1 font-semibold text-[13px] text-primary transition-colors duration-150 hover:text-primary-light focus-visible:text-primary-light',
};

export const BrowseTags = ({
  selected,
  limit,
  onApply,
  countResults,
  caseInsensitive = false,
  live = false,
  trigger = 'pill',
  label,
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
  const current = live ? selected : draft;
  const count = result?.tags === draft ? result.count : undefined;
  const text = label ?? (trigger === 'link' ? t('title') : t('browseAll'));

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
  const isSelected = (tag: string) =>
    current.some((entry) => tagKey(entry) === tagKey(tag));

  const toggle = (tag: string) => {
    const next = current.filter((entry) => tagKey(entry) !== tagKey(tag));
    if (next.length === current.length) {
      if (current.length >= limit) return;
      next.push(tag);
    }
    if (live) onApply(next);
    else setDraft(next);
  };

  const apply = () => {
    if (!live) onApply(draft);
    setOpen(false);
  };

  let applyLabel = t('done');
  if (countResults && !live) {
    applyLabel = tDiscovery('filterSheetShowResults');
    if (count === 0) applyLabel = tDiscovery('filterSheetNoMatches');
    else if (typeof count === 'number')
      applyLabel = tDiscovery('filterSheetShow', { count });
  }
  const applyDisabled = Boolean(
    countResults && !live && (count === undefined || count === 0),
  );

  const picker = (variant: 'panel' | 'page', extra = {}) => (
    <TagPicker
      variant={variant}
      selected={current}
      isSelected={isSelected}
      limit={limit}
      onToggle={toggle}
      {...extra}
    />
  );

  const opener =
    trigger === 'row' ? (
      <BrowseRow label={text} onClick={() => change(true)} />
    ) : (
      <button
        type="button"
        onClick={mobile ? () => change(true) : undefined}
        onPointerEnter={() => prefetchAllTags().catch(() => {})}
        onFocus={() => prefetchAllTags().catch(() => {})}
        className={triggerClasses[trigger]}
      >
        <MdGridView size={trigger === 'pill' ? 16 : 15} aria-hidden />
        {text}
        {trigger === 'link' ? <MdChevronRight size={16} aria-hidden /> : null}
      </button>
    );

  if (mobile)
    return (
      <>
        {opener}
        <Sheet
          open={open}
          onOpenChange={change}
          title={t('tags')}
          leading={
            <SheetIconButton label={t('back')} onClick={() => setOpen(false)}>
              <MdArrowBack size={24} />
            </SheetIconButton>
          }
          footer={
            <Button
              weight="semibold"
              onClick={apply}
              disabled={applyDisabled}
              className="h-[50px] flex-1 rounded-full text-[15px]"
            >
              {applyLabel}
            </Button>
          }
          full
          flush
        >
          <div className="h-full px-5 pt-1">{picker('page')}</div>
        </Sheet>
      </>
    );

  const footer = (
    <div className="flex shrink-0 items-center justify-between gap-2 border-gray-700 border-t pt-3">
      <span className="flex items-center gap-1.5 font-medium text-[13px]">
        <span className="text-primary-light">
          {live
            ? t('added', { count: current.length, limit })
            : t('selectedCount', { count: current.length })}
        </span>
        {live || current.length === 0 ? null : (
          <>
            <span aria-hidden className="text-subtle">
              ·
            </span>
            <button
              type="button"
              onClick={() => setDraft([])}
              className="text-red-300 transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:text-red-200 focus-visible:text-red-200"
            >
              {t('clear')}
            </button>
          </>
        )}
      </span>
      <span className="flex gap-2">
        {live ? null : (
          <Button variant="outline" onClick={() => setOpen(false)}>
            {t('cancel')}
          </Button>
        )}
        <Button onClick={apply} disabled={applyDisabled}>
          {applyLabel}
        </Button>
      </span>
    </div>
  );

  return (
    <Popover.Root open={open} onOpenChange={change}>
      <Popover.Trigger asChild>{opener}</Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          aria-label={t('title')}
          side="bottom"
          align="end"
          sideOffset={8}
          collisionPadding={16}
          className="PopoverContent z-50 flex w-[min(760px,calc(100vw-32px))] flex-col rounded-popover border border-gray-500/50 bg-background-dark p-4 shadow-[0_10px_15px_-3px_rgba(0,0,0,0.5),0_4px_6px_-4px_rgba(0,0,0,0.5)]"
        >
          {picker('panel', { onClose: () => setOpen(false), footer })}
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};
