import type { Settings, SiteItem, TopicItem } from './types';

export const APP_NAME = 'Smart Work Companion';

export const IPC = {
  getSnapshot: 'app:get-snapshot',
  startSession: 'session:start',
  stopSession: 'session:stop',
  updateSettings: 'settings:update',
  openBrowsing: 'browsing:open',
  stopBrowsing: 'browsing:stop',
  removeHistoryEntry: 'history:remove',
  clearHistory: 'history:clear',
  openDataFolder: 'app:open-data-folder',
  statusEvent: 'event:status',
  historyEvent: 'event:history'
} as const;

export const LIMITS = {
  maxSites: 40,
  maxTopics: 40,
  maxLabelLength: 60,
  maxTopicLength: 120,
  maxUrlLength: 2000,
  maxHistory: 200,
  browsingDurationMin: { min: 1, max: 480 },
  idleThresholdSec: { min: 15, max: 3600 },
  maxSessionMin: { min: 0, max: 1440 }
} as const;

const DEFAULT_SITES: SiteItem[] = [
  { id: 'site-stackoverflow', label: 'Stack Overflow', url: 'https://stackoverflow.com/', enabled: true },
  { id: 'site-mdn', label: 'MDN Web Docs', url: 'https://developer.mozilla.org/', enabled: true },
  { id: 'site-nodejs', label: 'Node.js', url: 'https://nodejs.org/', enabled: true },
  { id: 'site-react', label: 'React', url: 'https://react.dev/', enabled: true },
  { id: 'site-nuxt', label: 'Nuxt', url: 'https://nuxt.com/', enabled: true },
  { id: 'site-nextjs', label: 'Next.js', url: 'https://nextjs.org/', enabled: true },
  { id: 'site-github', label: 'GitHub', url: 'https://github.com/', enabled: true },
  { id: 'site-devto', label: 'DEV Community', url: 'https://dev.to/', enabled: true }
];

const DEFAULT_TOPICS: TopicItem[] = [
  { id: 'topic-react-hooks', text: 'React Hooks', enabled: true },
  { id: 'topic-node-event-loop', text: 'Node.js Event Loop', enabled: true },
  { id: 'topic-jwt', text: 'JWT Authentication', enabled: true },
  { id: 'topic-mongodb-aggregation', text: 'MongoDB Aggregation', enabled: true },
  { id: 'topic-next-rsc', text: 'Next.js Server Components', enabled: true },
  { id: 'topic-nuxt-runtime-config', text: 'Nuxt Runtime Config', enabled: true },
  { id: 'topic-rest-architecture', text: 'REST API Architecture', enabled: true },
  { id: 'topic-js-closures', text: 'JavaScript Closures', enabled: true }
];

/** Returns a fresh copy each time so callers can never mutate the defaults. */
export function defaultSettings(): Settings {
  return {
    keepAwake: true,
    keepDisplayOn: false,
    openSitesOnStart: true,
    openTopicsOnStart: false,
    openInNewWindow: true,
    browsingDurationMin: 25,
    idleThresholdSec: 60,
    maxSessionMin: 0,
    sites: DEFAULT_SITES.map((site) => ({ ...site })),
    topics: DEFAULT_TOPICS.map((topic) => ({ ...topic }))
  };
}
