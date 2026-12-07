# Smart Work Companion

A lightweight Windows 11 desktop companion for focused work sessions.

- **Keep awake** – stops Windows from sleeping while a session is running, and
  restores normal power behaviour when it stops.
- **Chrome launcher** – opens your chosen developer sites, and Google searches for
  your chosen coding topics, each in its own tab.
- **Honest activity tracking** – shows how long your keyboard and mouse have really
  been idle, kept clearly apart from how long the PC was kept awake.
- **Dashboard** – session clock, system status, session history and settings.

Built with Electron, React, TypeScript and Tailwind CSS. No backend, no accounts, no
paid APIs. Everything is stored in two JSON files on your PC.

## What it does not do

The app is deliberately limited to the three things above.

- It never sends keystrokes, moves the pointer, or simulates activity in any way.
- It never attaches to the browser. It starts Chrome with a list of addresses and
  nothing more: no clicking, typing, scrolling or form submission.
- It does not touch, hide from, or interfere with any other application, including
  attendance and monitoring tools. Keep awake does not reset the Windows idle timer,
  so other software sees exactly the idle time this app shows you.

## Requirements

- Windows 10 or 11 (x64)
- [Node.js](https://nodejs.org) 22.12 or newer, with npm
- Google Chrome (optional – without it, links open in your default browser)

## Run locally

```powershell
npm install
npm run dev
```

`npm run dev` starts the app with hot reload for the UI. The first run downloads the
Electron runtime, so it takes a little longer.

To run the production build without packaging it:

```powershell
npm run build
npm start
```

## Build the Windows installer (.exe)

```powershell
npm run dist
```

This type-checks, builds, and packages the app. The installer is written to:

```
release\Smart-Work-Companion-Setup-1.0.0.exe
```

Run it to install the app with Start menu and desktop shortcuts. An uninstaller is
included; your settings and history are left in place when you uninstall.

Notes:

- The installer is **not code-signed**, so Windows SmartScreen will show "Windows
  protected your PC" the first time. Choose **More info → Run anyway**. To remove the
  warning for other people, sign the build with a code-signing certificate (see the
  electron-builder documentation on code signing).
- `npm run dist:dir` produces an unpacked folder (`release\win-unpacked`) instead of
  an installer, which is quicker when you only want to test the packaged app.
- The first build downloads the packaging tools, so it needs an internet connection.

## Scripts

| Command             | What it does                                             |
| ------------------- | -------------------------------------------------------- |
| `npm run dev`       | Run the app in development with hot reload               |
| `npm run typecheck` | Type-check the main process and the UI                   |
| `npm run build`     | Type-check and build into `out/`                         |
| `npm start`         | Run the built app from `out/`                            |
| `npm run dist`      | Build and create the Windows installer in `release/`     |
| `npm run dist:dir`  | Build and create an unpacked app folder in `release/`    |
| `npm run icon`      | Regenerate `build/icon.png`                              |

## Using the app

1. Press **Start session**. The clock starts and, if **Keep awake** is on, Windows is
   asked not to sleep. With the default settings your selected websites also open in
   Chrome.
2. Use the **Websites** and **Coding topics** tabs to add, remove, reorder and select
   entries, and to open them on demand. Opening tabs starts a reading timer; you get a
   notification when it ends. Your tabs are never closed or changed.
3. Press **Stop session**. The keep-awake request is withdrawn and the session is
   added to **History**.

Closing the app also ends the session and restores normal sleep behaviour. If the app
is closed while a session runs, it asks first.

### Reading the dashboard

| Item                         | Meaning                                                                 |
| ---------------------------- | ----------------------------------------------------------------------- |
| Kept awake by this app       | How long the app held its keep-awake request. Says nothing about you.   |
| Active                       | Time with real keyboard or mouse input.                                 |
| Idle                         | Time with no input, including while the screen was locked.              |
| PC asleep                    | Time the PC was asleep (for example, after closing the lid).            |
| Your activity → "Idle for …" | Time since your last real input, straight from Windows.                 |

You count as idle once there has been no input for the idle threshold (60 seconds by
default). When that happens, the input-free stretch leading up to it is counted as
idle too, so pauses are not padded into the active figure.

### Settings

| Setting                          | Default | Notes                                                    |
| -------------------------------- | ------- | -------------------------------------------------------- |
| Keep awake                       | On      | Applies only while a session runs.                       |
| Keep the display on too          | Off     | Off means the screen can still turn off and lock.        |
| Stop the session automatically   | 0 (off) | Minutes. A safety net if you forget to stop a session.   |
| Browsing session length          | 25 min  | Length of the reading timer.                             |
| Open tabs in a new Chrome window | On      | Keeps a session's tabs together.                         |
| Open websites when a session starts | On   | On the Websites tab.                                     |
| Search topics when a session starts | Off  | On the Coding topics tab.                                |
| Count me as idle after           | 60 sec  | 15 to 3600 seconds.                                      |

## How it works

**Keep awake.** The app uses Electron's `powerSaveBlocker`, which calls the Windows
power-request API (`PowerCreateRequest` / `PowerSetRequest`, the modern form of
`SetThreadExecutionState`). It holds one request while a session runs and releases it
on stop. Windows also drops the request automatically if the app exits or crashes.
You can see the request from an **administrator** terminal while a session is running:

```powershell
powercfg /requests
```

**Idle time.** `powerMonitor.getSystemIdleTime()` reads the Windows last-input timer
(`GetLastInputInfo`). The app only reads it.

**Chrome.** `chrome.exe` is located in the standard install folders (then the
registry) and started with the addresses as arguments. Only `http` and `https`
addresses are accepted, both when you add them and again just before launch.

**Storage.** Settings and history live in `%APPDATA%\Smart Work Companion\`
(`settings.json`, `history.json`). Files are written atomically. If a file is
unreadable, the app starts with defaults, tells you, and keeps the old file as
`*.corrupt-<timestamp>`. The Settings tab has a button that opens the folder.

## Project structure

```
src/
  shared/            Types, defaults and URL helpers used by every process
  main/              Electron main process (Node)
    index.ts           App start-up, window, quit handling
    session.ts         Session state, activity accounting, reading timer
    keepAwake.ts       The Windows keep-awake request
    chrome.ts          Finding Chrome and opening tabs
    store.ts           Atomic JSON file storage
    sanitize.ts        Validation of everything read from disk or the UI
    ipc.ts             Request handlers for the UI
  preload/           The narrow, typed bridge exposed to the UI
  renderer/          React + Tailwind UI
    src/components/    Dashboard cards and configuration panels
    src/hooks/         State, live clock, notifications
    src/lib/           Formatting helpers
build/icon.png       App icon (generated by scripts/make-icon.mjs)
electron.vite.config.ts   Build configuration for all three parts
electron-builder.yml      Installer configuration
```

The UI runs sandboxed with context isolation and no Node access; it can only call the
functions listed in `src/shared/types.ts` (`CompanionApi`). The main process validates
every value it receives.

## Troubleshooting

- **"Google Chrome was not found"** – install Chrome, or keep using the default
  browser fallback.
- **The PC still sleeps** – closing the lid, pressing the power button, or a policy
  set by your organisation can still put the PC to sleep; a keep-awake request only
  prevents idle sleep. Check that the dashboard shows *Kept awake*.
- **No notification when the reading timer ends** – notifications need the installed
  app (they may not appear from `npm run dev`), and Windows Focus Assist / Do Not
  Disturb must allow them.
# Smart-Work-Campanion
