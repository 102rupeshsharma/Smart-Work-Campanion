import type { ReactNode } from 'react';
import type { Toast, ToastKind } from '@/hooks/useToasts';
import { CheckCircleIcon, CloseIcon, ErrorIcon, InfoIcon, WarningIcon } from './ui/icons';

/** State is carried by an icon and its colour together; the message stays in ink. */
const ICONS: Record<ToastKind, ReactNode> = {
  success: <CheckCircleIcon size={18} className="text-good" />,
  info: <InfoIcon size={18} className="text-accent" />,
  warning: <WarningIcon size={18} className="text-warning" />,
  error: <ErrorIcon size={18} className="text-critical" />
};

interface ToastsProps {
  toasts: Toast[];
  onDismiss(id: number): void;
}

export function Toasts({ toasts, onDismiss }: ToastsProps) {
  return (
    // Bottom-left sits over the free space under the status card, clear of the list
    // controls and the "Add" forms on the right.
    <div
      aria-live="polite"
      className="pointer-events-none fixed bottom-5 left-5 z-50 flex w-[364px] max-w-[calc(100vw-2.5rem)] flex-col gap-2"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          role={toast.kind === 'error' ? 'alert' : 'status'}
          className="pointer-events-auto flex items-start gap-3 rounded-xl border border-line-strong bg-surface py-3 pr-2 pl-3.5 shadow-lg shadow-black/10"
        >
          <span className="mt-px shrink-0">{ICONS[toast.kind]}</span>
          <p className="min-w-0 flex-1 text-[13px] leading-snug break-words select-text">{toast.message}</p>
          <button
            type="button"
            aria-label="Dismiss"
            onClick={() => onDismiss(toast.id)}
            className="flex size-6 shrink-0 items-center justify-center rounded-md text-ink-2 hover:bg-raised hover:text-ink"
          >
            <CloseIcon size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
