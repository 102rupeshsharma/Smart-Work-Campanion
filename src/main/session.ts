import { Notification, powerMonitor } from 'electron';
import { APP_NAME, LIMITS } from '@shared/constants';
import type {
  ActivityStatus,
  BrowsingStatus,
  EndReason,
  HistoryEntry,
  OpenRequest,
  OpenResult,
  Settings,
  SettingsResult,
  StartResult,
  StatusSnapshot
} from '@shared/types';
import { googleSearchUrl, makeId } from '@shared/urls';
import { openUrls } from './chrome';
import type { KeepAwake } from './keepAwake';
import { errorMessage, sanitizeSettings } from './sanitize';
import type { JsonFile } from './store';

const TICK_MS = 1000;
/** A tick arriving this late means the PC was asleep (or the process was frozen). */
const GAP_MS = 5000;

interface LiveSession {
  id: string;
  startedAt: number;
  activeMs: number;
  idleMs: number;
  asleepMs: number;
  awakeMs: number;
  /** Active time counted since the user last went idle; see `account`. */
  streakMs: number;
  sitesOpened: number;
  topicsOpened: number;
}

export interface ManagerEvents {
  status(status: StatusSnapshot): void;
  history(history: HistoryEntry[]): void;
}

function noBrowsing(): BrowsingStatus {
  return { state: 'none', startedAt: null, endsAt: null, remainingMs: 0, openedCount: 0, browser: null };
}

function notify(title: string, body: string): void {
  try {
    if (Notification.isSupported()) new Notification({ title, body }).show();
  } catch (error) {
    console.error('Could not show a notification:', error);
  }
}

function minutesLabel(minutes: number): string {
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (hours === 0) return `${minutes}-minute`;
  return rest === 0 ? `${hours}-hour` : `${hours}h ${rest}m`;
}

/**
 * Owns all session state: the work session, the keep-awake request that belongs to
 * it, the browsing timer, and the measurement of real user activity.
 *
 * Two clocks are kept strictly apart:
 *   awakeMs  - how long this app asked Windows to stay awake.
 *   activeMs - how long the user was really at the keyboard or mouse, taken from
 *              Windows' own last-input timer, which this app only ever reads.
 */
export class SessionManager {
  private session: LiveSession | null = null;
  private browsing: BrowsingStatus = noBrowsing();
  private activity: ActivityStatus;
  private lastTick = Date.now();
  private timer: NodeJS.Timeout | null = null;

  constructor(
    private readonly settingsFile: JsonFile<Settings>,
    private readonly historyFile: JsonFile<HistoryEntry[]>,
    private readonly keepAwake: KeepAwake,
    private readonly events: ManagerEvents
  ) {
    this.activity = this.readActivity();
  }

  get settings(): Settings {
    return this.settingsFile.value;
  }

  get history(): HistoryEntry[] {
    return this.historyFile.value;
  }

  get sessionActive(): boolean {
    return this.session !== null;
  }

  /** Starts the once-a-second status clock. It is the app's only timer. */
  run(): void {
    if (this.timer) return;
    this.lastTick = Date.now();
    this.timer = setInterval(this.tick, TICK_MS);
  }

  /** Ends any running session and releases everything. Called when the app quits. */
  shutdown(): void {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.session) this.finish('app-quit', Date.now());
    this.keepAwake.stop();
  }

  async startSession(): Promise<StartResult> {
    if (this.session) throw new Error('A session is already running.');

    const now = Date.now();
    this.account(now);
    const session: LiveSession = {
      id: makeId('session'),
      startedAt: now,
      activeMs: 0,
      idleMs: 0,
      asleepMs: 0,
      awakeMs: 0,
      streakMs: 0,
      sitesOpened: 0,
      topicsOpened: 0
    };
    this.session = session;

    // The session itself always starts; optional extras report back as warnings.
    const warnings: string[] = [];
    try {
      this.syncKeepAwake();
    } catch (error) {
      warnings.push(`Keep awake could not be turned on: ${errorMessage(error)}`);
    }
    this.emitStatus();

    const request: OpenRequest = {
      sites: this.settings.openSitesOnStart,
      topics: this.settings.openTopicsOnStart
    };
    if (this.collectUrls(request).total > 0) {
      try {
        const result = await this.openBrowsing(request);
        if (result.warning) warnings.push(result.warning);
      } catch (error) {
        warnings.push(errorMessage(error));
      }
    }
    return { status: this.emitStatus(), warnings };
  }

  stopSession(): StatusSnapshot {
    if (!this.session) throw new Error('No session is running.');
    this.finish('manual', Date.now());
    return this.emitStatus();
  }

  updateSettings(patch: unknown): SettingsResult {
    const next = sanitizeSettings(patch, this.settings);
    this.settingsFile.set(next);
    try {
      this.syncKeepAwake();
    } catch (error) {
      // Leave the toggle showing the truth: nothing is being held.
      this.keepAwake.stop();
      this.settingsFile.set({ ...next, keepAwake: false });
      this.emitStatus();
      throw new Error(`Keep awake could not be turned on: ${errorMessage(error)}`);
    }
    return { settings: this.settings, status: this.emitStatus() };
  }

  /** Opens the selected websites and/or topic searches and starts the reading timer. */
  async openBrowsing(request: OpenRequest): Promise<OpenResult> {
    const { siteUrls, topicUrls, total } = this.collectUrls(request);
    if (total === 0) {
      if (request.sites && !request.topics) throw new Error('Select at least one website to open.');
      if (request.topics && !request.sites) throw new Error('Select at least one topic to search.');
      throw new Error('Nothing is selected to open.');
    }

    const launch = await openUrls([...siteUrls, ...topicUrls], this.settings.openInNewWindow);

    const now = Date.now();
    if (this.browsing.state === 'running') {
      // More tabs for the reading session already under way; its timer keeps going.
      this.browsing = {
        ...this.browsing,
        openedCount: this.browsing.openedCount + total,
        browser: launch.browser
      };
    } else {
      const lengthMs = this.settings.browsingDurationMin * 60_000;
      this.browsing = {
        state: 'running',
        startedAt: now,
        endsAt: now + lengthMs,
        remainingMs: lengthMs,
        openedCount: total,
        browser: launch.browser
      };
    }
    if (this.session) {
      this.session.sitesOpened += siteUrls.length;
      this.session.topicsOpened += topicUrls.length;
    }

    return {
      sites: siteUrls.length,
      topics: topicUrls.length,
      browser: launch.browser,
      warning: launch.warning,
      status: this.emitStatus()
    };
  }

  stopBrowsing(): StatusSnapshot {
    if (this.browsing.state === 'running') {
      this.browsing = { ...this.browsing, state: 'stopped', remainingMs: 0 };
    }
    return this.emitStatus();
  }

  removeHistoryEntry(id: string): HistoryEntry[] {
    this.historyFile.set(this.history.filter((entry) => entry.id !== id));
    return this.history;
  }

  clearHistory(): HistoryEntry[] {
    this.historyFile.set([]);
    return this.history;
  }

  snapshot(now: number = Date.now()): StatusSnapshot {
    const session = this.session;
    const browsing = this.browsing;
    return {
      now,
      session: {
        active: session !== null,
        startedAt: session?.startedAt ?? null,
        durationMs: session ? Math.max(0, now - session.startedAt) : 0,
        activeMs: session?.activeMs ?? 0,
        idleMs: session?.idleMs ?? 0,
        asleepMs: session?.asleepMs ?? 0,
        awakeMs: session?.awakeMs ?? 0
      },
      keepAwake: {
        enabled: this.settings.keepAwake,
        active: this.keepAwake.active,
        mode: this.keepAwake.mode
      },
      activity: this.activity,
      browsing: {
        ...browsing,
        remainingMs:
          browsing.state === 'running' && browsing.endsAt !== null ? Math.max(0, browsing.endsAt - now) : 0
      }
    };
  }

  private readonly tick = (): void => {
    const now = Date.now();
    this.account(now);

    const session = this.session;
    const limitMs = this.settings.maxSessionMin * 60_000;
    if (session && limitMs > 0 && now - session.startedAt >= limitMs) {
      this.finish('time-limit', now);
      notify(
        'Session ended',
        `Your ${minutesLabel(this.settings.maxSessionMin)} limit was reached. Windows can sleep normally again.`
      );
    }

    const browsing = this.browsing;
    if (browsing.state === 'running' && browsing.endsAt !== null && now >= browsing.endsAt) {
      this.browsing = { ...browsing, state: 'completed', remainingMs: 0 };
      notify('Reading session complete', `Your ${this.settings.browsingDurationMin}-minute browsing session is over.`);
    }

    this.emitStatus(now);
  };

  /**
   * Adds the time since the last tick to the right bucket.
   *
   * Activity comes from Windows' last-input timer. A person only counts as idle once
   * that timer passes the threshold, so by the time we find out, the last
   * `idleSeconds` were already input-free. That tail is moved from "active" to
   * "idle", which keeps the active figure honest instead of padding every pause.
   */
  private account(now: number): void {
    const elapsed = Math.max(0, now - this.lastTick);
    this.lastTick = now;
    this.activity = this.readActivity();

    const session = this.session;
    if (!session) return;

    if (elapsed > GAP_MS) {
      session.asleepMs += elapsed;
      session.streakMs = 0;
      return;
    }

    if (this.activity.state === 'active') {
      session.activeMs += elapsed;
      session.streakMs += elapsed;
    } else {
      if (session.streakMs > 0) {
        const tail = Math.min(session.streakMs, this.activity.idleSeconds * 1000);
        session.activeMs -= tail;
        session.idleMs += tail;
        session.streakMs = 0;
      }
      session.idleMs += elapsed;
    }

    if (this.keepAwake.active) session.awakeMs += elapsed;
  }

  private readActivity(): ActivityStatus {
    const thresholdSec = this.settings.idleThresholdSec;
    try {
      return {
        idleSeconds: Math.max(0, powerMonitor.getSystemIdleTime()),
        state: powerMonitor.getSystemIdleState(thresholdSec),
        thresholdSec
      };
    } catch {
      return { idleSeconds: 0, state: 'unknown', thresholdSec };
    }
  }

  /** Makes the held power request match the settings and whether a session runs. */
  private syncKeepAwake(): void {
    const { keepAwake, keepDisplayOn } = this.settings;
    if (this.session && keepAwake) {
      this.keepAwake.start(keepDisplayOn ? 'display' : 'system');
    } else {
      this.keepAwake.stop();
    }
  }

  private collectUrls(request: OpenRequest): { siteUrls: string[]; topicUrls: string[]; total: number } {
    const siteUrls = request.sites
      ? this.settings.sites.filter((site) => site.enabled).map((site) => site.url)
      : [];
    const topicUrls = request.topics
      ? this.settings.topics.filter((topic) => topic.enabled).map((topic) => googleSearchUrl(topic.text))
      : [];
    return { siteUrls, topicUrls, total: siteUrls.length + topicUrls.length };
  }

  private finish(reason: EndReason, now: number): void {
    const session = this.session;
    if (!session) return;

    this.account(now);
    this.session = null;
    try {
      this.keepAwake.stop();
    } catch (error) {
      console.error('Could not release the keep-awake request:', error);
    }
    if (this.browsing.state === 'running') {
      this.browsing = { ...this.browsing, state: 'stopped', remainingMs: 0 };
    }

    const entry: HistoryEntry = {
      id: session.id,
      startedAt: session.startedAt,
      endedAt: now,
      durationMs: Math.max(0, now - session.startedAt),
      activeMs: Math.round(session.activeMs),
      idleMs: Math.round(session.idleMs),
      awakeMs: Math.round(session.awakeMs),
      sitesOpened: session.sitesOpened,
      topicsOpened: session.topicsOpened,
      endReason: reason
    };
    try {
      this.historyFile.set([entry, ...this.history].slice(0, LIMITS.maxHistory));
    } catch (error) {
      console.error(`${APP_NAME}: the session could not be saved to history:`, error);
    }
    this.events.history(this.history);
  }

  private emitStatus(now: number = Date.now()): StatusSnapshot {
    const status = this.snapshot(now);
    this.events.status(status);
    return status;
  }
}
