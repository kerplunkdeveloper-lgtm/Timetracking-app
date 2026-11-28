import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import * as SystemUI from 'expo-system-ui';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { IntroSplash } from '@/components/IntroSplash';
import { ModeTransitionHost } from '@/components/ModeTransition';
import { ToastHost } from '@/components/Toast';
import { UpdateHost } from '@/components/UpdatePrompt';
import { configureAudio, warmUp } from '@/services/audio';
import { initNotifications } from '@/services/notifications';
import { syncSilentlyWhenReady } from '@/store/achievements';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { useTimers } from '@/store/timers';
import { ThemeProvider, useTheme } from '@/theme/ThemeProvider';
import { FONT_ASSETS } from '@/theme/typography';

SplashScreen.preventAutoHideAsync().catch(() => {});
SplashScreen.setOptions({ duration: 350, fade: true });

function Navigator() {
  const { c, dark } = useTheme();
  const intervalSound = useSettings((s) => s.intervalSound);
  const mixWithMusic = useSettings((s) => s.mixWithMusic);

  useEffect(() => {
    SystemUI.setBackgroundColorAsync(c.bg).catch(() => {});
  }, [c.bg]);

  useEffect(() => {
    configureAudio();
  }, [mixWithMusic]);

  useEffect(() => {
    warmUp(intervalSound);
  }, [intervalSound]);

  return (
    <>
      <StatusBar style={dark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: c.bg }, animation: 'ios_from_right' }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="editor" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="run" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="summary" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom', gestureEnabled: false }} />
        <Stack.Screen name="reminders" />
        <Stack.Screen name="achievements" />
        <Stack.Screen name="legal/[doc]" />
        <Stack.Screen name="profile" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="hw/routine/[id]" />
        <Stack.Screen name="hw/exercise/[id]" />
        <Stack.Screen name="hw/challenge/[id]" />
        <Stack.Screen name="hw/play" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="hw/setup" options={{ presentation: 'fullScreenModal', animation: 'fade_from_bottom' }} />
        <Stack.Screen name="hw/diet" />
        <Stack.Screen name="hw/bmi" />
        <Stack.Screen name="hw/faq" />
        <Stack.Screen name="hw/plan" />
        <Stack.Screen name="hw/category/[key]" />
        <Stack.Screen name="hw/edit/[id]" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="ai/live" options={{ presentation: 'fullScreenModal', animation: 'fade', gestureEnabled: false }} />
        <Stack.Screen name="ai/report/[id]" />
        <Stack.Screen name="ai/history" />
        <Stack.Screen name="sound-settings" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="onboarding" options={{ animation: 'fade', gestureEnabled: false }} />
      </Stack>
      <ModeTransitionHost />
      <ToastHost />
    </>
  );
}

export default function RootLayout() {
  const [loaded, error] = useFonts(FONT_ASSETS);

  useEffect(() => {
    initNotifications();
    useTimers.getState().ensureSeeded();
    return syncSilentlyWhenReady();
  }, []);

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync().catch(() => {});
  }, [loaded, error]);

  const storesReady = useStoresReady();
  const [introDone, setIntroDone] = useState(false);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <Navigator />
      </ThemeProvider>
      {/* Animated Timera intro on every cold start; the app loads underneath it. */}
      {!introDone && <IntroSplash ready={storesReady} onDone={() => setIntroDone(true)} />}
      {/* Checks GitHub Releases / EAS Update once the intro is gone. */}
      <ThemeProvider>
        <UpdateHost enabled={introDone} />
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

/** True once persisted settings, timers and history have loaded from storage. */
function useStoresReady() {
  const stores = [useSettings, useTimers, useHistory];
  const check = () => stores.every((st) => st.persist.hasHydrated());
  const [ready, setReady] = useState(check);
  useEffect(() => {
    if (ready) return;
    const update = () => setReady(check());
    const unsubs = stores.map((st) => st.persist.onFinishHydration(update));
    update();
    return () => unsubs.forEach((u) => u());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return ready;
}
