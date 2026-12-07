/**
 * Types shared by the main process, the preload bridge and the renderer.
 * Nothing in src/shared may import Node or Electron APIs.
 */

export interface SiteItem {
  id: string;
  label: string;
  url: string;
  enabled: boolean;
}

export interface TopicItem {
  id: string;
  text: string;
  enabled: boolean;
}

export interface Settings {
  /** Block Windows sleep while a session is running. */
  keepAwake: boolean;
  /** Also keep the display on. Off by default so the screen can still turn off and lock. */
  keepDisplayOn: boolean;
  openSitesOnStart: boolean;
  openTopicsOnStart: boolean;
  openInNewWindow: boolean;
  /** Length of a browsing/reading session, in minutes. */
  browsingDurationMin: number;
  /** Seconds without keyboard/mouse input before the user counts as idle. */
  idleThresholdSec: number;
  /** Auto-stop a session after this many minutes. 0 disables the limit. */
  maxSessionMin: number;
  sites: SiteItem[];
  topics: TopicItem[];
}

/** What Windows reports about real keyboard/mouse input. */
export type ActivityState = 'active' | 'idle' | 'locked' | 'unknown';

/** `system` blocks sleep only; `display` also keeps the screen on. */
export type AwakeMode = 'system' | 'display';

export type BrowsingState = 'none' | 'running' | 'completed' | 'stopped';

export type EndReason = 'manual' | 'time-limit' | 'app-quit';

export interface SessionStatus {
  active: boolean;
  startedAt: number | null;
  durationMs: number;
  /** Time with real keyboard/mouse input. */
  activeMs: number;
  /** Time with no input (includes a locked screen). */
  idleMs: number;
  /** Time the PC itself was asleep or suspended. */
  asleepMs: number;
  /** Time this app was holding a keep-awake request. Says nothing about the user. */
  awakeMs: number;
}

export interface KeepAwakeStatus {
  /** The user's preference (the toggle). */
  enabled: boolean;
  /** Whether a power request is actually held right now. */
  active: boolean;
  mode: AwakeMode | null;
}

export interface ActivityStatus {
  idleSeconds: number;
  state: ActivityState;
  thresholdSec: number;
}

export interface BrowsingStatus {
  state: BrowsingState;
  startedAt: number | null;
  endsAt: number | null;
  remainingMs: number;
  openedCount: number;
  browser: BrowserKind | null;
}

export interface StatusSnapshot {
  now: number;
  session: SessionStatus;
  keepAwake: KeepAwakeStatus;
  activity: ActivityStatus;
  browsing: BrowsingStatus;
}

export interface HistoryEntry {
  id: string;
  startedAt: number;
  endedAt: number;
  durationMs: number;
  activeMs: number;
  idleMs: number;
  awakeMs: number;
  sitesOpened: number;
  topicsOpened: number;
  endReason: EndReason;
}

export interface EnvInfo {
  version: string;
  chromePath: string | null;
  dataDir: string;
  /** Problems found while loading saved data (e.g. a corrupt file that was reset). */
  startupWarnings: string[];
}

export interface AppSnapshot {
  settings: Settings;
  status: StatusSnapshot;
  history: HistoryEntry[];
  env: EnvInfo;
}

export type BrowserKind = 'chrome' | 'default';

export interface OpenRequest {
  sites: boolean;
  topics: boolean;
}

export interface OpenResult {
  sites: number;
  topics: number;
  browser: BrowserKind;
  /** Set when the launch worked but not as asked (e.g. Chrome missing). */
  warning: string | null;
  status: StatusSnapshot;
}

export interface StartResult {
  status: StatusSnapshot;
  /** Non-fatal problems: the session is running, but something optional failed. */
  warnings: string[];
}

export interface SettingsResult {
  settings: Settings;
  status: StatusSnapshot;
}

/** Every IPC call resolves to this, so errors cross the bridge as plain messages. */
export type IpcResult<T> = { ok: true; data: T } | { ok: false; error: string };

/** The API the preload script exposes to the renderer as `window.companion`. */
export interface CompanionApi {
  getSnapshot(): Promise<AppSnapshot>;
  startSession(): Promise<StartResult>;
  stopSession(): Promise<StatusSnapshot>;
  updateSettings(patch: Partial<Settings>): Promise<SettingsResult>;
  openBrowsing(request: OpenRequest): Promise<OpenResult>;
  stopBrowsing(): Promise<StatusSnapshot>;
  removeHistoryEntry(id: string): Promise<HistoryEntry[]>;
  clearHistory(): Promise<HistoryEntry[]>;
  openDataFolder(): Promise<void>;
  /** Subscribes to once-a-second status updates. Returns an unsubscribe function. */
  onStatus(listener: (status: StatusSnapshot) => void): () => void;
  /** Fires when the main process adds a history entry. Returns an unsubscribe function. */
  onHistory(listener: (history: HistoryEntry[]) => void): () => void;
}
