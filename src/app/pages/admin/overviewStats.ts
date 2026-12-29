/** Weekly numbers for the admin overview: this week (the last 7 days) against the 7 before. */

const DAY = 24 * 60 * 60 * 1000;

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** How many whole days ago a timestamp was (0 = today), or null if it can't be read. */
export function daysAgo(iso: string | undefined): number | null {
  if (!iso) return null;
  const t = new Date(iso).getTime();
  if (isNaN(t)) return null;
  return Math.floor((startOfToday() + DAY - 1 - t) / DAY);
}

export interface Weekly {
  /** Oldest day first, today last */
  cur: number[];
  prev: number[];
  curTotal: number;
  prevTotal: number;
}

export function weekly<T>(items: T[], iso: (x: T) => string | undefined, value: (x: T) => number = () => 1): Weekly {
  const cur = Array(7).fill(0) as number[];
  const prev = Array(7).fill(0) as number[];
  for (const x of items) {
    const ago = daysAgo(iso(x));
    if (ago === null || ago < 0 || ago > 13) continue;
    if (ago < 7) cur[6 - ago] += value(x);
    else prev[13 - ago] += value(x);
  }
  const sum = (a: number[]) => a.reduce((s, n) => s + n, 0);
  return { cur, prev, curTotal: sum(cur), prevTotal: sum(prev) };
}

/** Labels for the last 7 days, oldest first: "Fri 12" */
export function weekLabels(): string[] {
  const today = startOfToday();
  return Array.from({ length: 7 }, (_, i) =>
    new Date(today - (6 - i) * DAY).toLocaleDateString('en-ZW', { weekday: 'short', day: 'numeric' }));
}

export type Change = { dir: 'up' | 'down' | 'flat' | 'new'; text: string };

export function change(w: Weekly): Change {
  if (w.prevTotal === 0) return w.curTotal > 0 ? { dir: 'new', text: 'none the week before' } : { dir: 'flat', text: 'same as last week' };
  const pct = Math.round(((w.curTotal - w.prevTotal) / w.prevTotal) * 100);
  if (pct === 0) return { dir: 'flat', text: 'same as last week' };
  return { dir: pct > 0 ? 'up' : 'down', text: `${Math.abs(pct)}% vs last week` };
}

export function timeAgo(iso: string | undefined): string {
  if (!iso) return '';
  const t = new Date(iso).getTime();
  if (isNaN(t)) return '';
  const mins = Math.round((Date.now() - t) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours} h ago`;
  const ago = daysAgo(iso) ?? 0;
  if (ago <= 1) return 'Yesterday';
  if (ago < 7) return `${ago} days ago`;
  return new Date(t).toLocaleDateString('en-ZW', { day: 'numeric', month: 'short' });
}

export const money = (n: number) =>
  `$${n.toLocaleString(undefined, { minimumFractionDigits: 0, maximumFractionDigits: n < 100 && n % 1 ? 2 : 0 })}`;

export function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).map(w => w[0]).join('').slice(0, 2).toUpperCase() || '?';
}
