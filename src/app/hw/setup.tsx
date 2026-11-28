import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInRight, FadeOutLeft, useAnimatedStyle, useSharedValue, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { ProgressRing } from '@/components/ProgressRing';
import { Button, IconButton, PressableScale, T } from '@/components/ui';
import { haptic } from '@/services/haptics';
import { type FocusArea, type Goal, type HwLevel, useWorkout, type WorkoutProfile } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { CONDITIONS } from '@/workout/diet';
import { exerciseById } from '@/workout/exercises';

const STEPS = ['gender', 'goal', 'focus', 'level', 'days', 'health', 'build'] as const;
type Step = (typeof STEPS)[number];

const GOALS: { id: Goal; title: string; sub: string; icon: string; color: string; ex: string }[] = [
  { id: 'fatloss', title: 'Lose weight', sub: 'Burn fat with HIIT cardio', icon: 'flame', color: '#FF7A3D', ex: 'high_knees' },
  { id: 'muscle', title: 'Build muscle', sub: 'Get stronger with bodyweight', icon: 'barbell', color: '#8B7BFF', ex: 'push_ups' },
  { id: 'fitness', title: 'Keep fit', sub: 'Stay active & healthy', icon: 'heart', color: '#2BD9A0', ex: 'jumping_jacks' },
  { id: 'yoga', title: 'Yoga & flexibility', sub: 'Balance, calm and mobility', icon: 'flower', color: '#C07BFF', ex: 'tree_pose' },
];

const FOCUS: { id: FocusArea; title: string; icon: string }[] = [
  { id: 'fullbody', title: 'Full body', icon: 'body' },
  { id: 'arms', title: 'Arms', icon: 'barbell' },
  { id: 'chest', title: 'Chest', icon: 'shield' },
  { id: 'abs', title: 'Abs', icon: 'grid' },
  { id: 'glutes', title: 'Butt', icon: 'ellipse' },
  { id: 'legs', title: 'Legs', icon: 'walk' },
];

const LEVELS: { id: HwLevel; title: string; sub: string; bars: number }[] = [
  { id: 'beginner', title: 'Beginner', sub: 'New to workouts or returning after a break', bars: 1 },
  { id: 'intermediate', title: 'Intermediate', sub: 'I work out now and then', bars: 2 },
  { id: 'advanced', title: 'Advanced', sub: 'I train regularly and want a challenge', bars: 3 },
];

const BUILD_LINES = ['Analysing your goal', 'Choosing exercises for you', 'Scheduling your 4-week plan', 'Preparing your diet suggestions'];

export default function SetupScreen() {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const saved = useWorkout((s) => s.profile);
  const [p, setP] = useState<WorkoutProfile>({ ...saved, focus: saved.focus.length ? saved.focus : ['fullbody'] });
  const [step, setStep] = useState<Step>('gender');
  const i = STEPS.indexOf(step);
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withSpring((i + 1) / STEPS.length, { damping: 18 });
  }, [i, progress]);
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  const up = (patch: Partial<WorkoutProfile>) => {
    haptic.select();
    setP((x) => ({ ...x, ...patch }));
  };
  const next = () => {
    haptic.light();
    let n = STEPS[i + 1];
    if (n === 'focus' && p.goal === 'yoga') n = 'level';
    setStep(n);
  };
  const back = () => {
    if (i === 0) return goBack();
    let b = STEPS[i - 1];
    if (b === 'focus' && p.goal === 'yoga') b = 'goal';
    setStep(b);
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <LinearGradient colors={[alpha(accent.gradient[0], 0.18), 'transparent']} style={[StyleSheet.absoluteFill, { height: 320 }]} />
      {step !== 'build' && (
        <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
          <IconButton name="chevron-back" onPress={back} size={40} accessibilityLabel="Back" />
          <View style={[styles.track, { backgroundColor: alpha(c.text, 0.1) }]}>
            <Animated.View style={[styles.fill, { backgroundColor: accent.base }, barStyle]} />
          </View>
          <T variant="caption" muted>{i + 1}/{STEPS.length - 1}</T>
        </View>
      )}

      <ScrollView contentContainerStyle={{ padding: 20, paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
        <Animated.View key={step} entering={FadeInRight.duration(320)} exiting={FadeOutLeft.duration(180)}>
          {step === 'gender' && (
            <>
              <Q title="Who's training?" sub="We'll tailor your exercises and your coach character." />
              <View style={styles.row}>
                {(['male', 'female'] as const).map((g) => {
                  const active = p.gender === g;
                  return (
                    <PressableScale key={g} onPress={() => up({ gender: g })} scaleTo={0.96} style={[styles.genderCard, { backgroundColor: c.surface, borderColor: active ? accent.base : c.border }]}>
                      <View style={[styles.genderStage, { backgroundColor: alpha(g === 'female' ? '#F0508C' : '#2F7BF6', 0.1) }]}>
                        <ExerciseFigure exercise={exerciseById('jumping_jacks')!} size={150} gender={g} playing={active} />
                      </View>
                      <Text style={[styles.cardTitle, { color: c.text }]}>{g === 'male' ? 'Man' : 'Woman'}</Text>
                      {active && <Animated.View entering={ZoomIn} style={[styles.check, { backgroundColor: accent.base }]}><Ionicons name="checkmark" size={14} color={accent.on} /></Animated.View>}
                    </PressableScale>
                  );
                })}
              </View>
            </>
          )}

          {step === 'goal' && (
            <>
              <Q title="What's your main goal?" sub="Pick one — you can change it anytime." />
              {GOALS.map((g, k) => {
                const active = p.goal === g.id;
                return (
                  <Animated.View key={g.id} entering={FadeInDown.delay(k * 60).springify()}>
                    <PressableScale onPress={() => up({ goal: g.id })} scaleTo={0.98} style={[styles.option, { backgroundColor: active ? alpha(g.color, 0.12) : c.surface, borderColor: active ? g.color : c.border }]}>
                      <View style={[styles.optIcon, { backgroundColor: alpha(g.color, 0.18) }]}>
                        <Ionicons name={g.icon as never} size={22} color={g.color} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.optTitle, { color: c.text }]}>{g.title}</Text>
                        <T variant="caption" muted>{g.sub}</T>
                      </View>
                      <ExerciseFigure exercise={exerciseById(g.ex)!} size={64} gender={p.gender} playing={active} ground={false} />
                    </PressableScale>
                  </Animated.View>
                );
              })}
            </>
          )}

          {step === 'focus' && (
            <>
              <Q title="Which areas do you want to focus on?" sub="Choose one or more." />
              <View style={styles.grid}>
                {FOCUS.map((f) => {
                  const active = p.focus.includes(f.id);
                  return (
                    <View key={f.id} style={styles.gridCell}>
                      <PressableScale
                        onPress={() => up({ focus: active ? p.focus.filter((x) => x !== f.id) : [...p.focus, f.id] })}
                        scaleTo={0.94}
                        style={[styles.focus, { backgroundColor: active ? accent.base : c.surface, borderColor: active ? accent.base : c.border }]}
                      >
                        <Ionicons name={f.icon as never} size={24} color={active ? accent.on : accent.base} />
                        <Text style={[styles.focusText, { color: active ? accent.on : c.text }]}>{f.title}</Text>
                      </PressableScale>
                    </View>
                  );
                })}
              </View>
            </>
          )}

          {step === 'level' && (
            <>
              <Q title="How fit are you right now?" sub="Be honest — your plan grows with you." />
              {LEVELS.map((l, k) => {
                const active = p.level === l.id;
                return (
                  <Animated.View key={l.id} entering={FadeInDown.delay(k * 60).springify()}>
                    <PressableScale onPress={() => up({ level: l.id })} scaleTo={0.98} style={[styles.option, { backgroundColor: active ? alpha(accent.base, 0.12) : c.surface, borderColor: active ? accent.base : c.border }]}>
                      <View style={styles.bars}>
                        {[1, 2, 3].map((b) => (
                          <View key={b} style={{ width: 6, height: 6 + b * 6, borderRadius: 3, backgroundColor: b <= l.bars ? accent.base : alpha(accent.base, 0.2) }} />
                        ))}
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.optTitle, { color: c.text }]}>{l.title}</Text>
                        <T variant="caption" muted>{l.sub}</T>
                      </View>
                    </PressableScale>
                  </Animated.View>
                );
              })}
            </>
          )}

          {step === 'days' && (
            <>
              <Q title="How many days a week?" sub="Rest days are built in to help you recover." />
              <Text style={[styles.bigNum, { color: accent.base }]}>{p.daysPerWeek}</Text>
              <T variant="bodyStrong" muted style={{ textAlign: 'center', marginBottom: 20 }}>workouts per week</T>
              <View style={styles.daysRow}>
                {[2, 3, 4, 5, 6, 7].map((d) => {
                  const active = p.daysPerWeek === d;
                  return (
                    <PressableScale key={d} onPress={() => up({ daysPerWeek: d })} scaleTo={0.9} style={[styles.dayChip, { backgroundColor: active ? accent.base : c.surface, borderColor: active ? accent.base : c.border }]}>
                      <Text style={[styles.dayChipText, { color: active ? accent.on : c.text }]}>{d}</Text>
                    </PressableScale>
                  );
                })}
              </View>
            </>
          )}

          {step === 'health' && (
            <>
              <Q title="Any health condition?" sub="Optional — used only to suggest suitable meals in your diet plan." />
              <View style={styles.wrapRow}>
                {CONDITIONS.map((cd) => {
                  const active = p.condition === cd.id;
                  return (
                    <PressableScale key={cd.id} onPress={() => up({ condition: cd.id })} scaleTo={0.95} style={[styles.pill, { backgroundColor: active ? alpha(cd.color, 0.16) : c.surface, borderColor: active ? cd.color : c.border }]}>
                      <Ionicons name={cd.icon as never} size={15} color={cd.color} />
                      <Text style={[styles.pillText, { color: c.text }]}>{cd.title}</Text>
                    </PressableScale>
                  );
                })}
              </View>
              <T variant="overline" muted style={{ marginTop: 22, marginBottom: 10 }}>Food preference</T>
              <View style={styles.row}>
                {([
                  ['veg', 'Vegetarian', 'leaf'],
                  ['egg', 'Eggetarian', 'egg'],
                  ['nonveg', 'Non-veg', 'fish'],
                ] as const).map(([id, title, icon]) => {
                  const active = p.diet === id;
                  return (
                    <PressableScale key={id} onPress={() => up({ diet: id })} scaleTo={0.95} style={[styles.dietCard, { backgroundColor: active ? alpha(accent.base, 0.12) : c.surface, borderColor: active ? accent.base : c.border }]}>
                      <Ionicons name={icon as never} size={22} color={accent.base} />
                      <Text style={[styles.pillText, { color: c.text }]}>{title}</Text>
                    </PressableScale>
                  );
                })}
              </View>
              <T variant="caption" faint style={{ marginTop: 14 }}>Diet suggestions are general guidance, not medical advice. Please follow your doctor’s or dietitian’s advice.</T>
            </>
          )}

          {step === 'build' && <Building profile={p} />}
        </Animated.View>
      </ScrollView>

      {step !== 'build' && (
        <View style={[styles.cta, { paddingBottom: insets.bottom + 16 }]}>
          <LinearGradient colors={['transparent', c.bg]} style={StyleSheet.absoluteFill} pointerEvents="none" />
          <Button title={step === 'health' ? 'Create my plan' : 'Continue'} icon={step === 'health' ? 'sparkles' : 'arrow-forward'} onPress={next} disabled={step === 'focus' && p.focus.length === 0} />
        </View>
      )}
    </View>
  );
}

function Q({ title, sub }: { title: string; sub: string }) {
  const { c } = useTheme();
  return (
    <View style={{ marginBottom: 20 }}>
      <Text style={[styles.q, { color: c.text }]}>{title}</Text>
      <T variant="body" muted style={{ marginTop: 6 }}>{sub}</T>
    </View>
  );
}

function Building({ profile }: { profile: WorkoutProfile }) {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const ring = useSharedValue(0);
  const [line, setLine] = useState(0);

  useEffect(() => {
    ring.value = withTiming(1, { duration: 3200 });
    const timers = BUILD_LINES.map((_, k) => setTimeout(() => {
      setLine(k + 1);
      haptic.light();
    }, 700 * (k + 1)));
    const done = setTimeout(() => {
      useWorkout.getState().setProfile({ ...profile, onboarded: true });
      useWorkout.getState().resetPlan();
      haptic.success();
      router.replace('/workout');
    }, 3600);
    return () => {
      timers.forEach(clearTimeout);
      clearTimeout(done);
    };
  }, [profile, ring]);

  return (
    <View style={{ alignItems: 'center', paddingTop: insets.top + 60 }}>
      <ProgressRing size={170} stroke={12} progress={ring} colors={accent.gradient} track={alpha(c.text, 0.08)}>
        <ExerciseFigure exercise={exerciseById(profile.goal === 'yoga' ? 'tree_pose' : 'squat_reach_ups')!} size={120} gender={profile.gender} ground={false} />
      </ProgressRing>
      <Text style={[styles.q, { color: c.text, textAlign: 'center', marginTop: 24 }]}>Building your plan…</Text>
      <View style={{ marginTop: 20, gap: 12, alignSelf: 'stretch' }}>
        {BUILD_LINES.map((l, k) => (
          <Animated.View key={l} entering={FadeIn.delay(k * 120)} style={styles.buildLine}>
            {line > k ? (
              <Animated.View entering={ZoomIn.springify()}>
                <Ionicons name="checkmark-circle" size={22} color={accent.base} />
              </Animated.View>
            ) : (
              <Ionicons name="ellipse-outline" size={22} color={c.textFaint} />
            )}
            <T variant="bodyStrong" color={line > k ? c.text : c.textMuted}>{l}</T>
          </Animated.View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 18, paddingBottom: 6 },
  track: { flex: 1, height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  q: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 36 },
  row: { flexDirection: 'row', gap: 12 },
  genderCard: { flex: 1, borderRadius: 26, borderWidth: 2, padding: 10, alignItems: 'center' },
  genderStage: { borderRadius: 20, alignSelf: 'stretch', alignItems: 'center' },
  cardTitle: { fontFamily: fonts.bold, fontSize: 20, marginTop: 10, marginBottom: 4 },
  check: { position: 'absolute', top: 12, right: 12, width: 26, height: 26, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  option: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 22, borderWidth: 1.5, marginBottom: 10 },
  optIcon: { width: 46, height: 46, borderRadius: 15, alignItems: 'center', justifyContent: 'center' },
  optTitle: { fontFamily: fonts.bold, fontSize: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  gridCell: { width: '33.33%', padding: 5 },
  focus: { alignItems: 'center', gap: 8, paddingVertical: 20, borderRadius: 20, borderWidth: 1.5 },
  focusText: { fontFamily: fonts.semibold, fontSize: 14 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 3, width: 46, justifyContent: 'center' },
  bigNum: { fontFamily: fonts.bold, fontSize: 96, lineHeight: 110, textAlign: 'center' },
  daysRow: { flexDirection: 'row', justifyContent: 'space-between' },
  dayChip: { width: 48, height: 56, borderRadius: 16, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dayChipText: { fontFamily: fonts.bold, fontSize: 20 },
  wrapRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 10, borderRadius: 16, borderWidth: 1.5 },
  pillText: { fontFamily: fonts.semibold, fontSize: 14 },
  dietCard: { flex: 1, alignItems: 'center', gap: 6, paddingVertical: 16, borderRadius: 18, borderWidth: 1.5 },
  buildLine: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  cta: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 30 },
});
