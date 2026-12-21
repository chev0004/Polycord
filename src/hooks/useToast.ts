import {
  type ReactNode,
  type RefObject,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

const ANIMATION_DURATION = 300;

export type ToastActivity = {
  actionLabel?: string;
  onOpen: () => void;
};

export type ToastAction = {
  label: string;
  onClick: () => void;
};

export type ToastData = {
  id: number;
  title: string;
  description: ReactNode;
  mobileDescription?: string;
  action?: ToastAction;
  duration?: number;
  persistent?: boolean;
  onClose?: () => void;
  iconUrl?: string;
  variant?: 'done' | 'error' | 'info' | 'success';
  activity?: ToastActivity;
};

export type UseToastProps = {
  toast: ToastData;
  onDismiss: (id: number) => void;
};
export type UseToastReturn = {
  open: boolean;
  onOpenChange: (isOpen: boolean) => void;
  timerRef: RefObject<HTMLDivElement | null>;
};

/**
 * Hook to manage the lifecycle and animations of a single Toast notification.
 * It handles:
 * 1. Listening for the "shrink" progress bar animation to complete.
 * 2. Closing the Radix Toast primitive.
 * 3. Calling the main dismissal
 * function after the Radix "hide" animation completes.
 * @param {UseToastProps} props - The toast data and dismissal handler.
 * @returns {UseToastReturn} - Props for the Toast component.
 */
export const useToast = ({
  toast,
  onDismiss,
}: UseToastProps): UseToastReturn => {
  const [open, setOpen] = useState(true);
  const timerRef = useRef<HTMLDivElement | null>(null);

  const { onClose } = toast;
  const handleOpenChange = useCallback(
    (isOpen: boolean) => {
      if (!isOpen) {
        onClose?.();
        setOpen(false);
        setTimeout(() => {
          onDismiss(toast.id);
        }, ANIMATION_DURATION);
      }
    },
    [onDismiss, toast.id, onClose],
  );

  const handleBarAnimationEnd = useCallback(
    (event: AnimationEvent) => {
      if (event.animationName === 'shrink') {
        handleOpenChange(false);
      }
    },
    [handleOpenChange],
  );

  useEffect(() => {
    const barElement = timerRef.current;

    if (open && barElement) {
      barElement.addEventListener('animationend', handleBarAnimationEnd);

      return () => {
        barElement.removeEventListener('animationend', handleBarAnimationEnd);
      };
    }
  }, [open, handleBarAnimationEnd]);

  return { open, onOpenChange: handleOpenChange, timerRef };
};

export type ToastMessage = Omit<ToastData, 'id'> & { id: number };

let lastToastId = 0;

export const useToastStack = () => {
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const addToast = useCallback((toast: Omit<ToastData, 'id'>) => {
    lastToastId = Math.max(Date.now(), lastToastId + 1);
    const newId = lastToastId;
    const newToast = { ...toast, id: newId };
    setToasts((prev) => [...prev, newToast]);
    return newId;
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  return { toasts, addToast, dismissToast };
};
