import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { ActionSheet } from '@/components/ui/action-sheet';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { deleteWorkout } from '@/lib/data/actions';
import { dependsOn, exercisesOf, setsOf, useActiveWorkout, useWorkoutData } from '@/lib/data/queries';
import { formatClock } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { restTimer, useRest } from '@/lib/rest-timer';
import { useNow } from '@/lib/use-now';
import { radius, size, space, useColors } from '@/theme';

/**
 * "Workout in progress" pill above the tab bar while a workout is minimised: open it on
 * the left, the live timer and current exercise in the middle, discard on the right.
 *
 * The outer View is always mounted (empty when there's no workout). If the bar itself
 * came and went, the tab bar beside it would shift position, and on Android (Fabric)
 * the next tab switch then crashed with "addViewAt: … The specified child already has
 * a parent" while re-parenting the tab icons.
 */
export function ActiveWorkoutBar() {
  const active = useActiveWorkout();
  return (
    <View collapsable={false}>
      {active ? <Bar id={active.id} title={active.title} startedAt={Date.parse(active.started_at)} /> : null}
    </View>
  );
}

function Bar({ id, title, startedAt }: { id: string; title: string; startedAt: number }) {
  const c = useColors();
  const now = useNow(1000);
  const rest = useRest();
  const data = useWorkoutData();
  const [confirm, setConfirm] = useState(false);
  const restLeft = rest ? Math.max(0, Math.ceil((rest.endsAt - now) / 1000)) : 0;

  // The exercise you're on: the first one with a set still to do, else the last one.
  const current = useMemo(() => {
    dependsOn(data);
    const list = exercisesOf(id);
    const on = list.find((x) => setsOf(x.id).some((s) => !s.completed_at)) ?? list[list.length - 1];
    return on ? (data.e.get(on.exercise_id)?.name ?? null) : null;
  }, [data, id]);

  const open = () => router.push('/workout/active');
  const discard = () => {
    haptic.select();
    restTimer.stop();
    deleteWorkout(id);
  };
  const detail = restLeft > 0 ? `Rest ${formatClock(restLeft)}` : (current ?? 'No exercises yet');

  return (
    <View style={styles.wrap} pointerEvents="box-none">
      <View style={[styles.pill, { backgroundColor: c.surfaceRaised, borderColor: c.border }]}>
        <Pressable
          onPress={open}
          accessibilityRole="button"
          accessibilityLabel={`Workout in progress, ${title}, ${formatClock((now - startedAt) / 1000)}. Open`}
          style={({ pressed }) => [styles.main, { opacity: pressed ? 0.75 : 1 }]}>
          <View style={[styles.round, { backgroundColor: c.field }]}>
            <Icon name="chevron-up" size={26} color={c.text} />
          </View>
          <View style={styles.flex}>
            <View style={styles.line}>
              <View style={[styles.live, { backgroundColor: c.successText }]} />
              <Text variant="headline" numberOfLines={1} style={styles.shrink}>
                {title}
              </Text>
              <Text variant="headline" tone="textSecondary" style={styles.clock}>
                {formatClock((now - startedAt) / 1000)}
              </Text>
            </View>
            <Text variant="label" tone={restLeft > 0 ? 'accent' : 'textSecondary'} numberOfLines={1}>
              {detail}
            </Text>
          </View>
        </Pressable>
        <Pressable
          onPress={() => setConfirm(true)}
          hitSlop={4}
          accessibilityRole="button"
          accessibilityLabel="Discard workout"
          style={({ pressed }) => [styles.round, { backgroundColor: c.field, opacity: pressed ? 0.7 : 1 }]}>
          <Icon name="trash-can-outline" size={24} color={c.danger} />
        </Pressable>
      </View>

      <ActionSheet
        visible={confirm}
        title="Discard workout?"
        message="Everything logged in this workout will be deleted."
        actions={[{ label: 'Discard workout', icon: 'trash-can-outline', destructive: true, onPress: discard }]}
        onClose={() => setConfirm(false)}
      />
    </View>
  );
}

const ROUND = size.touch;

const styles = StyleSheet.create({
  wrap: { paddingHorizontal: space.sm, paddingVertical: space.sm },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    padding: 6,
    borderRadius: radius.pill,
    borderWidth: StyleSheet.hairlineWidth,
    // Lifts it off whatever scrolls underneath.
    boxShadow: '0 6px 18px rgba(0,0,0,0.45)',
  },
  main: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md },
  round: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1, minWidth: 0 },
  line: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  live: { width: 8, height: 8, borderRadius: 4 },
  shrink: { flexShrink: 1 },
  clock: { fontVariant: ['tabular-nums'] },
});
