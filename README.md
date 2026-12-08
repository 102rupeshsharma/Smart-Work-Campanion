# Smart Work Companion

Keep your Windows PC and screen awake with one click.

Press **START** and your PC won't go to sleep and the screen won't turn off on its own,
until you press **STOP**. The app waits quietly in the system tray, so a session can
run for 8, 12 or more hours.

<p align="center">
  <img src="docs/screenshot-stopped.png" width="315" alt="Smart Work Companion, stopped">
  &nbsp;
  <img src="docs/screenshot-active.png" width="315" alt="Smart Work Companion, active, with the session timer running">
</p>

- **Two buttons.** START and STOP. Nothing to set up.
- **Runs in the tray.** Close the window and it keeps working.
- **Honest.** It never simulates keyboard or mouse input (see
  [What it does, and what it doesn't](#what-it-does-and-what-it-doesnt)).
- **Private.** No account, no internet connection, no data files.

<p align="center">
  <a href="https://github.com/102rupeshsharma/Smart-Work-Campanion/releases/download/v3.1.0/Smart-Work-Companion-Setup-3.1.0.exe"><b>⬇ Download Smart-Work-Companion-Setup-3.1.0.exe</b></a><br>
  <sub>Windows 10 / 11, 64-bit · about 110 MB · <a href="#install">installation steps</a></sub>
</p>

---

## Contents

- [Install](#install)
- [Use](#use)
- [What it does, and what it doesn't](#what-it-does-and-what-it-doesnt)
- [Troubleshooting](#troubleshooting)
- [Build from source](#build-from-source)
- [How it works](#how-it-works)

---

## Install

**You need:** Windows 10 or 11, 64-bit. No administrator rights.

### 1. Download the installer

**[Download Smart-Work-Companion-Setup-3.1.0.exe](https://github.com/102rupeshsharma/Smart-Work-Campanion/releases/download/v3.1.0/Smart-Work-Companion-Setup-3.1.0.exe)** (about 110 MB)

The link downloads the file straight away. It is also listed, with every other version,
on the repository's [Releases page](https://github.com/102rupeshsharma/Smart-Work-Campanion/releases).

The installer is attached to the release rather than stored in the repository itself,
because it is larger than the 100 MB per file that GitHub accepts. If you build the app
yourself (see [Build from source](#build-from-source)), it is written to
`releaseSmart-Work-Companion-Setup-3.1.0.exe`.

### 2. Run it

1. Open the downloaded **`Smart-Work-Companion-Setup-3.1.0.exe`** (in your Downloads folder).
2. Windows may show **"Windows protected your PC"**. This happens because the installer
   is not code-signed. Click **More info**, then **Run anyway**. (Your browser may also
   ask whether to keep the file; choose **Keep**.)
3. If the installer asks who to install for, choose **Only for me**. That needs no
   administrator rights.
4. Keep the suggested folder, or choose another, and click **Install**.
5. Click **Finish**.

Smart Work Companion is added to the **Start menu** and the **desktop**. If it didn't
start by itself, open it from either one.

### Updating

Run the installer of the newer version. It replaces the installed one; there is nothing
to remove first.

### Uninstalling

Open **Settings → Apps → Installed apps**, find **Smart Work Companion**, click **⋯**
and choose **Uninstall**.

---

## Use

1. **Press START.** Your PC and screen stay on, the timer starts, a notification
   confirms it, and the window tucks itself away in the system tray.
2. **Work as long as you like.** The tray icon turns green
   <img src="docs/tray-active.png" width="16" alt="green tray icon"> while a session runs
   (grey <img src="docs/tray-stopped.png" width="16" alt="grey tray icon"> when stopped).
   Hover over it to see how long the session has run; click it to open the window.
3. **Press STOP**, in the window or from the tray menu. Your normal power settings
   apply again, and a notification tells you how long the session lasted.

**Closing or minimising the window does not stop anything.** The app keeps running in
the tray. To quit completely, right-click the tray icon and choose **Exit**; that also
restores your normal power settings.

Right-click the tray icon for:

| Menu item | What it does |
| --- | --- |
| Open Smart Work Companion | Shows the window |
| Start Keep Awake | Starts a session |
| Stop Keep Awake | Stops the session |
| Exit | Restores normal power settings and closes the app |

> **Can't see the tray icon?** On Windows 11 new tray icons often start hidden under the
> **^** arrow at the right end of the taskbar. Drag the icon onto the taskbar to keep it
> visible.

---

## What it does, and what it doesn't

When you press START, the app makes one Windows API call:

```
SetThreadExecutionState(ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_DISPLAY_REQUIRED)
```

This asks Windows not to sleep and not to turn the screen off on its own. It is the same
kind of request a video player makes while a film is playing. STOP withdraws it with
`SetThreadExecutionState(ES_CONTINUOUS)`.

**It does not:**

- send keystrokes, move the mouse pointer, or simulate activity in any way;
- reset the Windows idle timer: every other program, including attendance and
  monitoring tools, still sees exactly how long your keyboard and mouse have been idle;
- talk to, read from, or interfere with any other application.

**It cannot prevent:**

- sleep you choose yourself: closing the lid, pressing the power button, or
  Start → Power → Sleep;
- a screen lock your organisation enforces, such as a password-protected screen saver or
  an inactivity time limit. Those depend on real keyboard and mouse input.

### Reliability

| If… | then… |
| --- | --- |
| a session runs for hours or days | nothing changes: there is no time limit, and the timer never drifts |
| the PC sleeps anyway (lid, power button) | the request is applied again when it wakes, and the session continues |
| you choose Exit | normal power settings are restored before the app closes |
| Windows signs out or shuts down | normal power settings are restored and the app closes |
| the app crashes or is ended from Task Manager | Windows removes the request by itself, because it belongs to the app |
| something unexpected goes wrong inside the app | the session stops and the window explains why, so the PC is never left awake by mistake |
| you open the app a second time | the window that is already running comes to the front |
| Windows refuses the request | the app stays stopped and shows the exact error |

---

## Troubleshooting

**"Windows protected your PC" when installing.** Expected for an unsigned installer.
Click **More info → Run anyway**.

**I pressed START and the window disappeared.** That's on purpose: it moved to the
system tray. Click the tray icon (maybe under the **^** arrow) to bring it back.

**The PC still went to sleep.** Check that the window says **Active**. Closing the lid,
the power button, or a policy set by your organisation can still put the PC to sleep.

**The screen still locked.** A lock enforced by your organisation depends on real
keyboard and mouse input, and this app does not change that.

**No notification appeared.** Windows **Do not disturb** / Focus may be on. The window
and the tray icon always show the current state.

**"The Windows power API could not be loaded."** A part of the app is missing or was
blocked, for example by security software. Reinstall the app; if the message persists,
ask your IT team whether this app is allowed to run.

---

## Build from source

### Requirements

- Windows 10 or 11, 64-bit
- [Node.js](https://nodejs.org) 22.12 or newer (npm is included)

### Run it from the source code

```powershell
npm install
npm run dev
```

`npm run dev` starts the app with live reload for the window. The first run downloads
Electron, so it takes a little longer.

During `npm install` you may see a warning that the install script of **koffi** was not
run. That is fine: koffi ships its Windows binary inside the package, so the script is
not needed.

### Build the installer (.exe)

```powershell
npm run dist
```

This type-checks, builds, and packages the app, and writes the installer to:

```
release\Smart-Work-Companion-Setup-3.1.0.exe
```

The version number in the file name comes from `version` in `package.json`.

- The first build downloads the packaging tools, so it needs an internet connection.
- `npm run dist:dir` builds an unpacked app in `release\win-unpacked` instead, which is
  quicker for trying out the packaged app. Run `release\win-unpacked\Smart Work Companion.exe`.
- The installer is not code-signed, which is why SmartScreen warns about it. To remove
  the warning for other people, sign it with a code-signing certificate (see the
  electron-builder documentation on code signing).

### Publish a new version

The installer is too big to commit, so each version is attached to a GitHub Release.
After raising `version` in `package.json` and running `npm run dist`:

```powershell
gh release create v3.2.0 releaseSmart-Work-Companion-Setup-3.2.0.exe --title "Smart Work Companion 3.2.0"
```

(or, on the repository page, **Releases → Draft a new release**, then drag the `.exe`
into the assets box). Its direct download link is then
`https://github.com/102rupeshsharma/Smart-Work-Campanion/releases/download/v3.2.0/Smart-Work-Companion-Setup-3.2.0.exe`.

### Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Run the app from source with live reload |
| `npm run typecheck` | Type-check the main process and the window |
| `npm run build` | Type-check and build into `out/` |
| `npm start` | Run the built app from `out/` |
| `npm run dist` | Build and create the Windows installer in `release/` |
| `npm run dist:dir` | Build and create an unpacked app folder in `release/` |
| `npm run icon` | Regenerate the app icon, `build/icon.png` |

---

## How it works

**The Windows call.** The app calls `SetThreadExecutionState` from `kernel32.dll` through
[koffi](https://koffi.dev), a small module that lets Node.js call Windows functions
directly (it ships prebuilt, so no compiler is needed). The call is always made from the
app's main thread, which lives exactly as long as the app. After starting, the app makes
the same call once more: Windows answers with the state it has recorded, which confirms
that the request was accepted.

To see the request while a session runs, open a terminal **as administrator** and run:

```powershell
powercfg /requests
```

**Notifications** are shown from the tray icon, so they work both in the installed app
and when running from source.

**Security.** The window runs sandboxed, with context isolation and no access to Node.js.
It can only call five functions (listed in `src/shared/types.ts`), the main process
accepts calls only from its own window, and the packaged window has a strict
Content-Security-Policy.

### Project structure

```
src/
  shared/              Types and message names used by every part of the app
  main/                Electron main process
    index.ts             Start-up, window, tray wiring, quitting and shutdown
    power.ts             SetThreadExecutionState, called through koffi
    session.ts           The keep-awake session: start, stop, current state
    tray.ts              Tray icon, tooltip, right-click menu, notifications
    trayIcon.ts          Draws the green and grey tray icons
    ipc.ts               Requests from the window
  preload/             The small, typed bridge between the window and the app
  renderer/            The window (React + Tailwind CSS)
build/icon.png         App icon (generated by scripts/make-icon.mjs)
docs/                  Screenshots used in this README
electron.vite.config.ts   Build configuration
electron-builder.yml      Installer configuration
```

Built with [Electron](https://www.electronjs.org), [React](https://react.dev),
[TypeScript](https://www.typescriptlang.org) and [Tailwind CSS](https://tailwindcss.com).
