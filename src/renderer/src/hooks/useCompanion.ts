import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AppSnapshot, CompanionApi, OpenRequest, OpenResult, Settings } from '@shared/types';
import { messageOf, plural } from '@/lib/format';
import type { Notify } from './useToasts';

export interface Busy {
  /** A session is being started or stopped. */
  session: boolean;
  /** The browser is being launched. */
  opening: boolean;
}

export interface CompanionActions {
  startSession(): Promise<void>;
  stopSession(): Promise<void>;
  updateSettings(change: Partial<Settings>): Promise<void>;
  openBrowsing(request: OpenRequest): Promise<void>;
  stopBrowsing(): Promise<void>;
  removeHistoryEntry(id: string): Promise<void>;
  clearHistory(): Promise<void>;
  openDataFolder(): Promise<void>;
}

export interface Companion {
  /** Null until the first snapshot has arrived. */
  data: AppSnapshot | null;
  /** Set when the app cannot work at all (no bridge, or the first load failed). */
  fatal: string | null;
  busy: Busy;
  actions: CompanionActions;
}

const NO_BRIDGE = 'The connection to the app is unavailable. Please restart Smart Work Companion.';

function describeOpened(result: OpenResult): string {
  const parts: string[] = [];
  if (result.sites > 0) parts.push(plural(result.sites, 'website'));
  if (result.topics > 0) parts.push(plural(result.topics, 'topic search', 'topic searches'));
  const where = result.browser === 'chrome' ? 'Chrome' : 'your default browser';
  return `Opened ${parts.join(' and ')} in ${where}.`;
}

/**
 * The renderer's single connection to the main process: loads the initial state,
 * follows live status updates, and wraps every action so a failure becomes a toast
 * instead of an unhandled rejection.
 */
export function useCompanion(notify: Notify): Companion {
  const api = window.companion;
  const [data, setData] = useState<AppSnapshot | null>(null);
  const [fatal, setFatal] = useState<string | null>(null);
  const [busy, setBusy] = useState<Busy>({ session: false, opening: false });
  const settingsRequest = useRef(0);

  const merge = useCallback((part: Partial<AppSnapshot>) => {
    setData((previous) => (previous ? { ...previous, ...part } : previous));
  }, []);

  useEffect(() => {
    if (!api) {
      setFatal(NO_BRIDGE);
      return;
    }
    let cancelled = false;
    api
      .getSnapshot()
      .then((snapshot) => {
        if (cancelled) return;
        setData(snapshot);
        for (const warning of snapshot.env.startupWarnings) notify('warning', warning);
      })
      .catch((error: unknown) => {
        if (!cancelled) setFatal(messageOf(error, 'The app could not load its data.'));
      });
    const offStatus = api.onStatus((status) => merge({ status }));
    const offHistory = api.onHistory((history) => merge({ history }));
    return () => {
      cancelled = true;
      offStatus();
      offHistory();
    };
  }, [api, merge, notify]);

  const actions = useMemo<CompanionActions>(() => {
    /** Runs a call to the main process and reports any failure. Undefined on failure. */
    const attempt = async <T>(task: (bridge: CompanionApi) => Promise<T>): Promise<T | undefined> => {
      try {
        if (!api) throw new Error(NO_BRIDGE);
        return await task(api);
      } catch (error) {
        notify('error', messageOf(error));
        return undefined;
      }
    };

    const withBusy = async (key: keyof Busy, task: () => Promise<void>): Promise<void> => {
      setBusy((state) => ({ ...state, [key]: true }));
      try {
        await task();
      } finally {
        setBusy((state) => ({ ...state, [key]: false }));
      }
    };

    return {
      startSession: () =>
        withBusy('session', async () => {
          const result = await attempt((bridge) => bridge.startSession());
          if (!result) return;
          merge({ status: result.status });
          for (const warning of result.warnings) notify('warning', warning);
        }),

      stopSession: () =>
        withBusy('session', async () => {
          const status = await attempt((bridge) => bridge.stopSession());
          if (status) merge({ status });
        }),

      updateSettings: async (change) => {
        // Show the change at once; the main process replies with the validated result.
        // Only the newest reply is applied, so quick successive edits never flicker.
        const request = ++settingsRequest.current;
        const isLatest = (): boolean => request === settingsRequest.current;
        setData((previous) =>
          previous ? { ...previous, settings: { ...previous.settings, ...change } } : previous
        );
        const result = await attempt((bridge) => bridge.updateSettings(change));
        if (result) {
          if (isLatest()) merge({ settings: result.settings, status: result.status });
          return;
        }
        // The change was rejected: fall back to what the main process really holds.
        const fresh = await api?.getSnapshot().catch(() => null);
        if (fresh && isLatest()) merge({ settings: fresh.settings, status: fresh.status });
      },

      openBrowsing: (request) =>
        withBusy('opening', async () => {
          const result = await attempt((bridge) => bridge.openBrowsing(request));
          if (!result) return;
          merge({ status: result.status });
          if (result.warning) notify('warning', result.warning);
          else notify('success', describeOpened(result));
        }),

      stopBrowsing: async () => {
        const status = await attempt((bridge) => bridge.stopBrowsing());
        if (status) merge({ status });
      },

      removeHistoryEntry: async (id) => {
        const history = await attempt((bridge) => bridge.removeHistoryEntry(id));
        if (history) merge({ history });
      },

      clearHistory: async () => {
        const history = await attempt((bridge) => bridge.clearHistory());
        if (history) merge({ history });
      },

      openDataFolder: async () => {
        await attempt((bridge) => bridge.openDataFolder());
      }
    };
  }, [api, merge, notify]);

  return { data, fatal, busy, actions };
}
