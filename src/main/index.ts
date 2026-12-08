import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, Menu, nativeTheme, powerMonitor, screen } from 'electron';
import { APP_NAME, IPC } from '@shared/constants';
import type { KeepAwakeState } from '@shared/types';
import { registerIpc } from './ipc';
import { PowerRequest } from './power';
import { KeepAwakeSession } from './session';
import { TrayController } from './tray';

const APP_ID = 'com.smartworkcompanion.app';
const DEV_SERVER_URL = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL'];

let window: BrowserWindow | null = null;
let session: KeepAwakeSession | null = null;
let tray: TrayController | null = null;
/** Set once the user chose Exit (or Windows is shutting down): closing really closes. */
let quitting = false;
/** The "still running in the tray" hint is shown once per run. */
let trayHintShown = false;

function messageOf(error: unknown): string {
  return error instanceof Error && error.message ? error.message : String(error);
}

function durationLabel(ms: number): string {
  const minutes = Math.max(0, Math.round(ms / 60_000));
  const hours = Math.floor(minutes / 60);
  if (hours === 0) return minutes === 1 ? '1 minute' : `${minutes} minutes`;
  return `${hours}h ${String(minutes % 60).padStart(2, '0')}m`;
}

/* ----------------------------------------------------------------- Window */

function showWindow(): void {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.show();
  window.focus();
}

/** Hides the window. The app keeps running in the tray until the user chooses Exit. */
function hideToTray(showHint: boolean): void {
  if (!window?.isVisible()) return;
  window.hide();
  if (showHint && !trayHintShown) {
    trayHintShown = true;
    tray?.notify(
      `${APP_NAME} is still running`,
      'It is in the system tray. Right-click the tray icon to start, stop or exit.'
    );
  }
}

function createWindow(): BrowserWindow {
  const devIcon = join(app.getAppPath(), 'build', 'icon.png');
  const workArea = screen.getPrimaryDisplay().workAreaSize;
  const created = new BrowserWindow({
    width: Math.min(420, workArea.width),
    height: Math.min(480, workArea.height),
    useContentSize: true,
    resizable: false,
    maximizable: false,
    fullscreenable: false,
    show: false,
    title: APP_NAME,
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#111214' : '#f5f6f8',
    // The packaged .exe carries its own icon; this is only for `npm run dev`.
    icon: !app.isPackaged && existsSync(devIcon) ? devIcon : undefined,
    webPreferences: {
      preload: join(__dirname, '../preload/index.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false
    }
  });

  created.once('ready-to-show', () => created.show());

  // The window shows the bundled UI and nothing else: no popups, no navigation.
  created.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  created.webContents.on('will-navigate', (event, url) => {
    if (!DEV_SERVER_URL || !url.startsWith(DEV_SERVER_URL)) event.preventDefault();
  });

  // Closing or minimising sends the app to the tray; only Exit quits.
  created.on('close', (event) => {
    if (quitting) return;
    event.preventDefault();
    hideToTray(true);
  });
  created.on('minimize', () => hideToTray(true));

  // Windows is signing out or shutting down: restore normal sleep and go.
  created.on('session-end', () => {
    quitting = true;
    session?.shutdown();
    app.quit();
  });

  // The session lives in this process, so a crashed page is simply reloaded.
  created.webContents.on('render-process-gone', (_event, details) => {
    console.error('The window stopped unexpectedly:', details.reason);
    if (!quitting && details.reason !== 'clean-exit' && !created.isDestroyed()) created.webContents.reload();
  });

  if (DEV_SERVER_URL) {
    void created.loadURL(DEV_SERVER_URL);
  } else {
    void created.loadFile(join(__dirname, '../renderer/index.html'));
  }
  return created;
}

/* ---------------------------------------------------------------- Session */

function startSession(): KeepAwakeState {
  if (!session) throw new Error('The app is still starting.');
  const wasVisible = window?.isVisible() ?? false;
  let state: KeepAwakeState;
  try {
    state = session.start();
  } catch (error) {
    // In the window the error is shown in place; from the tray it needs a notification.
    if (!wasVisible) tray?.notify('Keep awake could not start', messageOf(error), 'error');
    showWindow();
    throw error;
  }
  tray?.notify(
    'Keep-awake session started',
    'Your PC and screen will stay on until you press STOP. The app keeps running in the system tray.'
  );
  // The confirmation above already says where the app went, so no second hint.
  trayHintShown = true;
  hideToTray(false);
  return state;
}

function stopSession(): KeepAwakeState {
  if (!session) throw new Error('The app is still starting.');
  const startedAt = session.since;
  const state = session.stop();
  if (startedAt === null) return state;
  if (state.error) {
    tray?.notify('Normal sleep could not be restored', state.error, 'error');
  } else {
    tray?.notify(
      'Keep-awake session stopped',
      `It ran for ${durationLabel(Date.now() - startedAt)}. Your normal power settings apply again.`
    );
  }
  return state;
}

function exitApp(): void {
  quitting = true;
  session?.shutdown();
  app.quit();
}

/* ----------------------------------------------------------------- Start-up */

function start(): void {
  app.setAppUserModelId(APP_ID);
  Menu.setApplicationMenu(null);

  const current = new KeepAwakeSession(new PowerRequest(), app.getVersion());
  session = current;

  tray = new TrayController({
    open: showWindow,
    start: () => {
      try {
        startSession();
      } catch {
        // Already reported by startSession.
      }
    },
    stop: () => stopSession(),
    exit: exitApp
  });

  current.onChange((state) => {
    tray?.update(state);
    const contents = window?.webContents;
    if (contents && !contents.isDestroyed()) contents.send(IPC.stateEvent, state);
  });
  tray.update(current.state());

  registerIpc({
    getState: () => current.state(),
    start: startSession,
    stop: stopSession,
    hideToTray: () => hideToTray(true),
    trustedContents: () => window?.webContents ?? null
  });

  // The request survives sleep, but applying it again after a resume costs nothing
  // and covers any driver or policy that cleared it.
  powerMonitor.on('resume', () => current.reassert());

  window = createWindow();
}

// A second copy would hold its own request and add a second tray icon.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', showWindow);

  app.on('before-quit', () => {
    quitting = true;
    session?.shutdown();
  });
  app.on('will-quit', () => tray?.destroy());

  // The window only ever hides, so this fires only while quitting.
  app.on('window-all-closed', () => app.quit());

  // Last line of defence. Windows drops the request when the process ends anyway;
  // this covers a normal exit that skipped the handlers above.
  process.on('exit', () => session?.shutdown());

  // An unexpected error stops keep awake, so a broken app never holds the PC awake.
  process.on('uncaughtException', (error) => {
    console.error('Uncaught exception:', error);
    try {
      const wasActive = session?.active ?? false;
      session?.shutdown();
      session?.fail(
        `An unexpected error occurred${wasActive ? ', so keep awake was stopped and your normal power settings apply again' : ''}: ${messageOf(error)}`
      );
      if (wasActive) tray?.notify('Keep awake was stopped', 'An unexpected error occurred. Open the app for details.', 'error');
      showWindow();
    } catch (reportError) {
      console.error('The error could not be reported:', reportError);
    }
  });
  process.on('unhandledRejection', (reason) => console.error('Unhandled rejection:', reason));

  app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      console.error('The app could not start:', error);
      session?.shutdown();
      app.quit();
    });
}
