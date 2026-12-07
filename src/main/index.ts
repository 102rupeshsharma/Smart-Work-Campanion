import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { app, BrowserWindow, dialog, Menu, nativeTheme, screen } from 'electron';
import { APP_NAME, IPC } from '@shared/constants';
import type { EnvInfo, HistoryEntry, Settings } from '@shared/types';
import { locateChrome } from './chrome';
import { registerIpc } from './ipc';
import { KeepAwake } from './keepAwake';
import { errorMessage, sanitizeHistory, sanitizeSettings } from './sanitize';
import { SessionManager } from './session';
import { JsonFile } from './store';

const APP_ID = 'com.smartworkcompanion.app';
const DEV_SERVER_URL = app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL'];

let mainWindow: BrowserWindow | null = null;
let manager: SessionManager | null = null;
let quitting = false;

function send(channel: string, payload: unknown): void {
  const contents = mainWindow?.webContents;
  if (contents && !contents.isDestroyed()) contents.send(channel, payload);
}

function createWindow(): BrowserWindow {
  const devIcon = join(app.getAppPath(), 'build', 'icon.png');
  // Open at a comfortable size, but never larger than the screen it opens on.
  const workArea = screen.getPrimaryDisplay().workAreaSize;
  const minWidth = Math.min(960, workArea.width);
  const minHeight = Math.min(600, workArea.height);
  const window = new BrowserWindow({
    width: Math.max(minWidth, Math.min(1200, workArea.width - 40)),
    height: Math.max(minHeight, Math.min(860, workArea.height - 40)),
    minWidth,
    minHeight,
    show: false,
    title: APP_NAME,
    autoHideMenuBar: true,
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0e0f12' : '#f4f5f7',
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

  window.once('ready-to-show', () => window.show());

  // The window shows the bundled UI and nothing else: no popups, no navigation.
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', (event, url) => {
    if (!DEV_SERVER_URL || !url.startsWith(DEV_SERVER_URL)) event.preventDefault();
  });

  window.on('close', (event) => {
    if (quitting || !manager?.sessionActive) return;
    const choice = dialog.showMessageBoxSync(window, {
      type: 'question',
      title: APP_NAME,
      message: 'A session is still running.',
      detail: 'Closing the app ends the session and lets Windows sleep normally again.',
      buttons: ['End session and close', 'Keep running'],
      defaultId: 1,
      cancelId: 1,
      noLink: true
    });
    if (choice === 1) event.preventDefault();
  });

  // Windows is logging off or shutting down: save the session while we still can.
  window.on('session-end', () => manager?.shutdown());

  window.on('closed', () => {
    if (mainWindow === window) mainWindow = null;
  });

  if (DEV_SERVER_URL) {
    void window.loadURL(DEV_SERVER_URL);
  } else {
    void window.loadFile(join(__dirname, '../renderer/index.html'));
  }
  return window;
}

function start(): void {
  app.setAppUserModelId(APP_ID);
  if (app.isPackaged) Menu.setApplicationMenu(null);

  const dataDir = app.getPath('userData');
  const settingsFile = new JsonFile<Settings>(join(dataDir, 'settings.json'), (raw) => sanitizeSettings(raw));
  const historyFile = new JsonFile<HistoryEntry[]>(join(dataDir, 'history.json'), sanitizeHistory);
  const startupWarnings = [settingsFile.loadWarning, historyFile.loadWarning].filter(
    (warning): warning is string => warning !== null
  );

  const sessions = new SessionManager(settingsFile, historyFile, new KeepAwake(), {
    status: (status) => send(IPC.statusEvent, status),
    history: (history) => send(IPC.historyEvent, history)
  });
  manager = sessions;

  registerIpc({
    manager: sessions,
    trustedContents: () => mainWindow?.webContents ?? null,
    env: async (): Promise<EnvInfo> => ({
      version: app.getVersion(),
      chromePath: await locateChrome(),
      dataDir,
      startupWarnings
    })
  });

  mainWindow = createWindow();
  sessions.run();
}

// A second copy would hold its own keep-awake request and fight over the JSON files.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.show();
    mainWindow.focus();
  });

  app.on('before-quit', () => {
    quitting = true;
    // Ends the session, writes it to history and releases the keep-awake request.
    manager?.shutdown();
  });

  app.on('window-all-closed', () => app.quit());

  process.on('uncaughtException', (error) => {
    console.error('Uncaught exception:', error);
    dialog.showErrorBox(APP_NAME, `An unexpected error occurred:\n\n${errorMessage(error)}`);
  });
  process.on('unhandledRejection', (reason) => {
    console.error('Unhandled rejection:', reason);
  });

  app
    .whenReady()
    .then(start)
    .catch((error: unknown) => {
      dialog.showErrorBox(APP_NAME, `The app could not start:\n\n${errorMessage(error)}`);
      app.quit();
    });
}
