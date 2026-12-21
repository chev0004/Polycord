import { useTranslations } from 'next-intl';
import type { ReactNode } from 'react';
import { MdCheckCircle, MdErrorOutline, MdInfoOutline } from 'react-icons/md';
import { useMobileToast } from '@/hooks/useMobileToast';
import type { ToastData } from '@/hooks/useToast';
import { Avatar } from '../Avatar';

const STATUS_ICONS = {
  done: [MdCheckCircle, 'text-primary-light'],
  error: [MdErrorOutline, 'text-danger'],
  info: [MdInfoOutline, 'text-muted'],
  success: [MdCheckCircle, 'text-primary-light'],
} as const;

export const MobileToastViewport = ({ children }: { children: ReactNode }) => (
  <div className="pointer-events-none fixed inset-x-0 top-0 z-[60] flex justify-center px-3 pt-[calc(env(safe-area-inset-top)+8px)]">
    {children}
  </div>
);

export const MobileToast = ({
  toast,
  onDismiss,
}: {
  toast: ToastData;
  onDismiss: (id: number) => void;
}) => {
  const t = useTranslations();
  const { closing, offset, open, gestures } = useMobileToast({
    toast,
    onDismiss,
  });
  const shared = {
    ...gestures,
    'data-state': closing ? 'closed' : 'open',
    style: { transform: `translateY(${offset}px)` },
  };

  if (toast.activity) {
    return (
      <div
        {...shared}
        role="alert"
        className="MobileToast pointer-events-auto w-full touch-none select-none rounded-2xl bg-background-darker p-3 font-figtree shadow-[0_0_0_1px_var(--color-line-strong),0_14px_30px_-6px_rgba(0,0,0,0.7)] data-[state=closed]:opacity-0"
      >
        <button
          type="button"
          onClick={open}
          className="flex w-full items-start gap-3 text-left"
        >
          {toast.iconUrl ? (
            <Avatar avatarUrl={toast.iconUrl} size="sm" />
          ) : null}
          <span className="min-w-0 flex-1">
            <span className="flex items-center gap-1.5 text-muted text-xs">
              <span className="font-semibold text-foreground">
                {t('disspeak')}
              </span>
              <span aria-hidden="true">·</span>
              <span>{t('Toast.now')}</span>
            </span>
            <span className="block text-balance text-foreground text-sm [word-break:auto-phrase]">
              {toast.title}
            </span>
            {toast.mobileDescription ? (
              <span className="mt-0.5 block text-balance text-muted text-xs [word-break:auto-phrase]">
                {toast.mobileDescription}
              </span>
            ) : null}
            {toast.activity.actionLabel ? (
              <span className="mt-0.5 block text-primary-light text-xs">
                {toast.activity.actionLabel}
              </span>
            ) : null}
          </span>
        </button>
        <div
          aria-hidden="true"
          className="mx-auto mt-2 h-1 w-9 rounded-full bg-line-strong"
        />
      </div>
    );
  }

  const [Icon, iconColor] = STATUS_ICONS[toast.variant ?? 'success'];

  return (
    <output
      {...shared}
      className="MobileToast pointer-events-auto flex min-h-11 max-w-full touch-none select-none items-center gap-2 rounded-[22px] bg-background-darker py-2.5 pr-[18px] pl-3.5 font-figtree font-semibold text-foreground text-sm leading-[1.3] shadow-[0_0_0_1px_var(--color-line-strong),0_14px_30px_-6px_rgba(0,0,0,0.7)] data-[state=closed]:opacity-0"
    >
      <Icon size={20} className={`flex-shrink-0 ${iconColor}`} />
      <span className="text-balance [word-break:auto-phrase]">
        {toast.title}
        {toast.mobileDescription ? (
          <span className="text-muted"> {toast.mobileDescription}</span>
        ) : null}
      </span>
    </output>
  );
};
