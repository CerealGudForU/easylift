// One workout in the feed, edge to edge like Hevy: who and when, title, Time / Volume /
// Sets, photos, the first exercises (sets and reps), like / comment, and one comment.
// Tapping the post opens the full workout; Comment opens the comments sheet.
import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { Icon } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { formatDuration, formatNumber, formatPosted } from '@/lib/format';
import { haptic } from '@/lib/haptics';
import type { FeedItem } from '@/lib/social';
import { size, space, useColors } from '@/theme';

import { Avatar } from './avatar';
import { OwnWorkoutMenu } from '@/components/workout/own-workout-menu';

import { CommentPreview, CommentsSheet } from './comments';
import { ExerciseTable } from './exercise-table';
import { PhotoCarousel } from './workout-photo';

type Props = { item: FeedItem; mine: boolean; onLike: (like: boolean) => void };

export function FeedCard({ item, mine, onLike }: Props) {
  const c = useColors();
  const [sheet, setSheet] = useState(false);
  const [menu, setMenu] = useState(false);
  const durationS = (new Date(item.ended_at).getTime() - new Date(item.started_at).getTime()) / 1000;
  const more = item.exercise_count - item.top_exercises.length;
  const open = () => router.push({ pathname: '/post/[id]', params: { id: item.id } });
  const whose = mine ? 'Your' : `${item.username}'s`;
  const volume = `${formatNumber(Math.round(item.volume_kg))} kg`;

  return (
    <View style={styles.card}>
      {/* Who and when: opens their profile. Kept outside the post's own press areas
          (a button inside a button is invalid on web). */}
      <View style={styles.whoRow}>
      <Pressable
        onPress={() => router.push({ pathname: '/user/[id]', params: { id: item.owner_id } })}
        accessibilityRole="button"
        accessibilityLabel={`${whose} profile. Posted ${formatPosted(item.ended_at)}`}
        style={({ pressed }) => [styles.who, { opacity: pressed ? 0.7 : 1 }]}>
        <Avatar name={item.username} />
        <View style={styles.flex}>
          <Text variant="headline" numberOfLines={1}>
            {mine ? 'You' : item.username}
          </Text>
          <Text variant="label" tone="textMuted" numberOfLines={1}>
            {formatPosted(item.ended_at)}
          </Text>
        </View>
      </Pressable>
        {mine ? (
          <Pressable
            onPress={() => setMenu(true)}
            hitSlop={8}
            accessibilityRole="button"
            accessibilityLabel="Workout options"
            style={({ pressed }) => [styles.more, { opacity: pressed ? 0.6 : 1 }]}>
            <Icon name="dots-horizontal" size={24} color={c.textSecondary} />
          </Pressable>
        ) : null}
      </View>

      {/* Title and stats. The photos sit outside the tap-to-open areas so a sideways
          swipe is never mistaken for a tap on the post. */}
      <Pressable
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={`${whose} workout: ${item.title}, ${formatDuration(durationS)}, ${volume}, ${item.set_count} sets. Open workout`}
        style={({ pressed }) => [styles.head, { opacity: pressed ? 0.8 : 1 }]}>
        <Text variant="headline" numberOfLines={2} style={styles.title}>
          {item.title}
        </Text>
        <StatRow
          stats={[
            { label: 'Time', value: formatDuration(durationS) },
            { label: 'Volume', value: volume },
            { label: 'Sets', value: String(item.set_count) },
          ]}
        />
      </Pressable>

      {item.photos.length ? <PhotoCarousel photos={item.photos} label={`Photos from ${item.title}`} flush /> : null}

      {item.top_exercises.length ? (
        <>
          <Divider />
          <Pressable
            onPress={open}
            accessibilityRole="button"
            accessibilityLabel={`${item.exercise_count} exercises. Open workout`}
            style={({ pressed }) => [styles.table, { opacity: pressed ? 0.8 : 1 }]}>
            <ExerciseTable
              rows={item.top_exercises.map((x) => ({
                name: x.name,
                equipment: x.equipment,
                muscle: x.muscle,
                sets: x.sets,
                minReps: x.min_reps,
                maxReps: x.max_reps,
              }))}
              more={more}
            />
          </Pressable>
        </>
      ) : null}

      <Divider />
      <View style={styles.actions}>
        <Pressable
          onPress={() => {
            haptic.select();
            onLike(!item.liked);
          }}
          accessibilityRole="button"
          accessibilityState={{ selected: item.liked }}
          accessibilityLabel={`${item.liked ? 'Unlike' : 'Like'}, ${item.like_count} ${item.like_count === 1 ? 'like' : 'likes'}`}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
          <Icon name={item.liked ? 'heart' : 'heart-outline'} size={26} color={item.liked ? c.accent : c.text} />
          {item.like_count ? (
            <Text variant="headline" tone={item.liked ? 'accent' : 'text'}>
              {countLabel(item.like_count)}
            </Text>
          ) : null}
        </Pressable>
        <Pressable
          onPress={() => setSheet(true)}
          accessibilityRole="button"
          accessibilityLabel={`Comments, ${item.comment_count}`}
          style={({ pressed }) => [styles.action, { opacity: pressed ? 0.6 : 1 }]}>
          <Icon name="comment-outline" size={26} color={c.text} />
          {item.comment_count ? (
            <Text variant="headline" tone="text">
              {countLabel(item.comment_count)}
            </Text>
          ) : null}
        </Pressable>
      </View>

      {item.comments.length ? (
        <View style={styles.previewWrap}>
          <CommentPreview
            workoutId={item.id}
            comments={item.comments}
            total={item.comment_count}
            onOpen={() => setSheet(true)}
          />
        </View>
      ) : null}

      {mine ? <OwnWorkoutMenu workoutId={item.id} title={item.title} visible={menu} onClose={() => setMenu(false)} /> : null}
      <CommentsSheet workoutId={item.id} ownerId={item.owner_id} visible={sheet} onClose={() => setSheet(false)} />
    </View>
  );
}

/** The grey band between posts (posts run edge to edge, with no boxes). */
export function PostSeparator() {
  const c = useColors();
  return <View style={[styles.band, { backgroundColor: c.surfaceRaised }]} />;
}

/** A thin line that stops at the side margins. */
export function Divider({ inset = space.lg }: { inset?: number }) {
  const c = useColors();
  return <View style={[styles.divider, { backgroundColor: c.border, marginHorizontal: inset }]} />;
}

/** Stats in columns: a small grey label over each value. */
export function StatRow({ stats, spread }: { stats: { label: string; value: string; accent?: boolean }[]; spread?: boolean }) {
  return (
    <View style={[styles.stats, spread && styles.spread]}>
      {stats.map((s) => (
        <View key={s.label} style={[styles.stat, spread && styles.flex]}>
          <Text variant="caption" tone="textMuted">
            {s.label}
          </Text>
          <Text variant="body" tone={s.accent ? 'accent' : 'text'}>
            {s.value}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** 950 → "950", 1234 → "1.2K", 17400 → "17.4K", 2000000 → "2M". */
function countLabel(n: number): string {
  const short = (v: number, unit: string) => `${Math.floor(v * 10) / 10}`.replace(/\.0$/, '') + unit;
  if (n >= 1_000_000) return short(n / 1_000_000, 'M');
  if (n >= 1_000) return short(n / 1_000, 'K');
  return String(n);
}

const styles = StyleSheet.create({
  card: { width: '100%', maxWidth: 600, alignSelf: 'center' },
  whoRow: { flexDirection: 'row', alignItems: 'center', paddingRight: space.sm },
  who: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: space.md, paddingLeft: space.lg, paddingTop: space.lg },
  more: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center', marginTop: space.lg },
  flex: { flex: 1 },
  head: { gap: space.md, paddingHorizontal: space.lg, paddingTop: space.md, paddingBottom: space.lg },
  title: { fontSize: 19, lineHeight: 24 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', columnGap: space.xxl, rowGap: space.sm },
  spread: { flexWrap: 'nowrap' },
  stat: { gap: 2 },
  table: { paddingHorizontal: space.lg, paddingVertical: space.md },
  divider: { height: StyleSheet.hairlineWidth },
  band: { height: space.sm },
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.lg, paddingHorizontal: space.md },
  action: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: size.touch,
    minWidth: size.touch,
    paddingHorizontal: space.xs,
  },
  previewWrap: { paddingHorizontal: space.lg, paddingBottom: space.md },
});
