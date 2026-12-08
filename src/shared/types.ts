/**
 * Types shared by the main process, the preload bridge and the renderer.
 * Nothing in src/shared may import Node or Electron APIs.
 */

export interface KeepAwakeState {
  /** True while this app keeps the PC and the screen awake. */
  active: boolean;
  /** When the current session started (ms since the epoch), or null when stopped. */
  startedAt: number | null;
  /** False when the Windows power API could not be loaded at all. */
  available: boolean;
  /** The most recent problem, cleared by the next successful start or stop. */
  error: string | null;
  version: string;
}

/** Every IPC call resolves to this, so errors cross the bridge as plain messages. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** The API the preload script exposes to the renderer as `window.companion`. */
export interface CompanionApi {
  getState(): Promise<KeepAwakeState>;
  /** Starts a keep-awake session. Rejects with a readable message if Windows refuses. */
  start(): Promise<KeepAwakeState>;
  stop(): Promise<KeepAwakeState>;
  /** Hides the window; the app keeps running in the system tray. */
  hideToTray(): Promise<void>;
  /** Fires whenever the state changes. Returns an unsubscribe function. */
  onState(listener: (state: KeepAwakeState) => void): () => void;
}
