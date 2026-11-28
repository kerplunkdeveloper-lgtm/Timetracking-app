import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, {
  Easing,
  FadeInUp,
  useAnimatedProps,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Polygon, Stop } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/services/haptics';
import { fonts } from '@/theme/typography';

const AnimatedPath = Animated.createAnimatedComponent(Path);
const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const LIME = '#C6FF1A';
const LIME_DEEP = '#6E9C00';

// Mark geometry in a 300 × 190 viewBox (matches the Timera logo proportions).
const VB_W = 300;
const VB_H = 190;
const CX = 150;
const CY = 178;
const R = 118;
const STROKE = 15;
const SPLIT = 82; // degrees — where the white arc hands over to lime

const P = (deg: number, r = R) => {
  const a = (deg * Math.PI) / 180;
  return { x: CX + r * Math.cos(a), y: CY - r * Math.sin(a) };
};
const arc = (from: number, to: number) => {
  const a = P(from);
  const b = P(to);
  return `M ${a.x} ${a.y} A ${R} ${R} 0 0 1 ${b.x} ${b.y}`;
};
const WHITE_LEN = (R * Math.PI * (180 - SPLIT)) / 180;
const LIME_LEN = (R * Math.PI * SPLIT) / 180;
const SIDE = P(52, R + 24);

const LETTERS = ['T', 'I', 'M', 'E', 'R', 'A'];
const MIN_SHOW_MS = 2500;

interface Props {
  /** True once the app behind the intro is ready (fonts, stores). */
  ready: boolean;
  onDone: () => void;
}

/** Animated Timera brand intro: the stopwatch draws itself, the needle swings in, the wordmark rises. */
export function IntroSplash({ ready, onDone }: Props) {
  const { width } = useWindowDimensions();
  const W = Math.min(width * 0.68, 320);
  const s = W / VB_W;
  const font = W / 4.4;

  const white = useSharedValue(0);
  const lime = useSharedValue(0);
  const crown = useSharedValue(0);
  const side = useSharedValue(0);
  const needle = useSharedValue(-115);
  const needleIn = useSharedValue(0);
  const bar = useSharedValue(0);
  const glint = useSharedValue(0);
  const exit = useSharedValue(0);
  const startedAt = useRef(0);
  const leaving = useRef(false);

  useEffect(() => {
    startedAt.current = Date.now();
    const out = Easing.out(Easing.cubic);
    white.value = withTiming(1, { duration: 650, easing: out });
    crown.value = withDelay(330, withSpring(1, { damping: 11, stiffness: 160 }));
    side.value = withDelay(560, withSpring(1, { damping: 9, stiffness: 220 }));
    lime.value = withDelay(600, withTiming(1, { duration: 560, easing: out }));
    needleIn.value = withDelay(880, withTiming(1, { duration: 160 }));
    needle.value = withDelay(
      880,
      withSpring(50, { damping: 8, stiffness: 120, mass: 0.8 }, (finished) => {
        if (finished) scheduleOnRN(haptic.light);
      }),
    );
    glint.value = withDelay(1250, withSequence(withTiming(1, { duration: 700, easing: Easing.inOut(Easing.quad) }), withTiming(0, { duration: 0 })));
    bar.value = withDelay(1100, withTiming(0.85, { duration: 1100, easing: Easing.out(Easing.quad) }));
  }, [white, lime, crown, side, needle, needleIn, bar, glint]);

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    bar.value = withTiming(1, { duration: 220 });
    exit.value = withDelay(
      180,
      withTiming(1, { duration: 420, easing: Easing.in(Easing.cubic) }, (finished) => {
        if (finished) scheduleOnRN(onDone);
      }),
    );
  };

  // Leave once the app is ready and the intro has had its moment.
  useEffect(() => {
    if (!ready) return;
    const wait = Math.max(0, MIN_SHOW_MS - (Date.now() - startedAt.current));
    const id = setTimeout(leave, wait);
    return () => clearTimeout(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready]);

  const whiteProps = useAnimatedProps(() => ({ strokeDashoffset: WHITE_LEN * (1 - white.value) }));
  const limeProps = useAnimatedProps(() => ({ strokeDashoffset: LIME_LEN * (1 - lime.value) }));
  // A bright glint that runs along the lime arc once it is drawn.
  const glintProps = useAnimatedProps(() => {
    const deg = SPLIT - glint.value * SPLIT;
    const a = (deg * Math.PI) / 180;
    return { cx: CX + R * Math.cos(a), cy: CY - R * Math.sin(a), opacity: glint.value > 0 && glint.value < 1 ? 0.9 : 0 };
  });

  const crownStyle = useAnimatedStyle(() => ({ opacity: crown.value, transform: [{ translateY: (1 - crown.value) * -22 * s }] }));
  const sideStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, side.value), transform: [{ scale: side.value }, { rotate: '38deg' }] }));
  const needleStyle = useAnimatedStyle(() => ({ opacity: needleIn.value, transform: [{ rotate: `${needle.value}deg` }] }));
  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));
  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value, transform: [{ scale: 1 + exit.value * 0.08 }] }));

  const L = R * 0.72; // needle overlay half-size (in viewBox units)

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, rootStyle]}>
      <StatusBar style="light" />
      <Pressable style={styles.center} onPress={leave} accessibilityLabel="Skip intro">
        {/* ---- stopwatch mark ---- */}
        <View style={{ width: W, height: VB_H * s }}>
          <Svg width={W} height={VB_H * s} viewBox={`0 0 ${VB_W} ${VB_H}`}>
            <Defs>
              <LinearGradient id="lime" x1="0" y1="0" x2="0" y2="1">
                <Stop offset="0" stopColor={LIME} />
                <Stop offset="0.7" stopColor={LIME} />
                <Stop offset="1" stopColor={LIME_DEEP} />
              </LinearGradient>
            </Defs>
            <AnimatedPath d={arc(180, SPLIT)} stroke="#FFFFFF" strokeWidth={STROKE} fill="none" strokeDasharray={`${WHITE_LEN} ${WHITE_LEN}`} animatedProps={whiteProps} />
            <AnimatedPath d={arc(SPLIT, 0)} stroke="url(#lime)" strokeWidth={STROKE} fill="none" strokeDasharray={`${LIME_LEN} ${LIME_LEN}`} animatedProps={limeProps} />
            <AnimatedCircle r={STROKE * 0.42} fill="#FFFFFF" animatedProps={glintProps} />
          </Svg>

          {/* crown (button + stem) */}
          <Animated.View style={[styles.abs, { left: (CX - 32) * s, top: (CY - R - 44) * s }, crownStyle]}>
            <View style={{ width: 64 * s, height: 20 * s, borderRadius: 5 * s, backgroundColor: '#FFFFFF' }} />
            <View style={{ width: 11 * s, height: 20 * s, marginLeft: 26.5 * s, backgroundColor: '#FFFFFF' }} />
          </Animated.View>

          {/* side pusher */}
          <Animated.View style={[styles.abs, { left: (SIDE.x - 13) * s, top: (SIDE.y - 8) * s, width: 26 * s, height: 16 * s }, sideStyle]}>
            <View style={{ flex: 1, borderRadius: 4 * s, backgroundColor: '#FFFFFF' }} />
          </Animated.View>

          {/* needle — rotates around the dial centre */}
          <Animated.View style={[styles.abs, { left: (CX - L) * s, top: (CY - L) * s, width: 2 * L * s, height: 2 * L * s }, needleStyle]}>
            <Svg width={2 * L * s} height={2 * L * s} viewBox={`${CX - L} ${CY - L} ${2 * L} ${2 * L}`}>
              <Polygon
                points={`${CX - R * 0.075},${CY - R * 0.1} ${CX + R * 0.075},${CY - R * 0.1} ${CX + R * 0.006},${CY - R * 0.7}`}
                fill={LIME}
              />
            </Svg>
          </Animated.View>
        </View>

        {/* ---- wordmark ---- */}
        <View style={[styles.word, { marginTop: 6 * s }]}>
          {LETTERS.map((ch, i) => (
            <Animated.View key={i} entering={FadeInUp.delay(1080 + i * 75).duration(420).easing(Easing.out(Easing.cubic))}>
              <Text style={[styles.letter, { fontSize: font, lineHeight: font * 1.15, letterSpacing: font * 0.04 }]}>{ch}</Text>
              {ch === 'E' && <View style={[styles.macron, { top: font * 0.03, left: font * 0.2, width: font * 0.42, height: font * 0.07 }]} />}
            </Animated.View>
          ))}
        </View>

        {/* ---- loading bar ---- */}
        <View style={[styles.track, { width: W * 0.42, marginTop: 26 * s }]}>
          <Animated.View style={[styles.fill, barStyle]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: '#000000', zIndex: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  word: { flexDirection: 'row', alignItems: 'flex-end' },
  letter: { fontFamily: fonts.brand, color: '#FFFFFF', paddingRight: 2 },
  macron: { position: 'absolute', backgroundColor: '#FFFFFF', transform: [{ skewX: '-14deg' }] },
  track: { height: 3, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.12)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2, backgroundColor: LIME, shadowColor: LIME, shadowOpacity: 0.8, shadowRadius: 6 },
});
