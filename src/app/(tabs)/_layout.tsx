import { Redirect } from 'expo-router';
import { Tabs } from 'expo-router/js-tabs';
import { useEffect, useState } from 'react';

import { GlassProvider, GlassScene } from '@/components/GlassTarget';
import { TabBar } from '@/components/TabBar';
import { useSettings } from '@/store/settings';

function useHydrated() {
  const [hydrated, setHydrated] = useState(useSettings.persist.hasHydrated());
  useEffect(() => {
    const unsub = useSettings.persist.onFinishHydration(() => setHydrated(true));
    setHydrated(useSettings.persist.hasHydrated());
    return unsub;
  }, []);
  return hydrated;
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
      </Tabs>
    </GlassProvider>
  );
}
