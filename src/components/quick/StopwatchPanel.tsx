import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useEffect, useRef, useState } from 'react';
import { ScrollView, Share, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  FadeInDown,
  LinearTransition,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GlowButton } from '@/components/GlowButton';
import { IconButton, T } from '@/components/ui';
import { WatchDial } from '@/components/WatchDial';
import { stopwatch } from '@/lib/format';
import { haptic } from '@/services/haptics';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const pad = (n: number) => String(n).padStart(2, '0');

export function StopwatchPanel() {
  const { c, accent, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const [running, setRunning] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [laps, setLaps] = useState<number[]>([]);
  const base = useRef(0);
  const startedAt = useRef(0);

  // Second hand angle (deg) — sweeps on the UI thread, independent of JS ticks.
  const angle = useSharedValue(0);
  // Little "pop" on the digits when a lap is recorded.
  const pop = useSharedValue(1);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => setElapsed(base.current + Date.now() - startedAt.current), 31);
    return () => clearInterval(id);
  }, [running]);

  useEffect(() => () => {
    deactivateKeepAwake('bxc-stopwatch').catch(() => {});
  }, []);

  const sweepFrom = (ms: number) => {
    const deg = ((ms % 60000) / 60000) * 360;
    cancelAnimation(angle);
    angle.value = deg;
    angle.value = withRepeat(withTiming(deg + 360, { duration: 60000, easing: Easing.linear }), -1, false);
  };

  const toggle = () => {
    haptic.medium();
    if (running) {
      base.current += Date.now() - startedAt.current;
      setElapsed(base.current);
      setRunning(false);
      cancelAnimation(angle);
      angle.value = ((base.current % 60000) / 60000) * 360;
      deactivateKeepAwake('bxc-stopwatch').catch(() => {});
    } else {
      startedAt.current = Date.now();
      setRunning(true);
      sweepFrom(base.current);
      activateKeepAwakeAsync('bxc-stopwatch').catch(() => {});
    }
  };

  const lapOrReset = () => {
    if (running) {
      haptic.light();
      setLaps((l) => [elapsed, ...l]);
      pop.value = withSequence(withTiming(1.06, { duration: 90 }), withSpring(1, { damping: 10 }));
    } else {
      haptic.rigid();
      base.current = 0;
      setElapsed(0);
      setLaps([]);
      angle.value = withSpring(0, { damping: 14, stiffness: 90 });
    }
  };

  const shareLaps = () => {
    const lines = laps
      .map((t, i) => `Lap ${laps.length - i}: ${stopwatch(t - (laps[i + 1] ?? 0))}  (${stopwatch(t)})`)
      .reverse();
    Share.share({ message: `Timera stopwatch — ${stopwatch(elapsed)}\n${lines.join('\n')}` }).catch(() => {});
  };

  const splits = laps.map((t, i) => t - (laps[i + 1] ?? 0));
  const best = splits.length > 1 ? Math.min(...splits) : -1;
  const worst = splits.length > 1 ? Math.max(...splits) : -1;
  const maxSplit = Math.max(1, ...splits);
  const currentLap = elapsed - (laps[0] ?? 0);

  const total = Math.floor(elapsed / 10);
  const main = `${Math.floor(total / 360000) > 0 ? `${Math.floor(total / 360000)}:` : ''}${pad(Math.floor(total / 6000) % 60)}:${pad(Math.floor(total / 100) % 60)}`;
  const cs = pad(total % 100);

  const dial = Math.min(width - 72, height * 0.36, 300);
  const handStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const popStyle = useAnimatedStyle(() => ({ transform: [{ scale: pop.value }] }));

  return (
    <View style={{ flex: 1 }}>
      {/* Dial */}
      <View style={styles.dialWrap}>
        <View style={{ width: dial, height: dial }}>
          <LinearGradient
            colors={dark ? ['#1E1E2A', '#121219'] : ['#FFFFFF', '#EEEEF4']}
            start={{ x: 0.2, y: 0 }}
            end={{ x: 0.8, y: 1 }}
            style={[StyleSheet.absoluteFill, { borderRadius: dial / 2, borderWidth: StyleSheet.hairlineWidth, borderColor: c.border }]}
          />
          <WatchDial size={dial} inset={dial * 0.04} numbers color={alpha(c.text, 0.18)} majorColor={alpha(c.text, 0.55)} />
          {/* Current lap inside the dial */}
          <View style={[styles.subdial, { top: dial * 0.6 }]}>
            <T variant="overline" faint style={{ fontSize: 9 }}>{laps.length ? `Lap ${laps.length + 1}` : 'Lap 1'}</T>
            <Text style={[styles.subdialText, { color: c.textMuted }]}>{stopwatch(currentLap)}</Text>
          </View>
          {/* Second hand */}
          <Animated.View style={[StyleSheet.absoluteFill, handStyle]} pointerEvents="none">
            <View style={[styles.hand, { left: dial / 2 - 1.5, top: dial * 0.07, height: dial / 2 - dial * 0.07, backgroundColor: accent.base }]} />
            <View style={[styles.tail, { left: dial / 2 - 2, top: dial / 2, height: dial * 0.12, backgroundColor: accent.base }]} />
          </Animated.View>
          <View style={[styles.cap, { left: dial / 2 - 9, top: dial / 2 - 9, backgroundColor: accent.base, borderColor: c.surface }]} />
        </View>
      </View>

      {/* Digits */}
      <Animated.View style={[styles.digits, popStyle]}>
        <Text style={[styles.main, { color: c.text }]}>{main}</Text>
        <Text style={[styles.cs, { color: accent.base }]}>.{cs}</Text>
      </Animated.View>

      {/* Controls */}
      <View style={styles.controls}>
        <IconButton
          name={running ? 'flag' : 'refresh'}
          onPress={lapOrReset}
          size={60}
          iconSize={24}
          bg={alpha(c.text, 0.07)}
          accessibilityLabel={running ? 'Lap' : 'Reset'}
        />
        <GlowButton
          icon={running ? 'pause' : 'play'}
          colors={running ? ['#FFC15A', '#F08C2E'] : accent.gradient}
          onPress={toggle}
          active={running}
          accessibilityLabel={running ? 'Stop' : 'Start'}
        />
        <IconButton
          name="share-outline"
          onPress={shareLaps}
          size={60}
          iconSize={22}
          bg={alpha(c.text, 0.07)}
          color={laps.length ? c.text : c.textFaint}
          accessibilityLabel="Share laps"
        />
      </View>

      {/* Laps */}
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingHorizontal: 18, paddingBottom: insets.bottom + 110 }} showsVerticalScrollIndicator={false}>
        {laps.map((t, i) => {
          const split = splits[i];
          const isBest = split === best;
          const isWorst = split === worst;
          const tint = isBest ? c.success : isWorst ? c.danger : accent.base;
          return (
            <Animated.View
              key={laps.length - i}
              entering={FadeInDown.springify().damping(16)}
              layout={LinearTransition.springify()}
              style={[styles.lap, { backgroundColor: c.surface, borderColor: c.border }]}
            >
              <View style={[styles.lapNo, { backgroundColor: alpha(tint, 0.15) }]}>
                <Text style={[styles.lapNoText, { color: tint }]}>{laps.length - i}</Text>
              </View>
              <View style={{ flex: 1, gap: 6 }}>
                <View style={styles.lapTop}>
                  <Text style={[styles.lapSplit, { color: c.text }]}>{stopwatch(split)}</Text>
                  {(isBest || isWorst) && (
                    <View style={[styles.badge, { backgroundColor: alpha(tint, 0.15) }]}>
                      <Ionicons name={isBest ? 'flash' : 'hourglass'} size={10} color={tint} />
                      <Text style={[styles.badgeText, { color: tint }]}>{isBest ? 'FASTEST' : 'SLOWEST'}</Text>
                    </View>
                  )}
                </View>
                <View style={[styles.bar, { backgroundColor: alpha(c.text, 0.06) }]}>
                  <View style={{ width: `${(split / maxSplit) * 100}%`, height: '100%', borderRadius: 3, backgroundColor: tint }} />
                </View>
              </View>
              <Text style={[styles.lapTotal, { color: c.textMuted }]}>{stopwatch(t)}</Text>
            </Animated.View>
          );
        })}
        {laps.length === 0 && (
          <T variant="caption" faint style={{ textAlign: 'center', marginTop: 6 }}>
            {running ? 'Tap the flag to record a lap' : 'Tap play to start the stopwatch'}
          </T>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  dialWrap: { alignItems: 'center', marginTop: 22 },
  subdial: { position: 'absolute', left: 0, right: 0, alignItems: 'center' },
  subdialText: { fontFamily: fonts.medium, fontSize: 14, letterSpacing: 0.5 },
  hand: { position: 'absolute', width: 3, borderRadius: 2 },
  tail: { position: 'absolute', width: 4, borderRadius: 2 },
  cap: { position: 'absolute', width: 18, height: 18, borderRadius: 9, borderWidth: 3 },
  digits: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: 18 },
  main: { fontFamily: fonts.bold, fontSize: 62, lineHeight: 78, letterSpacing: 1, fontVariant: ['tabular-nums'] },
  cs: { fontFamily: fonts.semibold, fontSize: 30, lineHeight: 40, letterSpacing: 1, fontVariant: ['tabular-nums'] },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 30, marginTop: 8, marginBottom: 18 },
  lap: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  lapNo: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  lapNoText: { fontFamily: fonts.bold, fontSize: 15 },
  lapTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  lapSplit: { fontFamily: fonts.semibold, fontSize: 17, letterSpacing: 0.4, fontVariant: ['tabular-nums'] },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  badgeText: { fontFamily: fonts.bold, fontSize: 9, letterSpacing: 0.8 },
  bar: { height: 5, borderRadius: 3, overflow: 'hidden' },
  lapTotal: { fontFamily: fonts.regular, fontSize: 13, fontVariant: ['tabular-nums'] },
});
