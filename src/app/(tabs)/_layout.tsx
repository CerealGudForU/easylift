import { Tabs } from 'expo-router';

import { TabBar } from '@/components/ui/tab-bar';
import { TabScreenLayout } from '@/components/ui/tab-glass';

// Labels and icons live in TabBar (see why it's custom there).
export default function TabsLayout() {
  return (
    <Tabs
      tabBar={(props) => <TabBar {...props} />}
      screenOptions={{ headerShown: false }}
      // Each tab screen is a blur target for the floating glass tab bar.
      screenLayout={({ route, children }) => <TabScreenLayout route={route}>{children}</TabScreenLayout>}>
      <Tabs.Screen name="index" options={{ title: 'Feed' }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendar' }} />
      <Tabs.Screen name="workout" options={{ title: 'Workout' }} />
      <Tabs.Screen name="stats" options={{ title: 'Statistics' }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile' }} />
    </Tabs>
  );
}
