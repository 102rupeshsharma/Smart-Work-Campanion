import type { ReactNode } from 'react';
import type { ActivityStatus, BrowsingStatus, KeepAwakeStatus, StatusSnapshot } from '@shared/types';
import { useNow } from '@/hooks/useNow';
import { formatCountdown, formatDuration, formatTime, plural } from '@/lib/format';
import { Card } from './ui/controls';
import { GlobeIcon, PointerIcon, PowerIcon } from './ui/icons';

interface RowProps {
  icon: ReactNode;
  label: string;
  value: string;
  detail: string;
  /** A colour swatch beside the value. The value text itself always stays in ink. */
  dot?: string;
  action?: ReactNode;
}

function Row({ icon, label, value, detail, dot, action }: RowProps) {
  return (
    <li className="flex items-center gap-3 py-2">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-raised text-ink-2">{icon}</span>
      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-xs text-ink-2">{label}</span>
          <span className="flex min-w-0 items-center gap-1.5 text-[13px] font-medium">
            {dot && <span className={`size-2 shrink-0 rounded-full ${dot}`} />}
            <span className="truncate tabular-nums">{value}</span>
          </span>
        </div>
        <div className="mt-0.5 flex items-center justify-between gap-2">
          <span className="truncate text-xs text-ink-2">{detail}</span>
          {action}
        </div>
      </div>
    </li>
  );
}

function powerRow(keepAwake: KeepAwakeStatus, sessionActive: boolean): Pick<RowProps, 'value' | 'detail' | 'dot'> {
  if (keepAwake.active) {
    return {
      value: 'Kept awake',
      dot: 'bg-awake',
      detail:
        keepAwake.mode === 'display' ? 'PC and display stay on' : 'PC stays awake; display can still turn off'
    };
  }
  if (!keepAwake.enabled) {
    return { value: 'Normal sleep', dot: 'bg-line-strong', detail: 'Keep awake is switched off' };
  }
  return {
    value: 'Normal sleep',
    dot: 'bg-line-strong',
    detail: sessionActive ? 'Keep awake is not being held' : 'Keep awake starts with a session'
  };
}

function activityRow(activity: ActivityStatus): Pick<RowProps, 'value' | 'detail' | 'dot'> {
  const idleFor = formatDuration(activity.idleSeconds * 1000);
  const lastInput =
    activity.idleSeconds < 2 ? 'Keyboard or mouse used just now' : `Last keyboard or mouse input ${idleFor} ago`;
  switch (activity.state) {
    case 'active':
      return { value: 'Active', dot: 'bg-series-active', detail: lastInput };
    case 'idle':
      return { value: `Idle for ${idleFor}`, dot: 'bg-series-idle', detail: lastInput };
    case 'locked':
      return { value: 'Screen locked', dot: 'bg-series-idle', detail: `Counts as idle. ${lastInput}` };
    default:
      return { value: 'Unknown', dot: 'bg-line-strong', detail: 'Windows did not report input activity' };
  }
}

function browsingRow(browsing: BrowsingStatus, now: number): Pick<RowProps, 'value' | 'detail' | 'dot'> {
  const opened =
    browsing.startedAt !== null
      ? `${plural(browsing.openedCount, 'tab')} opened at ${formatTime(browsing.startedAt)}`
      : '';
  switch (browsing.state) {
    case 'running': {
      const remaining = browsing.endsAt !== null ? Math.max(0, browsing.endsAt - now) : browsing.remainingMs;
      return { value: `${formatCountdown(remaining)} left`, dot: 'bg-good', detail: opened };
    }
    case 'completed':
      return { value: 'Completed', dot: 'bg-line-strong', detail: opened };
    case 'stopped':
      return { value: 'Stopped', dot: 'bg-line-strong', detail: opened };
    default:
      return { value: 'Not started', dot: 'bg-line-strong', detail: 'Open websites or topics to begin' };
  }
}

interface StatusCardProps {
  status: StatusSnapshot;
  onStopBrowsing(): void;
}

/** What the system is doing right now: power, real input activity, and the reading timer. */
export function StatusCard({ status, onStopBrowsing }: StatusCardProps) {
  const browsingRunning = status.browsing.state === 'running';
  const now = useNow(browsingRunning);

  return (
    <Card className="px-5 pt-4 pb-2">
      <h2 className="text-[13px] font-medium text-ink-2">System status</h2>
      <ul className="mt-1 divide-y divide-line">
        <Row
          icon={<PowerIcon />}
          label="Windows power"
          {...powerRow(status.keepAwake, status.session.active)}
        />
        <Row icon={<PointerIcon />} label="Your activity" {...activityRow(status.activity)} />
        <Row
          icon={<GlobeIcon />}
          label="Browsing session"
          {...browsingRow(status.browsing, now)}
          action={
            browsingRunning ? (
              <button
                type="button"
                onClick={onStopBrowsing}
                className="shrink-0 rounded text-xs font-medium text-accent hover:underline"
              >
                End timer
              </button>
            ) : undefined
          }
        />
      </ul>
    </Card>
  );
}
