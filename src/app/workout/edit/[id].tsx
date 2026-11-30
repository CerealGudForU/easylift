// Edit a finished workout. Looks and works like Edit routine (same header, fields,
// exercise cards, open-a-set steppers, set types, exercise menu), plus the start time,
// duration and photos, minus the rest timer and checkboxes. Changes are a draft until
// Save; photos are added or removed straight away, as on the summary.
import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useMemo, useRef, useState, type ComponentRef, type RefObject } from 'react';
import { KeyboardAvoidingView, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WorkoutPhotos } from '@/components/social/workout-photo';
import { ActionSheet, type SheetAction } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { TextField } from '@/components/ui/text-field';
import { EnsureVisibleContext, type ViewRef } from '@/components/workout/ensure-visible';
import { ExerciseCard } from '@/components/workout/exercise-card';
import { carried, type WorkoutExercise } from '@/components/workout/types';
import { DurationSheet, StartSheet } from '@/components/workout/when-sheet';
import { deleteWorkout, draftExercise, loadWorkoutDraft, saveWorkoutEdit, type WorkoutDraft } from '@/lib/data/actions';
import { dependsOn, lastPerformance, useWorkoutData } from '@/lib/data/queries';
import { uuid } from '@/lib/data/store';
import type { SetType } from '@/lib/data/types';
import { equipmentLabel } from '@/lib/exercise-labels';
import { formatDuration, formatWorkoutDate } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import { goBack } from '@/lib/nav';
import { pickResult } from '@/lib/pick-result';
import { afterOwnWorkoutChange } from '@/lib/social';
import { radius, size, space, useColors } from '@/theme';

const SET_TYPE_CYCLE: SetType[] = ['normal', 'warmup', 'failure', 'drop'];

type DraftExercise = WorkoutDraft['exercises'][number];
type Sheet = { title?: string; message?: string; actions: SheetAction[] } | null;

export default function EditWorkoutScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [draft, setDraft] = useState<WorkoutDraft | null>(() => loadWorkoutDraft(id));
  const [sheet, setSheet] = useState<Sheet>(null);
  const [when, setWhen] = useState<'start' | 'duration' | null>(null);
  const [openSetId, setOpenSetId] = useState<string | null>(null);
  const data = useWorkoutData();

  // Coming back from the exercise picker: append what was picked.
  useFocusEffect(
    useCallback(() => {
      const picked = pickResult.take();
      if (picked?.length) setDraft((d) => (d ? { ...d, exercises: [...d.exercises, ...picked.map(draftExercise)] } : d));
    }, []),
  );

  const patch = (fn: (d: WorkoutDraft) => WorkoutDraft) => setDraft((d) => (d ? fn(d) : d));
  const patchEx = (exId: string, fn: (x: DraftExercise) => DraftExercise) =>
    patch((d) => ({ ...d, exercises: d.exercises.map((x) => (x.id === exId ? fn(x) : x)) }));
  const patchSet = (exId: string, setId: string, fn: (s: DraftExercise['sets'][number]) => DraftExercise['sets'][number]) =>
    patchEx(exId, (x) => ({ ...x, sets: x.sets.map((s) => (s.id === setId ? fn(s) : s)) }));
  const move = (i: number, dir: -1 | 1) =>
    patch((d) => {
      const list = [...d.exercises];
      [list[i], list[i + dir]] = [list[i + dir], list[i]];
      return { ...d, exercises: list };
    });

  // PREVIOUS shows the session of each exercise before this workout.
  const cards: WorkoutExercise[] = useMemo(() => {
    dependsOn(data); // recompute when workout data changes
    if (!draft) return [];
    return draft.exercises.map((x) => {
      const ex = data.e.get(x.exerciseId);
      const last = lastPerformance(x.exerciseId, draft.id, draft.startedAt);
      const hints = carried(x.sets);
      return {
        id: x.id,
        name: ex?.name ?? 'Exercise',
        equipment: ex?.equipment ? equipmentLabel(ex.equipment) : '',
        restSeconds: x.restSeconds,
        sets: x.sets.map((s, i) => {
          const p = last?.sets[i];
          return {
            hint: hints[i],
            id: s.id,
            type: s.type,
            weightKg: s.weightKg,
            reps: s.reps,
            done: false,
            previous: p && p.reps != null ? { weightKg: p.weight_kg ?? 0, reps: p.reps } : undefined,
          };
        }),
      };
    });
  }, [draft, data]);

  // Keep the open set fully on screen (same as the workout screen).
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const contentRef = useRef<ViewRef>(null);
  const scrollY = useRef(0);
  const viewportH = useRef(0);
  const ensureVisible = useCallback((ref: RefObject<ViewRef | null>) => {
    const target = ref.current;
    const content = contentRef.current;
    if (!target || !content) return;
    target.measureLayout(content, (_x, y, _w, h) => {
      const top = y + space.lg;
      const visibleBottom = scrollY.current + viewportH.current - space.lg;
      if (top + h > visibleBottom) {
        scrollRef.current?.scrollTo({ y: top + h - viewportH.current + space.xl, animated: true });
      } else if (top < scrollY.current) {
        scrollRef.current?.scrollTo({ y: Math.max(0, top - space.md), animated: true });
      }
    });
  }, []);

  if (!draft) {
    return (
      <View style={[styles.screen, styles.missing, { backgroundColor: c.bg }]}>
        <Text variant="body" tone="textSecondary">
          This workout isn&apos;t available.
        </Text>
        <Button label="Back" onPress={goBack} />
      </View>
    );
  }

  const canSave = draft.exercises.some((x) => x.sets.length > 0);
  const save = () => {
    if (!canSave) return;
    // Blank sets are saved with the values they show (inherited from the set above).
    const filled = draft.exercises.map((x) => {
      const hints = carried(x.sets);
      return {
        ...x,
        sets: x.sets.map((s, i) =>
          s.reps == null && hints[i] ? { ...s, weightKg: s.weightKg ?? hints[i]!.weightKg, reps: hints[i]!.reps } : s,
        ),
      };
    });
    saveWorkoutEdit({ ...draft, exercises: filled });
    afterOwnWorkoutChange(draft.id, false);
    haptic.success();
    goBack();
  };

  const remove = () => {
    deleteWorkout(draft.id);
    afterOwnWorkoutChange(draft.id, true);
    // Back past this workout's own screens (summary, post) to where you came from.
    router.dismissAll();
  };

  const exerciseMenu = (x: WorkoutExercise, i: number) =>
    setSheet({
      title: x.name,
      actions: [
        ...(i > 0 ? [{ label: 'Move up', icon: 'arrow-up' as const, onPress: () => move(i, -1) }] : []),
        ...(i < draft.exercises.length - 1 ? [{ label: 'Move down', icon: 'arrow-down' as const, onPress: () => move(i, 1) }] : []),
        {
          label: 'Remove exercise',
          icon: 'trash-can-outline',
          destructive: true,
          onPress: () => patch((d) => ({ ...d, exercises: d.exercises.filter((it) => it.id !== x.id) })),
        },
      ],
    });

  return (
    <KeyboardAvoidingView behavior="padding" style={[styles.screen, { backgroundColor: c.bg, paddingTop: insets.top + space.sm }]}>
      <View style={[styles.top, { borderBottomColor: c.border }]}>
        <Pressable onPress={goBack} hitSlop={12} accessibilityRole="button" accessibilityLabel="Cancel">
          <Icon name="close" size={26} color={c.textSecondary} />
        </Pressable>
        <Text variant="title" style={styles.flex}>
          Edit workout
        </Text>
        <Button label="Save" variant="primary" compact disabled={!canSave} onPress={save} />
      </View>

      <EnsureVisibleContext.Provider value={ensureVisible}>
        <ScrollView
          ref={scrollRef}
          onLayout={(e) => (viewportH.current = e.nativeEvent.layout.height)}
          onScroll={(e) => (scrollY.current = e.nativeEvent.contentOffset.y)}
          scrollEventThrottle={32}
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxxl }]}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag">
          <View ref={contentRef} style={styles.stack}>
            <TextField
              label="Workout name"
              value={draft.title}
              onChangeText={(title) => patch((d) => ({ ...d, title }))}
              autoCapitalize="sentences"
              maxLength={80}
            />

            <View style={styles.pair}>
              <FieldButton label="Started" value={formatWorkoutDate(draft.startedAt)} onPress={() => setWhen('start')} />
              <FieldButton label="Duration" value={formatDuration(draft.durationS)} onPress={() => setWhen('duration')} />
            </View>

            <View style={styles.photos}>
              <Text variant="caption" tone="textSecondary">
                PHOTOS
              </Text>
              <WorkoutPhotos workoutId={draft.id} />
            </View>

            {cards.map((x, i) => (
              <ExerciseCard
                key={x.id}
                exercise={x}
                expandedSetId={openSetId}
                onExpandSet={setOpenSetId}
                onCollapseSet={() => setOpenSetId(null)}
                onChangeSet={(setId, p) =>
                  patchSet(x.id, setId, (s) => ({
                    ...s,
                    ...(p.weightKg !== undefined ? { weightKg: p.weightKg } : {}),
                    ...(p.reps !== undefined ? { reps: p.reps } : {}),
                  }))
                }
                onPressSetType={(setId) =>
                  patchSet(x.id, setId, (s) => ({
                    ...s,
                    type: SET_TYPE_CYCLE[(SET_TYPE_CYCLE.indexOf(s.type) + 1) % SET_TYPE_CYCLE.length],
                  }))
                }
                // A new set copies the one above and opens, ready to adjust.
                onAddSet={() => {
                  const newId = uuid();
                  patchEx(x.id, (it) => {
                    const last = it.sets[it.sets.length - 1];
                    return { ...it, sets: [...it.sets, { id: newId, type: 'normal', weightKg: last?.weightKg ?? null, reps: last?.reps ?? null }] };
                  });
                  setOpenSetId(newId);
                }}
                onDeleteSet={(setId) => {
                  patchEx(x.id, (it) => ({ ...it, sets: it.sets.filter((s) => s.id !== setId) }));
                  setOpenSetId(null);
                }}
                onPressMenu={() => exerciseMenu(x, i)}
              />
            ))}

            <Button
              label="Add exercise"
              icon="plus"
              variant={draft.exercises.length === 0 ? 'primary' : 'secondary'}
              onPress={() =>
                router.push({
                  pathname: '/exercises/pick',
                  params: { for: 'edit', current: draft.exercises.map((x) => x.exerciseId).join(',') },
                })
              }
            />
            <Button
              label="Delete workout"
              variant="destructive"
              onPress={() =>
                setSheet({
                  title: 'Delete workout?',
                  message: 'It will be removed from your history, stats and your friends’ feeds. This can’t be undone.',
                  actions: [{ label: 'Delete workout', icon: 'trash-can-outline', destructive: true, onPress: remove }],
                })
              }
            />
          </View>
        </ScrollView>
      </EnsureVisibleContext.Provider>

      <StartSheet
        visible={when === 'start'}
        value={draft.startedAt}
        onDone={(startedAt) => patch((d) => ({ ...d, startedAt }))}
        onClose={() => setWhen(null)}
      />
      <DurationSheet
        visible={when === 'duration'}
        value={draft.durationS}
        onDone={(durationS) => patch((d) => ({ ...d, durationS }))}
        onClose={() => setWhen(null)}
      />
      <ActionSheet
        visible={!!sheet}
        title={sheet?.title}
        message={sheet?.message}
        actions={sheet?.actions ?? []}
        onClose={() => setSheet(null)}
      />
    </KeyboardAvoidingView>
  );
}

/** Looks like a text field, but opens a picker. */
function FieldButton({ label, value, onPress }: { label: string; value: string; onPress: () => void }) {
  const c = useColors();
  return (
    <View style={styles.field}>
      <Text variant="caption" tone="textSecondary">
        {label.toUpperCase()}
      </Text>
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value}. Change`}
        style={({ pressed }) => [styles.fieldBox, { backgroundColor: c.field, opacity: pressed ? 0.8 : 1 }]}>
        <Text variant="body" numberOfLines={1} style={styles.flex}>
          {value}
        </Text>
        <Icon name="chevron-down" size={20} color={c.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  missing: { alignItems: 'center', justifyContent: 'center', gap: space.lg, padding: space.lg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingBottom: space.sm,
    minHeight: size.touch,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  flex: { flex: 1 },
  content: { padding: space.lg },
  stack: { gap: space.lg },
  pair: { flexDirection: 'row', gap: space.sm },
  field: { flex: 1, gap: space.xs },
  fieldBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    minHeight: size.touch + 4,
    paddingHorizontal: space.md,
    borderRadius: radius.control,
  },
  photos: { gap: space.xs },
});
