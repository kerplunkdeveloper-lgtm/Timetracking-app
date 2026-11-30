import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, FadeInRight, useSharedValue, withTiming } from 'react-native-reanimated';

import { Avatar } from '@/components/Avatar';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { ProgressRing } from '@/components/ProgressRing';
import { Screen } from '@/components/Screen';
import { PressableScale, Segmented, T } from '@/components/ui';
import { RoutineCard } from '@/components/workout/RoutineCard';
import { greeting, startOfDay } from '@/lib/format';
import { currentStreak, startOfWeek } from '@/lib/stats';
import { haptic } from '@/services/haptics';
import { useHistory } from '@/store/history';
import { useProfile } from '@/store/profile';
import { bmi, bmiCategory, nextChallengeDay, useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { exerciseById } from '@/workout/exercises';
import { CHALLENGE_ART, CHALLENGE_DAYS, CHALLENGES, customRoutine, EXTRAS, GOALS, isPlanRestDay, type Level, LEVELS, nextPlanDay, PLAN_DAYS, PLAN_FOCI, planDay, programRoutines } from '@/workout/plans';

const DAY = 86400000;
const CH_WORKOUT_DAYS = Array.from({ length: CHALLENGE_DAYS }, (_, i) => i + 1).filter((d) => d % 4 !== 0).length;

export default function TrainingScreen() {
  const { c, accent, accentFor } = useTheme();
  const name = useProfile((p) => p.name);
  const sessions = useHistory((s) => s.sessions);
  const profile = useWorkout((s) => s.profile);
  const challengeDays = useWorkout((s) => s.challengeDays);
  const custom = useWorkout((s) => s.custom);
  const [level, setLevel] = useState<Level>(profile.level);

  const workouts = useMemo(() => sessions.filter((s) => s.kind === 'workout'), [sessions]);
  const today = useMemo(() => startOfDay(Date.now()), []);
  const days = useMemo(() => {
    const weekStart = startOfWeek(today);
    return Array.from({ length: 7 }, (_, i) => {
      const d = weekStart + i * DAY;
      return { d, done: workouts.some((s) => startOfDay(s.startedAt) === d), today: d === today };
    });
  }, [workouts, today]);
  const streak = useMemo(() => currentStreak(workouts), [workouts]);
  const challenges = useMemo(
    () => [...CHALLENGES].sort((x, y) => Number(y.audience === profile.gender) - Number(x.audience === profile.gender)),
    [profile.gender],
  );
  const go = (id: string) => router.push({ pathname: '/hw/routine/[id]', params: { id } });

  return (
    <Screen
      eyebrow={name ? `${greeting()}, ${name.split(' ')[0]}` : greeting()}
      title="Training"
      right={
        <>
          <PressableScale
            onPress={() => {
              haptic.select();
              useWorkout.getState().setProfile({ gender: profile.gender === 'male' ? 'female' : 'male' });
            }}
            scaleTo={0.9}
            accessibilityLabel="Switch men / women programs"
            style={[styles.genderChip, { backgroundColor: alpha(accent.base, 0.14) }]}
          >
            <Ionicons name={profile.gender === 'female' ? 'woman' : 'man'} size={16} color={accent.base} />
            <Text style={[styles.genderText, { color: accent.base }]}>{profile.gender === 'female' ? 'Women' : 'Men'}</Text>
          </PressableScale>
          <PressableScale onPress={() => router.push('/profile')} scaleTo={0.9} accessibilityLabel="Your profile">
            <Avatar size={38} />
          </PressableScale>
        </>
      }
    >
      {/* Personal plan or setup CTA */}
      {profile.onboarded ? <PlanHero /> : <SetupCta />}

      {/* Quick tiles */}
      <View style={styles.tiles}>
        {[
          { icon: 'nutrition', title: 'Diet plan', color: '#2BD9A0', to: () => router.push('/hw/diet') },
          { icon: 'construct', title: 'My workouts', color: '#4FA3FF', to: () => router.push({ pathname: '/hw/edit/[id]', params: { id: 'new' } }) },
          { icon: 'calendar', title: 'My plan', color: '#FF7A3D', to: () => (profile.onboarded ? router.push('/hw/plan') : router.push('/hw/setup')) },
          { icon: 'help-buoy', title: 'Help & FAQ', color: '#B9A8FF', to: () => router.push('/hw/faq') },
        ].map((t, i) => (
          <Animated.View key={t.title} entering={FadeInDown.delay(80 + i * 50).springify()} style={{ flex: 1 }}>
            <PressableScale onPress={t.to} scaleTo={0.92} style={[styles.tile, { backgroundColor: c.surface, borderColor: c.border }]}>
              <View style={[styles.tileIcon, { backgroundColor: alpha(t.color, 0.16) }]}>
                <Ionicons name={t.icon as never} size={20} color={t.color} />
              </View>
              <Text style={[styles.tileText, { color: c.text }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.82}>{t.title}</Text>
            </PressableScale>
          </Animated.View>
        ))}
      </View>

      {/* BMI calculator */}
      <BmiCard />

      {/* Week strip */}
      <Animated.View entering={FadeInDown.delay(120).springify()} style={[styles.week, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={styles.weekHead}>
          <T variant="overline" muted>This week · {days.filter((d) => d.done).length}/7</T>
          <View style={[styles.streak, { backgroundColor: alpha('#FF7A3D', 0.14) }]}>
            <Ionicons name="flame" size={14} color="#FF7A3D" />
            <Text style={[styles.streakText, { color: '#FF7A3D' }]}>{streak} day streak</Text>
          </View>
        </View>
        <View style={styles.days}>
          {days.map((d, i) => (
            <View key={d.d} style={{ alignItems: 'center', gap: 6 }}>
              <T variant="caption" color={d.today ? accent.base : c.textMuted} style={{ fontSize: 11 }}>{'MTWTFSS'[i]}</T>
              <View style={[styles.dayDot, { backgroundColor: d.done ? accent.base : 'transparent', borderColor: d.done || d.today ? accent.base : alpha(c.text, 0.15), borderStyle: d.today && !d.done ? 'dashed' : 'solid' }]}>
                {d.done ? <Ionicons name="checkmark" size={16} color={accent.on} /> : <Text style={[styles.dayNum, { color: c.textMuted }]}>{new Date(d.d).getDate()}</Text>}
              </View>
            </View>
          ))}
        </View>
      </Animated.View>

      {/* Challenges */}
      <SectionHead title="30-day challenges" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} snapToInterval={292} decelerationRate="fast" contentContainerStyle={{ gap: 12, paddingRight: 18 }} style={styles.bleed}>
        {challenges.map((ch, i) => (
          <ChallengeCard key={ch.id} index={i} id={ch.id} title={ch.title} subtitle={ch.subtitle} icon={ch.icon} color={accentFor(ch.color).gradient} done={challengeDays[ch.id] ?? []} />
        ))}
      </ScrollView>

      {/* Goal categories */}
      <SectionHead title="Workouts by goal" />
      <View style={styles.goalGrid}>
        {GOALS.map((g, i) => {
          const a = accentFor(g.color);
          const r = programRoutines(g.key, profile.gender)[0];
          const ex = exerciseById(r.items[Math.min(2, r.items.length - 1)].id)!;
          return (
            <Animated.View key={g.key} entering={FadeInDown.delay(i * 50).springify()} style={styles.goalCell}>
              <PressableScale onPress={() => router.push({ pathname: '/hw/category/[key]', params: { key: g.key } })} scaleTo={0.95} style={[styles.goal, { borderColor: c.border }]}>
                <LinearGradient colors={[alpha(a.gradient[0], 0.35), alpha(a.gradient[1], 0.12)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
                <View style={styles.goalFig} pointerEvents="none">
                  <ExerciseFigure exercise={ex} size={110} playing={false} ground={false} />
                </View>
                <View style={[styles.goalIcon, { backgroundColor: alpha(a.base, 0.22) }]}>
                  <Ionicons name={g.icon as never} size={16} color={a.base} />
                </View>
                <Text style={[styles.goalTitle, { color: c.text }]}>{g.title}</Text>
                <T variant="caption" muted style={{ fontSize: 11 }} numberOfLines={1}>{g.subtitle}</T>
              </PressableScale>
            </Animated.View>
          );
        })}
      </View>

      {/* Body focus */}
      <SectionHead title="Body focus" />
      <Segmented value={level} onChange={setLevel} options={LEVELS.map((l) => ({ value: l.id, label: l.title }))} />
      <View style={{ gap: 10, marginTop: 12 }}>
        {PLAN_FOCI.map((f, i) => {
          const r = programRoutines(f.focus, profile.gender).find((x) => x.level === level)!;
          return (
            <Animated.View key={`${f.focus}-${level}-${profile.gender}`} entering={FadeInDown.delay(i * 45).springify()}>
              <RoutineCard routine={r} onPress={() => go(r.id)} />
            </Animated.View>
          );
        })}
      </View>

      {/* My workouts */}
      <SectionHead title="My workouts" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 18 }} style={styles.bleed}>
        <PressableScale onPress={() => router.push({ pathname: '/hw/edit/[id]', params: { id: 'new' } })} scaleTo={0.96} style={[styles.create, { borderColor: alpha(accent.base, 0.5) }]}>
          <Ionicons name="add-circle" size={32} color={accent.base} />
          <T variant="bodyStrong" color={accent.base}>Create</T>
          <T variant="caption" muted style={{ textAlign: 'center' }}>Build your own routine</T>
        </PressableScale>
        {custom.map((w) => (
          <RoutineCard key={w.id} routine={customRoutine(w)} compact onPress={() => go(`custom:${w.id}`)} />
        ))}
      </ScrollView>

      {/* Quick + stretch */}
      <SectionHead title="Quick workouts" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 18 }} style={styles.bleed}>
        {EXTRAS.filter((r) => r.category === 'quick').map((r, i) => (
          <Animated.View key={r.id} entering={FadeInRight.delay(i * 60).springify()}>
            <RoutineCard routine={r} compact onPress={() => go(r.id)} />
          </Animated.View>
        ))}
      </ScrollView>
      <SectionHead title="Warm-up & stretch" />
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 18 }} style={styles.bleed}>
        {EXTRAS.filter((r) => r.category === 'warmup' || r.category === 'stretch').map((r, i) => (
          <Animated.View key={r.id} entering={FadeInRight.delay(i * 60).springify()}>
            <RoutineCard routine={r} compact onPress={() => go(r.id)} />
          </Animated.View>
        ))}
      </ScrollView>
    </Screen>
  );
}

function SetupCta() {
  const { accent } = useTheme();
  return (
    <Animated.View entering={FadeInDown.springify()}>
      <PressableScale onPress={() => router.push('/hw/setup')} scaleTo={0.97} style={styles.cta}>
        <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.ctaEyebrow, { color: accent.on }]}>PERSONALISE</Text>
          <Text style={[styles.ctaTitle, { color: accent.on }]}>Get your plan in 1 minute</Text>
          <Text style={[styles.ctaSub, { color: accent.on }]}>Men or women · goal · level · diet</Text>
          <View style={styles.ctaBtn}>
            <Text style={styles.ctaBtnText}>Start quiz</Text>
            <Ionicons name="arrow-forward" size={16} color="#0B0B10" />
          </View>
        </View>
        <ExerciseFigure exercise={exerciseById('squat_reach_ups')!} size={130} ground={false} />
      </PressableScale>
    </Animated.View>
  );
}

function PlanHero() {
  const { accentFor } = useTheme();
  const profile = useWorkout((s) => s.profile);
  const done = useWorkout((s) => s.planDays);
  const next = nextPlanDay(done, profile.daysPerWeek);
  const today = useMemo(() => startOfDay(Date.now()), []);
  const todayNum = Math.floor((today - profile.planStart) / DAY) + 1;
  const isRestToday = todayNum >= 1 && todayNum <= PLAN_DAYS && isPlanRestDay(todayNum, profile.daysPerWeek) && !done.includes(todayNum);
  const r = next <= PLAN_DAYS ? planDay(profile, next) : undefined;
  const a = accentFor(profile.gender === 'female' ? 'rose' : 'ember');
  const total = Array.from({ length: PLAN_DAYS }, (_, i) => i + 1).filter((d) => !isPlanRestDay(d, profile.daysPerWeek)).length;
  const ex = exerciseById(r?.items[2]?.id ?? 'jumping_jacks')!;
  const bar = useSharedValue(0);
  useEffect(() => {
    bar.value = withTiming(done.length / total, { duration: 1000 });
  }, [done.length, total, bar]);

  return (
    <Animated.View entering={FadeInDown.springify()}>
      <PressableScale onPress={() => (r ? router.push({ pathname: '/hw/routine/[id]', params: { id: r.id } }) : router.push('/hw/plan'))} scaleTo={0.97} style={styles.planHero}>
        <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.3)']} style={StyleSheet.absoluteFill} />
        <View style={{ flex: 1, justifyContent: 'space-between' }}>
          <View>
            <Text style={styles.planEyebrow}>MY PLAN · WEEK {Math.min(4, Math.floor((Math.min(next, PLAN_DAYS) - 1) / 7) + 1)}</Text>
            <Text style={styles.planTitle}>{r ? `Day ${next}` : 'Plan complete! 🎉'}</Text>
            <Text style={styles.planSub}>{isRestToday ? 'Today is a rest day — or keep going' : r ? `${r.items.length} exercises ready` : 'Retake the quiz for a new plan'}</Text>
          </View>
          <View style={styles.planBottom}>
            <ProgressRing size={46} stroke={5} progress={bar} colors={['#FFFFFF', '#FFFFFF']} track="rgba(255,255,255,0.25)" knob={false}>
              <Text style={styles.planPct}>{Math.round((done.length / total) * 100)}%</Text>
            </ProgressRing>
            <View style={styles.planBtn}>
              <Ionicons name="play" size={14} color="#0B0B10" />
              <Text style={styles.planBtnText}>{r ? 'Start' : 'View'}</Text>
            </View>
          </View>
        </View>
        <ExerciseFigure exercise={ex} size={160} ground={false} />
      </PressableScale>
    </Animated.View>
  );
}

function SectionHead({ title }: { title: string }) {
  return (
    <View style={styles.sectionHead}>
      <T variant="overline" muted>{title}</T>
    </View>
  );
}

function ChallengeCard({ id, title, subtitle, icon, color, done, index }: { id: string; title: string; subtitle: string; icon: string; color: [string, string]; done: number[]; index: number }) {
  const gender = useWorkout((s) => s.profile.gender);
  const next = nextChallengeDay(done);
  const finished = next > CHALLENGE_DAYS;
  const pct = Math.min(1, done.length / CH_WORKOUT_DAYS);
  const art = exerciseById(CHALLENGE_ART[id] ?? 'squats');
  return (
    <Animated.View entering={FadeInRight.delay(index * 80).springify()}>
      <PressableScale onPress={() => router.push({ pathname: '/hw/challenge/[id]', params: { id } })} scaleTo={0.97} style={styles.challenge}>
        {/* base colour + athlete art */}
        <LinearGradient colors={color} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={styles.chRings} pointerEvents="none">
          <View style={[styles.chRing, { width: 240, height: 240, borderRadius: 120 }]} />
          <View style={[styles.chRing, { width: 170, height: 170, borderRadius: 85 }]} />
        </View>
        {art && (
          <View style={styles.chArt} pointerEvents="none">
            <ExerciseFigure exercise={art} size={210} playing={false} gender={gender === 'female' ? 'female' : 'male'} ground={false} />
          </View>
        )}
        {/* colour overlay: solid on the text side, clear over the athlete */}
        <LinearGradient colors={[alpha(color[1], 0.96), alpha(color[1], 0.7), alpha(color[1], 0)]} locations={[0, 0.5, 0.85]} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
        <LinearGradient colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0.38)']} start={{ x: 0, y: 0.45 }} end={{ x: 0, y: 1 }} style={StyleSheet.absoluteFill} />

        <View style={styles.chBody}>
          <View style={styles.chTag}>
            <Ionicons name={icon as never} size={12} color="#FFFFFF" />
            <Text style={styles.chTagText}>30 DAYS</Text>
          </View>
          <Text style={styles.chTitle} numberOfLines={2}>{title.replace(' 30-Day Challenge', '').replace(' 30-Day Journey', '')}</Text>
          <Text style={styles.chSub} numberOfLines={2}>{subtitle}</Text>
          <View style={styles.chFoot}>
            <View style={styles.chCta}>
              <Text style={styles.chCtaText}>{finished ? 'Completed 🎉' : done.length ? `Day ${next}` : 'Start'}</Text>
              <Ionicons name="arrow-forward" size={14} color="#0B0B10" />
            </View>
            <Text style={styles.chPct}>{done.length}/{CH_WORKOUT_DAYS}</Text>
          </View>
          <View style={styles.chBar}>
            <View style={[styles.chBarFill, { width: `${pct * 100}%` }]} />
          </View>
        </View>
      </PressableScale>
    </Animated.View>
  );
}

/** Premium BMI entry card with the user's current value. */
function BmiCard() {
  const heightCm = useWorkout((s) => s.heightCm);
  const weights = useWorkout((s) => s.weights);
  const kg = weights.length ? weights[weights.length - 1].kg : null;
  const value = kg ? bmi(heightCm, kg) : null;
  const cat = value ? bmiCategory(value) : null;
  return (
    <Animated.View entering={FadeInDown.delay(110).springify()}>
      <PressableScale onPress={() => router.push('/hw/bmi')} scaleTo={0.97} style={{ marginTop: 14 }}>
        <LinearGradient colors={['#1B2B4A', '#0D1220']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bmiCard}>
          <View style={styles.bmiGlow} />
          <View style={[styles.bmiDial, { borderColor: cat?.color ?? 'rgba(255,255,255,0.25)' }]}>
            <Text style={styles.bmiNum}>{value ? value.toFixed(1) : '?'}</Text>
            <Text style={styles.bmiUnit}>BMI</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.bmiEyebrow}>BMI CALCULATOR</Text>
            <Text style={styles.bmiTitle}>{cat ? cat.label : 'Check your BMI'}</Text>
            <Text style={styles.bmiSub}>Get a food & exercise plan for your body</Text>
          </View>
          <Ionicons name="chevron-forward" size={20} color="rgba(255,255,255,0.7)" />
        </LinearGradient>
      </PressableScale>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  bmiCard: { borderRadius: 24, padding: 16, flexDirection: 'row', alignItems: 'center', gap: 14, overflow: 'hidden' },
  bmiGlow: { position: 'absolute', right: -40, top: -50, width: 160, height: 160, borderRadius: 80, backgroundColor: 'rgba(79,163,255,0.18)' },
  bmiDial: { width: 66, height: 66, borderRadius: 33, borderWidth: 4, alignItems: 'center', justifyContent: 'center' },
  bmiNum: { fontFamily: fonts.bold, fontSize: 19, color: '#FFFFFF', lineHeight: 24 },
  bmiUnit: { fontFamily: fonts.semibold, fontSize: 9, letterSpacing: 1.2, color: 'rgba(255,255,255,0.6)' },
  bmiEyebrow: { fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: 1.4, color: '#8EC5FF' },
  bmiTitle: { fontFamily: fonts.bold, fontSize: 19, color: '#FFFFFF' },
  bmiSub: { fontFamily: fonts.regular, fontSize: 12.5, color: 'rgba(255,255,255,0.65)' },
  bleed: { marginHorizontal: -18, paddingLeft: 18 },
  sectionHead: { marginTop: 26, marginBottom: 10, marginLeft: 4 },
  genderChip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 34, borderRadius: 17 },
  genderText: { fontFamily: fonts.semibold, fontSize: 12 },
  cta: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, overflow: 'hidden', padding: 18, minHeight: 170 },
  ctaEyebrow: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 2, opacity: 0.85 },
  ctaTitle: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 30, marginTop: 4 },
  ctaSub: { fontFamily: fonts.medium, fontSize: 13, opacity: 0.9, marginTop: 4 },
  ctaBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#FFFFFF', paddingHorizontal: 14, paddingVertical: 8, borderRadius: 14, marginTop: 14 },
  ctaBtnText: { fontFamily: fonts.bold, fontSize: 14, color: '#0B0B10' },
  planHero: { flexDirection: 'row', alignItems: 'center', borderRadius: 28, overflow: 'hidden', padding: 18, minHeight: 190 },
  planEyebrow: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 2, color: 'rgba(255,255,255,0.85)' },
  planTitle: { fontFamily: fonts.bold, fontSize: 40, lineHeight: 48, color: '#FFFFFF' },
  planSub: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.9)' },
  planBottom: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 14 },
  planPct: { fontFamily: fonts.bold, fontSize: 11, color: '#FFFFFF' },
  planBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: '#FFFFFF', paddingHorizontal: 16, paddingVertical: 9, borderRadius: 14 },
  planBtnText: { fontFamily: fonts.bold, fontSize: 14, color: '#0B0B10' },
  tiles: { flexDirection: 'row', gap: 8, marginTop: 14 },
  tile: { alignItems: 'center', gap: 6, paddingVertical: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth },
  tileIcon: { width: 38, height: 38, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  tileText: { fontFamily: fonts.semibold, fontSize: 11 },
  week: { borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, padding: 16, marginTop: 14 },
  weekHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  streak: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  streakText: { fontFamily: fonts.semibold, fontSize: 12 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  dayDot: { width: 36, height: 36, borderRadius: 18, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontFamily: fonts.medium, fontSize: 13 },
  challenge: { width: 290, height: 190, borderRadius: 28, overflow: 'hidden' },
  chRings: { position: 'absolute', right: -50, top: -30, width: 240, height: 240, alignItems: 'center', justifyContent: 'center' },
  chRing: { position: 'absolute', borderWidth: 1.5, borderColor: 'rgba(255,255,255,0.16)' },
  chArt: { position: 'absolute', right: -34, bottom: -18 },
  chBody: { flex: 1, padding: 16, justifyContent: 'space-between', width: '68%' },
  chTag: { alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 22, borderRadius: 11, backgroundColor: 'rgba(255,255,255,0.22)' },
  chTagText: { fontFamily: fonts.semibold, fontSize: 10.5, letterSpacing: 1.2, color: '#FFFFFF' },
  chFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  chBar: { height: 5, borderRadius: 3, backgroundColor: 'rgba(255,255,255,0.28)', overflow: 'hidden', marginTop: 8 },
  chBarFill: { height: '100%', borderRadius: 3, backgroundColor: '#FFFFFF' },
  chTitle: { fontFamily: fonts.bold, fontSize: 21, lineHeight: 26, color: '#FFFFFF', marginTop: 4 },
  chSub: { fontFamily: fonts.medium, fontSize: 12, color: 'rgba(255,255,255,0.85)', marginTop: 2 },
  chCta: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', backgroundColor: '#FFFFFF', paddingHorizontal: 12, paddingVertical: 7, borderRadius: 14 },
  chCtaText: { fontFamily: fonts.semibold, fontSize: 13, color: '#0B0B10' },
  chPct: { fontFamily: fonts.bold, fontSize: 13, color: '#FFFFFF' },
  goalGrid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  goalCell: { width: '50%', padding: 5 },
  goal: { height: 150, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 12, overflow: 'hidden', justifyContent: 'flex-end' },
  goalFig: { position: 'absolute', right: -14, top: -6 },
  goalIcon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center', marginBottom: 6 },
  goalTitle: { fontFamily: fonts.bold, fontSize: 17 },
  create: { width: 150, height: 150, borderRadius: 24, borderWidth: 1.5, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', gap: 4, padding: 10 },
});
