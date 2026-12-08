import { createRequire } from 'node:module';
import type * as Koffi from 'koffi';

/**
 * The Windows execution-state API, called directly through a small FFI module.
 *
 *   SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED)  ->  no automatic sleep
 *   SetThreadExecutionState(ES_CONTINUOUS)                       ->  normal sleep again
 *
 * This is the whole mechanism. It tells Windows that the system is in use; it does
 * not send input, move the pointer or reset the idle timer, so every other program
 * still sees exactly how long the keyboard and mouse have been idle. The display is
 * not held on (no ES_DISPLAY_REQUIRED), so the screen can still turn off and lock.
 *
 * The request belongs to the calling thread. All calls are made from the Electron
 * main thread, which lives exactly as long as the app, and Windows discards the
 * request by itself when the process ends for any reason, crashes included.
 */

const ES_CONTINUOUS = 0x80000000;
const ES_SYSTEM_REQUIRED = 0x00000001;

/** `>>> 0` keeps the value unsigned: in JavaScript, 0x80000000 | 1 is negative. */
const KEEP_AWAKE = (ES_CONTINUOUS | ES_SYSTEM_REQUIRED) >>> 0;
const NORMAL = ES_CONTINUOUS >>> 0;

/** CallNtPowerInformation information level that reports the system execution state. */
const SYSTEM_EXECUTION_STATE = 16;

interface NativeApi {
  setThreadExecutionState(flags: number): number;
  /** The system-wide execution state, or null if Windows could not be asked. */
  systemExecutionState(): number | null;
}

/**
 * koffi is loaded here, on demand, rather than imported at the top of the file. If its
 * native binary were missing or damaged, a top-level import would stop the whole app
 * from starting; loading it here turns that into a clear message in the window.
 */
function loadKoffi(): typeof Koffi {
  return createRequire(__filename)('koffi') as typeof Koffi;
}

function loadNative(): NativeApi {
  if (process.platform !== 'win32') {
    throw new Error('Keep awake uses the Windows power API and only works on Windows.');
  }
  const { load } = loadKoffi();
  const kernel32 = load('kernel32.dll');
  const setThreadExecutionState = kernel32.func('uint32_t __stdcall SetThreadExecutionState(uint32_t esFlags)');

  // Only used to report status, so the app still works if this part is unavailable.
  let callNtPowerInformation: ((...args: unknown[]) => number) | null = null;
  try {
    callNtPowerInformation = load('powrprof.dll').func(
      'int32_t __stdcall CallNtPowerInformation(int32_t level, void *input, uint32_t inputLength, _Out_ uint32_t *output, uint32_t outputLength)'
    );
  } catch (error) {
    console.warn('The system power state cannot be read:', error);
  }

  return {
    setThreadExecutionState: (flags) => Number(setThreadExecutionState(flags)) >>> 0,
    systemExecutionState: () => {
      if (!callNtPowerInformation) return null;
      const output = [0];
      const status = callNtPowerInformation(SYSTEM_EXECUTION_STATE, null, 0, output, 4);
      return status === 0 && typeof output[0] === 'number' ? output[0] >>> 0 : null;
    }
  };
}

export class PowerRequest {
  private readonly native: NativeApi | null;
  /** Why the native API is unavailable, if it is. */
  readonly loadError: string | null;
  private held = false;

  constructor() {
    let native: NativeApi | null = null;
    let loadError: string | null = null;
    try {
      native = loadNative();
    } catch (error) {
      loadError = `The Windows power API could not be loaded (${error instanceof Error ? error.message : String(error)}).`;
      console.error(loadError, error);
    }
    this.native = native;
    this.loadError = loadError;
  }

  get available(): boolean {
    return this.native !== null;
  }

  get isHeld(): boolean {
    return this.held;
  }

  /** Asks Windows not to sleep automatically. Throws a readable error if it refuses. */
  hold(): void {
    const native = this.requireNative();
    const previous = native.setThreadExecutionState(KEEP_AWAKE);
    if (previous === 0) {
      throw new Error(
        'Windows rejected the keep-awake request (SetThreadExecutionState returned 0). Your PC will sleep normally.'
      );
    }
    // Applying the same flags again returns them as the previous state, which
    // confirms that Windows really recorded the request.
    const confirmed = native.setThreadExecutionState(KEEP_AWAKE);
    if (confirmed !== KEEP_AWAKE) {
      native.setThreadExecutionState(NORMAL);
      throw new Error(
        `Windows did not confirm the keep-awake request (state 0x${confirmed.toString(16)}). Your PC will sleep normally.`
      );
    }
    this.held = true;
  }

  /** Restores normal sleep. Throws a readable error if Windows refuses. */
  release(): void {
    if (!this.native) return;
    const previous = this.native.setThreadExecutionState(NORMAL);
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

  /** Whether Windows reports that some program is keeping the system awake. */
  systemSleepBlocked(): boolean | null {
    const state = this.native?.systemExecutionState() ?? null;
    return state === null ? null : (state & ES_SYSTEM_REQUIRED) !== 0;
  }

  private requireNative(): NativeApi {
    if (!this.native) throw new Error(this.loadError ?? 'The Windows power API is not available.');
    return this.native;
  }
}
