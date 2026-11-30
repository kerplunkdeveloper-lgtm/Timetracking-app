import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { StyleSheet, Text } from 'react-native';
import Animated, { FadeIn, FadeOut, ZoomIn } from 'react-native-reanimated';
import { create } from 'zustand';

import { haptic } from '@/services/haptics';
import { type AppMode, useSettings } from '@/store/settings';
import { useWorkout } from '@/store/workout';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const useModeTransition = create<{ target: AppMode | null }>(() => ({ target: null }));

const COPY: Record<AppMode, { title: string; sub: string; icon: string }> = {
  timers: { title: 'Timers', sub: 'Intervals · Quick · History', icon: 'timer' },
  workout: { title: 'Home Workout', sub: 'Plans · Challenges · Exercises', icon: 'barbell' },
  walking: { title: 'Walking Tracker', sub: 'Steps · Distance · GPS · Health', icon: 'footsteps' },
};

/** Switches app mode behind a short branded transition and lands on that mode's home tab. */
export function switchAppMode(mode: AppMode) {
  if (useSettings.getState().appMode === mode || useModeTransition.getState().target) return;
  haptic.medium();
  useModeTransition.setState({ target: mode });
  setTimeout(() => {
    useSettings.getState().set('appMode', mode);
    router.navigate(mode === 'workout' ? '/workout' : mode === 'walking' ? '/walking' : '/');
    // First time in Home Workout: run the personalisation quiz.
    if (mode === 'workout' && !useWorkout.getState().profile.onboarded) setTimeout(() => router.push('/hw/setup'), 450);
  }, 380);
  setTimeout(() => {
    useModeTransition.setState({ target: null });
    haptic.light();
  }, 1150);
}

export function ModeTransitionHost() {
  const target = useModeTransition((s) => s.target);
  const { c, accent } = useTheme();
  if (!target) return null;
  const copy = COPY[target];
  return (
    <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(260)} style={[StyleSheet.absoluteFill, styles.root, { backgroundColor: c.bg }]}>
      <LinearGradient colors={[accent.gradient[0] + '40', 'transparent']} style={StyleSheet.absoluteFill} />
      <Animated.View entering={ZoomIn.springify().damping(11)}>
        <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
          <Ionicons name={copy.icon as never} size={44} color={accent.on} />
        </LinearGradient>
      </Animated.View>
      <Animated.View entering={FadeIn.delay(120)} style={{ alignItems: 'center' }}>
        <Text style={[styles.title, { color: c.text }]}>{copy.title}</Text>
        <Text style={[styles.sub, { color: c.textMuted }]}>{copy.sub}</Text>
      </Animated.View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { zIndex: 900, alignItems: 'center', justifyContent: 'center', gap: 18 },
  icon: { width: 96, height: 96, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 40 },
  sub: { fontFamily: fonts.medium, fontSize: 14, letterSpacing: 0.4 },
});
