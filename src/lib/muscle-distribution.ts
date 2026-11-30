// Muscle distribution: working sets per muscle group, plus workouts, time, volume and sets,
// for a period ending now and for the same-length period before it.
import { GROUPS, type MuscleGroup } from './muscle-groups';

export type DistWorkout = {
  startedAt: string;
  durationS: number;
  volumeKg: number;
  sets: number;
  /** Completed working sets per muscle group. */
  groups: Partial<Record<MuscleGroup, number>>;
};

export type Totals = {
  workouts: number;
  durationS: number;
  volumeKg: number;
  sets: number;
  groups: Record<MuscleGroup, number>;
};

export const RANGES = [
  { key: '7d', label: 'Last 7 days', days: 7 },
  { key: '30d', label: 'Last 30 days', days: 30 },
  { key: '3m', label: 'Last 3 months', days: 91 },
  { key: '1y', label: 'Last year', days: 365 },
] as const;
export type RangeKey = (typeof RANGES)[number]['key'];

const DAY = 24 * 60 * 60 * 1000;

function empty(): Totals {
  return {
    workouts: 0,
    durationS: 0,
    volumeKg: 0,
    sets: 0,
    groups: Object.fromEntries(GROUPS.map((g) => [g, 0])) as Record<MuscleGroup, number>,
  };
}

function add(t: Totals, w: DistWorkout) {
  t.workouts++;
  t.durationS += w.durationS;
  t.volumeKg += w.volumeKg;
  t.sets += w.sets;
  for (const g of GROUPS) t.groups[g] += w.groups[g] ?? 0;
}

/** Totals for (now - days, now] and for the period of the same length before it. */
export function distribution(workouts: DistWorkout[], days: number, now: number): { current: Totals; previous: Totals } {
  const current = empty();
  const previous = empty();
  const start = now - days * DAY;
  const before = start - days * DAY;
  for (const w of workouts) {
    const t = Date.parse(w.startedAt);
    if (t > start && t <= now) add(current, w);
    else if (t > before && t <= start) add(previous, w);
  }
  return { current, previous };
}

/** Each group's share of the largest value across both periods (0–1), for the radar chart. */
export function radarScale(current: Totals, previous: Totals): { current: number[]; previous: number[] } {
  const max = Math.max(1, ...GROUPS.map((g) => Math.max(current.groups[g], previous.groups[g])));
  return {
    current: GROUPS.map((g) => current.groups[g] / max),
    previous: GROUPS.map((g) => previous.groups[g] / max),
  };
}
