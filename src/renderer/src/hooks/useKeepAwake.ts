import { useCallback, useEffect, useState } from 'react';
import type { CompanionApi, KeepAwakeState } from '@shared/types';
import { messageOf } from '@/lib/format';

/** How often Windows' own power state is re-read while the window is on screen. */
const REFRESH_MS = 10_000;
const NO_BRIDGE = 'The connection to the app is unavailable. Please restart Smart Work Companion.';

export interface KeepAwake {
  /** Null until the first state has arrived. */
  state: KeepAwakeState | null;
  /** Set when the window cannot talk to the app at all. */
  fatal: string | null;
  /** A start or stop request is in flight. */
  busy: boolean;
  start(): void;
  stop(): void;
  hideToTray(): void;
}

/**
 * The window's connection to the main process. The main process owns the session;
 * this hook only mirrors its state and forwards the two commands.
 */
export function useKeepAwake(): KeepAwake {
  const api = window.companion;
  const [state, setState] = useState<KeepAwakeState | null>(null);
  const [fatal, setFatal] = useState<string | null>(api ? null : NO_BRIDGE);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!api) return;
    let cancelled = false;
    const refresh = (): void => {
      api
        .getState()
        .then((next) => {
          if (!cancelled) setState(next);
        })
        .catch((error: unknown) => {
          if (!cancelled) setFatal(messageOf(error, 'The app state could not be read.'));
        });
    };

    refresh();
    const unsubscribe = api.onState(setState);
    const timer = window.setInterval(() => {
      if (document.visibilityState === 'visible') refresh();
    }, REFRESH_MS);
    window.addEventListener('focus', refresh);
    return () => {
      cancelled = true;
      unsubscribe();
      window.clearInterval(timer);
      window.removeEventListener('focus', refresh);
    };
  }, [api]);

  const run = useCallback(
    (task: (bridge: CompanionApi) => Promise<KeepAwakeState>) => {
      if (!api) return;
      setBusy(true);
      task(api)
        .then(setState)
        // A refusal from Windows is already part of the state the main process sends;
        // reading it again makes sure the window shows it.
        .catch(() => api.getState().then(setState))
        .catch((error: unknown) => setFatal(messageOf(error)))
        .finally(() => setBusy(false));
    },
    [api]
  );

  return {
    state,
    fatal,
    busy,
    start: () => run((bridge) => bridge.start()),
    stop: () => run((bridge) => bridge.stop()),
    hideToTray: () => void api?.hideToTray().catch(() => undefined)
  };
}
