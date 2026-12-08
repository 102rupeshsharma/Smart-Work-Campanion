const pad = (value: number): string => String(value).padStart(2, '0');

/** 3725000 -> "01:02:05". Hours keep counting past 24 for very long sessions. */
export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  return `${pad(hours)}:${pad(minutes)}:${pad(total % 60)}`;
}

const timeFormat = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dateTimeFormat = new Intl.DateTimeFormat(undefined, { weekday: 'short', hour: 'numeric', minute: '2-digit' });

/** "9:02 AM" today, "Mon 9:02 AM" for a session that started on an earlier day. */
export function formatStart(timestamp: number, now: number = Date.now()): string {
  const sameDay = new Date(timestamp).toDateString() === new Date(now).toDateString();
  return sameDay ? timeFormat.format(timestamp) : dateTimeFormat.format(timestamp);
}

export function messageOf(error: unknown, fallback = 'Something went wrong.'): string {
  if (error instanceof Error && error.message) return error.message;
  return typeof error === 'string' && error ? error : fallback;
}
