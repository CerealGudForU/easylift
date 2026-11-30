// The six muscle groups used by the muscle distribution chart and the coloured dots in
// posts. Each exercise counts toward its primary muscle's group.

export const GROUPS = ['back', 'chest', 'core', 'shoulders', 'arms', 'legs'] as const;
export type MuscleGroup = (typeof GROUPS)[number];

const OF: Record<string, MuscleGroup> = {
  lats: 'back',
  'middle back': 'back',
  'lower back': 'back',
  traps: 'back',
  chest: 'chest',
  abdominals: 'core',
  shoulders: 'shoulders',
  biceps: 'arms',
  triceps: 'arms',
  forearms: 'arms',
  quadriceps: 'legs',
  hamstrings: 'legs',
  glutes: 'legs',
  calves: 'legs',
  adductors: 'legs',
  abductors: 'legs',
};

/** The group for a library muscle value, or null (full body, cardio, unknown). */
export const groupOf = (muscle: string | null | undefined): MuscleGroup | null => (muscle ? (OF[muscle] ?? null) : null);

export const GROUP_LABEL: Record<MuscleGroup, string> = {
  back: 'Back',
  chest: 'Chest',
  core: 'Core',
  shoulders: 'Shoulders',
  arms: 'Arms',
  legs: 'Legs',
};

/** Dot colours: distinct from each other and readable on both dark and light backgrounds. */
export const GROUP_COLOR: Record<MuscleGroup, string> = {
  chest: '#F97316',
  back: '#38BDF8',
  shoulders: '#A78BFA',
  arms: '#F472B6',
  legs: '#34D399',
  core: '#FACC15',
};
