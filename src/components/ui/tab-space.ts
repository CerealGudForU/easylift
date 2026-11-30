// The tab bar (and the workout bar above it while a workout runs) floats over the tab
// screens, so the screens scroll underneath and only the rounded workout bar covers
// them, not a strip. Tab screens add this to their bottom padding so their last rows can
// scroll clear of both.
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useActiveWorkout } from '@/lib/data/queries';

/** Height of the row of tabs, above the safe-area inset. */
export const TAB_ROW = 56;
/** The workout bar with the gap around it. */
export const WORKOUT_BAR_SPACE = 76;

export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  const active = !!useActiveWorkout();
  return insets.bottom + TAB_ROW + (active ? WORKOUT_BAR_SPACE : 0);
}
