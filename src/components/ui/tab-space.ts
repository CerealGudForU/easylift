// The tab bar (and the workout bar above it while a workout runs) floats over the tab
// screens as rounded pills, so the screens scroll underneath and show around them. Tab screens add this to their bottom padding so their last rows can
// scroll clear of both.
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useActiveWorkout } from '@/lib/data/queries';

/** Height of the tab bar pill. */
export const TAB_PILL = 64;
/** Height of the workout bar pill. */
export const WORKOUT_PILL = 60;
/** Gap between the pills, and between them and the screen edges. */
export const BAR_GAP = 8;

export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  const active = !!useActiveWorkout();
  return insets.bottom + BAR_GAP + TAB_PILL + (active ? WORKOUT_PILL + BAR_GAP : 0) + BAR_GAP;
}
