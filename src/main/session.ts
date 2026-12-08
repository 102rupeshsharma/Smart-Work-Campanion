import type { KeepAwakeState } from '@shared/types';
import type { PowerRequest } from './power';

function messageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : String(error);
}

type Listener = (state: KeepAwakeState) => void;

/**
 * The keep-awake session: whether one is running, since when, and the last problem.
 * The session clock is just the start time; elapsed time is always worked out from
 * it, so a session can run for any length of time without drifting.
 */
export class KeepAwakeSession {
  private startedAt: number | null = null;
  private error: string | null;
  private readonly listeners = new Set<Listener>();

  constructor(
    private readonly power: PowerRequest,
    private readonly version: string
  ) {
    this.error = power.loadError;
  }

  get active(): boolean {
    return this.startedAt !== null;
  }

  get since(): number | null {
    return this.startedAt;
  }

  onChange(listener: Listener): void {
    this.listeners.add(listener);
  }

  /** Starts a session. Throws a readable error, and stays stopped, if Windows refuses. */
  start(): KeepAwakeState {
    if (this.active) return this.state();
    try {
      this.power.hold();
    } catch (error) {
      this.error = messageOf(error);
      this.emit();
      throw new Error(this.error);
    }
    this.startedAt = Date.now();
    this.error = null;
    this.emit();
    return this.state();
  }

  /**
   * Stops the session and restores normal sleep. The session always ends; if Windows
   * reports a problem releasing the request, that is shown as an error.
   */
  stop(): KeepAwakeState {
    if (!this.active) return this.state();
    this.startedAt = null;
    try {
      this.power.release();
      this.error = null;
    } catch (error) {
      this.error = messageOf(error);
    }
    this.emit();
    return this.state();
  }

  /** Called after Windows resumes from sleep or hibernation. */
  reassert(): void {
    if (!this.active) return;
    try {
      this.power.reassert();
    } catch (error) {
      this.error = messageOf(error);
      this.emit();
    }
  }

  /** Ends everything without notifications. Used on exit, shutdown and fatal errors. */
  shutdown(): void {
    this.startedAt = null;
    try {
      this.power.release();
    } catch (error) {
      console.error('Normal sleep could not be restored before exit:', error);
    }
  }

  /** Records a problem that is not tied to start or stop. */
  fail(message: string): void {
    this.error = message;
    this.emit();
  }

  state(): KeepAwakeState {
    return {
      active: this.active,
      startedAt: this.startedAt,
      available: this.power.available,
      error: this.error,
      systemSleepBlocked: this.power.systemSleepBlocked(),
      version: this.version
    };
  }

  private emit(): void {
    const state = this.state();
    for (const listener of this.listeners) listener(state);
  }
}
