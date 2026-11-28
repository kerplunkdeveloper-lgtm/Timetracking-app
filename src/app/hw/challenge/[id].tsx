import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedStyle, useSharedValue, withRepeat, withSequence, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseFigure } from '@/components/ExerciseFigure';
import { ProgressRing } from '@/components/ProgressRing';
import { goBack } from '@/lib/nav';
import { Button, IconButton, PressableScale, T } from '@/components/ui';
import { haptic } from '@/services/haptics';
import { nextChallengeDay, useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { exerciseById } from '@/workout/exercises';
import { CHALLENGE_ART, CHALLENGE_DAYS, CHALLENGES, isRestDay } from '@/workout/plans';

/** Stable empty list — a fresh `[]` inside a store selector re-renders forever. */
const NO_DAYS: number[] = [];

const WORKOUT_DAYS = Array.from({ length: CHALLENGE_DAYS }, (_, i) => i + 1).filter((d) => !isRestDay(d)).length;

export default function ChallengeScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const ch = CHALLENGES.find((x) => x.id === id);
  const { c, accentFor } = useTheme();
  const insets = useSafeAreaInsets();
  const done = useWorkout((s) => (ch ? s.challengeDays[ch.id] : undefined)) ?? NO_DAYS;
  const gender = useWorkout((s) => s.profile.gender);
  const ring = useSharedValue(0);

  useEffect(() => {
    ring.value = withTiming(done.length / WORKOUT_DAYS, { duration: 1100 });
  }, [done.length, ring]);

  if (!ch) return null;
  const a = accentFor(ch.color);
  const art = exerciseById(CHALLENGE_ART[ch.id] ?? 'squats');
  const next = nextChallengeDay(done);
  const weeks = Array.from({ length: Math.ceil(CHALLENGE_DAYS / 7) }, (_, w) => Array.from({ length: 7 }, (_, d) => w * 7 + d + 1).filter((n) => n <= CHALLENGE_DAYS));

  const openDay = (day: number) => {
    if (isRestDay(day)) {
      haptic.light();
      return;
    }
    router.push({ pathname: '/hw/routine/[id]', params: { id: `challenge:${ch.id}:${day}` } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
          <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          {art && (
            <View style={styles.art} pointerEvents="none">
              <ExerciseFigure exercise={art} size={250} playing={false} gender={gender === 'female' ? 'female' : 'male'} ground={false} />
            </View>
          )}
          <LinearGradient colors={[alpha(a.gradient[1], 0.95), alpha(a.gradient[1], 0.55), alpha(a.gradient[1], 0)]} locations={[0, 0.45, 0.9]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.35)']} style={StyleSheet.absoluteFill} />
          <View style={styles.heroTop}>
            <IconButton name="chevron-back" onPress={() => goBack()} size={40} bg="rgba(255,255,255,0.2)" color="#fff" accessibilityLabel="Back" />
            <IconButton
              name="refresh"
              size={40}
              bg="rgba(255,255,255,0.2)"
              color="#fff"
              accessibilityLabel="Reset challenge"
              onPress={() =>
                Alert.alert('Restart challenge?', 'Your completed days for this challenge will be cleared.', [
                  { text: 'Cancel', style: 'cancel' },
                  { text: 'Restart', style: 'destructive', onPress: () => useWorkout.getState().resetChallenge(ch.id) },
                ])
              }
            />
          </View>
          <View style={styles.heroBody}>
            <View style={{ flex: 1 }}>
              <Text style={styles.title}>{ch.title}</Text>
              <Text style={styles.sub}>{ch.subtitle}</Text>
              <Text style={styles.sub}>{done.length} of {WORKOUT_DAYS} workout days done</Text>
            </View>
            <ProgressRing size={96} stroke={9} progress={ring} colors={['#FFFFFF', '#FFFFFF']} track="rgba(255,255,255,0.25)" knob={false}>
              <Text style={styles.pct}>{Math.round((done.length / WORKOUT_DAYS) * 100)}%</Text>
            </ProgressRing>
          </View>
        </View>

        <View style={{ padding: 18 }}>
          {weeks.map((days, w) => (
            <Animated.View key={w} entering={FadeInDown.delay(w * 70).springify()} style={[styles.week, { backgroundColor: c.surface, borderColor: c.border }]}>
              <T variant="overline" muted style={{ marginBottom: 10 }}>Week {w + 1}</T>
              <View style={styles.days}>
                {days.map((d) => (
                  <DayDot key={d} day={d} done={done.includes(d)} rest={isRestDay(d)} isNext={d === next} color={a.base} on={a.on} onPress={() => openDay(d)} />
                ))}
                {Array.from({ length: 7 - days.length }, (_, i) => (
                  <View key={`pad${i}`} style={styles.dayCell} />
                ))}
              </View>
            </Animated.View>
          ))}
        </View>
      </ScrollView>

      {next <= CHALLENGE_DAYS && (
        <View style={[styles.cta, { paddingBottom: insets.bottom + 14 }]}>
          <LinearGradient colors={['transparent', c.bg]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <Button title={`Start Day ${next}`} icon="play" color={a.base} onPress={() => openDay(next)} />
        </View>
      )}
    </View>
  );
}

function DayDot({ day, done, rest, isNext, color, on, onPress }: { day: number; done: boolean; rest: boolean; isNext: boolean; color: string; on: string; onPress: () => void }) {
  const { c } = useTheme();
  const pulse = useSharedValue(1);
  useEffect(() => {
    if (isNext) pulse.value = withRepeat(withSequence(withTiming(1.12, { duration: 700 }), withTiming(1, { duration: 700 })), -1);
  }, [isNext, pulse]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  return (
    <PressableScale onPress={onPress} scaleTo={0.9} style={styles.dayCell} accessibilityLabel={rest ? `Day ${day}, rest day` : `Day ${day}`}>
      <Animated.View
        style={[
          styles.dot,
          {
            backgroundColor: done ? color : rest ? alpha(c.text, 0.05) : 'transparent',
            borderColor: done ? color : isNext ? color : alpha(c.text, 0.15),
            borderWidth: isNext ? 2.5 : 1.5,
          },
          isNext && style,
        ]}
      >
        {done ? <Ionicons name="checkmark" size={18} color={on} /> : rest ? <Ionicons name="cafe-outline" size={15} color={c.textMuted} /> : <Text style={[styles.dayNum, { color: isNext ? color : c.text }]}>{day}</Text>}
      </Animated.View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  art: { position: 'absolute', right: -40, bottom: -24, opacity: 0.95 },
  hero: { paddingHorizontal: 18, paddingBottom: 22, borderBottomLeftRadius: 30, borderBottomRightRadius: 30, overflow: 'hidden' },
  heroTop: { flexDirection: 'row', justifyContent: 'space-between' },
  heroBody: { flexDirection: 'row', alignItems: 'center', gap: 14, marginTop: 14 },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 32, color: '#FFFFFF' },
  sub: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.88)', marginTop: 4 },
  pct: { fontFamily: fonts.bold, fontSize: 20, color: '#FFFFFF' },
  week: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 14, marginBottom: 10 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  dayCell: { width: 40, alignItems: 'center' },
  dot: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontFamily: fonts.semibold, fontSize: 14 },
  cta: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingTop: 30 },
});
