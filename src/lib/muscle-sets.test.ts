import { describe, expect, it } from 'vitest';

import { muscleSeries } from './muscle-sets';

const NOW = new Date(2026, 10, 30, 12).getTime(); // Mon 30 Nov 2026, local time
const at = (y: number, m: number, d: number) => new Date(y, m, d, 10).toISOString();

describe('muscleSeries', () => {
  it('counts sets per muscle per month, most-trained first', () => {
    const { buckets, series } = muscleSeries(
      [
        { startedAt: at(2026, 10, 3), muscles: { chest: 4, triceps: 3 } },
        { startedAt: at(2026, 10, 20), muscles: { chest: 5 } },
        { startedAt: at(2026, 9, 10), muscles: { lats: 6 } },
      ],
      3,
      'month',
      NOW,
    );
    // Aug, Sep, Oct, Nov
    expect(buckets).toHaveLength(4);
    expect(series.map((s) => s.muscle)).toEqual(['chest', 'lats', 'triceps']);
    expect(series[0].values).toEqual([0, 0, 0, 9]);
    expect(series[1].values).toEqual([0, 0, 6, 0]);
    expect(series[0].total).toBe(9);
  });

  it('leaves out workouts before the span', () => {
    const { series } = muscleSeries([{ startedAt: at(2025, 0, 1), muscles: { chest: 4 } }], 3, 'month', NOW);
    expect(series).toEqual([]);
  });

  it('buckets by week (Monday starts)', () => {
    const { buckets, series } = muscleSeries(
      [
        { startedAt: at(2026, 10, 23), muscles: { chest: 2 } }, // Mon 23 Nov
        { startedAt: at(2026, 10, 29), muscles: { chest: 3 } }, // Sun 29 Nov, same week
      ],
      1,
      'week',
      NOW,
    );
    // The week of 23 Nov has both; the last bucket is this week (from Mon 30 Nov), empty.
    expect(series[0].values.slice(-2)).toEqual([5, 0]);
    expect(new Date(buckets[buckets.length - 1]).getDay()).toBe(1);
  });

  it('starts all-time at the first workout', () => {
    const { buckets } = muscleSeries([{ startedAt: at(2026, 7, 15), muscles: { chest: 1 } }], 0, 'month', NOW);
    expect(buckets).toHaveLength(4); // Aug–Nov
  });

  it('copes with no workouts', () => {
    const { buckets, series } = muscleSeries([], 0, 'month', NOW);
    expect(buckets).toHaveLength(1);
    expect(series).toEqual([]);
  });
});
