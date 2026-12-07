import type { ReactNode } from 'react';
import { BreakdownCard } from './components/BreakdownCard';
import { ConfigPanel } from './components/ConfigPanel';
import { SessionCard } from './components/SessionCard';
import { StatusCard } from './components/StatusCard';
import { Toasts } from './components/Toasts';
import { ErrorIcon, LogoMark } from './components/ui/icons';
import { useCompanion } from './hooks/useCompanion';
import { useToasts } from './hooks/useToasts';

function CenteredMessage({ children }: { children: ReactNode }) {
  return <div className="flex h-full items-center justify-center p-10 text-center text-ink-2">{children}</div>;
}

/**
 * Layout: live session controls and system status on the left; on the right, the
 * awake-vs-activity comparison above the tabbed configuration area.
 */
export default function App() {
  const { toasts, notify, dismiss } = useToasts();
  const { data, fatal, busy, actions } = useCompanion(notify);

  if (fatal) {
    return (
      <CenteredMessage>
        <div className="max-w-sm">
          <ErrorIcon size={28} className="mx-auto text-critical" />
          <h1 className="mt-3 text-base font-semibold text-ink">Smart Work Companion could not start</h1>
          <p className="mt-1.5 text-[13px] select-text">{fatal}</p>
        </div>
      </CenteredMessage>
    );
  }

  if (!data) return <CenteredMessage>Loading…</CenteredMessage>;

  const { status } = data;
  const headline = !status.session.active
    ? 'No session running'
    : status.keepAwake.active
      ? 'Session running · PC kept awake'
      : 'Session running';

  return (
    <div className="flex h-full flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-surface px-5">
        <div className="flex items-center gap-2.5">
          <LogoMark />
          <h1 className="text-[15px] font-semibold tracking-tight">Smart Work Companion</h1>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-line px-3 py-1 text-xs font-medium">
          <span className={`size-2 rounded-full ${status.session.active ? 'bg-good' : 'bg-line-strong'}`} />
          {headline}
        </div>
      </header>

      <main className="grid min-h-0 flex-1 grid-cols-[372px_minmax(0,1fr)] gap-4 p-4">
        <aside className="flex min-h-0 flex-col gap-4 overflow-y-auto">
          <SessionCard
            status={status}
            busy={busy.session}
            onStart={() => void actions.startSession()}
            onStop={() => void actions.stopSession()}
            onKeepAwakeChange={(keepAwake) => void actions.updateSettings({ keepAwake })}
          />
          <StatusCard status={status} onStopBrowsing={() => void actions.stopBrowsing()} />
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col gap-4">
          <BreakdownCard session={status.session} />
          <ConfigPanel data={data} busy={busy} actions={actions} />
        </div>
      </main>

      <Toasts toasts={toasts} onDismiss={dismiss} />
    </div>
  );
}
