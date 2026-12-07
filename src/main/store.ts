import { copyFileSync, existsSync, mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { basename, dirname } from 'node:path';
import { errorMessage } from './sanitize';

/**
 * One JSON file on disk, held in memory and written back on every change.
 *
 * Writes are synchronous on purpose. The files are a few kilobytes and change only
 * when the user edits something or a session ends, so a sync write costs well under
 * a millisecond and removes every "was it saved before the app quit?" race.
 * Each write goes to a temp file first and is then renamed over the real one, so a
 * crash mid-write can never leave a truncated file behind.
 */
export class JsonFile<T> {
  private current: T;
  /** Set when the file on disk could not be read and was replaced with defaults. */
  readonly loadWarning: string | null;

  constructor(
    private readonly path: string,
    private readonly sanitize: (raw: unknown) => T
  ) {
    const { value, warning } = this.read();
    this.current = value;
    this.loadWarning = warning;
    if (warning) {
      // Replace the unreadable file now, so the same warning (and another backup
      // copy) does not come back on every launch.
      try {
        this.write();
      } catch (error) {
        console.error(`Could not rewrite ${this.path}:`, error);
      }
    }
  }

  get value(): T {
    return this.current;
  }

  /** Replaces the value and persists it. Throws if the disk write fails. */
  set(value: T): void {
    this.current = value;
    this.write();
  }

  private read(): { value: T; warning: string | null } {
    if (!existsSync(this.path)) return { value: this.sanitize(undefined), warning: null };
    try {
      // Some Windows editors save UTF-8 with a byte-order mark, which JSON.parse rejects.
      const parsed: unknown = JSON.parse(readFileSync(this.path, 'utf8').replace(/^﻿/, ''));
      return { value: this.sanitize(parsed), warning: null };
    } catch (error) {
      // Keep the unreadable file for the user instead of silently overwriting it.
      const backup = `${this.path}.corrupt-${Date.now()}`;
      let kept = '';
      try {
        copyFileSync(this.path, backup);
        kept = ` The old file was kept as ${basename(backup)}.`;
      } catch {
        // Nothing more we can do; defaults are still safe to run with.
      }
      return {
        value: this.sanitize(undefined),
        warning: `${basename(this.path)} could not be read (${errorMessage(error)}) and was reset to defaults.${kept}`
      };
    }
  }

  private write(): void {
    const data = `${JSON.stringify(this.current, null, 2)}\n`;
    const temp = `${this.path}.tmp`;
    mkdirSync(dirname(this.path), { recursive: true });
    try {
      writeFileSync(temp, data, 'utf8');
      renameSync(temp, this.path);
    } catch {
      // A virus scanner or sync client can briefly lock the target on Windows, which
      // makes the rename fail. Writing in place is less atomic but still correct.
      writeFileSync(this.path, data, 'utf8');
      rmSync(temp, { force: true });
    }
  }
}
