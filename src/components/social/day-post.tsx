// One of your workouts as a post, for the Calendar's chosen day: its photos (swipe sideways),
// then the workout itself with every exercise and set. Built from the device copy, so it
// works offline (photos need a connection). Tapping the header opens the full post with
// likes and comments.
import { router } from 'expo-router';
import { useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { PhotoCarousel } from '@/components/social/workout-photo';
import { setLabels } from '@/components/workout/types';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { dependsOn, exercisesOf, setsOf, useWorkoutData, workoutStats } from '@/lib/data/queries';
import { formatDuration, formatNumber } from '@/lib/format';
import { useWorkoutPhotos } from '@/lib/photos';
import { radius, space, useColors } from '@/theme';

export function DayPost({ workoutId }: { workoutId: string }) {
  const c = useColors();
  const data = useWorkoutData();
  const photos = useWorkoutPhotos(workoutId);

  const view = useMemo(() => {
    dependsOn(data); // recompute when workout data changes
    const w = data.w.get(workoutId);
    if (!w || w.deleted_at) return null;
    return {
      title: w.title,
      startedAt: w.started_at,
      stats: workoutStats(workoutId),
      exercises: exercisesOf(workoutId)
        .map((we) => ({
          id: we.id,
          exerciseId: we.exercise_id,
          name: data.e.get(we.exercise_id)?.name ?? 'Exercise',
          sets: setsOf(we.id).filter((s) => s.completed_at),
        }))
        .filter((x) => x.sets.length),
    };
  }, [data, workoutId]);
  if (!view) return null;

  const time = new Date(view.startedAt).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  const open = () => router.push({ pathname: '/post/[id]', params: { id: workoutId } });

  return (
    <View style={[styles.card, { backgroundColor: c.surface }]}>
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${view.title}, ${time}. Open the post`}
        style={({ pressed }) => [styles.head, { opacity: pressed ? 0.75 : 1 }]}>
        <View style={styles.flex}>
          <Text variant="headline" numberOfLines={1}>
            {view.title}
          </Text>
          <Text variant="label" tone="textSecondary">
            {time} · {formatDuration(view.stats.durationS)} · {formatNumber(Math.round(view.stats.volumeKg))} kg ·{' '}
            {view.stats.sets} sets
          </Text>
        </View>
        <Icon name="chevron-right" size={22} color={c.textMuted} />
      </Pressable>

      {photos.data?.length ? <PhotoCarousel photos={photos.data} label={view.title} /> : null}

      {view.exercises.map((x) => {
        const labels = setLabels(x.sets.map((s) => ({ id: s.id, type: s.set_type, weightKg: null, reps: null, done: true })));
        return (
          <View key={x.id} style={styles.exercise}>
            <Pressable
              onPress={() => router.push({ pathname: '/exercises/[id]', params: { id: x.exerciseId } })}
              accessibilityRole="button"
              accessibilityLabel={`${x.name}, see progress`}
              hitSlop={6}>
              <Text variant="headline" tone="accent" numberOfLines={1}>
                {x.name}
              </Text>
            </Pressable>
            {x.sets.map((s, i) => (
              <View key={s.id} style={styles.setRow}>
                <Text variant="label" tone={s.set_type === 'warmup' ? 'textMuted' : 'textSecondary'} style={styles.setLabel}>
                  {labels[i]}
                </Text>
                <Text variant="body">
                  {s.weight_kg ? `${formatNumber(s.weight_kg)} kg × ${s.reps ?? 0}` : `${s.reps ?? 0} reps`}
                </Text>
              </View>
            ))}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: radius.card, borderCurve: 'continuous', padding: space.md, gap: space.md },
  head: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 44 },
  flex: { flex: 1, gap: 2 },
  exercise: { gap: 2 },
  setRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, minHeight: 26 },
  setLabel: { width: 24, textAlign: 'center' },
});
