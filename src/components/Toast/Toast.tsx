import { useTranslations } from 'next-intl';
import type {
  ComponentProps,
  CSSProperties,
  MouseEventHandler,
  ReactNode,
  RefObject,
} from 'react';
import { useState } from 'react';
import {
  MdCheckCircle,
  MdClose,
  MdErrorOutline,
  MdInfoOutline,
} from 'react-icons/md';
import './style.css';
import type { ToastAction, ToastData } from '@/hooks/useToast';
import { Avatar } from '../Avatar';

export const ToastProvider = ({ children }: { children?: ReactNode }) => {
  return <>{children}</>;
};

export const ToastViewport = ({ children }: { children?: ReactNode }) => (
  <ol className="ToastViewport fixed right-0 bottom-0 z-[60] flex w-[390px] max-w-[100vw] list-none flex-col-reverse gap-3 p-6 outline-none">
    {children}
  </ol>
);

const STATUS = {
  error: {
    Icon: MdErrorOutline,
    icon: 'text-danger',
    ring: 'shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-danger)_45%,transparent),0_14px_30px_-6px_rgba(0,0,0,0.7)]',
    timer: 'bg-danger',
  },
  info: {
    Icon: MdInfoOutline,
    icon: 'text-primary',
    ring: 'shadow-[0_0_0_1px_var(--color-line-strong),0_14px_30px_-6px_rgba(0,0,0,0.7)]',
    timer: 'bg-primary',
  },
  done: {
    Icon: MdCheckCircle,
    icon: 'text-primary-lighter',
    ring: 'shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-primary-lighter)_45%,transparent),0_14px_30px_-6px_rgba(0,0,0,0.7)]',
    timer: 'bg-primary-lighter',
  },
  success: {
    Icon: MdCheckCircle,
    icon: 'text-success',
    ring: 'shadow-[0_0_0_1px_color-mix(in_srgb,var(--color-success)_45%,transparent),0_14px_30px_-6px_rgba(0,0,0,0.7)]',
    timer: 'bg-success',
  },
} as const;

type ToastRootProps = Omit<ComponentProps<'li'>, 'title'> & {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
};

type ToastProps = {
  title: string;
  description: ReactNode;
  timerRef?: RefObject<HTMLDivElement | null>;
  duration?: number;
  persistent?: boolean;
  iconUrl?: string;
  action?: ToastAction;
  variant?: ToastData['variant'];
} & ToastRootProps;

export const Toast = ({
  title,
  description,
  duration = 5000,
  persistent,
  timerRef,
  iconUrl,
  action,
  variant = 'success',
  open = true,
  onOpenChange,
  onMouseEnter,
  onMouseLeave,
  ...props
}: ToastProps) => {
  const t = useTranslations('Toast');
  const [isHovered, setIsHovered] = useState(false);
  const state = open ? 'open' : 'closed';
  const status = STATUS[variant];
  const handleMouseEnter: MouseEventHandler<HTMLLIElement> = (event) => {
    setIsHovered(true);
    onMouseEnter?.(event);
  };
  const handleMouseLeave: MouseEventHandler<HTMLLIElement> = (event) => {
    setIsHovered(false);
    onMouseLeave?.(event);
  };

  return (
    <li
      {...props}
      aria-live="polite"
      className={`ToastRoot relative overflow-hidden rounded-md bg-background-darker ${status.ring} data-[state=closed]:animate-hide data-[state=open]:animate-slideIn`}
      data-state={state}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={handleMouseLeave}
    >
      <div className="flex items-start gap-x-3 py-4 pr-2 pl-4">
        {iconUrl ? (
          <Avatar avatarUrl={iconUrl} size={'md'} />
        ) : (
          <status.Icon
            aria-hidden="true"
            size={22}
            className={`mt-px flex-shrink-0 ${status.icon}`}
          />
        )}

        <div className="min-w-0 flex-1">
          <div className="mb-0.5 text-balance font-figtree font-medium text-foreground text-sm [word-break:auto-phrase]">
            {title}
          </div>
          <div className="text-balance font-figtree text-[13px] text-muted [word-break:auto-phrase]">
            {description}
          </div>
          {action ? (
            <button
              type="button"
              onClick={action.onClick}
              className="-ml-2 mt-1 rounded-md px-2 py-1 font-figtree font-semibold text-[13px] text-foreground underline decoration-foreground/40 underline-offset-[3px] transition-colors hover:decoration-foreground focus-visible:decoration-foreground"
            >
              {action.label}
            </button>
          ) : null}
        </div>
        <button
          type="button"
          aria-label={t('close')}
          className="-mt-1.5 grid h-8 w-8 flex-shrink-0 place-items-center rounded-full text-muted transition-colors duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] hover:bg-background-dark hover:text-foreground focus-visible:bg-background-dark focus-visible:text-foreground"
          onClick={() => onOpenChange?.(false)}
        >
          <MdClose size={18} />
        </button>
      </div>

      {persistent ? null : (
        <div
          ref={timerRef}
          className={`absolute bottom-0 left-0 h-0.5 w-full origin-left animate-shrink ${status.timer} ${isHovered ? 'ToastTimer--paused' : 'ToastTimer--running'}`}
          style={{ '--toast-duration': `${duration}ms` } as CSSProperties}
        />
      )}
    </li>
  );
};
