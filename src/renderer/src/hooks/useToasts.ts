import { useCallback, useRef, useState } from 'react';

export type ToastKind = 'success' | 'info' | 'warning' | 'error';

export interface Toast {
  id: number;
  kind: ToastKind;
  message: string;
}

export type Notify = (kind: ToastKind, message: string) => void;

const MAX_VISIBLE = 4;

/** A small stack of self-dismissing messages. Problems stay up longer than confirmations. */
export function useToasts(): { toasts: Toast[]; notify: Notify; dismiss: (id: number) => void } {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const notify = useCallback<Notify>(
    (kind, message) => {
      const id = nextId.current++;
      setToasts((list) => [...list.slice(-(MAX_VISIBLE - 1)), { id, kind, message }]);
      const lifetime = kind === 'error' || kind === 'warning' ? 9000 : 4000;
      window.setTimeout(() => dismiss(id), lifetime);
    },
    [dismiss]
  );

  return { toasts, notify, dismiss };
}
