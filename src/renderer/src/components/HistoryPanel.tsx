import { useState } from 'react';
import type { EndReason, HistoryEntry } from '@shared/types';
import { formatDay, formatDuration, formatTime, plural } from '@/lib/format';
import { ActivityBar } from './ActivityBar';
import { PanelHeader } from './ItemList';
import { Button, IconButton } from './ui/controls';
import { CloseIcon, TrashIcon } from './ui/icons';

const END_NOTES: Record<EndReason, string | null> = {
  manual: null,
  'time-limit': 'Ended by time limit',
  'app-quit': 'Ended when the app closed'
};

/** One column template for the header and every row, so the numbers line up. */
const COLUMNS = 'grid grid-cols-[minmax(0,1.5fr)_76px_minmax(0,1.25fr)_84px_44px_28px] items-center gap-x-4';

interface HistoryPanelProps {
  history: HistoryEntry[];
  onRemove(id: string): void;
  onClear(): void;
}

export function HistoryPanel({ history, onRemove, onClear }: HistoryPanelProps) {
  const [confirming, setConfirming] = useState(false);

  const totalMs = history.reduce((sum, entry) => sum + entry.durationMs, 0);
  const activeMs = history.reduce((sum, entry) => sum + entry.activeMs, 0);
  const summary =
    history.length === 0
      ? 'Finished sessions are listed here.'
      : `${plural(history.length, 'session')} · ${formatDuration(totalMs)} in total · ${formatDuration(activeMs)} active`;

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader
        title="Session history"
        description={summary}
        action={
          history.length === 0 ? undefined : confirming ? (
            <div className="flex shrink-0 items-center gap-2">
              <span className="text-xs text-ink-2">Delete all history?</span>
              <Button
                size="sm"
                onClick={() => {
                  setConfirming(false);
                  onClear();
                }}
              >
                Delete
              </Button>
              <Button size="sm" variant="ghost" onClick={() => setConfirming(false)}>
                Cancel
              </Button>
            </div>
          ) : (
            <Button size="sm" onClick={() => setConfirming(true)}>
              <TrashIcon size={14} />
              Clear history
            </Button>
          )
        }
      />

      {history.length === 0 ? (
        <div className="flex flex-1 items-center justify-center border-t border-line px-6 text-center text-[13px] text-ink-2">
          No sessions yet. Start a session and it will appear here when it ends.
        </div>
      ) : (
        // The header lives inside the scroller (and sticks) so a scrollbar can never
        // push the rows out of line with their column titles.
        <div
          role="table"
          aria-label="Session history"
          className="min-h-0 flex-1 overflow-y-auto border-t border-line"
        >
          <div
            role="row"
            className={`${COLUMNS} sticky top-0 z-10 border-b border-line bg-raised px-6 py-2 text-xs text-ink-2`}
          >
            <span role="columnheader">When</span>
            <span role="columnheader" className="text-right">
              Duration
            </span>
            <span role="columnheader">Real activity</span>
            <span role="columnheader" className="text-right">
              Kept awake
            </span>
            <span role="columnheader" className="text-right">
              Tabs
            </span>
            <span />
          </div>

          <div role="rowgroup" className="divide-y divide-line">
            {history.map((entry) => {
              const asleepMs = Math.max(0, entry.durationMs - entry.activeMs - entry.idleMs);
              const note = END_NOTES[entry.endReason];
              const tabs = entry.sitesOpened + entry.topicsOpened;
              return (
                <div key={entry.id} role="row" className={`${COLUMNS} px-6 py-2.5 hover:bg-raised/60`}>
                  <div role="cell" className="min-w-0">
                    <div className="truncate text-[13px] font-medium">
                      {formatDay(entry.startedAt)}, {formatTime(entry.startedAt)} – {formatTime(entry.endedAt)}
                    </div>
                    {note && <div className="truncate text-xs text-ink-2">{note}</div>}
                  </div>
                  <div role="cell" className="text-right text-[13px] font-medium tabular-nums">
                    {formatDuration(entry.durationMs)}
                  </div>
                  <div role="cell" className="min-w-0">
                    <ActivityBar
                      size="dense"
                      parts={{
                        activeMs: entry.activeMs,
                        idleMs: entry.idleMs,
                        // Sub-second leftovers are rounding, not sleep.
                        asleepMs: asleepMs >= 1000 ? asleepMs : 0
                      }}
                    />
                    <div className="mt-1.5 truncate text-xs text-ink-2 tabular-nums">
                      {formatDuration(entry.activeMs)} active · {formatDuration(entry.idleMs)} idle
                    </div>
                  </div>
                  <div role="cell" className="text-right text-[13px] tabular-nums">
                    {entry.awakeMs > 0 ? formatDuration(entry.awakeMs) : '–'}
                  </div>
                  <div
                    role="cell"
                    className="text-right text-[13px] tabular-nums"
                    title={`${plural(entry.sitesOpened, 'website')}, ${plural(entry.topicsOpened, 'topic search', 'topic searches')}`}
                  >
                    {tabs}
                  </div>
                  <div role="cell">
                    <IconButton label="Remove this session from history" onClick={() => onRemove(entry.id)}>
                      <CloseIcon />
                    </IconButton>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
