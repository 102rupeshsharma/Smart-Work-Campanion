import type { ReactNode } from 'react';
import { IconButton } from './ui/controls';
import { ChevronDownIcon, ChevronUpIcon, CloseIcon } from './ui/icons';

export interface ItemRow {
  id: string;
  enabled: boolean;
  primary: string;
  secondary?: string;
}

interface ItemListProps {
  rows: ItemRow[];
  /** Shown when the list is empty. */
  empty: ReactNode;
  onToggle(id: string, enabled: boolean): void;
  onMove(index: number, delta: -1 | 1): void;
  onRemove(id: string): void;
}

/** The checkable, reorderable list shared by the Websites and Coding topics panels. */
export function ItemList({ rows, empty, onToggle, onMove, onRemove }: ItemListProps) {
  if (rows.length === 0) {
    return <div className="px-6 py-10 text-center text-[13px] text-ink-2">{empty}</div>;
  }

  return (
    <ol className="divide-y divide-line">
      {rows.map((row, index) => (
        <li key={row.id} className="flex items-center gap-3 px-6 py-1.5 hover:bg-raised/60">
          <label className="flex min-w-0 flex-1 items-center gap-3 py-1.5">
            <input
              type="checkbox"
              checked={row.enabled}
              onChange={(event) => onToggle(row.id, event.target.checked)}
              className="size-4 shrink-0 accent-accent-solid"
            />
            <span className={`flex min-w-0 items-baseline gap-2.5 ${row.enabled ? '' : 'opacity-55'}`}>
              <span className="max-w-[65%] shrink-0 truncate text-sm font-medium">{row.primary}</span>
              {row.secondary && <span className="truncate text-xs text-ink-2">{row.secondary}</span>}
            </span>
          </label>
          <div className="flex shrink-0 items-center gap-0.5">
            <IconButton label={`Move ${row.primary} up`} disabled={index === 0} onClick={() => onMove(index, -1)}>
              <ChevronUpIcon />
            </IconButton>
            <IconButton
              label={`Move ${row.primary} down`}
              disabled={index === rows.length - 1}
              onClick={() => onMove(index, 1)}
            >
              <ChevronDownIcon />
            </IconButton>
            <IconButton label={`Remove ${row.primary}`} onClick={() => onRemove(row.id)}>
              <CloseIcon />
            </IconButton>
          </div>
        </li>
      ))}
    </ol>
  );
}

interface PanelHeaderProps {
  title: string;
  description: ReactNode;
  action?: ReactNode;
}

export function PanelHeader({ title, description, action }: PanelHeaderProps) {
  return (
    <div className="flex shrink-0 items-start justify-between gap-4 px-6 pt-5 pb-4">
      <div className="min-w-0">
        <h2 className="text-base font-semibold">{title}</h2>
        <p className="mt-0.5 text-[13px] text-ink-2">{description}</p>
      </div>
      {action}
    </div>
  );
}

interface SelectionBarProps {
  selected: number;
  total: number;
  noun: string;
  onSelectAll(enabled: boolean): void;
  children?: ReactNode;
}

/** The strip above a list: how many are selected, select all/none, and one option. */
export function SelectionBar({ selected, total, noun, onSelectAll, children }: SelectionBarProps) {
  return (
    <div className="flex shrink-0 items-center justify-between gap-4 border-y border-line bg-raised/50 px-6 py-2">
      <div className="flex items-center gap-3 text-xs text-ink-2">
        <span className="tabular-nums">
          {selected} of {total} {noun} selected
        </span>
        <button
          type="button"
          className="rounded font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:no-underline"
          disabled={total === 0 || selected === total}
          onClick={() => onSelectAll(true)}
        >
          Select all
        </button>
        <button
          type="button"
          className="rounded font-medium text-accent hover:underline disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:no-underline"
          disabled={selected === 0}
          onClick={() => onSelectAll(false)}
        >
          Clear
        </button>
      </div>
      {children}
    </div>
  );
}
