import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, {
  type SharedValue,
  Easing,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProgressRing } from '@/components/ProgressRing';
import { Button, T } from '@/components/ui';
import { playCue } from '@/services/audio';
import { ensurePermission } from '@/services/notifications';
import { useSettings } from '@/store/settings';
import { alpha, PHASE_COLORS } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

const PAGES = [
  {
    title: 'Every interval,\nperfectly timed.',
    body: 'HIIT, Tabata, EMOM, AMRAP, boxing rounds or your own circuits — built in seconds.',
    icon: 'timer',
  },
  {
    title: 'Hear every cue.\nEven on lock.',
    body: 'Studio-grade sound packs, a voice coach and background alerts keep you moving without looking.',
    icon: 'musical-notes',
  },
  {
    title: 'See your progress\nstack up.',
    body: 'Streaks, weekly goals, calendars and per-session stats track every rep of your journey.',
    icon: 'stats-chart',
  },
];

export default function Onboarding() {
  const { c, accent } = useTheme();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const x = useSharedValue(0);
  const ref = useAnimatedRef<Animated.ScrollView>();
  const [page, setPage] = useState(0);

  const onScroll = useAnimatedScrollHandler((e) => {
    x.value = e.contentOffset.x;
  });

  const finish = async () => {
    await ensurePermission().catch(() => false);
    useSettings.getState().set('onboarded', true);
    playCue('go');
    router.replace('/');
  };

  const next = () => {
    if (page < PAGES.length - 1) ref.current?.scrollTo({ x: (page + 1) * width, animated: true });
    else finish();
  };

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <LinearGradient colors={[alpha(accent.base, 0.25), 'transparent']} style={[StyleSheet.absoluteFill, { height: '60%' }]} />
      <Animated.ScrollView
        ref={ref}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        onScroll={onScroll}
        scrollEventThrottle={16}
        onMomentumScrollEnd={(e) => setPage(Math.round(e.nativeEvent.contentOffset.x / width))}
      >
        {PAGES.map((p, i) => (
          <Page key={i} index={i} x={x} width={width} topInset={insets.top} title={p.title} body={p.body} />
        ))}
      </Animated.ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.dots}>
          {PAGES.map((_, i) => (
            <Dot key={i} index={i} x={x} width={width} color={accent.base} />
          ))}
        </View>
        <Button title={page === PAGES.length - 1 ? 'Get started' : 'Continue'} icon={page === PAGES.length - 1 ? 'flash' : 'arrow-forward'} onPress={next} />
        {page < PAGES.length - 1 && (
          <T variant="bodyStrong" muted style={{ textAlign: 'center', marginTop: 16 }} onPress={finish}>
            Skip
          </T>
        )}
      </View>
    </View>
  );
}

function Page({ index, x, width, topInset, title, body }: { index: number; x: SharedValue<number>; width: number; topInset: number; title: string; body: string }) {
  const textStyle = useAnimatedStyle(() => {
    const d = (x.value - index * width) / width;
    return { opacity: interpolate(Math.abs(d), [0, 0.6], [1, 0], 'clamp'), transform: [{ translateX: d * -60 }] };
  });
  const artStyle = useAnimatedStyle(() => {
    const d = (x.value - index * width) / width;
    return { transform: [{ translateX: d * 80 }, { scale: interpolate(Math.abs(d), [0, 1], [1, 0.8], 'clamp') }] };
  });
  return (
    <View style={{ width, paddingTop: topInset + 40, paddingHorizontal: 28 }}>
      <Animated.View style={[styles.art, artStyle]}>
        {index === 0 ? <RingArt /> : index === 1 ? <WaveArt /> : <StatsArt />}
      </Animated.View>
      <Animated.View style={textStyle}>
        <T variant="display" style={{ fontSize: 36, lineHeight: 42 }}>{title}</T>
        <T variant="body" muted style={{ marginTop: 14, fontSize: 16, lineHeight: 23 }}>{body}</T>
      </Animated.View>
    </View>
  );
}

function RingArt() {
  const { accent, c } = useTheme();
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = withRepeat(withTiming(1, { duration: 4000, easing: Easing.inOut(Easing.cubic) }), -1, true);
  }, [p]);
  return (
    <ProgressRing size={230} stroke={20} progress={p} colors={accent.gradient} track={alpha(c.text, 0.06)}>
      <Ionicons name="flash" size={64} color={accent.base} />
    </ProgressRing>
  );
}

function WaveArt() {
  const { accent } = useTheme();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 7, height: 230 }}>
      {Array.from({ length: 13 }, (_, i) => (
        <WaveBar key={i} i={i} color={i % 4 === 0 ? PHASE_COLORS.rest : accent.base} />
      ))}
    </View>
  );
}

function WaveBar({ i, color }: { i: number; color: string }) {
  const h = useSharedValue(20);
  useEffect(() => {
    const peak = 40 + Math.abs(Math.sin(i * 1.3)) * 130;
    h.value = withRepeat(withTiming(peak, { duration: 500 + (i % 5) * 120, easing: Easing.inOut(Easing.sin) }), -1, true);
  }, [i, h]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  return <Animated.View style={[{ width: 10, borderRadius: 5, backgroundColor: color }, style]} />;
}

function StatsArt() {
  const { accent, c } = useTheme();
  const values = [0.35, 0.6, 0.45, 0.85, 0.55, 1, 0.7];
  return (
    <View style={{ height: 230, flexDirection: 'row', alignItems: 'flex-end', gap: 12, paddingBottom: 20 }}>
      {values.map((v, i) => (
        <StatBar key={i} v={v} i={i} color={i === 5 ? accent.gradient[1] : accent.gradient[0]} track={c.surfaceAlt} />
      ))}
    </View>
  );
}

function StatBar({ v, i, color, track }: { v: number; i: number; color: string; track: string }) {
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = withRepeat(withTiming(v * 180, { duration: 1400 + i * 80, easing: Easing.out(Easing.cubic) }), -1, true);
  }, [v, i, h]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  return (
    <View style={{ width: 26, height: 180, justifyContent: 'flex-end', backgroundColor: track, borderRadius: 10, overflow: 'hidden' }}>
      <Animated.View style={[{ backgroundColor: color, borderRadius: 10 }, style]} />
    </View>
  );
}

function Dot({ index, x, width, color }: { index: number; x: SharedValue<number>; width: number; color: string }) {
  const style = useAnimatedStyle(() => {
    const d = Math.abs(x.value / width - index);
    return { width: interpolate(d, [0, 1], [26, 8], 'clamp'), opacity: interpolate(d, [0, 1], [1, 0.5], 'clamp') };
  });
  return <Animated.View style={[styles.dot, { backgroundColor: color }, style]} />;
}

const styles = StyleSheet.create({
  art: { height: 300, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 24 },
  dots: { flexDirection: 'row', gap: 6, justifyContent: 'center', marginBottom: 24 },
  dot: { height: 8, borderRadius: 4 },
});
