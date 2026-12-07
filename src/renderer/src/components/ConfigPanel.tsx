import { useState, type ReactNode } from 'react';
import type { AppSnapshot } from '@shared/types';
import type { Busy, CompanionActions } from '@/hooks/useCompanion';
import { HistoryPanel } from './HistoryPanel';
import { SettingsPanel } from './SettingsPanel';
import { SitesPanel } from './SitesPanel';
import { TopicsPanel } from './TopicsPanel';
import { ClockIcon, CodeIcon, GlobeIcon, SlidersIcon } from './ui/icons';

type TabId = 'sites' | 'topics' | 'history' | 'settings';

const TABS: readonly { id: TabId; label: string; icon: ReactNode }[] = [
  { id: 'sites', label: 'Websites', icon: <GlobeIcon size={15} /> },
  { id: 'topics', label: 'Coding topics', icon: <CodeIcon size={15} /> },
  { id: 'history', label: 'History', icon: <ClockIcon size={15} /> },
  { id: 'settings', label: 'Settings', icon: <SlidersIcon size={15} /> }
];

interface ConfigPanelProps {
  data: AppSnapshot;
  busy: Busy;
  actions: CompanionActions;
}

/** The tabbed area: website list, coding topics, session history and settings. */
export function ConfigPanel({ data, busy, actions }: ConfigPanelProps) {
  const [tab, setTab] = useState<TabId>('sites');
  const { settings, history, env } = data;

  const counts: Partial<Record<TabId, number>> = {
    sites: settings.sites.filter((site) => site.enabled).length,
    topics: settings.topics.filter((topic) => topic.enabled).length,
    history: history.length
  };

  return (
    <section className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-line bg-surface">
      <div role="tablist" aria-label="Configuration" className="flex shrink-0 gap-1 border-b border-line px-3 pt-1.5">
        {TABS.map(({ id, label, icon }) => {
          const selected = tab === id;
          const count = counts[id];
          return (
            <button
              key={id}
              type="button"
              role="tab"
              id={`tab-${id}`}
              aria-selected={selected}
              aria-controls={`panel-${id}`}
              onClick={() => setTab(id)}
              className={
                '-mb-px flex items-center gap-2 border-b-2 px-3 pt-2 pb-2.5 text-[13px] font-medium transition-colors duration-150 ' +
                (selected ? 'border-accent text-ink' : 'border-transparent text-ink-2 hover:text-ink')
              }
            >
              {icon}
              {label}
              {count !== undefined && (
                <span className="rounded-full bg-raised px-1.5 py-px text-[11px] text-ink-2 tabular-nums">{count}</span>
              )}
            </button>
          );
        })}
      </div>

      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} className="min-h-0 flex-1">
        {tab === 'sites' && (
          <SitesPanel
            settings={settings}
            chromePath={env.chromePath}
            opening={busy.opening}
            onChange={(change) => void actions.updateSettings(change)}
            onOpen={() => void actions.openBrowsing({ sites: true, topics: false })}
          />
        )}
        {tab === 'topics' && (
          <TopicsPanel
            settings={settings}
            opening={busy.opening}
            onChange={(change) => void actions.updateSettings(change)}
            onOpen={() => void actions.openBrowsing({ sites: false, topics: true })}
          />
        )}
        {tab === 'history' && (
          <HistoryPanel
            history={history}
            onRemove={(id) => void actions.removeHistoryEntry(id)}
            onClear={() => void actions.clearHistory()}
          />
        )}
        {tab === 'settings' && (
          <SettingsPanel
            settings={settings}
            env={env}
            onChange={(change) => void actions.updateSettings(change)}
            onOpenDataFolder={() => void actions.openDataFolder()}
          />
        )}
      </div>
    </section>
  );
}
