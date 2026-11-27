import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as Notifications from 'expo-notifications';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { AppState, Platform, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { cancelAnimation, Easing, FadeIn, FadeInDown, LinearTransition, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProgressRing } from '@/components/ProgressRing';
import { RollingDigits } from '@/components/RollingDigits';
import { Chip, IconButton, PressableScale, Segmented, T } from '@/components/ui';
import { WheelPicker } from '@/components/WheelPicker';
import { clock, human, stopwatch } from '@/lib/format';
import { playCue, say } from '@/services/audio';
import { haptic } from '@/services/haptics';
import { CHANNELS, ensurePermission } from '@/services/notifications';
import { alpha, PHASE_COLORS } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

type Mode = 'stopwatch' | 'countdown';

export default function QuickScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('countdown');
  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12, paddingBottom: mode === 'countdown' ? insets.bottom + 90 : 0 }}>
      <View style={{ paddingHorizontal: 18 }}>
        <T variant="display" style={{ marginBottom: 14 }}>Quick</T>
        <Segmented
          value={mode}
          onChange={setMode}
          options={[
            { value: 'countdown', label: 'Countdown', icon: 'hourglass-outline' },
            { value: 'stopwatch', label: 'Stopwatch', icon: 'stopwatch-outline' },
          ]}
        />
      </View>
      {mode === 'stopwatch' ? <Stopwatch /> : <Countdown />}
    </View>
  );
}

// ---------------- Stopwatch ----------------
function Stopwatch() {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const base = useRef(0);
  const startedAt = useRef(0);
  const spin = useSharedValue(0);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed(base.current + Date.now() - startedAt.current), 33);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => {
    // Seconds hand: one revolution per minute.
    spin.value = (elapsed % 60000) / 60000;
  }, [elapsed, spin]);

  const toggle = () => {
    haptic.medium();
    if (running) {
      base.current += Date.now() - startedAt.current;
      setElapsed(base.current);
      setRunning(false);
      deactivateKeepAwake('bxc-stopwatch').catch(() => {});
    } else {
      startedAt.current = Date.now();
      setRunning(true);
      activateKeepAwakeAsync('bxc-stopwatch').catch(() => {});
    }
  };
  const lapOrReset = () => {
    if (running) {
      haptic.light();
      setLaps((l) => [elapsed, ...l]);
    } else {
      haptic.rigid();
      base.current = 0;
      setElapsed(0);
      setLaps([]);
    }
  };

  const splits = laps.map((t, i) => t - (laps[i + 1] ?? 0));
  const best = splits.length > 1 ? Math.min(...splits) : -1;
  const worst = splits.length > 1 ? Math.max(...splits) : -1;
  const current = elapsed - (laps[0] ?? 0);

  return (
    <View style={{ flex: 1 }}>
      <View style={styles.stage}>
        <ProgressRing size={260} stroke={10} progress={spin} colors={accent.gradient} track={alpha(c.text, 0.06)}>
          <RollingDigits value={stopwatch(elapsed)} size={40} color={c.text} weight="semibold" direction="up" />
          {laps.length > 0 && (
            <T variant="caption" muted style={{ marginTop: 4 }}>
              Lap {laps.length + 1} · {stopwatch(current)}
            </T>
          )}
        </ProgressRing>
      </View>
      <View style={styles.controls}>
        <IconButton name={running ? 'flag' : 'refresh'} onPress={lapOrReset} size={62} iconSize={24} accessibilityLabel={running ? 'Lap' : 'Reset'} />
        <BigButton running={running} onPress={toggle} colors={running ? [PHASE_COLORS.prepare, '#F08C2E'] : accent.gradient} />
        <View style={{ width: 62 }} />
      </View>
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 110 }}>
        {laps.map((t, i) => {
          const split = splits[i];
          const color = split === best ? c.success : split === worst ? c.danger : c.text;
          return (
            <Animated.View key={laps.length - i} entering={FadeInDown.springify()} layout={LinearTransition} style={[styles.lap, { borderBottomColor: c.border }]}>
              <T variant="bodyStrong" muted>Lap {laps.length - i}</T>
              <T variant="bodyStrong" color={color}>{stopwatch(split)}</T>
              <T variant="body" muted>{stopwatch(t)}</T>
            </Animated.View>
          );
        })}
      </ScrollView>
    </View>
  );
}

// ---------------- Countdown ----------------
const PRESETS = [30, 60, 90, 120, 180, 300, 600, 900];
const MINUTES = Array.from({ length: 100 }, (_, i) => i);
const SECONDS = Array.from({ length: 60 }, (_, i) => i);

function Countdown() {
  const { c, accent } = useTheme();
  const [m, setM] = useState(1);
  const [s, setS] = useState(0);
  const [status, setStatus] = useState<'idle' | 'running' | 'paused' | 'done'>('idle');
  const [left, setLeft] = useState(0);
  const endAt = useRef(0);
  const remainingAtPause = useRef(0);
  const total = useRef(0);
  const notifId = useRef<string | null>(null);
  const lastWhole = useRef(-1);
  const progress = useSharedValue(0);

  const cancelNotif = () => {
    if (notifId.current) Notifications.cancelScheduledNotificationAsync(notifId.current).catch(() => {});
    notifId.current = null;
  };

  useEffect(() => {
    if (status !== 'running') return;
    const id = setInterval(() => {
      const rem = Math.max(0, (endAt.current - Date.now()) / 1000);
      setLeft(rem);
      const whole = Math.ceil(rem);
      if (whole !== lastWhole.current) {
        lastWhole.current = whole;
        if (whole <= 3 && whole >= 1) {
          playCue('tick');
          haptic.light();
        }
      }
      if (rem <= 0) {
        setStatus('done');
        playCue('finish');
        haptic.success();
        say('Time is up');
        cancelNotif();
        deactivateKeepAwake('bxc-quick').catch(() => {});
      }
    }, 100);
    return () => clearInterval(id);
  }, [status]);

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
      } else if (st === 'active') cancelNotif();
    });
    return () => sub.remove();
  }, [status]);

  useEffect(() => () => cancelNotif(), []);

  const animate = (remainingSec: number) => {
    cancelAnimation(progress);
    progress.value = 1 - remainingSec / total.current;
    progress.value = withTiming(1, { duration: remainingSec * 1000, easing: Easing.linear });
  };

  const start = (secs = m * 60 + s) => {
    if (secs <= 0) return;
    ensurePermission();
    total.current = secs;
    endAt.current = Date.now() + secs * 1000;
    lastWhole.current = -1;
    setLeft(secs);
    setStatus('running');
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
    endAt.current = Date.now() + remainingAtPause.current * 1000;
    setStatus('running');
    animate(remainingAtPause.current);
    haptic.medium();
  };
  const reset = () => {
    cancelAnimation(progress);
    progress.value = withTiming(0, { duration: 300 });
    setStatus('idle');
    cancelNotif();
    haptic.rigid();
    deactivateKeepAwake('bxc-quick').catch(() => {});
  };
  const addMinute = () => {
    haptic.select();
    total.current += 60;
    if (status === 'running') {
      endAt.current += 60000;
      animate((endAt.current - Date.now()) / 1000);
    } else if (status === 'paused') {
      remainingAtPause.current += 60;
      setLeft(remainingAtPause.current);
      progress.value = 1 - remainingAtPause.current / total.current;
    }
  };

  if (status === 'idle') {
    return (
      <Animated.View entering={FadeIn} style={{ flex: 1, paddingHorizontal: 18 }}>
        <View style={[styles.stage, { flex: 0, paddingVertical: 24 }]}>
          <View style={styles.wheels}>
            <WheelPicker values={MINUTES} value={m} onChange={setM} label="min" width={120} />
            <T variant="display" muted style={{ marginHorizontal: 4 }}>:</T>
            <WheelPicker values={SECONDS} value={s} onChange={setS} label="sec" width={120} />
          </View>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }} style={{ flexGrow: 0 }}>
          {PRESETS.map((p) => (
            <Chip key={p} label={human(p)} active={m * 60 + s === p} onPress={() => { setM(Math.floor(p / 60)); setS(p % 60); }} />
          ))}
        </ScrollView>
        <View style={[styles.controls, { marginTop: 28 }]}>
          <BigButton running={false} onPress={() => start()} colors={accent.gradient} />
        </View>
      </Animated.View>
    );
  }

  return (
    <Animated.View entering={FadeIn} style={{ flex: 1 }}>
      <View style={styles.stage}>
        <ProgressRing size={290} stroke={16} progress={progress} colors={status === 'done' ? [PHASE_COLORS.rest, '#16A9A0'] : accent.gradient} track={alpha(c.text, 0.06)} direction={-1}>
          {status === 'done' ? (
            <Animated.View entering={FadeInDown.springify()} style={{ alignItems: 'center' }}>
              <Ionicons name="checkmark-circle" size={56} color={PHASE_COLORS.rest} />
              <T variant="title" style={{ marginTop: 6 }}>Time’s up</T>
            </Animated.View>
          ) : (
            <>
              <RollingDigits value={clock(left)} size={64} color={c.text} />
              <T variant="caption" muted>of {human(total.current)}</T>
            </>
          )}
        </ProgressRing>
      </View>
      <View style={styles.controls}>
        <IconButton name="close" onPress={reset} size={62} iconSize={24} accessibilityLabel="Reset" />
        {status === 'done' ? (
          <BigButton running={false} icon="refresh" onPress={() => start(total.current)} colors={accent.gradient} />
        ) : (
          <BigButton running={status === 'running'} onPress={status === 'running' ? pause : resume} colors={accent.gradient} />
        )}
        <PressableScale onPress={addMinute} disabled={status === 'done'} style={[styles.plus, { backgroundColor: c.surfaceAlt, opacity: status === 'done' ? 0.4 : 1 }]}>
          <T variant="bodyStrong">+1m</T>
        </PressableScale>
      </View>
    </Animated.View>
  );
}

function BigButton({ running, onPress, colors, icon }: { running: boolean; onPress: () => void; colors: [string, string]; icon?: 'refresh' }) {
  return (
    <PressableScale onPress={onPress} scaleTo={0.9} style={[styles.big, { shadowColor: colors[1] }]} accessibilityLabel={running ? 'Pause' : 'Start'}>
      <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.bigInner}>
        <Animated.View key={`${running}-${icon}`} entering={FadeIn.duration(150)}>
          <Ionicons name={icon ?? (running ? 'pause' : 'play')} size={34} color="#fff" style={{ marginLeft: running || icon ? 0 : 4 }} />
        </Animated.View>
      </LinearGradient>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  stage: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 300 },
  wheels: { flexDirection: 'row', alignItems: 'center' },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 34, paddingBottom: 20 },
  big: { borderRadius: 44, shadowOpacity: 0.45, shadowRadius: 20, shadowOffset: { width: 0, height: 10 }, elevation: 10 },
  bigInner: { width: 88, height: 88, borderRadius: 44, alignItems: 'center', justifyContent: 'center' },
  plus: { width: 62, height: 62, borderRadius: 31, alignItems: 'center', justifyContent: 'center' },
  lap: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth },
});
