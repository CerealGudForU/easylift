export type SetType = 'warmup' | 'normal' | 'failure' | 'drop';

export type WorkoutSet = {
  id: string;
  type: SetType;
  weightKg: number | null;
  reps: number | null;
  done: boolean;
  /** Same set position from the last session of this exercise. */
  previous?: { weightKg: number; reps: number };
  /** Suggested values when there's no previous: the set above it in this workout. */
  hint?: { weightKg: number; reps: number };
};

export type WorkoutExercise = {
  id: string;
  name: string;
  /** Equipment label, or "" when the exercise has none. */
  equipment: string;
  restSeconds: number;
  sets: WorkoutSet[];
};

/** Normal sets are numbered 1, 2, 3…; other types show their letter. */
export function setLabels(sets: WorkoutSet[]): string[] {
  let n = 0;
  return sets.map((s) =>
    s.type === 'warmup' ? 'W' : s.type === 'failure' ? 'F' : s.type === 'drop' ? 'D' : String(++n),
  );
}

type Values = { weightKg: number; reps: number };

/**
 * For each set, what a blank set inherits: the values of the set above it (its own, or
 * what it inherited). Warm-ups only pass values to other warm-ups. Same rule as the
 * workout screen, so "60 x 10" then two blank sets means 3 x 60 x 10. Used by the
 * routine editor and the editor for finished workouts.
 */
export function carried(sets: { type: SetType; weightKg: number | null; reps: number | null }[]): (Values | undefined)[] {
  const carry: Partial<Record<'warmup' | 'work', Values>> = {};
  return sets.map((s) => {
    const kind = s.type === 'warmup' ? 'warmup' : 'work';
    const hint = carry[kind];
    if (s.reps != null) carry[kind] = { weightKg: s.weightKg ?? 0, reps: s.reps };
    return hint;
  });
}
