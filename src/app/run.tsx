import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { BackHandler, StyleSheet, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  useLongPressGesture,
  usePanGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  FadeIn,
  FadeInDown,
  FadeInUp,
  FadeOut,
  FadeOutUp,
  interpolate,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { scheduleOnRN } from 'react-native-worklets';

import { BottomSheet } from '@/components/BottomSheet';
import { PhaseTimeline } from '@/components/PhaseTimeline';
import { ProgressRing } from '@/components/ProgressRing';
import { RollingDigits } from '@/components/RollingDigits';
import { Button, IconButton, PressableScale, T } from '@/components/ui';
import { useWorkoutEngine } from '@/engine/useWorkoutEngine';
import { clock } from '@/lib/format';
import { KIND_INFO } from '@/lib/presets';
import { haptic } from '@/services/haptics';
import { ensurePermission } from '@/services/notifications';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { useTimers } from '@/store/timers';
import { alpha, PHASE_COLORS, phaseColor, readableOn } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import type { PhaseKind } from '@/types';

const PHASE_ICON: Record<PhaseKind, string> = {
  prepare: 'hourglass',
  warmup: 'sunny',
  work: 'flash',
  rest: 'pause-circle',
  setRest: 'cafe',
  cooldown: 'snow',
};

export default function RunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const timer = useTimers((s) => s.timers.find((t) => t.id === id));
  const markUsed = useTimers((s) => s.markUsed);
  const addSession = useHistory((s) => s.add);
  const { c, accentFor, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const muted = useSettings((s) => !s.soundsEnabled && !s.voiceEnabled);

  const e = useWorkoutEngine(timer);
  const [locked, setLocked] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const saved = useRef(false);

  const a = accentFor(timer?.color ?? 'ember');
  const kind = e.phase?.kind ?? 'prepare';
  const pc = phaseColor(kind, a);
  const ringColors: [string, string] = kind === 'work' ? a.gradient : [pc, alpha(pc, 0.7)];

  // Ask once for notification permission so background cues can fire.
  useEffect(() => {
    if (useSettings.getState().backgroundAlerts) ensurePermission();
  }, []);

  // Animated tint that follows the phase colour.
  const tint = useSharedValue(pc);
  useEffect(() => {
    tint.value = withTiming(pc, { duration: 600 });
  }, [pc, tint]);
  const glowStyle = useAnimatedStyle(() => ({ backgroundColor: tint.value }));

  // Heartbeat pulse during the final 3 seconds of a phase.
  const pulse = useSharedValue(1);
  const lastSeconds = e.status === 'running' && e.remaining <= 3.05 && (e.phase?.seconds ?? 0) > 4;
  useEffect(() => {
    if (lastSeconds) {
      pulse.value = withRepeat(withSequence(withTiming(1.045, { duration: 140 }), withTiming(1, { duration: 360 })), -1);
    } else {
      pulse.value = withTiming(1, { duration: 200 });
    }
  }, [lastSeconds, pulse]);

  // Swipe offset for skip gesture feedback.
  const dragX = useSharedValue(0);
  const ringStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.value * 0.35 }, { scale: pulse.value * interpolate(Math.abs(dragX.value), [0, 200], [1, 0.94], 'clamp') }],
    opacity: interpolate(Math.abs(dragX.value), [0, 220], [1, 0.6], 'clamp'),
  }));
  const hintLeft = useAnimatedStyle(() => ({ opacity: interpolate(dragX.value, [20, 90], [0, 1], 'clamp') }));
  const hintRight = useAnimatedStyle(() => ({ opacity: interpolate(dragX.value, [-90, -20], [1, 0], 'clamp') }));

  // Persist and hand off to the summary when the workout completes. The
  // navigation timer is tracked in a ref so unrelated re-renders can't cancel it.
  const buildSession = e.buildSession;
  const handoff = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (e.status !== 'finished' || saved.current || !timer) return;
    saved.current = true;
    const session = buildSession(true);
    if (!session) return;
    addSession(session);
    markUsed(timer.id);
    handoff.current = setTimeout(() => router.replace({ pathname: '/summary', params: { id: session.id, fresh: '1' } }), 900);
  }, [e.status, buildSession, timer, addSession, markUsed]);
  useEffect(() => () => {
    if (handoff.current) clearTimeout(handoff.current);
  }, []);

  const requestClose = () => {
    if (e.status === 'ready' || e.status === 'finished') router.back();
    else {
      if (e.status === 'running') e.pause();
      setConfirmEnd(true);
    }
  };

  // Android back → confirm instead of silently leaving the workout.
  const requestCloseRef = useRef(requestClose);
  requestCloseRef.current = requestClose;
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      requestCloseRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  const endAndSave = () => {
    setConfirmEnd(false);
    saved.current = true;
    e.finish(false);
    const session = e.buildSession(false);
    if (session && session.activeSeconds >= 10 && timer) {
      addSession(session);
      markUsed(timer.id);
      router.replace({ pathname: '/summary', params: { id: session.id, fresh: '1' } });
    } else {
      router.back();
    }
  };

  const toggleLock = () => {
    haptic.heavy();
    setLocked((l) => !l);
  };

  const toggleMute = () => {
    const s = useSettings.getState();
    const nextMuted = !muted;
    s.set('soundsEnabled', !nextMuted);
    s.set('voiceEnabled', !nextMuted);
    haptic.select();
  };

  // ---- gestures ----
  const pan = usePanGesture({
    enabled: !locked && (e.status === 'running' || e.status === 'paused'),
    activeOffsetX: [-18, 18],
    failOffsetY: [-24, 24],
    onUpdate: (ev) => {
      'worklet';
      dragX.value = ev.translationX;
    },
    onDeactivate: (ev) => {
      'worklet';
      if (ev.translationX < -90 || ev.velocityX < -900) scheduleOnRN(e.next);
      else if (ev.translationX > 90 || ev.velocityX > 900) scheduleOnRN(e.prev);
      dragX.value = withSpring(0, { damping: 18, stiffness: 220 });
    },
  });
  const doubleTap = useTapGesture({
    enabled: !locked,
    numberOfTaps: 2,
    onActivate: () => {
      'worklet';
      scheduleOnRN(e.toggle);
    },
  });
  const longPress = useLongPressGesture({
    minDuration: 600,
    onActivate: () => {
      'worklet';
      scheduleOnRN(toggleLock);
    },
  });
  const taps = useCompetingGestures(longPress, doubleTap);
  const gestures = useSimultaneousGestures(pan, taps);

  if (!timer) {
    return (
      <View style={[styles.center, { flex: 1, backgroundColor: c.bg }]}>
        <T variant="heading">Timer not found</T>
        <Button title="Go back" variant="secondary" onPress={() => router.back()} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const ringSize = Math.min(width - 56, height * 0.42, 360);
  const p = e.phase;
  const nextP = e.nextPhase;
  const isAmrap = timer.kind === 'amrap' && kind === 'work';

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Phase glow */}
      <Animated.View style={[StyleSheet.absoluteFill, { opacity: dark ? 0.22 : 0.14 }, glowStyle]} />
      <LinearGradient colors={['transparent', c.bg]} locations={[0, 0.75]} style={StyleSheet.absoluteFill} />

      {/* Top bar */}
      <View style={[styles.top, { paddingTop: insets.top + 8 }]}>
        <IconButton name="close" onPress={requestClose} accessibilityLabel="End workout" size={42} bg={alpha(c.text, 0.07)} />
        <View style={{ alignItems: 'center', flex: 1 }}>
          <T variant="bodyStrong" numberOfLines={1}>{timer.name}</T>
          <T variant="caption" muted>
            {KIND_INFO[timer.kind].title}
            {p && p.totalSets > 1 ? ` · Set ${p.set}/${p.totalSets}` : ''}
          </T>
        </View>
        <IconButton
          name={muted ? 'volume-mute' : 'volume-high'}
          onPress={toggleMute}
          accessibilityLabel={muted ? 'Unmute' : 'Mute'}
          size={42}
          bg={alpha(c.text, 0.07)}
          color={muted ? c.textMuted : c.text}
        />
      </View>

      {/* Overall progress */}
      <View style={styles.timelineWrap}>
        <PhaseTimeline phases={e.phases} color={timer.color} height={6} activeIndex={e.phaseIndex} />
        <View style={styles.timelineMeta}>
          <T variant="caption" muted>{clock(e.position)} elapsed</T>
          <T variant="caption" muted>{clock(e.totalRemaining)} left</T>
        </View>
      </View>

      {/* Ring + gestures */}
      <GestureDetector gesture={gestures}>
        <View style={styles.stage}>
          <Animated.View style={[styles.swipeHint, { left: 18 }, hintLeft]}>
            <Ionicons name="play-back" size={22} color={c.textMuted} />
          </Animated.View>
          <Animated.View style={[styles.swipeHint, { right: 18 }, hintRight]}>
            <Ionicons name="play-forward" size={22} color={c.textMuted} />
          </Animated.View>

          <Animated.View style={ringStyle}>
            <ProgressRing size={ringSize} stroke={18} progress={e.phaseProgress} colors={ringColors} track={alpha(c.text, 0.07)} direction={-1}>
              <Animated.View key={`label-${e.phaseIndex}`} entering={FadeInDown.duration(320)} exiting={FadeOutUp.duration(200)} style={styles.phaseLabel}>
                <Ionicons name={PHASE_ICON[kind] as never} size={16} color={pc} />
                <T variant="overline" color={pc} style={{ fontSize: 13 }} numberOfLines={1}>
                  {p?.label ?? 'Ready'}
                </T>
              </Animated.View>
              <RollingDigits value={clock(e.remaining)} size={ringSize * 0.25} color={c.text} weight="semibold" />
              {p && p.totalRounds > 1 && timer.kind !== 'amrap' ? (
                <T variant="bodyStrong" muted style={{ marginTop: 2 }}>
                  Round {p.round} <T variant="bodyStrong" faint>/ {p.totalRounds}</T>
                </T>
              ) : isAmrap ? (
                <T variant="bodyStrong" muted>{e.amrapRounds} rounds</T>
              ) : null}
              {e.status === 'paused' && (
                <Animated.View entering={ZoomIn.springify()} exiting={FadeOut} style={[styles.pausedBadge, { backgroundColor: alpha(c.text, 0.08) }]}>
                  <T variant="overline" muted>Paused</T>
                </Animated.View>
              )}
            </ProgressRing>
          </Animated.View>
        </View>
      </GestureDetector>

      {/* Up next / AMRAP counter */}
      <View style={styles.nextWrap}>
        {isAmrap && e.status !== 'ready' ? (
          <Animated.View entering={FadeInUp.springify()}>
            <PressableScale onPress={e.addAmrapRound} disabled={locked} style={[styles.amrap, { backgroundColor: alpha(a.base, 0.16), borderColor: alpha(a.base, 0.4) }]}>
              <Ionicons name="add-circle" size={22} color={a.base} />
              <T variant="bodyStrong" color={a.base}>Round done · {e.amrapRounds}</T>
            </PressableScale>
          </Animated.View>
        ) : nextP ? (
          <Animated.View key={`next-${nextP.index}`} entering={FadeInUp.duration(300)} style={[styles.next, { backgroundColor: alpha(c.text, dark ? 0.05 : 0.04), borderColor: c.border }]}>
            <View style={[styles.nextDot, { backgroundColor: phaseColor(nextP.kind, a) }]} />
            <View style={{ flex: 1 }}>
              <T variant="caption" muted>Up next</T>
              <T variant="bodyStrong" numberOfLines={1}>{nextP.label}</T>
            </View>
            <T variant="heading" muted>{clock(nextP.seconds)}</T>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeIn} style={[styles.next, { backgroundColor: alpha(PHASE_COLORS.rest, 0.1), borderColor: c.border }]}>
            <Ionicons name="flag" size={18} color={PHASE_COLORS.rest} />
            <T variant="bodyStrong" style={{ flex: 1 }}>Final interval — finish strong</T>
          </Animated.View>
        )}
      </View>

      {/* Controls */}
      <View style={[styles.controls, { paddingBottom: insets.bottom + 18 }]}>
        {locked ? (
          <Animated.View entering={FadeIn} style={styles.lockedRow}>
            <Ionicons name="lock-closed" size={18} color={c.textMuted} />
            <T variant="bodyStrong" muted>Controls locked · long-press the timer to unlock</T>
          </Animated.View>
        ) : (
          <Animated.View entering={FadeIn} style={styles.controlRow}>
            <IconButton name="play-skip-back" onPress={e.prev} size={58} iconSize={24} bg={alpha(c.text, 0.07)} accessibilityLabel="Previous interval" />
            <PressableScale onPress={e.toggle} scaleTo={0.9} accessibilityLabel={e.status === 'running' ? 'Pause' : 'Start'} style={[styles.mainBtn, { shadowColor: pc }]}>
              <LinearGradient colors={e.status === 'ready' ? a.gradient : ringColors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.mainInner}>
                <Animated.View key={e.status} entering={ZoomIn.duration(180)}>
                  <Ionicons
                    name={e.status === 'running' ? 'pause' : 'play'}
                    size={36}
                    color={readableOn(kind === 'work' || e.status === 'ready' ? a.base : pc)}
                    style={{ marginLeft: e.status === 'running' ? 0 : 4 }}
                  />
                </Animated.View>
              </LinearGradient>
            </PressableScale>
            <IconButton name="play-skip-forward" onPress={e.next} size={58} iconSize={24} bg={alpha(c.text, 0.07)} accessibilityLabel="Next interval" />
          </Animated.View>
        )}
        <T variant="caption" faint style={{ textAlign: 'center', marginTop: 14 }}>
          {e.status === 'ready' ? 'Tap play to begin' : 'Swipe ← → to skip · double-tap to pause · hold to lock'}
        </T>
      </View>

      {/* End confirmation */}
      <BottomSheet visible={confirmEnd} onClose={() => setConfirmEnd(false)} title="End workout?" subtitle={`${clock(e.position)} completed so far`}>
        <View style={{ gap: 10 }}>
          <Button title="Keep going" icon="play" color={a.base} onPress={() => {
            setConfirmEnd(false);
            e.resume();
          }} />
          <Button title="Finish & save" icon="checkmark-done" variant="secondary" onPress={endAndSave} />
          <Button title="Discard workout" icon="trash-outline" variant="danger" onPress={() => {
            setConfirmEnd(false);
            saved.current = true;
            e.finish(false);
            router.back();
          }} />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  top: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: 18, gap: 12 },
  timelineWrap: { paddingHorizontal: 22, marginTop: 18 },
  timelineMeta: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 8 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  swipeHint: { position: 'absolute', top: '50%', marginTop: -11 },
  phaseLabel: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 2, maxWidth: '75%' },
  pausedBadge: { position: 'absolute', bottom: '18%', paddingHorizontal: 12, paddingVertical: 5, borderRadius: 10 },
  nextWrap: { paddingHorizontal: 18, minHeight: 72, justifyContent: 'center' },
  next: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth },
  nextDot: { width: 10, height: 10, borderRadius: 5 },
  amrap: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, height: 60, borderRadius: 20, borderWidth: 1 },
  controls: { paddingHorizontal: 18, paddingTop: 18 },
  controlRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 34 },
  lockedRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 88 },
  mainBtn: { borderRadius: 44, shadowOpacity: 0.5, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
  mainInner: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
});

