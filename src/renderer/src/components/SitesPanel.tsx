import { useState, type FormEvent } from 'react';
import { LIMITS } from '@shared/constants';
import type { Settings, SiteItem } from '@shared/types';
import { cleanText, displayUrl, labelFromUrl, makeId, normalizeUrl } from '@shared/urls';
import { moveItem } from '@/lib/list';
import { ItemList, PanelHeader, SelectionBar } from './ItemList';
import { Button, INPUT_CLASS, Toggle } from './ui/controls';
import { ExternalIcon, PlusIcon, WarningIcon } from './ui/icons';

interface SitesPanelProps {
  settings: Settings;
  chromePath: string | null;
  opening: boolean;
  onChange(change: Partial<Settings>): void;
  onOpen(): void;
}

export function SitesPanel({ settings, chromePath, opening, onChange, onOpen }: SitesPanelProps) {
  const { sites } = settings;
  const [label, setLabel] = useState('');
  const [url, setUrl] = useState('');
  const [error, setError] = useState<string | null>(null);

  const selected = sites.filter((site) => site.enabled).length;
  const save = (next: SiteItem[]): void => onChange({ sites: next });

  const add = (event: FormEvent): void => {
    event.preventDefault();
    const normalized = normalizeUrl(url);
    if (!normalized) {
      setError('Enter a web address such as https://example.com');
      return;
    }
    if (sites.some((site) => site.url === normalized)) {
      setError('That website is already in your list.');
      return;
    }
    if (sites.length >= LIMITS.maxSites) {
      setError(`You can keep up to ${LIMITS.maxSites} websites. Remove one to add another.`);
      return;
    }
    const name = cleanText(label, LIMITS.maxLabelLength) || labelFromUrl(normalized);
    save([...sites, { id: makeId('site'), label: name, url: normalized, enabled: true }]);
    setLabel('');
    setUrl('');
    setError(null);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader
        title="Websites"
        description="Each selected site opens in its own Chrome tab, in this order."
        action={
          <Button variant="primary" size="sm" disabled={selected === 0 || opening} onClick={onOpen}>
            <ExternalIcon size={14} />
            {opening ? 'Opening…' : `Open ${selected} in Chrome`}
          </Button>
        }
      />

      {!chromePath && (
        <div className="mx-6 mb-3 flex items-start gap-2 rounded-lg border border-line bg-raised px-3 py-2 text-xs">
          <WarningIcon className="mt-px shrink-0 text-warning" />
          <span>Google Chrome was not found on this PC. Links will open in your default browser instead.</span>
        </div>
      )}

      <SelectionBar
        selected={selected}
        total={sites.length}
        noun={sites.length === 1 ? 'website' : 'websites'}
        onSelectAll={(enabled) => save(sites.map((site) => ({ ...site, enabled })))}
      >
        <label className="flex items-center gap-2.5 text-xs text-ink-2">
          Open when a session starts
          <Toggle
            checked={settings.openSitesOnStart}
            onChange={(openSitesOnStart) => onChange({ openSitesOnStart })}
            label="Open websites when a session starts"
          />
        </label>
      </SelectionBar>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <ItemList
          rows={sites.map((site) => ({
            id: site.id,
            enabled: site.enabled,
            primary: site.label,
            secondary: displayUrl(site.url)
          }))}
          empty="No websites yet. Add one below."
          onToggle={(id, enabled) => save(sites.map((site) => (site.id === id ? { ...site, enabled } : site)))}
          onMove={(index, delta) => save(moveItem(sites, index, delta))}
          onRemove={(id) => save(sites.filter((site) => site.id !== id))}
        />
      </div>

      <form onSubmit={add} noValidate className="shrink-0 border-t border-line px-6 py-4">
        <div className="flex items-center gap-2">
          <input
            className={`${INPUT_CLASS} w-40`}
            placeholder="Name (optional)"
            aria-label="Website name (optional)"
            value={label}
            maxLength={LIMITS.maxLabelLength}
            onChange={(event) => setLabel(event.target.value)}
          />
          <input
            className={`${INPUT_CLASS} flex-1`}
            placeholder="https://example.com"
            aria-label="Website address"
            aria-invalid={error !== null}
            aria-describedby={error ? 'site-error' : undefined}
            value={url}
            maxLength={LIMITS.maxUrlLength}
            onChange={(event) => {
              setUrl(event.target.value);
              setError(null);
            }}
          />
          <Button type="submit" size="field" disabled={url.trim() === ''}>
            <PlusIcon size={15} />
            Add
          </Button>
        </div>
        {error && (
          <p id="site-error" role="alert" className="mt-2 flex items-center gap-1.5 text-xs">
            <WarningIcon size={14} className="shrink-0 text-critical" />
            {error}
          </p>
        )}
      </form>
    </div>
  );
}
