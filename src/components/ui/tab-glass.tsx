// Liquid glass: the tab bar floats over the tab screens and blurs them. Each tab
// screen is wrapped in a BlurTargetView (Android blurs only what's inside one), and the
// tab bar looks up the open tab's target here. Tab screens leave room at the bottom with
// useTabBarSpace() so their last rows can scroll clear of the floating bar.
import { BlurTargetView } from 'expo-blur';
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactElement, type RefObject } from 'react';
import { StyleSheet } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useActiveWorkout } from '@/lib/data/queries';

import type { GlassTarget } from './glass';

export const TAB_PILL = 64;
export const WORKOUT_PILL = 60;
export const BAR_GAP = 8;

const targets = new Map<string, RefObject<GlassTarget | null>>();
const listeners = new Set<() => void>();
let version = 0;
const emit = () => {
  version++;
  for (const l of listeners) l();
};

/** The blur target of a tab screen, by route key (undefined until it has mounted). */
export function useTabTarget(routeKey: string): RefObject<GlassTarget | null> | undefined {
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => version,
    () => version,
  );
  return targets.get(routeKey);
}

/** Navigator `screenLayout`: wraps a tab screen so the floating tab bar can blur it. */
export function TabScreenLayout({ route, children }: { route: { key: string }; children: ReactElement }) {
  const ref = useRef<GlassTarget | null>(null);
  useLayoutEffect(() => {
    targets.set(route.key, ref);
    emit();
    return () => {
      targets.delete(route.key);
      emit();
    };
  }, [route.key]);
  return (
    <BlurTargetView ref={ref} style={styles.fill}>
      {children}
    </BlurTargetView>
  );
}

/** Bottom padding a tab screen needs so its content can scroll above the floating bar. */
export function useTabBarSpace(): number {
  const insets = useSafeAreaInsets();
  const active = !!useActiveWorkout();
  return insets.bottom + BAR_GAP + TAB_PILL + (active ? WORKOUT_PILL + BAR_GAP : 0) + BAR_GAP;
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
