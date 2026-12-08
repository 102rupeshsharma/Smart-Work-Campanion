import { createRequire } from 'node:module';
import type * as Koffi from 'koffi';

/**
 * The Windows execution-state API, called directly through a small FFI module.
 *
 *   SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED)
 *       -> the PC does not sleep and the screen does not turn off on its own
 *   SetThreadExecutionState(ES_CONTINUOUS)
 *       -> normal power settings again
 *
 * This is the whole mechanism. It is a power request, the same kind a video player
 * makes. It does not send input, move the pointer or reset the idle timer, so every
 * other program still sees exactly how long the keyboard and mouse have been idle.
 *
 * The request belongs to the calling thread. All calls are made from the Electron
 * main thread, which lives exactly as long as the app, and Windows discards the
 * request by itself when the process ends for any reason, crashes included.
 */

const ES_CONTINUOUS = 0x80000000;
const ES_SYSTEM_REQUIRED = 0x00000001;
const ES_DISPLAY_REQUIRED = 0x00000002;

/** `>>> 0` keeps the value unsigned: in JavaScript, 0x80000000 | 1 is negative. */
const KEEP_AWAKE = (ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED) >>> 0;
const NORMAL = ES_CONTINUOUS >>> 0;

type SetThreadExecutionState = (flags: number) => number;

/**
 * koffi is loaded here, on demand, rather than imported at the top of the file. If its
 * native binary were missing or damaged, a top-level import would stop the whole app
 * from starting; loading it here turns that into a clear message in the window.
 */
function loadNative(): SetThreadExecutionState {
  if (process.platform !== 'win32') {
    throw new Error('Keep awake uses the Windows power API and only works on Windows.');
  }
  const { load } = createRequire(__filename)('koffi') as typeof Koffi;
  const call = load('kernel32.dll').func('uint32_t __stdcall SetThreadExecutionState(uint32_t esFlags)');
  return (flags) => Number(call(flags)) >>> 0;
}

export class PowerRequest {
  private readonly setState: SetThreadExecutionState | null;
  /** Why the native API is unavailable, if it is. */
  readonly loadError: string | null;
  private held = false;

  constructor() {
    let setState: SetThreadExecutionState | null = null;
    let loadError: string | null = null;
    try {
      setState = loadNative();
    } catch (error) {
      loadError = `The Windows power API could not be loaded (${error instanceof Error ? error.message : String(error)}).`;
      console.error(loadError, error);
    }
    this.setState = setState;
    this.loadError = loadError;
  }

  get available(): boolean {
    return this.setState !== null;
  }

  get isHeld(): boolean {
    return this.held;
  }

  /** Keeps the PC and the screen awake. Throws a readable error if Windows refuses. */
  hold(): void {
    const setState = this.setState;
    if (!setState) throw new Error(this.loadError ?? 'The Windows power API is not available.');
    const previous = setState(KEEP_AWAKE);
    if (previous === 0) {
      throw new Error(
        'Windows rejected the keep-awake request (SetThreadExecutionState returned 0). Your PC will sleep normally.'
      );
    }
    // Applying the same flags again returns them as the previous state, which
    // confirms that Windows really recorded the request.
    const confirmed = setState(KEEP_AWAKE);
    if (confirmed !== KEEP_AWAKE) {
      setState(NORMAL);
      throw new Error(
        `Windows did not confirm the keep-awake request (state 0x${confirmed.toString(16)}). Your PC will sleep normally.`
      );
    }
    this.held = true;
  }

  /** Restores the normal power settings. Throws a readable error if Windows refuses. */
  release(): void {
    if (!this.setState) return;
    const previous = this.setState(NORMAL);
    this.held = false;
    if (previous === 0) {
      throw new Error(
        'Windows did not accept the request to restore normal sleep (SetThreadExecutionState returned 0). ' +
          'Normal sleep returns as soon as Smart Work Companion exits.'
      );
    }
  }

  /** Applies the request again, e.g. after the PC resumes. Harmless if it is already in place. */
  reassert(): void {
    if (this.held) this.hold();
  }
}
