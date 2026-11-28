import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useRef, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  GestureDetector,
  useCompetingGestures,
  useLongPressGesture,
  usePanGesture,
  useSimultaneousGestures,
  useTapGesture,
} from 'react-native-gesture-handler';
import Animated, {
  cancelAnimation,
  Easing,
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

import { goBack } from '@/lib/nav';
import { BottomSheet } from '@/components/BottomSheet';
import { RollingDigits } from '@/components/RollingDigits';
import { Button, T } from '@/components/ui';
import { useWorkoutEngine } from '@/engine/useWorkoutEngine';
import { clock, timeOfDay, timeWithSeconds } from '@/lib/format';
import { KIND_INFO } from '@/lib/presets';
import { haptic } from '@/services/haptics';
import { hideLive, onLiveAction, showLive } from '@/services/liveNotification';
import { ensurePermission } from '@/services/notifications';
import { useAchievements } from '@/store/achievements';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { useTimers } from '@/store/timers';
import { alpha, blockColor, readableOn } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import type { Phase } from '@/types';

const INK = '#0E0E14';
const ROUNDS_BLUE = '#5AC8FA';

const PHASE_TITLE: Record<Phase['kind'], string> = {
  prepare: 'Prepare',
  warmup: 'Warm up',
  work: 'Work',
  rest: 'Rest',
  setRest: 'Set break',
  cooldown: 'Cool down',
};

/** Title shown on the big panel: custom block names win over the generic kind title. */
function panelTitle(p: Phase | undefined) {
  if (!p) return 'Ready';
  const generic = ['Work', 'Rest', 'Get Ready', 'Warm-up', 'Cool-down', 'Set Break', 'Hold', 'AMRAP'];
  if (p.kind === 'work' && !generic.includes(p.label) && !/^(Minute|Round) \d+$/.test(p.label)) return p.label;
  if (p.label === 'AMRAP') return 'AMRAP';
  if (p.label === 'Hold') return 'Hold';
  return PHASE_TITLE[p.kind];
}

export default function RunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const timer = useTimers((s) => s.timers.find((t) => t.id === id));
  const markUsed = useTimers((s) => s.markUsed);
  const addSession = useHistory((s) => s.add);
  const { c, accentFor } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const muted = useSettings((s) => !s.soundsEnabled);

  const e = useWorkoutEngine(timer);
  const [locked, setLocked] = useState(false);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const [showIntervals, setShowIntervals] = useState(false);
  const saved = useRef(false);

  const a = accentFor(timer?.color ?? 'ember');
  const p = e.phase;
  const nextP = e.nextPhase;
  const kind = p?.kind ?? 'prepare';
  const panel = blockColor(kind, a);
  const ink = readableOn(panel);
  const nextPanel = nextP ? blockColor(nextP.kind, a) : '#8EF08A';
  const nextInk = readableOn(nextPanel);

  useEffect(() => {
    if (useSettings.getState().backgroundAlerts) ensurePermission();
  }, []);

  // ---- animated panel colours ----
  const panelColor = useSharedValue(panel);
  const nextColor = useSharedValue(nextPanel);
  useEffect(() => {
    panelColor.value = withTiming(panel, { duration: 450 });
  }, [panel, panelColor]);
  useEffect(() => {
    nextColor.value = withTiming(nextPanel, { duration: 450 });
  }, [nextPanel, nextColor]);
  const panelStyle = useAnimatedStyle(() => ({ backgroundColor: panelColor.value }));
  const nextStyle = useAnimatedStyle(() => ({ backgroundColor: nextColor.value }));
  const playStyle = useAnimatedStyle(() => ({ backgroundColor: e.status === 'ready' ? a.base : panelColor.value }), [e.status, a.base]);

  // Progress "fill" rising through the panel as the interval elapses.
  const fillStyle = useAnimatedStyle(() => ({ height: `${Math.min(1, Math.max(0, e.phaseProgress.value)) * 100}%` }));

  // Heartbeat on the digits in the last 3 seconds.
  const pulse = useSharedValue(1);
  const lastSeconds = e.status === 'running' && e.remaining <= 3.05 && (p?.seconds ?? 0) > 4;
  useEffect(() => {
    if (lastSeconds) pulse.value = withRepeat(withSequence(withTiming(1.06, { duration: 130 }), withTiming(1, { duration: 370 })), -1);
    else pulse.value = withTiming(1, { duration: 200 });
  }, [lastSeconds, pulse]);

  // Marching chevrons in the "up next" band while running.
  const march = useSharedValue(0);
  useEffect(() => {
    if (e.status === 'running') {
      march.value = 0;
      march.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.linear }), -1);
    } else cancelAnimation(march);
  }, [e.status, march]);
  const CHEVRON_STEP = 72;
  const marchStyle = useAnimatedStyle(() => ({ transform: [{ translateX: march.value * CHEVRON_STEP - CHEVRON_STEP }] }));

  // Swipe feedback on the big digits.
  const dragX = useSharedValue(0);
  const contentStyle = useAnimatedStyle(() => ({
    transform: [{ translateX: dragX.value * 0.4 }, { scale: pulse.value }],
    opacity: interpolate(Math.abs(dragX.value), [0, 240], [1, 0.45], 'clamp'),
  }));

  // ---- completion hand-off ----
  const buildSession = e.buildSession;
  const handoff = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (e.status !== 'finished' || saved.current || !timer) return;
    saved.current = true;
    const session = buildSession(true);
    if (!session) return;
    addSession(session);
    markUsed(timer.id);
    const badges = useAchievements.getState().sync().join(',');
    handoff.current = setTimeout(() => router.replace({ pathname: '/summary', params: { id: session.id, fresh: '1', badges } }), 900);
  }, [e.status, buildSession, timer, addSession, markUsed]);
  useEffect(
    () => () => {
      if (handoff.current) clearTimeout(handoff.current);
    },
    [],
  );

  const requestClose = () => {
    if (e.status === 'ready' || e.status === 'finished') goBack();
    else {
      if (e.status === 'running') e.pause();
      setConfirmEnd(true);
    }
  };
  const requestCloseRef = useRef(requestClose);
  useEffect(() => {
    requestCloseRef.current = requestClose;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      requestCloseRef.current();
      return true;
    });
    return () => sub.remove();
  }, []);

  // ---- lock-screen live timer ----
  const liveTimer = useSettings((st) => st.liveTimer);
  const engineRef = useRef(e);
  useEffect(() => {
    engineRef.current = e;
  });
  useEffect(() => {
    if (!timer || !liveTimer || (e.status !== 'running' && e.status !== 'paused')) {
      hideLive();
      return;
    }
    const ph = e.phase;
    const nx = e.nextPhase;
    const now = Date.now();
    const where =
      ph && ph.totalRounds > 1 && timer.kind !== 'amrap'
        ? `Round ${ph.round}/${ph.totalRounds}${ph.totalSets > 1 ? ` · Set ${ph.set}/${ph.totalSets}` : ''}`
        : KIND_INFO[timer.kind].title;
    const body =
      e.status === 'paused'
        ? `⏸ Paused · ${clock(e.remaining)} left in this interval\n${where} · ${clock(e.totalRemaining)} to go`
        : `${where} · interval ends ${timeWithSeconds(now + e.remaining * 1000)}\n` +
          `${nx ? `Next: ${panelTitle(nx)} ${clock(nx.seconds)}` : 'Last interval — finish strong'} · done at ${timeOfDay(now + e.totalRemaining * 1000)}`;
    showLive({
      title: `${panelTitle(ph).toUpperCase()} — ${timer.name}`,
      body,
      paused: e.status === 'paused',
      color: blockColor(ph?.kind ?? 'prepare', a),
    });
    // Only re-post on meaningful changes (phase, pause/resume), not every tick.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [e.status, e.phaseIndex, liveTimer, timer]);
  useEffect(() => () => void hideLive(), []);
  useEffect(
    () =>
      onLiveAction((action) => {
        const eng = engineRef.current;
        if (action === 'pause') eng.pause();
        else if (action === 'resume') eng.resume();
        else if (action === 'skip') eng.next();
        else if (action === 'end') requestCloseRef.current();
      }),
    [],
  );

  const endAndSave = () => {
    setConfirmEnd(false);
    saved.current = true;
    e.finish(false);
    const session = e.buildSession(false);
    if (session && session.activeSeconds >= 10 && timer) {
      addSession(session);
      markUsed(timer.id);
      const badges = useAchievements.getState().sync().join(',');
      router.replace({ pathname: '/summary', params: { id: session.id, fresh: '1', badges } });
    } else {
      goBack();
    }
  };

  const toggleLock = () => {
    haptic.heavy();
    setLocked((l) => !l);
  };

  const toggleMute = () => {
    useSettings.getState().set('soundsEnabled', muted);
    haptic.select();
  };

  // ---- gestures on the big panel ----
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

  // Rounds still to go (current round included once it has started).
  const roundsLeft = useMemo(() => {
    const keys = new Set<string>();
    for (const ph of e.phases) {
      if ((ph.kind === 'work' || ph.kind === 'rest') && ph.index >= e.phaseIndex) keys.add(`${ph.set}-${ph.round}`);
    }
    return keys.size;
  }, [e.phases, e.phaseIndex]);

  if (!timer) {
    return (
      <View style={[styles.center, { flex: 1, backgroundColor: c.bg }]}>
        <T variant="heading">Timer not found</T>
        <Button title="Go back" variant="secondary" onPress={() => goBack()} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const isAmrap = timer.kind === 'amrap';
  const digits = clock(e.remaining);
  const nDigits = digits.replace(/[^0-9]/g, '').length;
  const nSeps = digits.length - nDigits;
  // Oswald Bold digits are ~0.5em wide; fit the clock edge-to-edge without overflowing the panel.
  const digitSize = Math.min((width - 28) / (nDigits * 0.52 + nSeps * 0.24), height * 0.2);
  const headerH = insets.top + 92;
  const roundsInfo =
    p && !isAmrap && p.totalRounds > 1
      ? `Round ${p.round}/${p.totalRounds}${p.totalSets > 1 ? `  ·  Set ${p.set}/${p.totalSets}` : ''}`
      : p && p.totalSets > 1
        ? `Set ${p.set}/${p.totalSets}`
        : '';

  return (
    <View style={{ flex: 1, backgroundColor: INK }}>
      {/* ===== Header ===== */}
      <View style={[styles.header, { height: headerH }]}>
        <Pressable
          onPress={requestClose}
          accessibilityLabel="End workout"
          style={({ pressed }) => [styles.closeBlock, { backgroundColor: c.danger, paddingTop: insets.top, opacity: pressed ? 0.85 : 1 }]}
        >
          <Ionicons name="close" size={42} color="#fff" />
        </Pressable>
        <View style={[styles.headerRight, { paddingTop: insets.top }]}>
          <Text style={[styles.poster, { color: '#fff', fontSize: 40, lineHeight: 52 }]}>{clock(e.totalRemaining)}</Text>
          <Text style={[styles.poster, { color: alpha('#FFFFFF', 0.75), fontSize: 18, lineHeight: 24, letterSpacing: 1 }]} numberOfLines={1}>
            {timer.name}
          </Text>
        </View>
      </View>

      {/* ===== Phase panel ===== */}
      <GestureDetector gesture={gestures}>
        <Animated.View style={[styles.panel, panelStyle]}>
          <Animated.View pointerEvents="none" style={[styles.fill, { backgroundColor: alpha(INK, 0.07) }, fillStyle]} />

          <View style={styles.panelTop}>
            {e.status === 'ready' ? (
              <Pressable hitSlop={10} onPress={() => router.push({ pathname: '/editor', params: { id: timer.id } })} style={styles.panelAction}>
                <Ionicons name="options-outline" size={24} color={ink} />
                <Text style={[styles.action, { color: ink }]}>EDIT TIMER</Text>
              </Pressable>
            ) : (
              <Pressable hitSlop={10} onPress={toggleLock} style={styles.panelAction}>
                <Ionicons name={locked ? 'lock-closed' : 'lock-open-outline'} size={22} color={ink} />
                <Text style={[styles.action, { color: ink }]}>{locked ? 'LOCKED' : 'LOCK'}</Text>
              </Pressable>
            )}
            <Pressable hitSlop={10} onPress={toggleMute} style={styles.panelAction}>
              <Text style={[styles.action, { color: ink }]}>{muted ? 'SOUND OFF' : 'SOUND ON'}</Text>
              <Ionicons name={muted ? 'volume-mute' : 'volume-high'} size={24} color={ink} />
            </Pressable>
          </View>

          <Animated.View style={[styles.panelCenter, contentStyle]}>
            <Animated.Text
              key={`t-${e.phaseIndex}`}
              entering={FadeInDown.duration(300)}
              exiting={FadeOutUp.duration(180)}
              numberOfLines={1}
              adjustsFontSizeToFit
              style={[styles.poster, styles.phaseTitle, { color: ink }]}
            >
              {panelTitle(p)}
            </Animated.Text>
            <RollingDigits
              value={digits}
              size={digitSize}
              color={ink}
              weight="poster"
              digitWidth={0.52}
              sepWidth={0.24}
              lineHeight={1.3}
            />
            {!!roundsInfo && <Text style={[styles.poster, styles.roundsInfo, { color: alpha(ink, 0.7) }]}>{roundsInfo}</Text>}
            {e.status === 'paused' && (
              <Animated.View entering={ZoomIn.springify()} exiting={FadeOut} style={[styles.paused, { backgroundColor: ink }]}>
                <Text style={[styles.poster, { color: panel, fontSize: 18, lineHeight: 26, letterSpacing: 2 }]}>PAUSED · DOUBLE-TAP TO RESUME</Text>
              </Animated.View>
            )}
          </Animated.View>

          <Pressable onPress={() => setShowIntervals(true)} style={styles.panelBottom} hitSlop={8}>
            <Text style={[styles.action, { color: ink }]}>INSPECT INTERVALS</Text>
            <Ionicons name="chevron-forward-sharp" size={22} color={ink} style={{ marginRight: -12 }} />
            <Ionicons name="chevron-forward-sharp" size={22} color={ink} />
          </Pressable>
        </Animated.View>
      </GestureDetector>

      {/* ===== Up next band ===== */}
      <Animated.View style={[styles.next, nextStyle]}>
        <Animated.View pointerEvents="none" style={[styles.chevrons, marchStyle]}>
          {Array.from({ length: Math.ceil(width / CHEVRON_STEP) + 2 }, (_, i) => (
            <Ionicons key={i} name="chevron-forward" size={96} color={alpha('#FFFFFF', 0.18)} style={{ width: CHEVRON_STEP }} />
          ))}
        </Animated.View>
        {isAmrap && kind === 'work' && e.status !== 'ready' ? (
          <Pressable onPress={e.addAmrapRound} disabled={locked} style={styles.nextInner} accessibilityLabel="Add AMRAP round">
            <Text style={[styles.nextLabel, { color: alpha(nextInk, 0.7) }]}>TAP WHEN YOU FINISH A ROUND</Text>
            <Text style={[styles.poster, styles.nextTitle, { color: nextInk }]}>+ ROUND</Text>
          </Pressable>
        ) : (
          <Animated.View key={`n-${nextP?.index ?? 'end'}`} entering={FadeInUp.duration(280)} style={styles.nextInner}>
            <Text style={[styles.nextLabel, { color: alpha(nextInk, 0.7) }]}>{nextP ? 'UP NEXT' : 'LAST ONE'}</Text>
            <Text style={[styles.poster, styles.nextTitle, { color: nextInk }]} numberOfLines={1} adjustsFontSizeToFit>
              {nextP ? `${panelTitle(nextP)}  ${clock(nextP.seconds)}` : 'FINISH STRONG'}
            </Text>
          </Animated.View>
        )}
      </Animated.View>

      {/* ===== Bottom bar ===== */}
      <View style={[styles.bottom, { paddingBottom: insets.bottom + 10 }]}>
        <View style={styles.stat}>
          <Text style={styles.statLabel}>{isAmrap ? 'ROUNDS DONE' : 'ROUNDS LEFT'}</Text>
          <RollingDigits value={String(isAmrap ? e.amrapRounds : roundsLeft)} size={54} color={ROUNDS_BLUE} weight="poster" digitWidth={0.52} lineHeight={1.3} direction="up" />
        </View>

        <Pressable
          onPress={e.toggle}
          disabled={locked}
          accessibilityLabel={e.status === 'running' ? 'Pause' : 'Start'}
          style={({ pressed }) => ({ transform: [{ scale: pressed ? 0.94 : 1 }], opacity: locked ? 0.4 : 1 })}
        >
          <Animated.View style={[styles.play, playStyle]}>
            <Animated.View key={e.status} entering={ZoomIn.duration(180)}>
              <Ionicons
                name={e.status === 'running' ? 'pause' : 'play'}
                size={58}
                color={readableOn(e.status === 'ready' ? a.base : panel)}
                style={{ marginLeft: e.status === 'running' ? 0 : 6 }}
              />
            </Animated.View>
          </Animated.View>
        </Pressable>

        <Pressable
          onPress={e.next}
          disabled={locked || e.status === 'ready'}
          accessibilityLabel="Skip interval"
          style={({ pressed }) => [styles.skip, { opacity: locked || e.status === 'ready' ? 0.3 : pressed ? 0.7 : 1 }]}
        >
          <Ionicons name="play-skip-forward" size={28} color="#fff" />
          <Text style={styles.statLabel}>SKIP</Text>
        </Pressable>
      </View>

      {locked && (
        <Animated.View entering={FadeIn} exiting={FadeOut} pointerEvents="none" style={[styles.lockToast, { bottom: insets.bottom + 150 }]}>
          <Ionicons name="lock-closed" size={14} color="#fff" />
          <Text style={styles.lockText}>Controls locked · hold the panel to unlock</Text>
        </Animated.View>
      )}

      {/* ===== Interval inspector ===== */}
      <BottomSheet visible={showIntervals} onClose={() => setShowIntervals(false)} title="Intervals" subtitle={`${e.phases.length} intervals · ${clock(e.total)} total`}>
        <ScrollView style={{ maxHeight: height * 0.55 }} contentContainerStyle={{ paddingBottom: 8 }}>
          {e.phases.map((ph) => {
            const current = ph.index === e.phaseIndex;
            const done = ph.index < e.phaseIndex;
            const col = blockColor(ph.kind, a);
            const canJump = e.status === 'running' || e.status === 'paused';
            return (
              <Pressable
                key={ph.index}
                disabled={!canJump}
                onPress={() => {
                  e.jumpTo(ph.index);
                  setShowIntervals(false);
                }}
                style={[styles.intervalRow, { backgroundColor: current ? alpha(col, 0.22) : 'transparent', opacity: done ? 0.45 : 1 }]}
              >
                <View style={[styles.intervalSwatch, { backgroundColor: col }]} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{panelTitle(ph)}</T>
                  <T variant="caption" muted>
                    {ph.totalRounds > 1 && (ph.kind === 'work' || ph.kind === 'rest') ? `Round ${ph.round}/${ph.totalRounds}` : PHASE_TITLE[ph.kind]}
                    {ph.totalSets > 1 ? ` · Set ${ph.set}` : ''}
                  </T>
                </View>
                {current && <Ionicons name="play" size={14} color={c.text} />}
                <Text style={[styles.poster, { fontSize: 20, lineHeight: 28, color: c.text }]}>{clock(ph.seconds)}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        {(e.status === 'running' || e.status === 'paused') && (
          <T variant="caption" muted style={{ textAlign: 'center', marginTop: 8 }}>Tap an interval to jump to it</T>
        )}
      </BottomSheet>

      {/* ===== End confirmation ===== */}
      <BottomSheet visible={confirmEnd} onClose={() => setConfirmEnd(false)} title="End workout?" subtitle={`${clock(e.position)} completed so far`}>
        <View style={{ gap: 10 }}>
          <Button
            title="Keep going"
            icon="play"
            color={a.base}
            onPress={() => {
              setConfirmEnd(false);
              e.resume();
            }}
          />
          <Button title="Finish & save" icon="checkmark-done" variant="secondary" onPress={endAndSave} />
          <Button
            title="Discard workout"
            icon="trash-outline"
            variant="danger"
            onPress={() => {
              setConfirmEnd(false);
              saved.current = true;
              e.finish(false);
              goBack();
            }}
          />
        </View>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
  poster: { fontFamily: fonts.poster, includeFontPadding: false },

  header: { flexDirection: 'row', backgroundColor: INK },
  closeBlock: { width: 110, alignItems: 'center', justifyContent: 'center' },
  headerRight: { flex: 1, alignItems: 'flex-end', justifyContent: 'center', paddingHorizontal: 20 },

  panel: { flex: 1, overflow: 'hidden' },
  fill: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  panelTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, paddingTop: 18 },
  panelAction: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  action: { fontFamily: fonts.bold, fontSize: 15, letterSpacing: 0.6 },
  panelCenter: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  phaseTitle: { fontSize: 54, lineHeight: 70, letterSpacing: 1.5, maxWidth: '90%', textTransform: 'uppercase' },
  roundsInfo: { fontSize: 22, lineHeight: 30, letterSpacing: 1.5, marginTop: 6, textTransform: 'uppercase' },
  paused: { marginTop: 16, paddingHorizontal: 14, paddingVertical: 6 },
  panelBottom: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, paddingBottom: 20, paddingTop: 6 },

  next: { height: 104, overflow: 'hidden', borderTopWidth: 6, borderTopColor: INK },
  chevrons: { position: 'absolute', top: 0, bottom: 0, left: 0, flexDirection: 'row', alignItems: 'center' },
  nextInner: { flex: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  nextLabel: { fontFamily: fonts.bold, fontSize: 13, letterSpacing: 1.4 },
  nextTitle: { fontSize: 42, lineHeight: 54, letterSpacing: 1, textTransform: 'uppercase' },

  bottom: { flexDirection: 'row', alignItems: 'center', backgroundColor: INK, paddingTop: 10, paddingHorizontal: 16, gap: 14 },
  stat: { flex: 1, alignItems: 'center' },
  statLabel: { fontFamily: fonts.bold, fontSize: 12, letterSpacing: 1.2, color: '#9A9AAB' },
  play: { width: 132, height: 132, alignItems: 'center', justifyContent: 'center' },
  skip: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 6, height: 132 },

  lockToast: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: 'rgba(14,14,20,0.9)',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 12,
  },
  lockText: { color: '#fff', fontFamily: fonts.semibold, fontSize: 13 },

  intervalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: 10, borderRadius: 14 },
  intervalSwatch: { width: 10, height: 34, borderRadius: 3 },
});
