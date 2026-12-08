# Smart Work Companion

A small Windows 11 app with two buttons. **START** stops Windows from going to sleep on
its own; **STOP** gives normal sleep back. It runs in the system tray, so a session can
last 8, 12 or more hours without the window open.

Built with Electron, React, TypeScript and Tailwind CSS. No account, no network access,
no data files.

## What it does, and what it does not do

When you press START the app calls the Windows API

```
SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED)
```

which tells Windows not to sleep automatically. STOP calls
`SetThreadExecutionState(ES_CONTINUOUS)`, which withdraws that request. That is all it
does.

- It never sends keystrokes, moves the pointer, or simulates activity in any way.
  The Windows idle timer keeps counting, so every other program sees exactly how long
  your keyboard and mouse have really been idle.
- It does not talk to, read from or interfere with any other application, including
  attendance and monitoring software.
- The display is **not** held on (`ES_DISPLAY_REQUIRED` is not used), so the screen
  can still turn off and lock as usual.
- Closing the lid, pressing the power button, choosing Sleep, or a policy set by your
  organisation can still put the PC to sleep. The request only prevents *automatic*
  (idle) sleep.

## Requirements

- Windows 10 or 11 (x64)
- [Node.js](https://nodejs.org) 22.12 or newer, with npm (only to build it)

## Run locally

```powershell
npm install
npm run dev
```

`npm run dev` starts the app with hot reload for the window. The first run downloads
the Electron runtime, so it takes a little longer.

To run the production build without packaging it:

```powershell
npm run build
npm start
```

## Build the Windows installer (.exe)

```powershell
npm run dist
```

This type-checks, builds and packages the app. The installer is written to:

```
release\Smart-Work-Companion-Setup-3.0.0.exe
```

Run it to install the app with Start menu and desktop shortcuts. An uninstaller is
included.

Notes:

- The installer is **not code-signed**, so Windows SmartScreen will show "Windows
  protected your PC" the first time. Choose **More info → Run anyway**. To remove the
  warning for other people, sign the build with a code-signing certificate (see the
  electron-builder documentation on code signing).
- `npm run dist:dir` produces an unpacked folder (`release\win-unpacked`) instead of
  an installer, which is quicker when you only want to try the packaged app.
- The first build downloads the packaging tools, so it needs an internet connection.

## Using it

1. Press **START**. Windows is asked not to sleep, the session timer starts, a
   notification confirms it, and the window goes to the system tray.
2. Work as long as you like. Hover over the tray icon (green while a session runs) to
   see how long it has been running; click it to open the window.
3. Press **STOP**, in the window or in the tray menu. Normal sleep returns and a
   notification tells you how long the session ran.

Closing or minimising the window keeps the app running in the tray. To quit, right-click
the tray icon and choose **Exit**. Quitting during a session ends it and restores
normal sleep.

Right-click menu on the tray icon:

| Item                      | What it does                                   |
| ------------------------- | ---------------------------------------------- |
| Open Smart Work Companion | Shows the window                               |
| Start Keep Awake          | Starts a session (only while stopped)          |
| Stop Keep Awake           | Stops the session (only while running)         |
| Exit                      | Restores normal sleep and closes the app       |

On Windows 11 a new tray icon may first appear under the **^** arrow at the right of
the taskbar. Drag it onto the taskbar to keep it in view.

### The window

| Item                    | Meaning                                                                    |
| ----------------------- | -------------------------------------------------------------------------- |
| Active / Stopped        | Whether this app is holding the keep-awake request                         |
| HH:MM:SS                | How long the current session has run (counts past 24 hours)                |
| Windows awake status    | What this app holds, plus what Windows itself reports                      |
| "Another program is currently keeping Windows awake" | Shown while stopped if Windows reports that some other program (a video, a call, an update) is holding the PC awake |

## Reliability

| Situation                         | What happens                                                                 |
| --------------------------------- | ---------------------------------------------------------------------------- |
| Long sessions                     | No time limit. The timer is worked out from the start time, so it never drifts |
| PC goes to sleep anyway (lid, power button) | On resume the request is applied again and the session continues   |
| You choose Exit, or quit          | The request is withdrawn before the app closes                               |
| Windows signs out or shuts down   | The request is withdrawn and the app closes                                  |
| The app crashes or is killed      | Windows discards the request itself, because it belongs to the app's process |
| An unexpected error inside the app | Keep awake is stopped and the window explains why, so a broken app never holds the PC awake |
| The window crashes                | It reloads; the session, which lives in the main process, is not affected    |
| A second copy is started          | It closes at once and the first copy's window is shown                       |
| Windows refuses the request       | The app stays stopped and shows the exact error                              |
| The native module cannot be loaded | The window explains it and START is disabled                                |

## How it works

**Calling the Windows API.** The main process calls `SetThreadExecutionState` from
`kernel32.dll` through [koffi](https://koffi.dev), a small FFI module with a prebuilt
Windows binary (no compiler needed). The call is always made from the Electron main
thread, which lives exactly as long as the app. After starting, the app applies the
same flags once more: Windows answers with the state it has recorded, which confirms
the request was accepted.

**Windows awake status.** `CallNtPowerInformation(SystemExecutionState)` from
`powrprof.dll` reports whether *any* program is currently keeping the system awake.
The app shows it as extra information; it never changes anything.

You can also see the request from an **administrator** terminal while a session runs:

```powershell
powercfg /requests
```

**Notifications** come from the tray icon (Windows shows them as regular
notifications), so they work in the installed app and when running from source.
Windows Focus Assist / Do Not Disturb can hide them.

**Security.** The window runs sandboxed with context isolation and no Node access. It
can only call the five functions in `src/shared/types.ts` (`CompanionApi`), the main
process accepts calls from its own window only, and the packaged window has a strict
Content-Security-Policy.

## Project structure

```
src/
  shared/              Types and IPC channel names used by every process
  main/                Electron main process
    index.ts             Start-up, window, tray wiring, quit and shutdown handling
    power.ts             SetThreadExecutionState and CallNtPowerInformation (koffi)
    session.ts           The keep-awake session: start, stop, state
    tray.ts              Tray icon, tooltip, right-click menu, notifications
    trayIcon.ts          Draws the green and grey tray icons
    ipc.ts               Requests from the window
  preload/             The narrow, typed bridge exposed to the window
  renderer/            React + Tailwind window
build/icon.png         App icon (generated by scripts/make-icon.mjs)
electron.vite.config.ts   Build configuration
electron-builder.yml      Installer configuration
```

## Troubleshooting

- **The PC still sleeps** – see "What it does not do" above: closing the lid, the power
  button or an organisation policy can still put it to sleep. Check that the window
  says *Active* and *Sleep blocked by this app*.
- **I can't find the app after pressing START** – it is in the system tray, possibly
  under the **^** arrow.
- **No notification appears** – Windows Focus Assist / Do Not Disturb may be on. The
  window and the tray icon always show the current state.
- **"The Windows power API could not be loaded"** – the app's native module is missing
  or blocked (for example by security software). Reinstall the app; if it persists,
  ask your IT team whether unsigned apps are allowed to load DLLs.
