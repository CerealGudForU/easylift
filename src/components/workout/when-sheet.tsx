// Bottom sheets for a finished workout's start time and duration, built from the same
// −/+ steppers as sets (no native date picker, so no new APK is needed).
import { useState } from 'react';
import { Modal, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useNow } from '@/lib/use-now';
import { radius, size, space, useColors } from '@/theme';

import { Stepper } from './stepper';

const DAY = 24 * 60 * 60 * 1000;

const dayLabel = (d: Date) => d.toLocaleDateString(undefined, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });

/** Pick the day (‹ ›), hour and minute a workout started. Never later than now. */
export function StartSheet({ visible, value, onDone, onClose }: { visible: boolean; value: string; onDone: (iso: string) => void; onClose: () => void }) {
  const c = useColors();
  const [d, setD] = useState(() => new Date(value));
  const [opened, setOpened] = useState(visible);
  // Start from the current value each time the sheet opens.
  if (visible !== opened) {
    setOpened(visible);
    if (visible) setD(new Date(value));
  }
  const update = (fn: (x: Date) => void) =>
    setD((old) => {
      const x = new Date(old);
      fn(x);
      return x;
    });
  const now = useNow(60_000);
  const canForward = d.getTime() + DAY <= now;

  return (
    <SheetFrame visible={visible} title="Started" onClose={onClose}>
      <View style={styles.dayRow}>
        <Pressable
          onPress={() => update((x) => x.setDate(x.getDate() - 1))}
          accessibilityRole="button"
          accessibilityLabel="Previous day"
          style={[styles.round, { backgroundColor: c.field }]}>
          <Icon name="chevron-left" size={26} color={c.text} />
        </Pressable>
        <Text variant="headline" style={styles.dayText}>
          {dayLabel(d)}
        </Text>
        <Pressable
          onPress={() => canForward && update((x) => x.setDate(x.getDate() + 1))}
          disabled={!canForward}
          accessibilityRole="button"
          accessibilityLabel="Next day"
          accessibilityState={{ disabled: !canForward }}
          style={[styles.round, { backgroundColor: c.field, opacity: canForward ? 1 : 0.4 }]}>
          <Icon name="chevron-right" size={26} color={c.text} />
        </Pressable>
      </View>
      <Stepper label="Hour" unit="" value={d.getHours()} step={1} min={0} max={23} onChange={(v) => update((x) => x.setHours(v))} />
      <Stepper label="Minute" unit="" value={d.getMinutes()} step={5} min={0} max={59} onChange={(v) => update((x) => x.setMinutes(v))} />
      <Button
        label="Done"
        variant="primary"
        onPress={() => {
          onDone(new Date(Math.min(d.getTime(), Date.now())).toISOString());
          onClose();
        }}
      />
    </SheetFrame>
  );
}

/** Pick a workout's length in hours and minutes. */
export function DurationSheet({ visible, value, onDone, onClose }: { visible: boolean; value: number; onDone: (seconds: number) => void; onClose: () => void }) {
  const [h, setH] = useState(Math.floor(value / 3600));
  const [m, setM] = useState(Math.round((value % 3600) / 60));
  const [opened, setOpened] = useState(visible);
  if (visible !== opened) {
    setOpened(visible);
    if (visible) {
      setH(Math.floor(value / 3600));
      setM(Math.round((value % 3600) / 60));
    }
  }
  return (
    <SheetFrame visible={visible} title="Duration" onClose={onClose}>
      <Stepper label="Hours" unit="h" value={h} step={1} min={0} max={23} onChange={setH} />
      <Stepper label="Minutes" unit="min" value={m} step={5} min={0} max={59} onChange={setM} />
      <Button
        label="Done"
        variant="primary"
        onPress={() => {
          onDone(h * 3600 + m * 60);
          onClose();
        }}
      />
    </SheetFrame>
  );
}

function SheetFrame({ visible, title, onClose, children }: { visible: boolean; title: string; onClose: () => void; children: React.ReactNode }) {
  const c = useColors();
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent navigationBarTranslucent>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="Close" accessibilityRole="button" />
        <View style={[styles.sheet, { backgroundColor: c.surfaceRaised, paddingBottom: insets.bottom + space.lg }]}>
          <Text variant="headline">{title}</Text>
          {children}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    borderTopLeftRadius: radius.card,
    borderTopRightRadius: radius.card,
    padding: space.lg,
    gap: space.md,
    width: '100%',
    maxWidth: 560,
    alignSelf: 'center',
  },
  dayRow: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  dayText: { flex: 1, textAlign: 'center' },
  round: { width: size.touch, height: size.touch, borderRadius: size.touch / 2, alignItems: 'center', justifyContent: 'center' },
});
