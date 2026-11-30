import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useSyncExternalStore } from 'react';

import { GlassProvider, GlassScene } from '@/components/GlassTarget';
import { TabBar } from '@/components/TabBar';
import { useSettings } from '@/store/settings';

function useHydrated() {
  return useSyncExternalStore(
    (cb) => useSettings.persist.onFinishHydration(cb),
    () => useSettings.persist.hasHydrated(),
    () => false,
  );
}

export default function TabsLayout() {
  const hydrated = useHydrated();
  const onboarded = useSettings((s) => s.onboarded);

  if (!hydrated) return null;
  if (!onboarded) return <Redirect href="/onboarding" />;

  return (
    <GlassProvider>
      <Tabs
        tabBar={(props) => <TabBar {...props} />}
        screenOptions={{ headerShown: false }}
        // Each tab renders inside a blur target so the glass bar can frost it on Android.
        screenLayout={({ children, navigation }) => <GlassScene navigation={navigation}>{children}</GlassScene>}
      >
        <Tabs.Screen name="index" options={{ title: 'Timers' }} />
        <Tabs.Screen name="quick" options={{ title: 'Quick' }} />
        <Tabs.Screen name="history" options={{ title: 'History' }} />
        <Tabs.Screen name="settings" options={{ title: 'Settings' }} />
        <Tabs.Screen name="workout" options={{ title: 'Training' }} />
        <Tabs.Screen name="discover" options={{ title: 'Discover' }} />
        <Tabs.Screen name="analysis" options={{ title: 'AI' }} />
        <Tabs.Screen name="report" options={{ title: 'Report' }} />
        <Tabs.Screen name="walking" options={{ title: 'Walking' }} />
      </Tabs>
    </GlassProvider>
  );
}
