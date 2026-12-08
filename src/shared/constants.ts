export const APP_NAME = 'Smart Work Companion';

export const IPC = {
  getState: 'awake:get-state',
  start: 'awake:start',
  stop: 'awake:stop',
  hideToTray: 'window:hide-to-tray',
  stateEvent: 'event:state'
} as const;
