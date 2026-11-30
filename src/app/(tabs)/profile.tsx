// Profile, laid out like Hevy's: your name with settings, your counts, a weekly chart,
// a dashboard of shortcuts, then your workouts as feed posts (with photos, likes and
// comments). Counts and the chart come from this device, so they work offline.
import { router } from 'expo-router';
import { useMemo } from 'react';
import { ActivityIndicator, FlatList, Pressable, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { WeeklyCard } from '@/components/progress/weekly-card';
import { Avatar } from '@/components/social/avatar';
import { FeedCard, PostSeparator } from '@/components/social/feed-card';
import { Button } from '@/components/ui/button';
import { Icon, type IconName } from '@/components/ui/icon';
import { Text } from '@/components/ui/text';
import { useHistory, useWorkoutSummaries } from '@/lib/data/queries';
import { weekStreak } from '@/lib/progress';
import { useSession, useUsername } from '@/lib/session';
import { useFeed, useFriends, useToggleLike } from '@/lib/social';
import { radius, size, space, useColors } from '@/theme';
import { useTabBarSpace } from '@/components/ui/tab-space';

export default function ProfileScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const tabSpace = useTabBarSpace();
  const username = useUsername();
  const { session } = useSession();
  const myId = session?.user.id;
  const history = useHistory();
  const summaries = useWorkoutSummaries();
  const friends = useFriends();
  const feed = useFeed(myId);
  const like = useToggleLike();
  const items = feed.data?.pages.flat() ?? [];
  const friendCount = friends.data?.filter((f) => f.status === 'friends').length ?? 0;
  const streak = useMemo(() => weekStreak(history.map((w) => w.started_at)), [history]);
  const offline = feed.isError || feed.isPaused;

  const header = (
    <View style={styles.head}>
      <View style={styles.pad}>
        <View style={styles.counts}>
          <Avatar name={username ?? '?'} size={72} />
          <View style={styles.flex}>
            <Text variant="headline" numberOfLines={1}>
              {username ?? 'Signed in'}
            </Text>
            <View style={styles.countRow}>
              <Count label="Workouts" value={history.length} />
              <Count label="Friends" value={friendCount} onPress={() => router.push('/friends')} />
              <Count label="Streak" value={`${streak} wk`} />
            </View>
          </View>
        </View>
      </View>

      {history.length > 0 ? (
        <View style={styles.pad}>
          <WeeklyCard workouts={summaries} flat initial="duration" />
        </View>
      ) : null}

      <View style={[styles.pad, styles.dashboard]}>
        <Text variant="headline" style={styles.sectionTitle}>
          Dashboard
        </Text>
        <View style={styles.tiles}>
          <Tile icon="chart-line" label="Statistics" onPress={() => router.navigate('/stats')} />
          <Tile icon="hexagon-outline" label="Muscles" onPress={() => router.push('/muscles')} />
          <Tile icon="calendar-month-outline" label="Calendar" onPress={() => router.navigate('/calendar')} />
          <Tile icon="account-group-outline" label="Friends" onPress={() => router.push('/friends')} />
        </View>
      </View>

      <Text variant="headline" style={[styles.pad, styles.sectionTitle]}>
        Workouts
      </Text>
      {offline && items.length ? (
        <Text variant="label" tone="textMuted" style={styles.pad}>
          Offline · showing your workouts from last time
        </Text>
      ) : null}
    </View>
  );

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <View style={[styles.top, { paddingTop: insets.top + space.sm }]}>
        <Text variant="title" numberOfLines={1} style={styles.flex} accessibilityRole="header">
          {username ?? 'Profile'}
        </Text>
        <Pressable
          onPress={() => router.push('/settings')}
          hitSlop={6}
          accessibilityRole="button"
          accessibilityLabel="Settings"
          style={({ pressed }) => [styles.iconButton, { opacity: pressed ? 0.6 : 1 }]}>
          <Icon name="cog-outline" size={26} color={c.textSecondary} />
        </Pressable>
      </View>

      <FlatList
        data={items}
        keyExtractor={(x) => x.id}
        ListHeaderComponent={header}
        ItemSeparatorComponent={PostSeparator}
        contentContainerStyle={[styles.list, { paddingBottom: tabSpace + space.lg }]}
        renderItem={({ item }) => (
          <FeedCard item={item} mine onLike={(v) => like.mutate({ workoutId: item.id, like: v })} />
        )}
        onEndReached={() => feed.hasNextPage && !feed.isFetchingNextPage && feed.fetchNextPage()}
        onEndReachedThreshold={0.5}
        ListFooterComponent={
          feed.isFetchingNextPage ? <ActivityIndicator color={c.accent} style={styles.footer} /> : undefined
        }
        ListEmptyComponent={
          feed.isPending && !offline ? (
            <ActivityIndicator color={c.accent} style={styles.footer} />
          ) : (
            <View style={[styles.empty, styles.pad]}>
              <Icon name={offline ? 'cloud-off-outline' : 'history'} size={28} color={c.accent} />
              <Text variant="body" tone="textSecondary" style={styles.center}>
                {offline
                  ? 'Your workouts show here when you’re online.'
                  : history.length
                    ? 'Your workouts show here once they’ve synced.'
                    : 'Finished workouts show up here.'}
              </Text>
              {offline ? <Button label="Try again" onPress={() => feed.refetch()} /> : null}
            </View>
          )
        }
      />
    </View>
  );
}

function Count({ label, value, onPress }: { label: string; value: number | string; onPress?: () => void }) {
  const body = (
    <>
      <Text variant="caption" tone="textMuted">
        {label}
      </Text>
      <Text variant="body">{value}</Text>
    </>
  );
  return onPress ? (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => [styles.count, { opacity: pressed ? 0.7 : 1 }]}>
      {body}
    </Pressable>
  ) : (
    <View style={styles.count} accessible accessibilityLabel={`${label}: ${value}`}>
      {body}
    </View>
  );
}

function Tile({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  const c = useColors();
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={({ pressed }) => [styles.tile, { backgroundColor: c.surfaceRaised, opacity: pressed ? 0.8 : 1 }]}>
      <Icon name={icon} size={24} color={c.text} />
      <Text variant="headline" numberOfLines={1}>
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.lg, paddingBottom: space.sm },
  iconButton: { width: size.touch, height: size.touch, alignItems: 'center', justifyContent: 'center' },
  list: { paddingBottom: space.huge, width: '100%', maxWidth: 600, alignSelf: 'center' },
  head: { gap: space.xl, paddingTop: space.md, paddingBottom: space.md },
  pad: { paddingHorizontal: space.lg },
  flex: { flex: 1 },
  counts: { flexDirection: 'row', alignItems: 'center', gap: space.lg },
  countRow: { flexDirection: 'row', gap: space.xl, marginTop: space.xs },
  count: { gap: 2, minHeight: 40 },
  dashboard: { gap: space.md },
  sectionTitle: { fontSize: 19, lineHeight: 24 },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  tile: {
    flexGrow: 1,
    flexBasis: '45%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    minHeight: 56,
    paddingHorizontal: space.lg,
    borderRadius: radius.control,
    borderCurve: 'continuous',
  },
  empty: { alignItems: 'center', gap: space.md, paddingVertical: space.xl },
  center: { textAlign: 'center' },
  footer: { marginVertical: space.xl },
});
