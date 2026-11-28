import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import * as Notifications from 'expo-notifications';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeIn,
  FadeInDown,
  FadeOut,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { GlowButton } from '@/components/GlowButton';
import { ProgressRing } from '@/components/ProgressRing';
import { RollingDigits } from '@/components/RollingDigits';
import { IconButton, PressableScale, T } from '@/components/ui';
import { WatchDial } from '@/components/WatchDial';
import { WheelPicker } from '@/components/WheelPicker';
import { clock, human, timeOfDay } from '@/lib/format';
import { playClockTick, playCountdown, playCue, say } from '@/services/audio';
import { haptic } from '@/services/haptics';
import { phrases } from '@/services/voice';
import { useSettings } from '@/store/settings';
import { CHANNELS, ensurePermission } from '@/services/notifications';
import { alpha, PHASE_COLORS } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const PRESETS: { s: number; icon: string }[] = [
  { s: 30, icon: 'flash-outline' },
  { s: 60, icon: 'timer-outline' },
  { s: 120, icon: 'cafe-outline' },
  { s: 180, icon: 'fitness-outline' },
  { s: 300, icon: 'barbell-outline' },
  { s: 600, icon: 'walk-outline' },
  { s: 900, icon: 'leaf-outline' },
  { s: 1800, icon: 'bicycle-outline' },
];
const MINUTES = Array.from({ length: 100 }, (_, i) => i);
const SECONDS = Array.from({ length: 60 }, (_, i) => i);
const WARN: [string, string] = ['#FF8A4C', '#FF2E5E'];
const DONE: [string, string] = [PHASE_COLORS.rest, '#16A9A0'];

type Status = 'idle' | 'running' | 'paused' | 'done';

function ripple(v: number, offset: number) {
  'worklet';
  const t = (v + offset) % 1;
  return { opacity: v > 0 ? 0.6 * (1 - t) : 0, transform: [{ scale: 1 + t * 0.55 }] };
}

export function CountdownPanel() {
  const { c, accent, dark } = useTheme();
  const { width, height } = useWindowDimensions();
  const [m, setM] = useState(5);
  const [s, setS] = useState(0);
  const [status, setStatus] = useState<Status>('idle');
  const [left, setLeft] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const [totalSec, setTotalSec] = useState(0);
  const [endTime, setEndTime] = useState(0);
  const endAt = useRef(0);
  const remainingAtPause = useRef(0);
  const total = useRef(0);
  const notifId = useRef<string | null>(null);
  const lastWhole = useRef(-1);

  const progress = useSharedValue(0);
  const glow = useSharedValue(0);
  const pulse = useSharedValue(1);
  const burst = useSharedValue(0);

  const chosen = m * 60 + s;
  const warning = status === 'running' && left <= 10.05 && totalSec > 15;
  const ringColors = status === 'done' ? DONE : warning ? WARN : accent.gradient;

  // Keep the "ends at" preview fresh while choosing.
  useEffect(() => {
    if (status !== 'idle') return;
    const id = setInterval(() => setNow(Date.now()), 15000);
    return () => clearInterval(id);
  }, [status]);

  const cancelNotif = () => {
    if (notifId.current) Notifications.cancelScheduledNotificationAsync(notifId.current).catch(() => {});
    notifId.current = null;
  };

  // Ambient breathing glow while running; warning pulse in the last 10 seconds.
  useEffect(() => {
    if (status === 'running') glow.value = withRepeat(withSequence(withTiming(1, { duration: 1600 }), withTiming(0.55, { duration: 1600 })), -1);
    else if (status === 'paused') glow.value = withTiming(0.35, { duration: 300 });
    else if (status === 'idle') glow.value = withTiming(0, { duration: 300 });
  }, [status, glow]);
  useEffect(() => {
    if (warning) pulse.value = withRepeat(withSequence(withTiming(1.035, { duration: 140 }), withTiming(1, { duration: 360 })), -1);
    else pulse.value = withTiming(1, { duration: 200 });
  }, [warning, pulse]);

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => {
      const rem = Math.max(0, (endAt.current - Date.now()) / 1000);
      setLeft(rem);
      const whole = Math.ceil(rem);
      if (whole !== lastWhole.current) {
        lastWhole.current = whole;
        const beeped = whole <= 3 && total.current > 4 && playCountdown(whole);
        if (whole >= 1 && whole < Math.ceil(total.current) && !beeped) playClockTick(whole);
        if (whole <= 3 && whole >= 1) {
          say(phrases(useSettings.getState().voiceLang).count(whole), 'countdown', { interrupt: true });
          haptic.light();
        }
      }
      if (rem <= 0) {
        setStatus('done');
        playCue('finish');
        haptic.success();
        say(phrases(useSettings.getState().voiceLang).timeUp);
        cancelNotif();
        deactivateKeepAwake('bxc-quick').catch(() => {});
        // Celebration: three expanding ripples + glow flare.
        burst.value = 0;
        burst.value = withRepeat(withTiming(1, { duration: 1400, easing: Easing.out(Easing.cubic) }), 3, false);
        glow.value = withSequence(withTiming(1, { duration: 200 }), withTiming(0.5, { duration: 1400 }));
      }
    }, 100);
    return () => clearInterval(id);
  }, [status, burst, glow]);

  // Background: schedule an end alert; foreground: cancel it.
  useEffect(() => {
    const sub = AppState.addEventListener('change', async (st) => {
      if (Platform.OS === 'web') return;
      if (st === 'background' && status === 'running') {
        const secs = Math.round((endAt.current - Date.now()) / 1000);
        if (secs > 0) {
          notifId.current = await Notifications.scheduleNotificationAsync({
            content: { title: 'Time’s up!', body: `Your ${human(total.current)} countdown finished.`, sound: 'bxc_finish.wav' },
            trigger: { type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL, seconds: secs, channelId: CHANNELS.finish },
          }).catch(() => null);
        }
      } else if (st === 'active') {
        cancelNotif();
        if (status === 'running') animate((endAt.current - Date.now()) / 1000);
      }
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  useEffect(() => () => {
    cancelNotif();
    deactivateKeepAwake('bxc-quick').catch(() => {});
  }, []);

  const animate = (remainingSec: number) => {
    cancelAnimation(progress);
    progress.value = 1 - Math.max(0, remainingSec) / total.current;
    progress.value = withTiming(1, { duration: Math.max(0, remainingSec) * 1000, easing: Easing.linear });
  };

  const start = (secs = chosen) => {
    if (secs <= 0) return;
    ensurePermission();
    const targetEnd = Date.now() + secs * 1000;
    total.current = secs;
    endAt.current = targetEnd;
    setTotalSec(secs);
    setEndTime(targetEnd);
    lastWhole.current = -1;
    burst.value = 0;
    setLeft(secs);
    setStatus('running');
    progress.value = 0;
    animate(secs);
    haptic.medium();
    playCue('go');
    activateKeepAwakeAsync('bxc-quick').catch(() => {});
  };
  const pause = () => {
    remainingAtPause.current = Math.max(0, (endAt.current - Date.now()) / 1000);
    cancelAnimation(progress);
    setStatus('paused');
    haptic.medium();
  };
  const resume = () => {
    const targetEnd = Date.now() + remainingAtPause.current * 1000;
    endAt.current = targetEnd;
    setEndTime(targetEnd);
    lastWhole.current = -1;
    setStatus('running');
    animate(remainingAtPause.current);
    haptic.medium();
  };
  const reset = () => {
    cancelAnimation(progress);
    cancelAnimation(burst);
    progress.value = withTiming(0, { duration: 400 });
    burst.value = 0;
    setStatus('idle');
    cancelNotif();
    haptic.rigid();
    deactivateKeepAwake('bxc-quick').catch(() => {});
  };
  const addMinute = () => {
    haptic.select();
    total.current += 60;
    setTotalSec(total.current);
    if (status === 'running') {
      endAt.current += 60000;
      setEndTime(endAt.current);
      animate((endAt.current - Date.now()) / 1000);
    } else if (status === 'paused') {
      remainingAtPause.current += 60;
      setLeft(remainingAtPause.current);
      progress.value = withTiming(1 - remainingAtPause.current / total.current, { duration: 300 });
    }
  };

  const ring = Math.min(width - 64, height * 0.4, 330);
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value, transform: [{ scale: 0.92 + glow.value * 0.1 }] }));
  const pulseStyle = useAnimatedStyle(() => ({ transform: [{ scale: pulse.value }] }));
  // Three staggered finish ripples driven by a single shared clock.
  const burst1 = useAnimatedStyle(() => ripple(burst.value, 0));
  const burst2 = useAnimatedStyle(() => ripple(burst.value, 0.33));
  const burst3 = useAnimatedStyle(() => ripple(burst.value, 0.66));

  // ---------------- Idle: choose a duration ----------------
  if (status === 'idle') {
    return (
      <Animated.View entering={FadeIn.duration(250)} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: 30 }} showsVerticalScrollIndicator={false}>
          <View style={[styles.pickerCard, { borderColor: c.border }]}>
            <LinearGradient colors={dark ? ['#1C1C27', '#121219'] : ['#FFFFFF', '#F1F1F6']} style={StyleSheet.absoluteFill} />
            <LinearGradient colors={[alpha(accent.gradient[0], 0.22), 'transparent']} start={{ x: 1, y: 0 }} end={{ x: 0.3, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={{ alignItems: 'center' }}>
              <RollingDigits value={clock(chosen)} size={66} color={c.text} weight="bold" digitWidth={0.52} sepWidth={0.24} lineHeight={1.3} direction="up" />
              <View style={[styles.endsPill, { backgroundColor: alpha(c.text, 0.06) }]}>
                <Ionicons name="flag-outline" size={12} color={c.textMuted} />
                <T variant="caption" muted>{chosen ? `Ends at ${timeOfDay(now + chosen * 1000)}` : 'Pick a duration'}</T>
              </View>
            </View>
            <View style={styles.wheels}>
              <WheelPicker values={MINUTES} value={m} onChange={setM} label="min" width={118} />
              <Text style={[styles.colon, { color: c.textFaint }]}>:</Text>
              <WheelPicker values={SECONDS} value={s} onChange={setS} label="sec" width={118} />
            </View>
          </View>

          <View style={styles.presets}>
            {PRESETS.map((p, i) => {
              const active = chosen === p.s;
              return (
                <Animated.View key={p.s} entering={FadeInDown.delay(i * 35).springify()} style={styles.presetCell}>
                  <PressableScale
                    scaleTo={0.92}
                    onPress={() => {
                      setM(Math.floor(p.s / 60));
                      setS(p.s % 60);
                    }}
                    style={[
                      styles.preset,
                      { backgroundColor: active ? alpha(accent.base, dark ? 0.18 : 0.12) : c.surface, borderColor: active ? accent.base : c.border },
                    ]}
                  >
                    <Ionicons name={p.icon as never} size={16} color={active ? accent.base : c.textMuted} />
                    <Text style={[styles.presetText, { color: active ? accent.base : c.text }]}>{human(p.s)}</Text>
                  </PressableScale>
                </Animated.View>
              );
            })}
          </View>

          <View style={styles.startRow}>
            <GlowButton icon="play" colors={accent.gradient} onPress={() => start()} active={false} size={96} accessibilityLabel="Start countdown" />
          </View>
        </ScrollView>
      </Animated.View>
    );
  }

  // ---------------- Running / paused / done ----------------
  return (
    <Animated.View entering={FadeIn.duration(300)} style={{ flex: 1 }}>
      <View style={styles.stage}>
        <View style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
          {/* ambient glow */}
          <Animated.View pointerEvents="none" style={[styles.glow, { width: ring * 1.15, height: ring * 1.15, borderRadius: ring }, glowStyle]}>
            <View style={[StyleSheet.absoluteFill, { borderRadius: ring, backgroundColor: alpha(ringColors[1], 0.1) }]} />
            <View style={[styles.glowInner, { top: ring * 0.08, left: ring * 0.08, right: ring * 0.08, bottom: ring * 0.08, borderRadius: ring, backgroundColor: alpha(ringColors[0], 0.12) }]} />
          </Animated.View>
          {/* finish ripples */}
          {[burst1, burst2, burst3].map((st, i) => (
            <Animated.View key={i} pointerEvents="none" style={[styles.burst, { width: ring, height: ring, borderRadius: ring / 2, borderColor: DONE[0] }, st]} />
          ))}
          <Animated.View style={pulseStyle}>
            <View style={{ width: ring, height: ring, alignItems: 'center', justifyContent: 'center' }}>
              <WatchDial size={ring} color={alpha(c.text, 0.12)} majorColor={alpha(c.text, 0.3)} />
              <ProgressRing size={ring * 0.84} stroke={14} progress={progress} colors={ringColors} track={alpha(c.text, 0.06)} direction={-1}>
                {status === 'done' ? (
                  <Animated.View entering={ZoomIn.springify().damping(10)} style={{ alignItems: 'center' }}>
                    <Ionicons name="checkmark-circle" size={62} color={DONE[0]} />
                    <Text style={[styles.doneTitle, { color: c.text }]}>TIME’S UP</Text>
                  </Animated.View>
                ) : (
                  <>
                    <T variant="overline" muted style={{ marginBottom: 2 }}>{status === 'paused' ? 'Paused' : warning ? 'Final seconds' : 'Remaining'}</T>
                    <RollingDigits value={clock(left)} size={ring * 0.2} color={warning ? WARN[1] : c.text} weight="bold" digitWidth={0.52} sepWidth={0.24} lineHeight={1.3} />
                    <T variant="caption" muted>of {human(totalSec)}</T>
                  </>
                )}
              </ProgressRing>
            </View>
          </Animated.View>
        </View>
        {status !== 'done' && (
          <Animated.View entering={FadeInDown.delay(150)} exiting={FadeOut} style={[styles.endsPill, { backgroundColor: alpha(c.text, 0.06), marginTop: 18 }]}>
            <Ionicons name="flag-outline" size={12} color={c.textMuted} />
            <T variant="caption" muted>
              {status === 'paused' ? 'Paused — ends when resumed' : `Ends at ${timeOfDay(endTime)}`}
            </T>
          </Animated.View>
        )}
      </View>

      <View style={styles.controls}>
        <IconButton name="close" onPress={reset} size={60} iconSize={24} bg={alpha(c.text, 0.07)} accessibilityLabel="Reset" />
        {status === 'done' ? (
          <GlowButton icon="refresh" colors={accent.gradient} onPress={() => start(totalSec)} active={false} accessibilityLabel="Restart" />
        ) : (
          <GlowButton
            icon={status === 'running' ? 'pause' : 'play'}
            colors={warning ? WARN : accent.gradient}
            onPress={status === 'running' ? pause : resume}
            active={status === 'running'}
            accessibilityLabel={status === 'running' ? 'Pause' : 'Resume'}
          />
        )}
        <PressableScale
          onPress={addMinute}
          disabled={status === 'done'}
          scaleTo={0.9}
          style={[styles.plus, { backgroundColor: alpha(c.text, 0.07), opacity: status === 'done' ? 0.35 : 1 }]}
          accessibilityLabel="Add one minute"
        >
          <Text style={[styles.plusText, { color: c.text }]}>+1m</Text>
        </PressableScale>
      </View>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  pickerCard: { borderRadius: 30, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', paddingTop: 22, paddingBottom: 8, marginTop: 18 },
  endsPill: { flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, marginTop: 4 },
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginTop: 6 },
  colon: { fontFamily: fonts.bold, fontSize: 30, marginHorizontal: 2 },
  presets: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -4, marginTop: 14 },
  presetCell: { width: '25%', padding: 4 },
  preset: { alignItems: 'center', gap: 4, paddingVertical: 12, borderRadius: 16, borderWidth: 1 },
  presetText: { fontFamily: fonts.semibold, fontSize: 14, letterSpacing: 0.3 },
  startRow: { alignItems: 'center', marginTop: 26 },
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  glow: { position: 'absolute' },
  glowInner: { position: 'absolute' },
  burst: { position: 'absolute', borderWidth: 3 },
  doneTitle: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: 2, marginTop: 4 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 30, paddingBottom: 20 },
  plus: { width: 60, height: 60, borderRadius: 30, alignItems: 'center', justifyContent: 'center' },
  plusText: { fontFamily: fonts.bold, fontSize: 16, letterSpacing: 0.4 },
});
