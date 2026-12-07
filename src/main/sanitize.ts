import { defaultSettings, LIMITS } from '@shared/constants';
import type { EndReason, HistoryEntry, Settings, SiteItem, TopicItem } from '@shared/types';
import { cleanText, labelFromUrl, makeId, normalizeUrl } from '@shared/urls';

/**
 * Everything that reaches the main process from disk or from the renderer passes
 * through here first. The functions never throw: bad values fall back to something
 * safe, so a hand-edited or half-written JSON file cannot break the app.
 */

type Range = { min: number; max: number };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function bool(value: unknown, fallback: boolean): boolean {
  return typeof value === 'boolean' ? value : fallback;
}

function int(value: unknown, fallback: number, range: Range): number {
  if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
  return Math.min(range.max, Math.max(range.min, Math.round(value)));
}

function text(value: unknown, maxLength: number): string {
  return typeof value === 'string' ? cleanText(value, maxLength) : '';
}

function uniqueId(value: unknown, prefix: string, seen: Set<string>): string {
  let id = text(value, 80);
  if (!id || seen.has(id)) id = makeId(prefix);
  seen.add(id);
  return id;
}

function sanitizeSites(raw: unknown, fallback: SiteItem[]): SiteItem[] {
  if (!Array.isArray(raw)) return fallback;
  const ids = new Set<string>();
  const urls = new Set<string>();
  const sites: SiteItem[] = [];
  for (const item of raw) {
    if (sites.length >= LIMITS.maxSites) break;
    if (!isRecord(item) || typeof item.url !== 'string') continue;
    const url = normalizeUrl(item.url);
    if (!url || urls.has(url)) continue;
    urls.add(url);
    sites.push({
      id: uniqueId(item.id, 'site', ids),
      label: text(item.label, LIMITS.maxLabelLength) || labelFromUrl(url),
      url,
      enabled: bool(item.enabled, true)
    });
  }
  return sites;
}

function sanitizeTopics(raw: unknown, fallback: TopicItem[]): TopicItem[] {
  if (!Array.isArray(raw)) return fallback;
  const ids = new Set<string>();
  const seen = new Set<string>();
  const topics: TopicItem[] = [];
  for (const item of raw) {
    if (topics.length >= LIMITS.maxTopics) break;
    if (!isRecord(item)) continue;
    const value = text(item.text, LIMITS.maxTopicLength);
    const key = value.toLowerCase();
    if (!value || seen.has(key)) continue;
    seen.add(key);
    topics.push({ id: uniqueId(item.id, 'topic', ids), text: value, enabled: bool(item.enabled, true) });
  }
  return topics;
}

/**
 * Builds a complete, valid Settings object. Fields missing from `raw` keep the value
 * from `base`, which makes this usable both for loading a file (base = defaults) and
 * for applying a partial update (base = current settings).
 */
export function sanitizeSettings(raw: unknown, base: Settings = defaultSettings()): Settings {
  const source = isRecord(raw) ? raw : {};
  return {
    keepAwake: bool(source.keepAwake, base.keepAwake),
    keepDisplayOn: bool(source.keepDisplayOn, base.keepDisplayOn),
    openSitesOnStart: bool(source.openSitesOnStart, base.openSitesOnStart),
    openTopicsOnStart: bool(source.openTopicsOnStart, base.openTopicsOnStart),
    openInNewWindow: bool(source.openInNewWindow, base.openInNewWindow),
    browsingDurationMin: int(source.browsingDurationMin, base.browsingDurationMin, LIMITS.browsingDurationMin),
    idleThresholdSec: int(source.idleThresholdSec, base.idleThresholdSec, LIMITS.idleThresholdSec),
    maxSessionMin: int(source.maxSessionMin, base.maxSessionMin, LIMITS.maxSessionMin),
    sites: sanitizeSites(source.sites, base.sites),
    topics: sanitizeTopics(source.topics, base.topics)
  };
}

const END_REASONS: readonly EndReason[] = ['manual', 'time-limit', 'app-quit'];
const DURATION: Range = { min: 0, max: Number.MAX_SAFE_INTEGER };

export function sanitizeHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  const ids = new Set<string>();
  const entries: HistoryEntry[] = [];
  for (const item of raw) {
    if (entries.length >= LIMITS.maxHistory) break;
    if (!isRecord(item)) continue;
    const startedAt = int(item.startedAt, 0, DURATION);
    const endedAt = int(item.endedAt, 0, DURATION);
    if (startedAt <= 0 || endedAt < startedAt) continue;
    const reason = END_REASONS.find((candidate) => candidate === item.endReason) ?? 'manual';
    entries.push({
      id: uniqueId(item.id, 'session', ids),
      startedAt,
      endedAt,
      durationMs: endedAt - startedAt,
      activeMs: int(item.activeMs, 0, DURATION),
      idleMs: int(item.idleMs, 0, DURATION),
      awakeMs: int(item.awakeMs, 0, DURATION),
      sitesOpened: int(item.sitesOpened, 0, DURATION),
      topicsOpened: int(item.topicsOpened, 0, DURATION),
      endReason: reason
    });
  }
  return entries;
}

export function errorMessage(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof Error && error.message) return error.message;
  if (typeof error === 'string' && error) return error;
  return fallback;
}
