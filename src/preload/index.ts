import { contextBridge, ipcRenderer, type IpcRendererEvent } from 'electron';
import { IPC } from '@shared/constants';
import type { CompanionApi, HistoryEntry, IpcResult, StatusSnapshot } from '@shared/types';

/**
 * The only bridge between the sandboxed UI and the main process. The renderer gets
 * this fixed set of functions and nothing else: no Node, no ipcRenderer, no file or
 * process access.
 */

async function call<T>(channel: string, ...args: unknown[]): Promise<T> {
  const result = (await ipcRenderer.invoke(channel, ...args)) as IpcResult<T>;
  if (!result.ok) throw new Error(result.error);
  return result.data;
}

function subscribe<T>(channel: string, listener: (payload: T) => void): () => void {
  const handler = (_event: IpcRendererEvent, payload: T): void => listener(payload);
  ipcRenderer.on(channel, handler);
  return () => {
    ipcRenderer.removeListener(channel, handler);
  };
}

const api: CompanionApi = {
  getSnapshot: () => call(IPC.getSnapshot),
  startSession: () => call(IPC.startSession),
  stopSession: () => call(IPC.stopSession),
  updateSettings: (patch) => call(IPC.updateSettings, patch),
  openBrowsing: (request) => call(IPC.openBrowsing, request),
  stopBrowsing: () => call(IPC.stopBrowsing),
  removeHistoryEntry: (id) => call(IPC.removeHistoryEntry, id),
  clearHistory: () => call(IPC.clearHistory),
  openDataFolder: () => call(IPC.openDataFolder),
  onStatus: (listener) => subscribe<StatusSnapshot>(IPC.statusEvent, listener),
  onHistory: (listener) => subscribe<HistoryEntry[]>(IPC.historyEvent, listener)
};

contextBridge.exposeInMainWorld('companion', api);
