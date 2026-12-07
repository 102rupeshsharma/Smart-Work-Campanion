import { powerSaveBlocker } from 'electron';
import type { AwakeMode } from '@shared/types';

/**
 * Keeps Windows awake using the operating system's own power-request API.
 *
 * Electron's powerSaveBlocker asks Windows (PowerCreateRequest / PowerSetRequest, the
 * successor to SetThreadExecutionState) not to sleep. That is the whole mechanism:
 * no input is sent, no cursor is moved, and the system idle timer keeps counting, so
 * other software still sees exactly how long the keyboard and mouse have been idle.
 *
 * Windows drops the request by itself if this process exits or crashes, so normal
 * power behaviour always comes back.
 *
 *   system  -> the PC stays awake; the display may still turn off and lock.
 *   display -> the display stays on too.
 */
export class KeepAwake {
  private blockerId: number | null = null;
  private currentMode: AwakeMode | null = null;

  get active(): boolean {
    return this.blockerId !== null && powerSaveBlocker.isStarted(this.blockerId);
  }

  get mode(): AwakeMode | null {
    return this.active ? this.currentMode : null;
  }

  /** Holds a power request in the given mode. Safe to call repeatedly. */
  start(mode: AwakeMode): void {
    if (this.active && this.currentMode === mode) return;
    this.stop();
    const id = powerSaveBlocker.start(mode === 'display' ? 'prevent-display-sleep' : 'prevent-app-suspension');
    if (!powerSaveBlocker.isStarted(id)) {
      throw new Error('Windows did not accept the keep-awake request.');
    }
    this.blockerId = id;
    this.currentMode = mode;
  }

  /** Releases the power request, restoring normal Windows sleep behaviour. */
  stop(): void {
    const id = this.blockerId;
    this.blockerId = null;
    this.currentMode = null;
    if (id !== null && powerSaveBlocker.isStarted(id)) {
      powerSaveBlocker.stop(id);
    }
  }
}
