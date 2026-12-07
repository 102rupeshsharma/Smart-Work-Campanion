import type { StatusSnapshot } from '@shared/types';
import { useNow } from '@/hooks/useNow';
import { formatClock, formatDay, formatTime } from '@/lib/format';
import { Button, Card, Toggle } from './ui/controls';
import { PlayIcon, StopIcon } from './ui/icons';

interface SessionCardProps {
  status: StatusSnapshot;
  busy: boolean;
  onStart(): void;
  onStop(): void;
  onKeepAwakeChange(enabled: boolean): void;
}

/** The headline: the running clock, the two session buttons and the keep-awake switch. */
export function SessionCard({ status, busy, onStart, onStop, onKeepAwakeChange }: SessionCardProps) {
  const { session, keepAwake } = status;
  const now = useNow(session.active);
  const elapsed = session.active && session.startedAt !== null ? Math.max(0, now - session.startedAt) : 0;

  return (
    <Card className="p-5">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] font-medium text-ink-2">Current session</h2>
        <span className="flex items-center gap-1.5 text-xs font-medium text-ink-2">
          <span className={`size-2 rounded-full ${session.active ? 'bg-good' : 'bg-line-strong'}`} />
          {session.active ? 'Running' : 'Not running'}
        </span>
      </div>

      {/* Tabular figures here on purpose: the value changes every second and must not jitter. */}
      <div
        className={`mt-2 text-[52px] leading-none font-semibold tracking-tight tabular-nums ${
          session.active ? 'text-ink' : 'text-ink-2/60'
        }`}
        role="timer"
        aria-label="Session duration"
      >
        {formatClock(elapsed)}
      </div>

      <p className="mt-2 text-[13px] text-ink-2">
        {session.active && session.startedAt !== null
          ? `Started ${formatDay(session.startedAt, now).toLowerCase()} at ${formatTime(session.startedAt)}`
          : 'Start a session to begin tracking.'}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-2.5">
        <Button variant="primary" disabled={session.active || busy} onClick={onStart}>
          <PlayIcon size={15} />
          Start session
        </Button>
        <Button variant="secondary" disabled={!session.active || busy} onClick={onStop}>
          <StopIcon size={15} className={session.active ? 'text-critical' : undefined} />
          Stop session
        </Button>
      </div>

      <div className="mt-4 flex items-center justify-between gap-4 border-t border-line pt-4">
        <div className="min-w-0">
          <div className="text-sm font-medium">Keep awake</div>
          <div className="text-xs text-ink-2">Stop Windows from sleeping during a session</div>
        </div>
        <Toggle checked={keepAwake.enabled} onChange={onKeepAwakeChange} label="Keep awake" />
      </div>
    </Card>
  );
}
