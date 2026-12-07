import type { ReactNode } from 'react';
import { LIMITS } from '@shared/constants';
import type { EnvInfo, Settings } from '@shared/types';
import { PanelHeader } from './ItemList';
import { Button, NumberField, Toggle } from './ui/controls';
import { FolderIcon } from './ui/icons';

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="px-6 py-4">
      <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">{title}</h3>
      <div className="mt-1 divide-y divide-line">{children}</div>
    </section>
  );
}

function Field({ title, hint, control }: { title: string; hint: ReactNode; control: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-6 py-3">
      <div className="min-w-0">
        <div className="text-sm font-medium">{title}</div>
        <div className="mt-0.5 text-xs leading-relaxed text-ink-2">{hint}</div>
      </div>
      {control}
    </div>
  );
}

interface SettingsPanelProps {
  settings: Settings;
  env: EnvInfo;
  onChange(change: Partial<Settings>): void;
  onOpenDataFolder(): void;
}

export function SettingsPanel({ settings, env, onChange, onOpenDataFolder }: SettingsPanelProps) {
  return (
    <div className="flex h-full min-h-0 flex-col">
      <PanelHeader title="Settings" description="Changes are saved as you make them." />

      <div className="min-h-0 flex-1 divide-y divide-line overflow-y-auto border-t border-line">
        <Group title="Power">
          <Field
            title="Keep the display on too"
            hint="Off: only sleep is blocked, so the screen can still turn off and lock as usual. On: the screen stays lit for the whole session."
            control={
              <Toggle
                checked={settings.keepDisplayOn}
                onChange={(keepDisplayOn) => onChange({ keepDisplayOn })}
                label="Keep the display on too"
              />
            }
          />
          <Field
            title="Stop the session automatically"
            hint="Ends the session and lets Windows sleep again after this long. Use 0 for no limit."
            control={
              <NumberField
                label="Stop the session automatically after"
                unit="min"
                value={settings.maxSessionMin}
                min={LIMITS.maxSessionMin.min}
                max={LIMITS.maxSessionMin.max}
                onCommit={(maxSessionMin) => onChange({ maxSessionMin })}
              />
            }
          />
        </Group>

        <Group title="Browsing">
          <Field
            title="Browsing session length"
            hint="A reading timer starts when tabs are opened. You get a notification when it ends; your tabs are left alone."
            control={
              <NumberField
                label="Browsing session length"
                unit="min"
                value={settings.browsingDurationMin}
                min={LIMITS.browsingDurationMin.min}
                max={LIMITS.browsingDurationMin.max}
                onCommit={(browsingDurationMin) => onChange({ browsingDurationMin })}
              />
            }
          />
          <Field
            title="Open tabs in a new Chrome window"
            hint="Keeps a session's tabs together instead of adding them to the window you already have open."
            control={
              <Toggle
                checked={settings.openInNewWindow}
                onChange={(openInNewWindow) => onChange({ openInNewWindow })}
                label="Open tabs in a new Chrome window"
              />
            }
          />
        </Group>

        <Group title="Activity">
          <Field
            title="Count me as idle after"
            hint="How long the keyboard and mouse must be untouched before time is counted as idle."
            control={
              <NumberField
                label="Count me as idle after"
                unit="sec"
                value={settings.idleThresholdSec}
                min={LIMITS.idleThresholdSec.min}
                max={LIMITS.idleThresholdSec.max}
                onCommit={(idleThresholdSec) => onChange({ idleThresholdSec })}
              />
            }
          />
        </Group>

        <Group title="Your data">
          <Field
            title="Stored on this PC only"
            hint={
              <>
                Settings and history are two JSON files in{' '}
                <span className="break-all text-ink select-text">{env.dataDir}</span>. Nothing is sent anywhere.
              </>
            }
            control={
              <Button size="sm" onClick={onOpenDataFolder}>
                <FolderIcon size={14} />
                Open folder
              </Button>
            }
          />
        </Group>

        <section className="px-6 py-4">
          <h3 className="text-xs font-semibold tracking-wide text-ink-2 uppercase">What this app does and does not do</h3>
          <ul className="mt-2.5 list-disc space-y-1.5 pl-4 text-xs leading-relaxed text-ink-2">
            <li>It asks Windows not to sleep while a session runs, and withdraws that request when the session ends.</li>
            <li>It opens the addresses you chose as normal browser tabs. It never clicks, types, scrolls or submits anything.</li>
            <li>It reads how long your keyboard and mouse have been idle. It never sends input or moves the pointer.</li>
            <li>It does not touch, hide from or interfere with any other application, including attendance and monitoring tools.</li>
          </ul>
          <p className="mt-3 text-xs text-ink-2">Smart Work Companion {env.version}</p>
        </section>
      </div>
    </div>
  );
}
