// A finished exercise's sets, read-only, in the same SET / KG / REPS columns and number
// style as the workout and routine editors. Used wherever whole set lists are shown
// (calendar day posts, posts, the workout summary, exercise history). A bodyweight
// exercise (no weight on any set) drops the KG column.
import { StyleSheet, View } from 'react-native';

import { Text } from '@/components/ui/text';
import { formatNumber } from '@/lib/format';
import { useColors } from '@/theme';

import { setLabels, type WorkoutSet } from './types';

export type TableSet = { id: string; type: string; weightKg: number | null; reps: number | null };

const COL_SET = 36;
const COL_VALUE = 72;

export function SetTable({ sets, compact }: { sets: TableSet[]; compact?: boolean }) {
  const c = useColors();
  if (!sets.length) return null;
  const labels = setLabels(sets.map((s) => ({ id: s.id, type: s.type as WorkoutSet['type'], weightKg: null, reps: null, done: true })));
  const weighted = sets.some((s) => (s.weightKg ?? 0) > 0);
  const labelColor = (type: string) =>
    type === 'warmup' ? c.setWarmup : type === 'failure' ? c.danger : type === 'drop' ? c.setDrop : c.text;
  const rowHeight = compact ? 30 : 36;

  return (
    <View>
      <View style={styles.row} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        <Text variant="caption" tone="textMuted" style={styles.colSet}>
          SET
        </Text>
        <View style={styles.flex} />
        {weighted ? (
          <Text variant="caption" tone="textMuted" style={styles.colValue}>
            KG
          </Text>
        ) : null}
        <Text variant="caption" tone="textMuted" style={styles.colValue}>
          REPS
        </Text>
      </View>
      {sets.map((s, i) => (
        <View
          key={s.id}
          style={[styles.row, { minHeight: rowHeight }]}
          accessible
          accessibilityLabel={`Set ${labels[i]}: ${weighted ? `${formatNumber(s.weightKg ?? 0)} kilograms, ` : ''}${s.reps ?? 0} reps`}>
          <Text variant="numeric" style={[styles.colSet, styles.label, { color: labelColor(s.type) }]}>
            {labels[i]}
          </Text>
          <View style={styles.flex} />
          {weighted ? (
            <Text variant="numeric" style={styles.colValue}>
              {s.weightKg ? formatNumber(s.weightKg) : '–'}
            </Text>
          ) : null}
          <Text variant="numeric" style={styles.colValue}>
            {s.reps ?? 0}
          </Text>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  flex: { flex: 1 },
  colSet: { width: COL_SET, textAlign: 'center' },
  label: { fontSize: 18 },
  colValue: { width: COL_VALUE, textAlign: 'center' },
});
