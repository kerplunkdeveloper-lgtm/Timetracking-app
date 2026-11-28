import { Ionicons } from '@expo/vector-icons';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, BackHandler, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeInUp, useAnimatedStyle, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { BottomSheet } from '@/components/BottomSheet';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { ProgressRing } from '@/components/ProgressRing';
import { RollingDigits } from '@/components/RollingDigits';
import { Button, IconButton, PressableScale, T } from '@/components/ui';
import { ExerciseInfo } from '@/components/workout/ExerciseInfo';
import { clock } from '@/lib/format';
import { uid } from '@/lib/id';
import { nextMusic, pauseMusic, playClockTick, playCountdown, playCue, refreshMusic, resumeMusic, say, startMusic, stopMusic, stopVoice } from '@/services/audio';
import { haptic } from '@/services/haptics';
import { musicById } from '@/services/soundLibrary';
import { phrases } from '@/services/voice';
import { useAchievements } from '@/store/achievements';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import type { Session } from '@/types';
import { amountLabel, type Exercise, exerciseById } from '@/workout/exercises';
import { getRoutine } from '@/workout/plans';

type Phase = 'ready' | 'exercise' | 'rest';
const KEEP = 'timera-workout';
const voice = () => phrases(useSettings.getState().voiceLang);

export default function PlayScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const routine = getRoutine(id ?? '');
  const { c, accentFor, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const restSeconds = useWorkout((s) => s.restSeconds);
  const readySeconds = useWorkout((s) => s.readySeconds);
  const musicOn = useSettings((s) => s.musicEnabled);
  const musicTrack = useSettings((s) => s.musicTrack);

  const items = routine?.items ?? [];
  const [phase, setPhase] = useState<Phase>('ready');
  const [idx, setIdx] = useState(0);
  const [paused, setPaused] = useState(false);
  const [remaining, setRemaining] = useState(readySeconds);
  const [segTotal, setSegTotal] = useState(readySeconds);
  const [elapsed, setElapsed] = useState(0); // seconds spent on a reps exercise
  const [infoOpen, setInfoOpen] = useState(false);

  const r = useRef({
    segEnd: 0,
    pausedLeft: 0,
    segStart: 0,
    lastWhole: -1,
    lastTick: 0,
    halfway: false,
    work: 0,
    rest: 0,
    startedAt: Date.now(),
    done: 0,
    finished: false,
  });

  const a = accentFor(routine?.color ?? 'neon');
  const ex = (i: number): Exercise | undefined => (items[i] ? exerciseById(items[i].id) : undefined);
  const current = ex(idx);
  const amount = items[idx]?.amount ?? 0;
  const timed = phase !== 'exercise' || current?.kind === 'time';

  // ---- segment control ----
  const startSegment = useCallback((seconds: number) => {
    const s = r.current;
    s.segEnd = Date.now() + seconds * 1000;
    s.segStart = Date.now();
    s.lastWhole = -1;
    s.halfway = false;
    setSegTotal(seconds);
    setRemaining(seconds);
    setElapsed(0);
    setPaused(false);
  }, []);

  const spoken = (e: Exercise, n: number) => (e.kind === 'reps' ? `${e.name}, ${n} reps` : `${e.name}, ${n} seconds`);

  const startExercise = (i: number) => {
    const e = ex(i);
    if (!e) return;
    setIdx(i);
    setPhase('exercise');
    startSegment(e.kind === 'time' ? items[i].amount : 0);
    playCue('go');
    haptic.heavy();
    setTimeout(() => say(e.kind === 'reps' ? `${e.name}. ${items[i].amount}` : e.name, 'name', { interrupt: true }), 250);
  };

  const finish = () => {
    const s = r.current;
    if (s.finished || !routine) return;
    s.finished = true;
    stopMusic();
    playCue('finish');
    haptic.success();
    setTimeout(() => say(voice().complete, 'general', { interrupt: true }), 500);
    deactivateKeepAwake(KEEP).catch(() => {});
    const weight = useSettings.getState().bodyWeightKg;
    const kcal = items.reduce((acc, it, i) => {
      if (i >= s.done) return acc;
      const e = exerciseById(it.id);
      const min = (e?.kind === 'time' ? it.amount : it.amount * 2.5) / 60;
      return acc + ((e?.met ?? 5) * 3.5 * weight * min) / 200;
    }, 0);
    const session: Session = {
      id: uid(),
      timerName: routine.title,
      kind: 'workout',
      color: routine.color,
      startedAt: s.startedAt,
      endedAt: Date.now(),
      activeSeconds: Math.round(s.work + s.rest),
      workSeconds: Math.round(s.work),
      restSeconds: Math.round(s.rest),
      roundsCompleted: s.done,
      totalRounds: items.length,
      completed: s.done >= items.length,
      calories: Math.round(kcal + ((2.8 * 3.5 * weight) / 200) * (s.rest / 60)),
      routineId: routine.id,
    };
    useHistory.getState().add(session);
    if (session.completed) useWorkout.getState().completeRoutine(routine.id);
    const badges = useAchievements.getState().sync().join(',');
    setTimeout(() => router.replace({ pathname: '/summary', params: { id: session.id, fresh: '1', badges } }), 700);
  };

  const advance = () => {
    if (r.current.finished) return;
    if (phase === 'ready') return startExercise(idx);
    if (phase === 'rest') return startExercise(idx);
    // finishing an exercise
    r.current.done = Math.max(r.current.done, idx + 1);
    if (idx >= items.length - 1) return finish();
    if (restSeconds <= 0) return startExercise(idx + 1);
    const nxt = ex(idx + 1)!;
    setIdx(idx + 1);
    setPhase('rest');
    startSegment(restSeconds);
    playCue('rest');
    haptic.medium();
    setTimeout(() => say(`${voice().rest}. ${spoken(nxt, items[idx + 1].amount)}`, 'name', { interrupt: true }), 300);
  };

  // ---- clock ----
  const advanceRef = useRef(advance);
  useEffect(() => {
    advanceRef.current = advance;
  });
  useEffect(() => {
    const t = setInterval(() => {
      const s = r.current;
      const now = Date.now();
      const dt = s.lastTick ? Math.min(2, (now - s.lastTick) / 1000) : 0;
      s.lastTick = now;
      if (paused || s.finished) return;
      if (phase === 'exercise') s.work += dt;
      else s.rest += dt;

      if (!timed) {
        setElapsed(Math.floor((now - s.segStart) / 1000));
        return;
      }
      const rem = Math.max(0, (s.segEnd - now) / 1000);
      setRemaining(rem);
      const whole = Math.ceil(rem);
      if (whole !== s.lastWhole) {
        s.lastWhole = whole;
        const beeped = whole <= 3 && segTotal > 4 && playCountdown(whole);
        if (whole >= 1 && whole < segTotal && !beeped) playClockTick(whole);
        if (whole <= 3 && whole >= 1) {
          say(voice().count(whole), 'countdown', { interrupt: true });
          haptic.light();
        }
        if (phase === 'exercise' && !s.halfway && segTotal >= 30 && rem <= segTotal / 2) {
          s.halfway = true;
          say(voice().halfway, 'halfway');
        }
      }
      if (rem <= 0) advanceRef.current();
    }, 150);
    return () => clearInterval(t);
  }, [paused, phase, timed, segTotal]);

  // ---- lifecycle ----
  useEffect(() => {
    if (!routine) return;
    r.current.startedAt = Date.now();
    startSegment(readySeconds);
    activateKeepAwakeAsync(KEEP).catch(() => {});
    startMusic();
    const first = exerciseById(routine.items[0].id);
    if (first) setTimeout(() => say(`${routine.title}. ${spoken(first, routine.items[0].amount)}`, 'name'), 400);
    return () => {
      stopVoice();
      stopMusic();
      deactivateKeepAwake(KEEP).catch(() => {});
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const pause = () => {
    const s = r.current;
    if (paused) {
      s.segEnd = Date.now() + s.pausedLeft;
      s.segStart = Date.now() - elapsed * 1000;
      setPaused(false);
      resumeMusic();
      say(voice().resume, 'general', { interrupt: true });
    } else {
      s.pausedLeft = Math.max(0, s.segEnd - Date.now());
      setPaused(true);
      pauseMusic();
      stopVoice();
    }
    haptic.medium();
  };

  const prev = () => {
    haptic.rigid();
    if (phase === 'rest') return startExercise(Math.max(0, idx - 1));
    if (phase === 'exercise') return startExercise(Math.max(0, idx - (elapsed > 3 || remaining < segTotal - 3 ? 0 : 1)));
  };

  const addRest = () => {
    r.current.segEnd += 20000;
    setSegTotal((t) => t + 20);
    haptic.select();
  };

  const quit = () => {
    const wasPaused = paused;
    if (!wasPaused) pause();
    Alert.alert('Quit workout?', r.current.done ? `You finished ${r.current.done} of ${items.length} exercises.` : 'Your progress won’t be saved.', [
      { text: 'Keep going', style: 'cancel', onPress: () => !wasPaused && pause() },
      ...(r.current.done > 0 ? [{ text: 'Save & finish', onPress: finish }] : []),
      { text: 'Quit', style: 'destructive' as const, onPress: () => goBack() },
    ]);
  };
  const quitRef = useRef(quit);
  useEffect(() => {
    quitRef.current = quit;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      quitRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  // ---- progress bar under the header ----
  const segProgress = useSharedValue(0);
  useEffect(() => {
    const target = timed && segTotal > 0 ? 1 - remaining / segTotal : 0;
    segProgress.value = withTiming(target, { duration: 160 });
  }, [remaining, segTotal, timed, segProgress]);
  const fillStyle = useAnimatedStyle(() => ({ width: `${segProgress.value * 100}%` }));

  if (!routine || !current) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <T variant="heading">Workout not found</T>
        <Button title="Go back" variant="secondary" onPress={() => goBack()} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const figureSize = Math.min(width - 60, 330);
  const isRest = phase === 'rest';

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {isRest && <LinearGradient colors={[alpha(a.gradient[0], dark ? 0.35 : 0.25), alpha(a.gradient[1], 0.08), c.bg]} style={StyleSheet.absoluteFill} />}

      {/* Header */}
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton name="close" onPress={quit} size={40} accessibilityLabel="Quit workout" bg={alpha(c.text, 0.07)} />
        <View style={styles.segments}>
          {items.map((_, i) => (
            <View key={i} style={[styles.segment, { backgroundColor: alpha(c.text, 0.12) }]}>
              {i < idx || (i === idx && phase === 'rest') ? (
                <View style={[StyleSheet.absoluteFill, { backgroundColor: a.base }]} />
              ) : i === idx && phase === 'exercise' ? (
                <Animated.View style={[styles.segFill, { backgroundColor: a.base }, timed ? fillStyle : { width: '50%' }]} />
              ) : null}
            </View>
          ))}
        </View>
        <PressableScale
          onPress={() => { haptic.select(); nextMusic(); }}
          onLongPress={() => { haptic.medium(); useSettings.getState().set('musicEnabled', !musicOn); setTimeout(refreshMusic, 50); if (!musicOn) setTimeout(startMusic, 80); }}
          scaleTo={0.9}
          accessibilityLabel="Music: tap for next track, hold to turn on or off"
          style={[styles.music, { backgroundColor: musicOn ? alpha(a.base, 0.16) : alpha(c.text, 0.07) }]}
        >
          <Ionicons name={musicOn ? 'musical-notes' : 'volume-mute'} size={14} color={musicOn ? a.base : c.textMuted} />
          {musicOn && <Text style={[styles.musicText, { color: a.base }]}>{musicById(musicTrack).name}</Text>}
        </PressableScale>
        <Text style={[styles.counter, { color: c.textMuted }]}>{idx + 1}/{items.length}</Text>
      </View>

      {phase === 'ready' && (
        <Animated.View key="ready" entering={FadeIn.duration(300)} style={styles.center}>
          <T variant="overline" color={a.base}>Ready to go</T>
          <Text style={[styles.name, { color: c.text }]}>{current.name}</Text>
          <Text style={[styles.amountSmall, { color: c.textMuted }]}>{amountLabel(current, amount)}</Text>
          <ExerciseFigure exercise={current} size={figureSize * 0.8} color={a.base} playing={!paused} />
          <ProgressRing size={110} stroke={9} progress={segProgress} colors={a.gradient} track={alpha(c.text, 0.08)} knob={false}>
            <Text style={[styles.readyNum, { color: c.text }]}>{Math.ceil(remaining)}</Text>
          </ProgressRing>
          <PressableScale onPress={advance} style={[styles.startNow, { backgroundColor: alpha(a.base, 0.15) }]}>
            <T variant="bodyStrong" color={a.base}>Start now</T>
            <Ionicons name="play-skip-forward" size={16} color={a.base} />
          </PressableScale>
        </Animated.View>
      )}

      {phase === 'exercise' && (
        <Animated.View key={`ex-${idx}`} entering={FadeInUp.duration(320)} style={styles.flex}>
          <View style={[styles.stage, { backgroundColor: alpha(a.base, dark ? 0.08 : 0.07), borderColor: alpha(a.base, 0.18) }]}>
            <ExerciseFigure exercise={current} size={figureSize} color={a.base} playing={!paused} />
            {paused && (
              <Animated.View entering={ZoomIn} style={[styles.pausedBadge, { backgroundColor: c.text }]}>
                <T variant="overline" color={c.bg}>Paused</T>
              </Animated.View>
            )}
          </View>
          <View style={styles.nameRow}>
            <Text style={[styles.name, { color: c.text, flex: 1 }]} numberOfLines={2}>{current.name}</Text>
            <IconButton
              name="information-circle-outline"
              size={40}
              accessibilityLabel="How to do it"
              onPress={() => {
                if (!paused) pause();
                setInfoOpen(true);
              }}
            />
          </View>

          {current.kind === 'time' ? (
            <View style={{ alignItems: 'center' }}>
              <RollingDigits value={clock(remaining)} size={64} color={c.text} weight="bold" digitWidth={0.52} sepWidth={0.24} lineHeight={1.3} />
              <View style={[styles.track, { backgroundColor: alpha(c.text, 0.08) }]}>
                <Animated.View style={[styles.trackFill, { backgroundColor: a.base }, fillStyle]} />
              </View>
            </View>
          ) : (
            <View style={{ alignItems: 'center' }}>
              <Text style={[styles.reps, { color: a.base }]}>x{amount}</Text>
              <T variant="caption" muted>{clock(elapsed)} · tap Done when finished</T>
            </View>
          )}

          <View style={[styles.controls, { paddingBottom: insets.bottom + 16 }]}>
            <IconButton name="play-skip-back" onPress={prev} size={56} iconSize={22} bg={alpha(c.text, 0.07)} accessibilityLabel="Previous exercise" />
            {current.kind === 'reps' ? (
              <PressableScale onPress={advance} scaleTo={0.92} style={[styles.doneBtn, { shadowColor: a.base }]} accessibilityLabel="Done">
                <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.doneInner}>
                  <Ionicons name="checkmark" size={30} color={a.on} />
                  <Text style={[styles.doneText, { color: a.on }]}>DONE</Text>
                </LinearGradient>
              </PressableScale>
            ) : (
              <PressableScale onPress={pause} scaleTo={0.92} style={[styles.playBtn, { shadowColor: a.base }]} accessibilityLabel={paused ? 'Resume' : 'Pause'}>
                <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.playInner}>
                  <Ionicons name={paused ? 'play' : 'pause'} size={34} color={a.on} style={{ marginLeft: paused ? 4 : 0 }} />
                </LinearGradient>
              </PressableScale>
            )}
            <IconButton name="play-skip-forward" onPress={advance} size={56} iconSize={22} bg={alpha(c.text, 0.07)} accessibilityLabel="Skip exercise" />
          </View>
        </Animated.View>
      )}

      {phase === 'rest' && (
        <Animated.View key={`rest-${idx}`} entering={FadeIn.duration(300)} style={styles.flex}>
          <View style={styles.restTop}>
            <Text style={[styles.restTitle, { color: c.text }]}>REST</Text>
            <RollingDigits value={clock(remaining)} size={80} color={c.text} weight="bold" digitWidth={0.52} sepWidth={0.24} lineHeight={1.3} />
            <View style={styles.restBtns}>
              <PressableScale onPress={addRest} style={[styles.restBtn, { backgroundColor: alpha(c.text, 0.08) }]}>
                <T variant="bodyStrong">+20s</T>
              </PressableScale>
              <PressableScale onPress={advance} style={[styles.restBtn, { backgroundColor: a.base }]}>
                <T variant="bodyStrong" color={a.on}>Skip</T>
              </PressableScale>
            </View>
          </View>
          <Animated.View entering={FadeInDown.delay(150).springify()} style={[styles.nextCard, { backgroundColor: c.surface, borderColor: c.border, marginBottom: insets.bottom + 18 }]}>
            <View style={{ flex: 1 }}>
              <T variant="overline" muted>Next {idx + 1}/{items.length}</T>
              <Text style={[styles.nextName, { color: c.text }]} numberOfLines={2}>{current.name}</Text>
              <Text style={[styles.nextAmount, { color: a.base }]}>{amountLabel(current, amount)}</Text>
            </View>
            <ExerciseFigure exercise={current} size={140} color={a.base} ground={false} />
          </Animated.View>
        </Animated.View>
      )}

      <BottomSheet
        visible={infoOpen}
        onClose={() => {
          setInfoOpen(false);
          if (paused) pause();
        }}
      >
        <ScrollView style={{ maxHeight: 560 }} showsVerticalScrollIndicator={false}>
          <ExerciseInfo exercise={current} amount={amount} figureSize={180} />
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  segments: { flex: 1, flexDirection: 'row', gap: 3 },
  segment: { flex: 1, height: 5, borderRadius: 3, overflow: 'hidden' },
  segFill: { height: '100%' },
  music: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 9, height: 28, borderRadius: 14 },
  musicText: { fontFamily: fonts.semibold, fontSize: 11 },
  counter: { fontFamily: fonts.semibold, fontSize: 14, minWidth: 36, textAlign: 'right' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 20 },
  flex: { flex: 1 },
  name: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 36, textAlign: 'center' },
  amountSmall: { fontFamily: fonts.semibold, fontSize: 18 },
  readyNum: { fontFamily: fonts.bold, fontSize: 38 },
  startNow: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 16, marginTop: 14 },
  stage: { marginHorizontal: 18, marginTop: 6, borderRadius: 30, borderWidth: 1, alignItems: 'center' },
  pausedBadge: { position: 'absolute', top: 14, paddingHorizontal: 12, paddingVertical: 4, borderRadius: 10 },
  nameRow: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, marginTop: 14 },
  track: { width: '70%', height: 6, borderRadius: 3, overflow: 'hidden', marginTop: 6 },
  trackFill: { height: '100%' },
  reps: { fontFamily: fonts.bold, fontSize: 72, lineHeight: 88 },
  controls: { marginTop: 'auto', flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 30 },
  playBtn: { borderRadius: 42, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  playInner: { width: 84, height: 84, borderRadius: 42, alignItems: 'center', justifyContent: 'center' },
  doneBtn: { borderRadius: 28, shadowOpacity: 0.45, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  doneInner: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 72, paddingHorizontal: 30, borderRadius: 28 },
  doneText: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: 1.5 },
  restTop: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  restTitle: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: 6 },
  restBtns: { flexDirection: 'row', gap: 12, marginTop: 18 },
  restBtn: { paddingHorizontal: 26, paddingVertical: 12, borderRadius: 18 },
  nextCard: { flexDirection: 'row', alignItems: 'center', marginHorizontal: 18, padding: 16, borderRadius: 26, borderWidth: StyleSheet.hairlineWidth },
  nextName: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 28, marginTop: 4 },
  nextAmount: { fontFamily: fonts.bold, fontSize: 18, marginTop: 2 },
});
