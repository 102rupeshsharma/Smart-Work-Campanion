import { useEffect, useState, type ReactNode } from 'react';
import type { KeepAwakeState } from '@shared/types';
import { CheckIcon, ErrorIcon, LogoMark, MoonIcon, PlayIcon, StopIcon, SunIcon, TrayIcon } from './components/icons';
import { useKeepAwake } from './hooks/useKeepAwake';
import { formatClock, formatStart } from './lib/format';

/** The current time, ticking once a second while `running`. */
function useNow(running: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    setNow(Date.now());
    if (!running) return;
    const timer = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [running]);
  return now;
}

function Centered({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center justify-center p-8 text-center text-ink-2">{children}</div>;
}

const BIG_BUTTON =
  'flex h-16 items-center justify-center gap-2.5 rounded-xl text-lg font-bold tracking-wide text-white ' +
  'shadow-sm transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-35 disabled:shadow-none';

/** What Windows' sleep is doing, in words, with the detail behind it. */
function sleepStatus(state: KeepAwakeState): { title: string; detail: string; blocked: boolean } {
  if (state.active) {
    return {
      title: 'Sleep blocked by this app',
      detail:
        'ES_CONTINUOUS | ES_SYSTEM_REQUIRED is set, so Windows will not sleep on its own. ' +
        'No input is simulated, and the display can still turn off and lock.',
      blocked: true
    };
  }
  if (state.systemSleepBlocked) {
    return {
      title: 'Normal power settings',
      detail: 'This app is not holding anything. Another program is currently keeping Windows awake.',
      blocked: false
    };
  }
  return {
    title: 'Normal power settings',
    detail: 'Windows sleeps according to your power settings.',
    blocked: false
  };
}

export default function App() {
  const { state, fatal, busy, start, stop, hideToTray } = useKeepAwake();
  const active = state?.active ?? false;
  const now = useNow(active);

  if (fatal) {
    return (
      <Centered>
        <div className="max-w-xs">
          <ErrorIcon size={28} className="mx-auto text-error" />
          <h1 className="mt-3 text-base font-semibold text-ink">Smart Work Companion could not start</h1>
          <p className="mt-1.5 text-[13px] select-text">{fatal}</p>
        </div>
      </Centered>
    );
  }
  if (!state) return <Centered>Loading…</Centered>;

  const elapsed = active && state.startedAt !== null ? now - state.startedAt : 0;
  const sleep = sleepStatus(state);
  const confirmed = active && state.systemSleepBlocked === true;

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-4">
        <div className="flex items-center gap-2.5">
          <LogoMark />
          <h1 className="text-[15px] font-semibold tracking-tight">Smart Work Companion</h1>
        </div>
        <button
          type="button"
          onClick={hideToTray}
          title="Minimize to the system tray"
          className="flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[13px] font-medium text-ink-2 transition-colors hover:bg-raised hover:text-ink"
        >
          <TrayIcon size={16} />
          To tray
        </button>
      </header>

      <main className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pt-4 pb-3">
        <section className="rounded-2xl border border-line bg-surface px-5 pt-4 pb-4 text-center">
          <div className="flex justify-center">
            <span
              role="status"
              className={`inline-flex items-center gap-2 rounded-full px-3 py-1 text-[13px] font-semibold ${
                active ? 'bg-good-soft text-ink' : 'bg-raised text-ink-2'
              }`}
            >
              <span className={`size-2.5 rounded-full ${active ? 'bg-good' : 'bg-idle'}`} />
              {active ? 'Active' : 'Stopped'}
            </span>
          </div>
          {/* Tabular figures: the value changes every second and must not jitter. */}
          <div
            role="timer"
            aria-label="Session duration"
            className={`mt-3 text-[54px] leading-none font-semibold tracking-tight tabular-nums ${
              active ? 'text-ink' : 'text-ink-2/50'
            }`}
          >
            {formatClock(elapsed)}
          </div>
          <p className="mt-2.5 text-[13px] text-ink-2">
            {active && state.startedAt !== null
              ? `Started ${formatStart(state.startedAt, now)}`
              : state.available
                ? 'Press START to keep Windows awake.'
                : 'Keep awake is not available on this PC.'}
          </p>
        </section>

        <div className="grid grid-cols-2 gap-3">
          <button
            type="button"
            className={`${BIG_BUTTON} bg-start enabled:hover:bg-start-hover`}
            disabled={active || busy || !state.available}
            onClick={start}
          >
            <PlayIcon size={20} />
            START
          </button>
          <button
            type="button"
            className={`${BIG_BUTTON} bg-stop enabled:hover:bg-stop-hover`}
            disabled={!active || busy}
            onClick={stop}
          >
            <StopIcon size={20} />
            STOP
          </button>
        </div>

        {state.error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-xl border border-error-line bg-error-soft px-3.5 py-2.5 text-[12.5px] leading-snug">
            <ErrorIcon size={18} className="mt-px shrink-0 text-error" />
            <p className="min-w-0 select-text">{state.error}</p>
          </div>
        )}

        <section className="rounded-2xl border border-line bg-surface px-4 py-3.5">
          <h2 className="text-xs font-medium text-ink-2">Windows awake status</h2>
          <div className="mt-2 flex items-start gap-3">
            <span
              className={`flex size-9 shrink-0 items-center justify-center rounded-lg ${
                sleep.blocked ? 'bg-good-soft text-good' : 'bg-raised text-ink-2'
              }`}
            >
              {sleep.blocked ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </span>
            <div className="min-w-0">
              <div className="text-sm font-semibold">{sleep.title}</div>
              <p className="mt-0.5 text-xs leading-relaxed text-ink-2">{sleep.detail}</p>
              {confirmed && (
                <p className="mt-1.5 flex items-center gap-1.5 text-xs text-ink-2">
                  <CheckIcon size={14} className="text-good" />
                  Windows reports that system sleep is blocked.
                </p>
              )}
            </div>
          </div>
        </section>
      </main>

      <footer className="shrink-0 border-t border-line px-4 py-2.5 text-[11.5px] leading-relaxed text-ink-2">
        Closing the window keeps the app running in the tray. To quit, right-click the tray icon and choose Exit.
        <span className="ml-1 tabular-nums">v{state.version}</span>
      </footer>
    </div>
  );
}
