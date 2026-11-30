// Sets per muscle: working sets per primary muscle over time (a line per muscle, by week
// or month), and a list of muscles with their sets. Tick a muscle to show or hide its
// line; tap the chart to read one week or month in the list. Local data, works offline.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Circle, Line, Path } from 'react-native-svg';

import { ChartFrame } from '@/components/charts/chart-frame';
import { ActionSheet } from '@/components/ui/action-sheet';
import { Icon } from '@/components/ui/icon';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { useWorkoutMuscles } from '@/lib/data/muscle-workouts';
import { muscleLabel } from '@/lib/exercise-labels';
import { muscleSeries, SERIES_COLORS, SPANS, type MuscleSeries, type SpanKey, type Unit } from '@/lib/muscle-sets';
import { useNow } from '@/lib/use-now';
import { radius, size, space, useColors } from '@/theme';

const DEFAULT_SHOWN = 6;
const INSET = 8;

const bucketLabel = (t: number, unit: Unit) =>
  new Date(t).toLocaleDateString(undefined, unit === 'month' ? { month: 'short', year: 'numeric' } : { day: 'numeric', month: 'short' });

export default function MuscleSetsScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const workouts = useWorkoutMuscles();
  const now = useNow(60 * 60 * 1000);
  const [spanKey, setSpan] = useState<SpanKey>('3m');
  const [unit, setUnit] = useState<Unit>('week');
  const [picker, setPicker] = useState<'span' | 'unit' | null>(null);
  // Muscles you've ticked or unticked; the rest follow the default (top 6 shown).
  const [toggled, setToggled] = useState<Record<string, boolean>>({});
  const [selected, setSelected] = useState<number | null>(null);
  const span = SPANS.find((s) => s.key === spanKey)!;

  const { buckets, series } = useMemo(() => muscleSeries(workouts, span.months, unit, now), [workouts, span.months, unit, now]);
  const colorOf = (i: number) => SERIES_COLORS[i % SERIES_COLORS.length];
  const shown = (s: MuscleSeries, i: number) => toggled[s.muscle] ?? i < DEFAULT_SHOWN;
  const visible = series.map((s, i) => ({ s, i })).filter(({ s, i }) => shown(s, i));
  const sel = selected != null && selected < buckets.length ? selected : null;
  const max = Math.max(1, ...visible.flatMap(({ s }) => s.values));

  const first = buckets[0];
  const last = buckets[buckets.length - 1];
  const listTitle =
    sel != null
      ? `Sets: ${unit === 'week' ? 'week of ' : ''}${bucketLabel(buckets[sel], unit)}`
      : `Sets: ${bucketLabel(first, unit)} – ${bucketLabel(last, unit)}`;

  const pick = (fn: () => void) => {
    fn();
    setSelected(null);
  };

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <ScreenHeader title="Sets per muscle" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxxl }]}>
        <View style={styles.pickers}>
          <Picker label={span.label} onPress={() => setPicker('span')} />
          <Picker label={unit === 'week' ? 'By week' : 'By month'} onPress={() => setPicker('unit')} />
        </View>

        {series.length ? (
          <ChartFrame
            min={0}
            max={max}
            fromZero
            formatTick={(v) => String(Math.round(v))}
            accessibilityLabel={`Working sets per muscle, ${span.label.toLowerCase()}, ${unit === 'week' ? 'by week' : 'by month'}: ${visible
              .map(({ s }) => `${muscleLabel(s.muscle)} ${s.total}`)
              .join(', ')}`}
            onSelect={(i) => setSelected(i)}
            hitTest={(x, g) => {
              if (buckets.length <= 1) return 0;
              const step = (g.right - g.left - 2 * INSET) / (buckets.length - 1);
              return Math.max(0, Math.min(buckets.length - 1, Math.round((x - g.left - INSET) / step)));
            }}
            xLabels={(g) =>
              buckets.length <= 1
                ? [{ x: (g.left + g.right) / 2, label: bucketLabel(first, unit) }]
                : [
                    { x: g.left + 40, label: bucketLabel(first, unit) },
                    { x: g.right - 40, label: bucketLabel(last, unit) },
                  ]
            }>
            {(g) => {
              const xOf = (i: number) =>
                buckets.length <= 1 ? (g.left + g.right) / 2 : g.left + INSET + (i / (buckets.length - 1)) * (g.right - g.left - 2 * INSET);
              const dots = buckets.length <= 26;
              return (
                <>
                  {sel != null ? (
                    <Line x1={xOf(sel)} x2={xOf(sel)} y1={g.top} y2={g.bottom} stroke={c.textMuted} strokeOpacity={0.6} strokeWidth={1.5} />
                  ) : null}
                  {visible.map(({ s, i }) => {
                    const d = s.values.map((v, k) => `${k ? 'L' : 'M'}${xOf(k)},${g.y(v)}`).join(' ');
                    return (
                      <Path key={s.muscle} d={d} stroke={colorOf(i)} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
                    );
                  })}
                  {dots
                    ? visible.map(({ s, i }) =>
                        s.values.map((v, k) => (
                          <Circle key={`${s.muscle}-${k}`} cx={xOf(k)} cy={g.y(v)} r={k === sel ? 4.5 : 3} fill={colorOf(i)} />
                        )),
                      )
                    : null}
                </>
              );
            }}
          </ChartFrame>
        ) : (
          <View style={[styles.empty, { backgroundColor: c.surface }]}>
            <Icon name="chart-line" size={28} color={c.accent} />
            <Text variant="body" tone="textSecondary" style={styles.center}>
              No workouts in this period yet.
            </Text>
          </View>
        )}

        {series.length ? (
          <View style={[styles.list, { backgroundColor: c.surface }]}>
            <View style={[styles.listHead, { borderBottomColor: c.border }]}>
              <Text variant="label" tone="textMuted" style={styles.flex}>
                Muscle
              </Text>
              <Pressable onPress={() => setSelected(null)} disabled={sel == null} accessibilityRole="button" accessibilityLabel={listTitle}>
                <Text variant="label" tone={sel != null ? 'accent' : 'textMuted'}>
                  {listTitle}
                </Text>
              </Pressable>
            </View>
            {series.map((s, i) => {
              const on = shown(s, i);
              const value = sel != null ? s.values[sel] : s.total;
              return (
                <Pressable
                  key={s.muscle}
                  onPress={() => setToggled((t) => ({ ...t, [s.muscle]: !on }))}
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: on }}
                  accessibilityLabel={`${muscleLabel(s.muscle)}, ${value} sets. ${on ? 'Shown' : 'Hidden'} on the chart`}
                  style={({ pressed }) => [styles.row, { borderBottomColor: c.border, opacity: pressed ? 0.7 : 1 }]}>
                  <View style={[styles.box, on ? { backgroundColor: colorOf(i), borderColor: colorOf(i) } : { borderColor: c.textMuted }]}>
                    {on ? <Icon name="check-bold" size={14} color="#0A0A0A" /> : null}
                  </View>
                  <Text variant="body" style={styles.flex}>
                    {muscleLabel(s.muscle)}
                  </Text>
                  <Text variant="stat">{value}</Text>
                </Pressable>
              );
            })}
          </View>
        ) : null}

        <Text variant="caption" tone="textMuted">
          Working sets, each counted toward its exercise&apos;s main muscle. Tap the chart to see one {unit}; tick a muscle to show or hide its line.
        </Text>
      </ScrollView>

      <ActionSheet
        visible={picker === 'span'}
        title="Period"
        actions={SPANS.map((s) => ({ label: s.label, ...(s.key === spanKey ? { icon: 'check' as const } : {}), onPress: () => pick(() => setSpan(s.key)) }))}
        onClose={() => setPicker(null)}
      />
      <ActionSheet
        visible={picker === 'unit'}
        title="Group by"
        actions={(['week', 'month'] as const).map((u) => ({
          label: u === 'week' ? 'By week' : 'By month',
          ...(u === unit ? { icon: 'check' as const } : {}),
          onPress: () => pick(() => setUnit(u)),
        }))}
        onClose={() => setPicker(null)}
      />
    </View>
  );
}

function Picker({ label, onPress }: { label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}. Change`}
      style={({ pressed }) => [styles.picker, { backgroundColor: c.surfaceRaised, opacity: pressed ? 0.8 : 1 }]}>
      <Text variant="headline" numberOfLines={1}>
        {label}
      </Text>
      <Icon name="chevron-down" size={20} color={c.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, width: '100%', maxWidth: 600, alignSelf: 'center' },
  pickers: { flexDirection: 'row', gap: space.sm },
  picker: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.xs,
    minHeight: size.touch,
    borderRadius: radius.card,
    paddingHorizontal: space.sm,
  },
  empty: { alignItems: 'center', gap: space.md, padding: space.xl, borderRadius: radius.card },
  center: { textAlign: 'center' },
  list: { borderRadius: radius.card, borderCurve: 'continuous', overflow: 'hidden' },
  listHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: size.touch,
    paddingHorizontal: space.lg,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  box: { width: 22, height: 22, borderRadius: 6, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  flex: { flex: 1 },
});
