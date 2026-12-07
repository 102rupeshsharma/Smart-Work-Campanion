import { execFile, spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { shell } from 'electron';
import type { BrowserKind } from '@shared/types';
import { normalizeUrl } from '@shared/urls';
import { errorMessage } from './sanitize';

/**
 * Finds Google Chrome and opens URLs in it as ordinary tabs.
 *
 * This is the entire browser integration: Chrome is started with a list of addresses,
 * exactly as if they had been typed on the command line. The app never attaches to
 * the browser, reads pages, clicks, scrolls, types or submits anything.
 */

const REGISTRY_KEYS = [
  'HKCU\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe',
  'HKLM\\SOFTWARE\\Microsoft\\Windows\\CurrentVersion\\App Paths\\chrome.exe'
];

let cachedPath: string | null = null;

function standardLocations(): string[] {
  const roots = [
    process.env['PROGRAMFILES'],
    process.env['PROGRAMFILES(X86)'],
    process.env['PROGRAMW6432'],
    process.env['LOCALAPPDATA']
  ].filter((root): root is string => Boolean(root));
  return [...new Set(roots)].map((root) => join(root, 'Google', 'Chrome', 'Application', 'chrome.exe'));
}

function readRegistryPath(key: string): Promise<string | null> {
  return new Promise((resolve) => {
    execFile('reg.exe', ['query', key, '/ve'], { windowsHide: true, timeout: 3000 }, (error, stdout) => {
      if (error) return resolve(null);
      const match = /REG_SZ\s+(.+)$/m.exec(stdout);
      const path = match?.[1]?.trim().replace(/^"|"$/g, '') ?? null;
      resolve(path && existsSync(path) ? path : null);
    });
  });
}

/** Returns the path to chrome.exe, or null when Chrome is not installed. */
export async function locateChrome(): Promise<string | null> {
  if (cachedPath && existsSync(cachedPath)) return cachedPath;
  cachedPath = standardLocations().find((path) => existsSync(path)) ?? null;
  if (!cachedPath && process.platform === 'win32') {
    for (const key of REGISTRY_KEYS) {
      cachedPath = await readRegistryPath(key);
      if (cachedPath) break;
    }
  }
  return cachedPath;
}

function launchChrome(executable: string, urls: string[], newWindow: boolean): Promise<void> {
  return new Promise((resolve, reject) => {
    const args = newWindow ? ['--new-window', ...urls] : urls;
    // No shell is involved, so the URLs are passed as literal arguments.
    const child = spawn(executable, args, { detached: true, stdio: 'ignore' });
    child.once('error', reject);
    child.once('spawn', () => {
      child.unref();
      resolve();
    });
  });
}

export interface LaunchResult {
  browser: BrowserKind;
  warning: string | null;
}

/**
 * Opens each URL in its own tab. Uses Chrome when available and falls back to the
 * default browser otherwise, reporting the fallback as a warning.
 */
export async function openUrls(urls: string[], newWindow: boolean): Promise<LaunchResult> {
  // Settings are validated when saved; checking again here means nothing but a
  // plain http(s) address can ever reach a command line.
  const safeUrls = urls.map((url) => normalizeUrl(url)).filter((url): url is string => url !== null);
  if (safeUrls.length === 0) throw new Error('There are no valid addresses to open.');

  let warning: string;
  const chrome = await locateChrome();
  if (chrome) {
    try {
      await launchChrome(chrome, safeUrls, newWindow);
      return { browser: 'chrome', warning: null };
    } catch (error) {
      warning = `Chrome could not be started (${errorMessage(error)}), so your default browser was used.`;
    }
  } else {
    warning = 'Google Chrome was not found, so your default browser was used.';
  }

  try {
    for (const url of safeUrls) {
      await shell.openExternal(url);
    }
  } catch (error) {
    throw new Error(`No browser could be opened: ${errorMessage(error)}`);
  }
  return { browser: 'default', warning };
}
