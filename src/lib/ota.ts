// Over-the-air updates (Android app): new app code published from GitHub (EAS Update,
// channel "production") downloads in the background and applies the next time EasyLift is
// opened, with no install prompt. Only builds with the same native code (same runtime
// fingerprint) receive an update; native changes still need a new APK (see updates.android.ts).
//
// - On a cold start, expo-updates itself checks (checkAutomatically ON_LOAD) and downloads
//   without waiting (fallbackToCacheTimeout 0); the update runs from the next start.
// - When the app comes back to the foreground: if an update is downloaded and no workout is
//   in progress, restart into it right away (it looks like the app opening); otherwise check
//   and download, at most every 15 minutes.
import * as Updates from 'expo-updates';
import { useEffect, useRef } from 'react';
import { AppState } from 'react-native';

const CHECK_EVERY_MS = 15 * 60 * 1000;

export function useOtaUpdates(working: boolean) {
  const { isUpdatePending } = Updates.useUpdates();
  const latest = useRef({ working, isUpdatePending });
  useEffect(() => {
    latest.current = { working, isUpdatePending };
  }, [working, isUpdatePending]);

  useEffect(() => {
    if (__DEV__ || !Updates.isEnabled) return;
    let lastCheck = Date.now(); // the launch check just ran
    let busy = false;

    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      if (latest.current.isUpdatePending && !latest.current.working) {
        void Updates.reloadAsync().catch(() => {});
        return;
      }
      if (busy || Date.now() - lastCheck < CHECK_EVERY_MS) return;
      busy = true;
      lastCheck = Date.now();
      void (async () => {
        try {
          const check = await Updates.checkForUpdateAsync();
          if (check.isAvailable) await Updates.fetchUpdateAsync();
        } catch {
          // Offline or the update server is unreachable: try again next time.
        } finally {
          busy = false;
        }
      })();
    });
    return () => sub.remove();
  }, []);
}
