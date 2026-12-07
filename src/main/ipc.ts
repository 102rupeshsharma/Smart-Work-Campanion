import { ipcMain, shell, type WebContents } from 'electron';
import { IPC } from '@shared/constants';
import type { AppSnapshot, EnvInfo, IpcResult, OpenRequest } from '@shared/types';
import { errorMessage } from './sanitize';
import type { SessionManager } from './session';

interface IpcContext {
  manager: SessionManager;
  /** The one renderer allowed to call in. */
  trustedContents(): WebContents | null;
  env(): Promise<EnvInfo>;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

/**
 * Wires the renderer's requests to the session manager.
 *
 * Every handler answers with an IpcResult instead of throwing, so the UI always gets
 * a readable message. Calls are accepted only from the app's own window, and each
 * argument is checked here because it arrives from another process.
 */
export function registerIpc({ manager, trustedContents, env }: IpcContext): void {
  const handle = <T>(channel: string, action: (...args: unknown[]) => T | Promise<T>): void => {
    ipcMain.handle(channel, async (event, ...args: unknown[]): Promise<IpcResult<T>> => {
      try {
        if (event.sender !== trustedContents()) throw new Error('Request rejected: unknown sender.');
        return { ok: true, data: await action(...args) };
      } catch (error) {
        console.error(`[ipc] ${channel} failed:`, error);
        return { ok: false, error: errorMessage(error) };
      }
    });
  };

  handle(IPC.getSnapshot, async (): Promise<AppSnapshot> => ({
    settings: manager.settings,
    status: manager.snapshot(),
    history: manager.history,
    env: await env()
  }));

  handle(IPC.startSession, () => manager.startSession());
  handle(IPC.stopSession, () => manager.stopSession());

  handle(IPC.updateSettings, (patch) => {
    if (!isRecord(patch)) throw new Error('Invalid settings update.');
    return manager.updateSettings(patch);
  });

  handle(IPC.openBrowsing, (request) => {
    if (!isRecord(request)) throw new Error('Invalid open request.');
    const parsed: OpenRequest = { sites: request.sites === true, topics: request.topics === true };
    return manager.openBrowsing(parsed);
  });

  handle(IPC.stopBrowsing, () => manager.stopBrowsing());

  handle(IPC.removeHistoryEntry, (id) => {
    if (typeof id !== 'string') throw new Error('Invalid history entry.');
    return manager.removeHistoryEntry(id);
  });

  handle(IPC.clearHistory, () => manager.clearHistory());

  handle(IPC.openDataFolder, async () => {
    const { dataDir } = await env();
    const failure = await shell.openPath(dataDir);
    if (failure) throw new Error(`The data folder could not be opened: ${failure}`);
  });
}
