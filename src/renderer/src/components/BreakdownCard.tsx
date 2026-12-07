import type { SessionStatus } from '@shared/types';
import { formatDuration, percent } from '@/lib/format';
import { ACTIVITY_PARTS, ActivityBar } from './ActivityBar';
import { Card } from './ui/controls';

interface BreakdownCardProps {
  session: SessionStatus;
}

/**
 * Puts the two things people confuse side by side: how long this app kept the PC
 * awake (left), and how long the user was really at the keyboard or mouse (right).
 */
export function BreakdownCard({ session }: BreakdownCardProps) {
  const awakeShare = percent(session.awakeMs, session.durationMs);
  const stopped = !session.active;

  return (
    <Card className="shrink-0 px-5 py-4">
      <h2 className="text-[13px] font-medium text-ink-2">Awake time vs. real activity</h2>

      <div className="mt-3 grid grid-cols-2 gap-x-8">
        <div className="min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <span className="truncate text-[13px]">Kept awake by this app</span>
            <span className="text-[13px] font-medium tabular-nums">
              {stopped ? '–' : formatDuration(session.awakeMs)}
            </span>
          </div>
          {/* The track is a lighter step of the fill's hue while there is something to
              measure, and neutral when stopped so an empty meter never looks filled. */}
          <div
            className={`mt-2 h-2 w-full overflow-hidden rounded-full ${stopped ? 'bg-raised' : 'bg-awake-track'}`}
            role="meter"
            aria-label="Share of the session this app kept Windows awake"
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={awakeShare}
            title={stopped ? 'No session running' : `Kept awake for ${awakeShare}% of this session`}
          >
            <div className="h-full rounded-full bg-awake" style={{ width: `${awakeShare}%` }} />
          </div>
          <p className="mt-2 text-xs text-ink-2">Only blocks sleep. It never creates input.</p>
        </div>

        <div className="min-w-0">
          <div className="truncate text-[13px]">Your real keyboard and mouse activity</div>
          <div className="mt-2">
            <ActivityBar parts={session} />
          </div>
          <ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
            {ACTIVITY_PARTS.filter((part) => part.key !== 'asleepMs' || session.asleepMs > 0).map((part) => (
              <li key={part.key} className="flex items-center gap-1.5 text-xs">
                <span className={`size-2 rounded-full ${part.fill}`} />
                <span className="text-ink-2">{part.name}</span>
                <span className="font-medium tabular-nums">{stopped ? '–' : formatDuration(session[part.key])}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Card>
  );
}
