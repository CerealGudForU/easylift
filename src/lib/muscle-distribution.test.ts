import { describe, expect, it } from 'vitest';

import { distribution, radarScale, type DistWorkout } from './muscle-distribution';
import { groupOf } from './muscle-groups';

const NOW = Date.parse('2026-11-30T12:00:00Z');
const daysAgo = (d: number) => new Date(NOW - d * 86_400_000).toISOString();
const w = (d: number, groups: DistWorkout['groups'], sets = 5): DistWorkout => ({
  startedAt: daysAgo(d),
  durationS: 3600,
  volumeKg: 1000,
  sets,
  groups,
});

describe('groupOf', () => {
  it('maps library muscles to the six groups', () => {
    expect(groupOf('lats')).toBe('back');
    expect(groupOf('middle back')).toBe('back');
    expect(groupOf('abdominals')).toBe('core');
    expect(groupOf('quadriceps')).toBe('legs');
    expect(groupOf('triceps')).toBe('arms');
    expect(groupOf('cardio')).toBeNull();
    expect(groupOf(null)).toBeNull();
  });
});

describe('distribution', () => {
  it('splits workouts into this period and the one before', () => {
    const { current, previous } = distribution(
      [w(1, { chest: 4 }), w(6, { back: 3 }), w(8, { chest: 2 }), w(20, { legs: 9 })],
      7,
      NOW,
    );
    expect(current.workouts).toBe(2);
    expect(current.groups.chest).toBe(4);
    expect(current.groups.back).toBe(3);
    expect(current.durationS).toBe(7200);
    expect(previous.workouts).toBe(1);
    expect(previous.groups.chest).toBe(2);
    // 20 days ago is outside both 7-day periods.
    expect(previous.groups.legs).toBe(0);
  });

  it('scales the radar to the largest group across both periods', () => {
    const { current, previous } = distribution([w(1, { chest: 4 }), w(10, { back: 8 })], 7, NOW);
    const r = radarScale(current, previous);
    // GROUPS order: back, chest, core, shoulders, arms, legs
    expect(r.current).toEqual([0, 0.5, 0, 0, 0, 0]);
    expect(r.previous).toEqual([1, 0, 0, 0, 0, 0]);
  });

  it('draws nothing (not NaN) when there are no sets', () => {
    const { current, previous } = distribution([], 30, NOW);
    expect(radarScale(current, previous).current.every((v) => v === 0)).toBe(true);
  });
});
