// Settings (from the gear on Profile): your account, sync status, app updates, sign out.
import { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ActionSheet } from '@/components/ui/action-sheet';
import { Button } from '@/components/ui/button';
import { Icon } from '@/components/ui/icon';
import { ScreenHeader } from '@/components/ui/screen-header';
import { Text } from '@/components/ui/text';
import { UpdateRow } from '@/components/updates/update-row';
import { signOut } from '@/lib/auth';
import { useSyncStatus } from '@/lib/data/sync';
import { useUsername } from '@/lib/session';
import { radius, space, useColors } from '@/theme';

export default function SettingsScreen() {
  const c = useColors();
  const insets = useSafeAreaInsets();
  const username = useUsername();
  const sync = useSyncStatus();
  const [confirmSignOut, setConfirmSignOut] = useState(false);

  const syncText =
    sync.pending > 0
      ? `${sync.pending} ${sync.pending === 1 ? 'change' : 'changes'} waiting to sync${sync.state === 'offline' ? ' (offline)' : ''}`
      : sync.state === 'offline'
        ? 'Offline. Your workouts are saved on this device.'
        : 'Everything is synced';

  return (
    <View style={[styles.screen, { backgroundColor: c.bg }]}>
      <ScreenHeader title="Settings" />
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + space.xxxl }]}>
        <View style={[styles.row, { backgroundColor: c.surface }]}>
          <Icon name="account-outline" size={22} color={c.textSecondary} />
          <View style={styles.flex}>
            <Text variant="caption" tone="textMuted">
              Signed in as
            </Text>
            <Text variant="headline">{username ?? 'Signed in'}</Text>
          </View>
        </View>
        <View style={[styles.row, { backgroundColor: c.surface }]}>
          <Icon
            name={sync.pending > 0 || sync.state === 'offline' ? 'cloud-upload-outline' : 'cloud-check-outline'}
            size={22}
            color={c.textSecondary}
          />
          <Text variant="body" tone="textSecondary" style={styles.flex}>
            {syncText}
          </Text>
        </View>
        <UpdateRow />
        <Button label="Sign out" variant="destructive" icon="logout" onPress={() => setConfirmSignOut(true)} />
      </ScrollView>
      <ActionSheet
        visible={confirmSignOut}
        title="Sign out?"
        message={
          sync.pending > 0
            ? `${sync.pending} changes haven't synced yet. They stay on this device and sync when you sign back in.`
            : undefined
        }
        actions={[{ label: 'Sign out', icon: 'logout', destructive: true, onPress: signOut }]}
        onClose={() => setConfirmSignOut(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.md, width: '100%', maxWidth: 600, alignSelf: 'center' },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.lg, borderRadius: radius.card, borderCurve: 'continuous' },
  flex: { flex: 1, gap: 2 },
});
