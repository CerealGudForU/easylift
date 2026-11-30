// Per finished workout: its totals and working sets per primary muscle. Feeds the Muscle
// distribution and Sets per muscle pages (both count a set toward its exercise's main
// muscle only; warm-ups don't count).
import { useMemo } from 'react';

import { dependsOn, exercisesOf, setsOf, useHistory, useWorkoutData, workoutStats, type WorkoutStats } from './queries';

export type WorkoutMuscles = WorkoutStats & { startedAt: string; muscles: Record<string, number> };

export function useWorkoutMuscles(): WorkoutMuscles[] {
  const history = useHistory();
  const data = useWorkoutData();
  return useMemo(() => {
    dependsOn(data); // recompute when workout data changes
    return history.map((w) => {
      const muscles: Record<string, number> = {};
      for (const we of exercisesOf(w.id)) {
        const m = data.e.get(we.exercise_id)?.primary_muscle;
        if (!m) continue;
        const n = setsOf(we.id).filter((s) => s.completed_at && s.set_type !== 'warmup').length;
        if (n) muscles[m] = (muscles[m] ?? 0) + n;
      }
      return { startedAt: w.started_at, ...workoutStats(w.id), muscles };
    });
  }, [history, data]);
}
