import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { ProgressRing } from '@/components/ProgressRing';
import { Button, IconButton, PressableScale, T } from '@/components/ui';
import { haptic } from '@/services/haptics';
import { useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { exerciseById } from '@/workout/exercises';
import { isPlanRestDay, nextPlanDay, PLAN_DAYS } from '@/workout/plans';

const GOAL_TITLE = { fatloss: 'Lose weight', muscle: 'Build muscle', fitness: 'Keep fit', yoga: 'Yoga & flexibility' } as const;

export default function PlanScreen() {
  const { c, accentFor } = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useWorkout((s) => s.profile);
  const done = useWorkout((s) => s.planDays);
  const a = accentFor(profile.gender === 'female' ? 'rose' : 'ember');
  const workoutDays = Array.from({ length: PLAN_DAYS }, (_, i) => i + 1).filter((d) => !isPlanRestDay(d, profile.daysPerWeek)).length;
  const next = nextPlanDay(done, profile.daysPerWeek);
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.value = withTiming(done.length / Math.max(1, workoutDays), { duration: 1100 });
  }, [done.length, workoutDays, ring]);

  const open = (d: number) => {
    if (isPlanRestDay(d, profile.daysPerWeek)) return haptic.light();
    router.push({ pathname: '/hw/routine/[id]', params: { id: `my:${d}` } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
          <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)']} style={StyleSheet.absoluteFill} />
          <View style={styles.heroTop}>
            <IconButton name="chevron-back" onPress={() => goBack()} size={40} bg="rgba(255,255,255,0.2)" color="#fff" accessibilityLabel="Back" />
            <IconButton
              name="refresh"
              size={40}
              bg="rgba(255,255,255,0.2)"
              color="#fff"
              accessibilityLabel="Restart plan"
              onPress={() =>
                Alert.alert('Restart your plan?', 'Your 4-week plan starts again from Day 1.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Restart', style: 'destructive', onPress: () => useWorkout.getState().resetPlan() },
                ])
              }
            />
          </View>
          <View style={styles.heroBody}>
            <View style={{ flex: 1 }}>
              <Text style={styles.eyebrow}>MY 4-WEEK PLAN</Text>
              <Text style={styles.title}>{GOAL_TITLE[profile.goal]}</Text>
              <Text style={styles.sub}>{profile.level[0].toUpperCase() + profile.level.slice(1)} · {profile.daysPerWeek} days/week</Text>
            </View>
            <ProgressRing size={96} stroke={9} progress={ring} colors={['#FFFFFF', '#FFFFFF']} track="rgba(255,255,255,0.25)" knob={false}>
              <ExerciseFigure exercise={exerciseById(profile.goal === 'yoga' ? 'tree_pose' : 'jumping_jacks')!} size={70} ground={false} />
            </ProgressRing>
          </View>
          <Text style={[styles.sub, { marginTop: 10 }]}>{done.length} of {workoutDays} workouts done</Text>
        </View>

        <View style={{ padding: 18 }}>
          {[0, 1, 2, 3].map((w) => (
            <Animated.View key={w} entering={FadeInDown.delay(w * 70).springify()} style={[styles.week, { backgroundColor: c.surface, borderColor: c.border }]}>
              <T variant="overline" muted style={{ marginBottom: 10 }}>Week {w + 1}</T>
              <View style={styles.days}>
                {Array.from({ length: 7 }, (_, i) => w * 7 + i + 1).map((d) => (
                  <Dot key={d} day={d} done={done.includes(d)} rest={isPlanRestDay(d, profile.daysPerWeek)} isNext={d === next} color={a.base} on={a.on} onPress={() => open(d)} />
                ))}
              </View>
            </Animated.View>
          ))}
          <PressableScale onPress={() => router.push('/hw/setup')} style={[styles.retake, { borderColor: c.border }]}>
            <Ionicons name="options-outline" size={18} color={c.textMuted} />
            <T variant="bodyStrong" muted>Change goal or retake quiz</T>
          </PressableScale>
        </View>
      </ScrollView>

      {next <= PLAN_DAYS && (
        <View style={[styles.cta, { paddingBottom: insets.bottom + 14 }]}>
          <LinearGradient colors={['transparent', c.bg]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <Button title={`Start Day ${next}`} icon="play" color={a.base} onPress={() => open(next)} />
        </View>
      )}
    </View>
  );
}

function Dot({ day, done, rest, isNext, color, on, onPress }: { day: number; done: boolean; rest: boolean; isNext: boolean; color: string; on: string; onPress: () => void }) {
  const { c } = useTheme();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (isNext) pulse.value = withRepeat(withSequence(withTiming(1.12, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
  }, [isNext, pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <PressableScale onPress={onPress} scaleTo={0.9} style={{ width: 40, alignItems: 'center' }} accessibilityLabel={rest ? `Day ${day}, rest` : `Day ${day}`}>
      <Animated.View style={[styles.dot, { backgroundColor: done ? color : rest ? alpha(c.text, 0.05) : 'transparent', borderColor: done || isNext ? color : alpha(c.text, 0.15), borderWidth: isNext ? 2.5 : 1.5 }, isNext && style]}>
        {done ? <Ionicons name="checkmark" size={18} color={on} /> : rest ? <Ionicons name="cafe-outline" size={15} color={c.textMuted} /> : <Text style={[styles.num, { color: isNext ? color : c.text }]}>{day}</Text>}
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  hero: { paddingHorizontal: 18, paddingBottom: 22, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between' },
  heroBody: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  eyebrow: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 2, color: 'rgba(255,255,255,0.85)' },
  title: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 34, color: '#FFFFFF' },
  sub: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.9)', marginTop: 4 },
  week: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 10 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  num: { fontFamily: fonts.semibold, fontSize: 14 },
  retake: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, padding: 14, borderRadius: 18, borderWidth: 1, borderStyle: 'dashed', marginTop: 6 },
  cta: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingTop: 30 },
});
