import { LIMITS } from './constants';

const HAS_SCHEME = /^[a-z][a-z0-9+.-]*:\/\//i;
const LOCAL_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?(\/|$)/i;

/**
 * Turns user input into a canonical http(s) URL, or null if it is not one.
 * Anything that is not plain http/https is rejected, so a stored URL can never be a
 * `file:`, `javascript:` or custom-protocol link, and can never look like a
 * command-line switch when it is handed to the browser.
 */
export function normalizeUrl(input: string): string | null {
  let raw = input.trim();
  if (!raw || raw.length > LIMITS.maxUrlLength) return null;
  if (!HAS_SCHEME.test(raw)) {
    raw = `${LOCAL_HOST.test(raw) ? 'http' : 'https'}://${raw}`;
  }
  try {
    const url = new URL(raw);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    if (url.username || url.password) return null;
    const host = url.hostname;
    if (!host) return null;
    const looksLocal = host === 'localhost' || host.startsWith('[') || /^\d+(\.\d+){3}$/.test(host);
    if (!looksLocal && !host.includes('.')) return null;
    return url.href;
  } catch {
    return null;
  }
}

/** A readable name for a URL: its host without the `www.` prefix. */
export function labelFromUrl(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./i, '');
  } catch {
    return url;
  }
}

/** Host plus path, without the scheme or a lone trailing slash, for compact display. */
export function displayUrl(url: string): string {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === '/' ? '' : parsed.pathname;
    return `${parsed.host}${path}${parsed.search}`;
  } catch {
    return url;
  }
}

export function googleSearchUrl(topic: string): string {
  return `https://www.google.com/search?q=${encodeURIComponent(topic.trim())}`;
}

/** Collapses whitespace and strips control characters from free text. */
export function cleanText(input: string, maxLength: number): string {
  return input
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, maxLength);
}

export function makeId(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}-${Date.now().toString(36)}-${random}`;
}
