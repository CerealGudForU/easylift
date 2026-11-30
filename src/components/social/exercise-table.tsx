// The exercises in a post: a muscle-group dot and the name on the left, then the sets and
// the reps (a range when they differ) in boxes under "Sets" and "Reps" labels. A legend
// below names the muscle groups the dots stand for.
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { equipmentLabel } from '@/lib/exercise-labels';
import { GROUP_COLOR, GROUP_LABEL, GROUPS, groupOf } from '@/lib/muscle-groups';
import { radius, space, useColors } from '@/theme';

export type TableRow = {
  name: string;
  equipment?: string | null;
  muscle?: string | null;
  sets: number;
  minReps?: number | null;
  maxReps?: number | null;
};

const BOX = 56;
const DOT = 8;

/** "8", "10–12", or "–" when no reps were logged. */
export function repsLabel(min?: number | null, max?: number | null): string {
  if (min == null || max == null) return '–';
  return min === max ? String(min) : `${min}–${max}`;
}

export function ExerciseTable({ rows, more }: { rows: TableRow[]; more: number }) {
  const c = useColors();
  if (!rows.length) return null;
  const groups = GROUPS.filter((g) => rows.some((r) => groupOf(r.muscle) === g));

  return (
    <View style={styles.wrap}>
      <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="caption" tone="textMuted" style={[styles.name, styles.headName]}>
          Exercise
        </Text>
        <Text variant="caption" tone="textMuted" style={styles.head}>
          Sets
        </Text>
        <Text variant="caption" tone="textMuted" style={styles.head}>
          Reps
        </Text>
      </View>
      {rows.map((r, i) => {
        const g = groupOf(r.muscle);
        const reps = repsLabel(r.minReps, r.maxReps);
        // "(Barbell)" after the name, unless the name already says it ("Smith Machine Bench Press").
        const label = r.equipment ? equipmentLabel(r.equipment) : null;
        const equipment = label && !r.name.toLowerCase().includes(label.toLowerCase()) && label !== 'Other' ? label : null;
        return (
          <View
            key={i}
            style={styles.row}
            accessible
            accessibilityLabel={`${r.name}${equipment ? `, ${equipment}` : ''}: ${r.sets} ${r.sets === 1 ? 'set' : 'sets'}, ${reps === '–' ? 'no reps' : `${reps} reps`}${g ? `, ${GROUP_LABEL[g]}` : ''}`}>
            <View style={[styles.dot, { backgroundColor: g ? GROUP_COLOR[g] : c.border }]} />
            <Text variant="body" numberOfLines={1} style={styles.name}>
              {r.name}
              {equipment ? (
                <Text variant="body" tone="textMuted">
                  {' '}({equipment})
                </Text>
              ) : null}
            </Text>
            <View style={[styles.box, { backgroundColor: c.field }]}>
              <Text variant="label">{r.sets}</Text>
            </View>
            <View style={[styles.box, { backgroundColor: c.field }]}>
              <Text variant="label">{reps}</Text>
            </View>
          </View>
        );
      })}
      {more > 0 ? (
        <Text variant="label" tone="textMuted" style={styles.more}>
          See {more} more {more === 1 ? 'exercise' : 'exercises'}
        </Text>
      ) : null}
      {groups.length ? (
        <View style={styles.legend} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          {groups.map((g) => (
            <View key={g} style={styles.legendItem}>
              <View style={[styles.dot, { backgroundColor: GROUP_COLOR[g] }]} />
              <Text variant="caption" tone="textMuted">
                {GROUP_LABEL[g]}
              </Text>
            </View>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 34 },
  dot: { width: DOT, height: DOT, borderRadius: DOT / 2 },
  name: { flex: 1, minWidth: 0 },
  headName: { paddingLeft: DOT + space.sm },
  head: { width: BOX, textAlign: 'center' },
  box: { width: BOX, alignItems: 'center', justifyContent: 'center', paddingVertical: 5, borderRadius: radius.control - 2 },
  more: { paddingTop: space.xs },
  legend: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.md, rowGap: space.xs, paddingTop: space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
