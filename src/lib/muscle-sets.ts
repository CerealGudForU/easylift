// Sets per muscle over time: working sets per primary muscle, counted per week or per
// month, for the "Sets per muscle" chart and its list.
import { weekStart } from './progress';

/** One finished workout: working sets per primary muscle (library value, e.g. "chest"). */
export type MuscleWorkout = { startedAt: string; muscles: Record<string, number> };

export type Unit = 'week' | 'month';

export const SPANS = [
  { key: '3m', label: 'Last 3 months', months: 3 },
  { key: '6m', label: 'Last 6 months', months: 6 },
  { key: '1y', label: 'Last year', months: 12 },
  { key: 'all', label: 'All time', months: 0 },
] as const;
export type SpanKey = (typeof SPANS)[number]['key'];

export type MuscleSeries = { muscle: string; values: number[]; total: number };

const bucketStart = (d: Date, unit: Unit) => (unit === 'week' ? weekStart(d) : new Date(d.getFullYear(), d.getMonth(), 1));
const next = (d: Date, unit: Unit) =>
  unit === 'week' ? new Date(d.getFullYear(), d.getMonth(), d.getDate() + 7) : new Date(d.getFullYear(), d.getMonth() + 1, 1);

/**
 * Buckets (weeks or months) from `months` ago — or the first workout, for all time —
 * up to now, and each muscle's sets per bucket. Muscles are sorted by total, most first;
 * muscles with no sets in the span are left out.
 */
export function muscleSeries(
  workouts: MuscleWorkout[],
  months: number,
  unit: Unit,
  now: number,
): { buckets: number[]; series: MuscleSeries[] } {
  const end = new Date(now);
  let from: Date;
  if (months > 0) {
    from = new Date(end.getFullYear(), end.getMonth() - months, end.getDate());
  } else {
    const first = Math.min(...workouts.map((w) => Date.parse(w.startedAt)));
    from = Number.isFinite(first) ? new Date(first) : end;
  }
  const buckets: number[] = [];
  for (let d = bucketStart(from, unit); d.getTime() <= now; d = next(d, unit)) buckets.push(d.getTime());
  if (!buckets.length) buckets.push(bucketStart(end, unit).getTime());

  const index = (t: number) => {
    // Last bucket starting at or before t.
    let lo = 0;
    let hi = buckets.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (buckets[mid] <= t) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };

  const byMuscle = new Map<string, number[]>();
  const fromT = months > 0 ? from.getTime() : -Infinity;
  for (const w of workouts) {
    const t = Date.parse(w.startedAt);
    if (t < fromT || t > now || t < buckets[0]) continue;
    const i = index(t);
    for (const [m, n] of Object.entries(w.muscles)) {
      if (!n) continue;
      let v = byMuscle.get(m);
      if (!v) byMuscle.set(m, (v = buckets.map(() => 0)));
      v[i] += n;
    }
  }
  const series = [...byMuscle]
    .map(([muscle, values]) => ({ muscle, values, total: values.reduce((a, b) => a + b, 0) }))
    .filter((s) => s.total > 0)
    .sort((a, b) => b.total - a.total || a.muscle.localeCompare(b.muscle));
  return { buckets, series };
}

/** Line colours for up to 12 muscles, distinct on dark and light backgrounds. */
export const SERIES_COLORS = [
  '#F97316',
  '#38BDF8',
  '#A78BFA',
  '#34D399',
  '#F472B6',
  '#FACC15',
  '#60A5FA',
  '#F87171',
  '#2DD4BF',
  '#C084FC',
  '#A3E635',
  '#FB923C',
];
