import { Menu, Tray } from 'electron';
import { APP_NAME } from '@shared/constants';
import type { KeepAwakeState } from '@shared/types';
import { createTrayImages, type TrayImages } from './trayIcon';

export interface TrayActions {
  open(): void;
  start(): void;
  stop(): void;
  exit(): void;
}

const MINUTE = 60_000;

function elapsedLabel(ms: number): string {
  const minutes = Math.floor(ms / MINUTE);
  const hours = Math.floor(minutes / 60);
  return hours > 0 ? `${hours}h ${String(minutes % 60).padStart(2, '0')}m` : `${minutes}m`;
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });

/**
 * The system tray icon: green while a session runs, grey while stopped, with the
 * session length in its tooltip and the four commands on right-click.
 */
export class TrayController {
  private readonly tray: Tray;
  private readonly images: TrayImages;
  private state: KeepAwakeState | null = null;
  /** Refreshes the tooltip's elapsed time once a minute while a session runs. */
  private ticker: NodeJS.Timeout | null = null;

  constructor(private readonly actions: TrayActions) {
    this.images = createTrayImages();
    this.tray = new Tray(this.images.stopped);
    this.tray.setToolTip(APP_NAME);
    this.tray.on('click', () => actions.open());
    this.tray.on('double-click', () => actions.open());
  }

  update(state: KeepAwakeState): void {
    this.state = state;
    this.tray.setImage(state.active ? this.images.active : this.images.stopped);
    this.refreshTooltip();
    this.tray.setContextMenu(this.buildMenu(state));

    if (state.active && !this.ticker) {
      this.ticker = setInterval(() => this.refreshTooltip(), MINUTE);
    } else if (!state.active && this.ticker) {
      clearInterval(this.ticker);
      this.ticker = null;
    }
  }

  /**
   * Shows a Windows notification from the tray icon. Unlike toast notifications,
   * these work without a Start menu shortcut, so they also appear when the app is
   * run from source or from the unpacked build.
   */
  notify(title: string, content: string, kind: 'info' | 'error' = 'info'): void {
    try {
      this.tray.displayBalloon({
        title,
        content,
        icon: kind === 'info' ? this.images.notification : undefined,
        iconType: kind === 'info' ? 'custom' : 'error',
        largeIcon: true,
        respectQuietTime: true
      });
    } catch (error) {
      console.error('A notification could not be shown:', error);
    }
  }

  destroy(): void {
    if (this.ticker) clearInterval(this.ticker);
    this.ticker = null;
    if (!this.tray.isDestroyed()) this.tray.destroy();
  }

  private refreshTooltip(): void {
    const state = this.state;
    if (!state || this.tray.isDestroyed()) return;
    const status =
      state.active && state.startedAt !== null
        ? `Active for ${elapsedLabel(Date.now() - state.startedAt)} (since ${timeFormat.format(state.startedAt)})`
        : 'Stopped';
    // Windows cuts tray tooltips off at 127 characters.
    this.tray.setToolTip(`${APP_NAME}\n${status}`.slice(0, 127));
  }

  private buildMenu(state: KeepAwakeState): Menu {
    const status =
      state.active && state.startedAt !== null
        ? `Active since ${timeFormat.format(state.startedAt)}`
        : state.available
          ? 'Stopped'
          : 'Unavailable: see the window for details';
    return Menu.buildFromTemplate([
      { label: status, enabled: false },
      { type: 'separator' },
      { label: `Open ${APP_NAME}`, click: () => this.actions.open() },
      { label: 'Start Keep Awake', enabled: !state.active && state.available, click: () => this.actions.start() },
      { label: 'Stop Keep Awake', enabled: state.active, click: () => this.actions.stop() },
      { type: 'separator' },
      { label: 'Exit', click: () => this.actions.exit() }
    ]);
  }
}
