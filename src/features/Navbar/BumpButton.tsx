import * as Popover from '@radix-ui/react-popover';
import { useTranslations } from 'next-intl';
import { type KeyboardEvent, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { MdArrowUpward, MdOutlineSchedule } from 'react-icons/md';
import { Button } from '@/components/Button';
import { useBumpCountdown } from './useBumpCountdown';

type BumpButtonProps = {
  onBump: () => void;
  readyAt?: string;
  pending?: boolean;
  wide?: boolean;
  hintOpen?: boolean;
  onHintClose?: () => void;
};

export const BumpButton = ({
  onBump,
  readyAt,
  pending,
  wide,
  hintOpen = false,
  onHintClose,
}: BumpButtonProps) => {
  const t = useTranslations();
  const countdown = useBumpCountdown(readyAt);
  const cooling = countdown !== null;
  const disabled = pending || cooling;
  const Icon = cooling ? MdOutlineSchedule : MdArrowUpward;
  const cooldownLabel = cooling
    ? t('UserMenu.bumpProfileCooldown', { time: countdown })
    : undefined;
  const hintId = useId();
  const bumpRef = useRef<HTMLButtonElement>(null);
  const laterRef = useRef<HTMLButtonElement>(null);

  const cycleHintFocus = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'Tab' || !hintOpen || disabled) return;
    const next = event.currentTarget === bumpRef.current ? laterRef : bumpRef;
    event.preventDefault();
    next.current?.focus();
  };

  return (
    <>
      {hintOpen
        ? createPortal(
            <div aria-hidden className="fixed inset-0 z-[60] bg-black/65" />,
            document.body,
          )
        : null}
      <Popover.Root
        open={hintOpen}
        onOpenChange={(open) => {
          if (!open) onHintClose?.();
        }}
      >
        <Popover.Anchor asChild>
          <div
            className={`relative ${wide ? 'w-full' : ''} ${hintOpen ? 'z-[70]' : ''}`}
          >
            <button
              ref={bumpRef}
              type="button"
              onClick={() => {
                if (hintOpen) onHintClose?.();
                onBump();
              }}
              onKeyDown={cycleHintFocus}
              disabled={disabled}
              aria-label={wide ? undefined : cooldownLabel}
              className={`flex select-none items-center justify-center gap-2 rounded-full font-bold font-figtree transition-[background-color,transform] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] disabled:cursor-not-allowed ${
                wide ? 'h-[52px] w-full text-base' : 'h-9 pr-3.5 pl-1 text-sm'
              } ${
                cooling
                  ? 'bg-white/10 text-soft'
                  : 'bg-primary text-on-primary enabled:hover:bg-primary-light disabled:opacity-50'
              } ${hintOpen ? 'shadow-[0_0_0_4px_rgba(193,213,233,0.45)]' : ''}`}
            >
              {wide ? (
                <Icon size={20} />
              ) : (
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full bg-background-main ${cooling ? 'text-soft' : 'text-primary'}`}
                >
                  <Icon size={16} />
                </span>
              )}
              {cooling
                ? wide
                  ? cooldownLabel
                  : countdown
                : t(wide ? 'Navigation.dockBump' : 'UserMenu.bumpProfile')}
            </button>
          </div>
        </Popover.Anchor>
        <Popover.Portal>
          <Popover.Content
            side={wide ? 'top' : 'bottom'}
            align={wide ? 'center' : 'end'}
            sideOffset={14}
            aria-labelledby={`${hintId}-title`}
            aria-describedby={`${hintId}-description`}
            onInteractOutside={(event) => {
              if (
                event.target instanceof Node &&
                bumpRef.current?.contains(event.target)
              ) {
                event.preventDefault();
              }
            }}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (document.activeElement === document.body) {
                bumpRef.current?.focus({ preventScroll: true });
              }
            }}
            className="PopoverContent z-[80] flex w-[320px] max-w-[calc(100vw-32px)] flex-col gap-4 rounded-panel border border-line-strong bg-background-darker p-4 font-figtree shadow-lg"
          >
            <div className="flex flex-col gap-1.5">
              <p
                id={`${hintId}-title`}
                className="font-bold text-foreground text-lg"
              >
                {t('Discovery.bumpHintTitle')}
              </p>
              <p
                id={`${hintId}-description`}
                className="text-sm text-soft leading-[1.5]"
              >
                {t('Discovery.bumpHintDescription')}
              </p>
            </div>
            <Popover.Close asChild ref={laterRef}>
              <Button
                variant="outline"
                weight="bold"
                className="self-start"
                onKeyDown={cycleHintFocus}
              >
                {t('Discovery.bumpHintLater')}
              </Button>
            </Popover.Close>
            <Popover.Arrow className="fill-background-darker" />
          </Popover.Content>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
};
