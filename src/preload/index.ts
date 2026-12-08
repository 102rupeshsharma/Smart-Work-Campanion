import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC } from '@shared/constants';
import type { CompanionApi, IpcResult, KeepAwakeState } from '@shared/types';

/**
 * The only bridge between the sandboxed window and the main process. The window gets
 * these five functions and nothing else: no Node, no ipcRenderer, no file access.
 */

async function call<T>(channel: string): Promise<T> {
  const result = (await ipcRenderer.invoke(channel)) as IpcResult<T>;
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

const api: CompanionApi = {
  getState: () => call(IPC.getState),
  start: () => call(IPC.start),
  stop: () => call(IPC.stop),
  hideToTray: () => call(IPC.hideToTray),
  onState: (listener) => {
    const handler = (_event: IpcRendererEvent, state: KeepAwakeState): void => listener(state);
    ipcRenderer.on(IPC.stateEvent, handler);
    return () => {
      ipcRenderer.removeListener(IPC.stateEvent, handler);
    };
  }
};

contextBridge.exposeInMainWorld('companion', api);
