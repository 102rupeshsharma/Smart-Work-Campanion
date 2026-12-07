import { formatDuration, percent } from '@/lib/format';

export interface ActivityParts {
  activeMs: number;
  idleMs: number;
  asleepMs: number;
}

interface Part {
  key: keyof ActivityParts;
  name: string;
  /** Background utility for the mark. The colour belongs to the part, not its rank. */
  fill: string;
}

/** Fixed order and fixed colours, so a part looks the same everywhere it appears. */
export const ACTIVITY_PARTS: readonly Part[] = [
  { key: 'activeMs', name: 'Active', fill: 'bg-series-active' },
  { key: 'idleMs', name: 'Idle', fill: 'bg-series-idle' },
  { key: 'asleepMs', name: 'PC asleep', fill: 'bg-series-asleep' }
];

interface ActivityBarProps {
  parts: ActivityParts;
  /** `thin` is the 8px dashboard bar; `dense` is the 4px bar used in table rows. */
  size?: 'thin' | 'dense';
}

/**
 * One session split into active / idle / asleep time. Parts are separated by a gap
 * rather than an outline, a part at zero draws nothing, and every part can be read
 * by hovering it. The same values are always printed as text next to the bar, so
 * colour is never the only way to tell the parts apart.
 */
export function ActivityBar({ parts, size = 'thin' }: ActivityBarProps) {
  const total = parts.activeMs + parts.idleMs + parts.asleepMs;
  const height = size === 'thin' ? 'h-2' : 'h-1';
  const shown = ACTIVITY_PARTS.filter((part) => parts[part.key] > 0);
  const summary =
    total > 0
      ? shown.map((part) => `${part.name} ${formatDuration(parts[part.key])}`).join(', ')
      : 'No time recorded yet';

  return (
    <div role="img" aria-label={`Activity breakdown: ${summary}`} className="flex w-full items-center gap-0.5">
      {total <= 0 ? (
        <div className={`${height} w-full rounded-full bg-raised`} />
      ) : (
        shown.map((part) => (
          // The padded wrapper is the hover target, so an 8px (or 4px) mark is easy to hit.
          <div
            key={part.key}
            className="-my-2 min-w-1.5 py-2"
            style={{ flexGrow: parts[part.key], flexBasis: 0 }}
            title={`${part.name}: ${formatDuration(parts[part.key])} (${percent(parts[part.key], total)}%)`}
          >
            <div className={`${height} rounded-full ${part.fill}`} />
          </div>
        ))
      )}
    </div>
  );
}
