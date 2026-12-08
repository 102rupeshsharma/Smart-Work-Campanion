import { ipcMain, type WebContents } from 'electron';
import { IPC } from '@shared/constants';
import type { IpcResult, KeepAwakeState } from '@shared/types';

export interface IpcHandlers {
  getState(): KeepAwakeState;
  start(): KeepAwakeState;
  stop(): KeepAwakeState;
  hideToTray(): void;
  /** The one renderer allowed to call in. */
  trustedContents(): WebContents | null;
}

/**
 * Wires the window's requests to the main process. Every handler answers with an
 * IpcResult instead of throwing, so the window always gets a readable message, and
 * calls are accepted only from the app's own window.
 */
export function registerIpc(handlers: IpcHandlers): void {
  const handle = <T>(channel: string, action: () => T): void => {
    ipcMain.handle(channel, (event): IpcResult<T> => {
      try {
        if (event.sender !== handlers.trustedContents()) throw new Error('Request rejected: unknown sender.');
        return { ok: true, data: action() };
      } catch (error) {
        console.error(`[ipc] ${channel} failed:`, error);
        return { ok: false, error: error instanceof Error ? error.message : String(error) };
      }
    });
  };

  handle(IPC.getState, handlers.getState);
  handle(IPC.start, handlers.start);
  handle(IPC.stop, handlers.stop);
  handle(IPC.hideToTray, handlers.hideToTray);
}
