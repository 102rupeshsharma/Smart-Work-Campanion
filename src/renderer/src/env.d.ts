/// <reference types="vite/client" />
import type { CompanionApi } from '@shared/types';

declare global {
  interface Window {
    /** Exposed by the preload script. Missing if the page is opened outside the app. */
    companion?: CompanionApi;
  }
}

export {};
