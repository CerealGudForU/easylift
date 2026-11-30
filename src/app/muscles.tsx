// Muscle distribution: working sets per muscle group for a period (orange) against the
// period before it (grey), on a six-sided radar, plus workouts, time, volume and sets with
// their change. Built from this device's workouts, so it works offline.
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Line, Polygon, Text as SvgText } from 'react-native-svg';

import { ActionSheet } from '@/components/ui/action-sheet';
import { Icon } from '@/components/ui/icon';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { dependsOn, exercisesOf, setsOf, useHistory, useWorkoutData, workoutStats } from '@/lib/data/queries';
import { formatDuration, formatNumber } from '@/lib/format';
import { distribution, radarScale, RANGES, type DistWorkout, type RangeKey } from '@/lib/muscle-distribution';
import { GROUP_LABEL, GROUPS, groupOf } from '@/lib/muscle-groups';
import { useNow } from '@/lib/use-now';
import { fonts, radius, size, space, useColors } from '@/theme';

export default function MusclesScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const history = useHistory();
  const data = useWorkoutData();
  const [rangeKey, setRange] = useState<RangeKey>('30d');
  const [picker, setPicker] = useState(false);
  const range = RANGES.find((r) => r.key === rangeKey)!;

  const workouts = useMemo<DistWorkout[]>(() => {
    dependsOn(data); // recompute when workout data changes
    return history.map((w) => {
      const groups: DistWorkout['groups'] = {};
      for (const we of exercisesOf(w.id)) {
        const g = groupOf(data.e.get(we.exercise_id)?.primary_muscle);
        if (!g) continue;
        const n = setsOf(we.id).filter((s) => s.completed_at && s.set_type !== 'warmup').length;
        groups[g] = (groups[g] ?? 0) + n;
      }
      const st = workoutStats(w.id);
      return { startedAt: w.started_at, durationS: st.durationS, volumeKg: st.volumeKg, sets: st.sets, groups };
    });
  }, [history, data]);

  const now = useNow(60 * 60 * 1000);
  const { current, previous } = useMemo(() => distribution(workouts, range.days, now), [workouts, range.days, now]);
  const scale = radarScale(current, previous);

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <ScreenHeader title="Muscle distribution" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxxl }]}>
        <Pressable
          onPress={() => setPicker(true)}
          accessibilityRole="button"
          accessibilityLabel={`${range.label}. Change period`}
          style={({ pressed }) => [styles.range, { backgroundColor: c.surfaceRaised, opacity: pressed ? 0.8 : 1 }]}>
          <Text variant="headline">{range.label}</Text>
          <Icon name="chevron-down" size={22} color={c.text} />
        </Pressable>

        <Radar
          current={scale.current}
          previous={scale.previous}
          label={`Working sets per muscle group, ${range.label.toLowerCase()}: ${GROUPS.map((g) => `${GROUP_LABEL[g]} ${current.groups[g]} (before: ${previous.groups[g]})`).join(', ')}`}
        />

        <View style={styles.legend}>
          <LegendDot color={c.accent} label="Current" />
          <LegendDot color={c.textMuted} label="Previous" />
        </View>

        {current.sets === 0 ? (
          <Text variant="body" tone="textSecondary" style={styles.center}>
            No workouts in this period yet.
          </Text>
        ) : null}

        <View style={styles.grid}>
          <StatCard label="Workouts" now={current.workouts} before={previous.workouts} format={String} />
          <StatCard label="Duration" now={current.durationS} before={previous.durationS} format={formatDuration} />
          <StatCard label="Volume" now={current.volumeKg} before={previous.volumeKg} format={(v) => `${formatNumber(Math.round(v))} kg`} />
          <StatCard label="Sets" now={current.sets} before={previous.sets} format={String} />
        </View>

        <Text variant="caption" tone="textMuted">
          Each working set counts toward its exercise&apos;s main muscle. Compared with the {range.days} days before.
        </Text>
      </ScrollView>

      <ActionSheet
        visible={picker}
        title="Period"
        actions={RANGES.map((r) => ({ label: r.label, ...(r.key === rangeKey ? { icon: 'check' as const } : {}), onPress: () => setRange(r.key) }))}
        onClose={() => setPicker(false)}
      />
    </View>
  );
}

const LABEL_GAP = 22;

/** Six axes (Back at top left, clockwise), three rings, previous behind current. */
function Radar({ current, previous, label }: { current: number[]; previous: number[]; label: string }) {
  const c = useColors();
  const [width, setWidth] = useState(0);
  const h = Math.min(width, 320);
  const cx = width / 2;
  const cy = h / 2;
  const r = Math.max(0, h / 2 - LABEL_GAP - 10);
  // Back at −120°, then Chest, Core, Shoulders, Arms, Legs every 60° clockwise.
  const angle = (i: number) => ((-120 + i * 60) * Math.PI) / 180;
  const at = (i: number, f: number) => [cx + Math.cos(angle(i)) * r * f, cy + Math.sin(angle(i)) * r * f] as const;
  const poly = (vals: number[]) => vals.map((v, i) => at(i, v).join(',')).join(' ');
  const ring = (f: number) => poly(GROUPS.map(() => f));

  return (
    <View onLayout={(e) => setWidth(e.nativeEvent.layout.width)} accessible accessibilityRole="image" accessibilityLabel={label}>
      {width > 0 ? (
        <Svg width={width} height={h}>
          {[1, 2 / 3, 1 / 3].map((f) => (
            <Polygon key={f} points={ring(f)} fill="none" stroke={c.border} strokeWidth={1} />
          ))}
          {GROUPS.slice(0, 3).map((_, i) => {
            const [x1, y1] = at(i, 1);
            const [x2, y2] = at(i + 3, 1);
            return <Line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={c.border} strokeWidth={1} />;
          })}
          <Polygon points={poly(previous)} fill={c.textMuted} fillOpacity={0.15} stroke={c.textMuted} strokeWidth={1.5} strokeLinejoin="round" />
          <Polygon points={poly(current)} fill={c.accent} fillOpacity={0.25} stroke={c.accent} strokeWidth={2.5} strokeLinejoin="round" />
          {/* The previous outline again on top, so it shows through the orange fill. */}
          <Polygon points={poly(previous)} fill="none" stroke={c.textSecondary} strokeWidth={1.5} strokeDasharray="4 3" strokeLinejoin="round" />
          {current.map((v, i) => {
            const [x, y] = at(i, v);
            return v > 0 ? <Circle key={i} cx={x} cy={y} r={3} fill={c.accent} /> : null;
          })}
          {GROUPS.map((g, i) => {
            const [x, y] = at(i, 1 + LABEL_GAP / Math.max(r, 1));
            const anchor = Math.abs(Math.cos(angle(i))) < 0.6 ? 'middle' : Math.cos(angle(i)) > 0 ? 'start' : 'end';
            return (
              <SvgText key={g} x={x} y={y + 5} fill={c.textSecondary} fontSize={14} fontFamily={fonts.regular} textAnchor={anchor}>
                {GROUP_LABEL[g]}
              </SvgText>
            );
          })}
        </Svg>
      ) : (
        <View style={{ height: 300 }} />
      )}
    </View>
  );
}

function LegendDot({ color, label }: { color: string; label: string }) {
  return (
    <View style={styles.legendItem}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <Text variant="label" tone="textSecondary">
        {label}
      </Text>
    </View>
  );
}

function StatCard({ label, now, before, format }: { label: string; now: number; before: number; format: (v: number) => string }) {
  const c = useColors();
  const diff = now - before;
  const tone = diff > 0 ? c.successText : diff < 0 ? c.danger : c.textMuted;
  const change = diff === 0 ? 'No change' : format(Math.abs(diff));
  return (
    <View
      style={[styles.card, { borderColor: c.border }]}
      accessible
      accessibilityLabel={`${label}: ${format(now)}, ${diff === 0 ? 'no change' : `${diff > 0 ? 'up' : 'down'} ${format(Math.abs(diff))}`} on the period before`}>
      <Text variant="body">{label}</Text>
      <Text variant="numeric">{format(now)}</Text>
      <View style={styles.change}>
        {diff !== 0 ? <Icon name={diff > 0 ? 'arrow-up' : 'arrow-down'} size={16} color={tone} /> : null}
        <Text variant="label" style={{ color: tone }}>
          {change}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.lg, width: '100%', maxWidth: 600, alignSelf: 'center' },
  range: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
    minHeight: size.touch,
    borderRadius: radius.card,
  },
  legend: { flexDirection: 'row', justifyContent: 'flex-end', gap: space.lg, marginTop: -space.sm },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  center: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: space.md },
  card: {
    flexGrow: 1,
    flexBasis: '40%',
    borderWidth: 1,
    borderRadius: radius.card,
    borderCurve: 'continuous',
    padding: space.lg,
    gap: 2,
  },
  change: { flexDirection: 'row', alignItems: 'center', gap: 2 },
});
