'use client';

import * as Popover from '@radix-ui/react-popover';
import { useTranslations } from 'next-intl';
import { useState } from 'react';
import { MdSettings } from 'react-icons/md';
import { menuContentClass } from '@/components/Menu';
import { Sheet } from '@/components/Sheet';
import {
  DISCOVERY_LAYOUTS,
  type DiscoveryLayout,
  layoutLabelKeys,
} from './discoveryLayout';
import { LayoutPreview } from './LayoutPreview';

type LayoutMenuProps = {
  value: DiscoveryLayout;
  onChange: (value: DiscoveryLayout) => void;
};

type LayoutOptionsProps = LayoutMenuProps & {
  columns: number;
  zoom: number;
  onPick: () => void;
};

const LayoutOptions = ({
  value,
  onChange,
  columns,
  zoom,
  onPick,
}: LayoutOptionsProps) => {
  const t = useTranslations('Discovery');

  return (
    <div className="flex gap-3">
      {DISCOVERY_LAYOUTS.map((layout) => {
        const active = layout === value;

        return (
          <button
            key={layout}
            type="button"
            aria-pressed={active}
            onClick={() => {
              onChange(layout);
              onPick();
            }}
            className={`flex min-w-0 flex-1 flex-col gap-2.5 rounded-xl border p-2.5 text-left transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              active
                ? 'border-primary-dark bg-primary-darker text-primary-light'
                : 'border-line text-soft hover:bg-background-main'
            }`}
          >
            <div className="flex-1 rounded-lg bg-background-main p-2">
              <LayoutPreview layout={layout} columns={columns} zoom={zoom} />
            </div>
            <span className="px-0.5 font-semibold text-[13px]">
              {t(layoutLabelKeys[layout])}
            </span>
          </button>
        );
      })}
    </div>
  );
};

const triggerClass =
  'flex h-10 w-10 items-center justify-center rounded-full text-muted transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-background-dark hover:text-foreground focus-visible:bg-background-dark focus-visible:text-foreground data-[state=open]:bg-background-dark data-[state=open]:text-foreground';

export const LayoutMenu = (props: LayoutMenuProps) => {
  const t = useTranslations('Discovery');
  const [open, setOpen] = useState(false);

  return (
    <Popover.Root open={open} onOpenChange={setOpen}>
      <Popover.Trigger asChild>
        <button
          type="button"
          aria-label={t('layoutLabel')}
          title={t('layoutLabel')}
          className={triggerClass}
        >
          <MdSettings size={20} />
        </button>
      </Popover.Trigger>
      <Popover.Portal>
        <Popover.Content
          className={`${menuContentClass} w-[720px] max-w-[calc(100vw-32px)]`}
          side="bottom"
          align="end"
          sideOffset={8}
        >
          <div className="px-1 pt-1 pb-2 font-semibold text-[11px] text-subtle uppercase tracking-[0.06em]">
            {t('layoutLabel')}
          </div>
          <LayoutOptions
            {...props}
            columns={3}
            zoom={0.285}
            onPick={() => setOpen(false)}
          />
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
};

export const LayoutSheet = (props: LayoutMenuProps) => {
  const t = useTranslations('Discovery');
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label={t('layoutLabel')}
        title={t('layoutLabel')}
        onClick={() => setOpen(true)}
        className="grid h-9 w-9 place-items-center rounded-full text-subtle transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] focus-visible:bg-overlay active:scale-[0.97]"
      >
        <MdSettings size={17} aria-hidden />
      </button>
      <Sheet open={open} onOpenChange={setOpen} title={t('layoutLabel')}>
        <LayoutOptions
          {...props}
          columns={2}
          zoom={0.19}
          onPick={() => setOpen(false)}
        />
      </Sheet>
    </>
  );
};
