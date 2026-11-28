import { LinearGradient } from 'expo-linear-gradient';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useRef } from 'react';
import { Image, Pressable, StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withSpring, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Mask, Path, Polygon } from 'react-native-svg';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/services/haptics';

const AnimatedPath = Animated.createAnimatedComponent(Path);

// Brand colours sampled from the Timera logo artwork.
const LIME = '#D1F907';
const NEEDLE = '#FC9303';
const BG = ['#AB0302', '#EB3A02', '#FC9902'] as const;

// Logo geometry in the artwork's own pixel space (877 × 402, wordmark below y = 280).
const VB_W = 877;
const VB_H = 402;
const CX = 446;
const CY = 308;
const R = 254;
const A0 = 171.2; // left end of the dial arc (degrees)
const A1 = 8.8; // right end
const WORD_Y = 280;
const WORD_H = 122;
const NEEDLE_PIVOT = { x: 413.5, y: 263.5 };
const NEEDLE_LEN = 175;
const NEEDLE_ANGLE = 48; // final clockwise rotation from vertical

const pt = (deg: number, r: number) => {
  const a = (deg * Math.PI) / 180;
  return `${(CX + r * Math.cos(a)).toFixed(1)},${(CY - r * Math.sin(a)).toFixed(1)}`;
};

/** Tapered dial: a thin tip on the left that thickens to full weight by the top. */
const DIAL = (() => {
  const outer: string[] = [];
  const inner: string[] = [];
  for (let k = 0; k <= 80; k++) {
    const t = k / 80;
    const deg = A0 - t * (A0 - A1);
    const w = 8 + 24 * Math.min(1, t / 0.38) ** 0.8;
    outer.push(pt(deg, R));
    inner.unshift(pt(deg, R - w));
  }
  return `M${outer.join(' L')} L${inner.join(' L')} Z`;
})();
/** Centre line used to "draw" the dial through a mask. */
const DIAL_PATH = `M${pt(A0, R - 15)} A${R - 15} ${R - 15} 0 0 1 ${pt(A1, R - 15)}`;
const DIAL_LEN = ((R - 15) * Math.PI * (A0 - A1)) / 180;

const MIN_SHOW_MS = 2600;
const WORD = require('../../assets/brand/timera-word.png');

interface Props {
  /** True once the app behind the intro is ready (fonts, stores). */
  ready: boolean;
  onDone: () => void;
}

/**
 * Timera brand intro on the logo's orange-red gradient: the lime stopwatch
 * draws itself, the crown and pusher drop in, the orange needle swings to
 * position, then the TIMERA wordmark wipes in with a light sweep.
 */
export function IntroSplash({ ready, onDone }: Props) {
  const { width, height } = useWindowDimensions();
  const W = Math.min(width * 0.78, 380);
  const s = W / VB_W;

  const draw = useSharedValue(0);
  const crown = useSharedValue(0);
  const pusher = useSharedValue(0);
  const needle = useSharedValue(-70);
  const needleIn = useSharedValue(0);
  const word = useSharedValue(0);
  const shine = useSharedValue(0);
  const glow = useSharedValue(0);
  const bar = useSharedValue(0);
  const exit = useSharedValue(0);
  const startedAt = useRef(0);
  const leaving = useRef(false);

  useEffect(() => {
    startedAt.current = Date.now();
    const out = Easing.out(Easing.cubic);
    glow.value = withRepeat(withSequence(withTiming(1, { duration: 1400 }), withTiming(0.55, { duration: 1400 })), -1, true);
    draw.value = withDelay(150, withTiming(1, { duration: 850, easing: Easing.inOut(Easing.cubic) }));
    crown.value = withDelay(520, withSpring(1, { damping: 11, stiffness: 170 }));
    pusher.value = withDelay(720, withSpring(1, { damping: 8, stiffness: 230 }));
    needleIn.value = withDelay(820, withTiming(1, { duration: 140 }));
    needle.value = withDelay(
      820,
      withSpring(NEEDLE_ANGLE, { damping: 7, stiffness: 110, mass: 0.8 }, (finished) => {
        if (finished) scheduleOnRN(haptic.light);
      }),
    );
    word.value = withDelay(1050, withTiming(1, { duration: 620, easing: out }));
    shine.value = withDelay(1700, withTiming(1, { duration: 750, easing: Easing.inOut(Easing.quad) }));
    bar.value = withDelay(1100, withTiming(0.85, { duration: 1200, easing: Easing.out(Easing.quad) }));
  }, [draw, crown, pusher, needle, needleIn, word, shine, glow, bar]);

  const leave = () => {
    if (leaving.current) return;
    leaving.current = true;
    bar.value = withTiming(1, { duration: 200 });
    exit.value = withDelay(
      160,
      withTiming(1, { duration: 460, easing: Easing.in(Easing.cubic) }, (finished) => {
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

  const drawProps = useAnimatedProps(() => ({ strokeDashoffset: DIAL_LEN * (1 - draw.value) }));
  const crownStyle = useAnimatedStyle(() => ({ opacity: crown.value, transform: [{ translateY: (1 - crown.value) * -40 * s }] }));
  const pusherStyle = useAnimatedStyle(() => ({ opacity: Math.min(1, pusher.value), transform: [{ scale: pusher.value }, { rotate: '38deg' }] }));
  const needleStyle = useAnimatedStyle(() => ({ opacity: needleIn.value, transform: [{ rotate: `${needle.value}deg` }] }));
  const wordClip = useAnimatedStyle(() => ({ width: `${word.value * 100}%`, transform: [{ translateY: (1 - word.value) * 18 * s }] }));
  const shineStyle = useAnimatedStyle(() => ({ opacity: shine.value > 0 && shine.value < 1 ? 0.55 : 0, transform: [{ translateX: -80 + shine.value * (W + 160) }, { skewX: '-20deg' }] }));
  const glowStyle = useAnimatedStyle(() => ({ opacity: glow.value * 0.55, transform: [{ scale: 0.9 + glow.value * 0.15 }] }));
  const barStyle = useAnimatedStyle(() => ({ width: `${bar.value * 100}%` }));
  const rootStyle = useAnimatedStyle(() => ({ opacity: 1 - exit.value, transform: [{ scale: 1 + exit.value * 0.1 }] }));

  const pivotX = NEEDLE_PIVOT.x * s;
  const pivotY = NEEDLE_PIVOT.y * s;
  const nBox = NEEDLE_LEN * 2 * s;

  return (
    <Animated.View style={[StyleSheet.absoluteFill, styles.root, rootStyle]}>
      <StatusBar style="light" />
      <LinearGradient colors={BG} locations={[0, 0.5, 1]} start={{ x: 0, y: 1 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
      <Animated.View pointerEvents="none" style={[styles.glow, { width: width * 1.1, height: width * 1.1, borderRadius: width * 0.55, top: height / 2 - width * 0.62, left: -width * 0.05 }, glowStyle]} />

      <Pressable style={styles.center} onPress={leave} accessibilityLabel="Skip intro">
        <View style={{ width: W, height: VB_H * s }}>
          {/* dial: tapered lime arc revealed by an animated stroke mask */}
          <Svg width={W} height={WORD_Y * s} viewBox={`0 0 ${VB_W} ${WORD_Y}`} style={StyleSheet.absoluteFill}>
            <Defs>
              <Mask id="dial-draw" maskUnits="userSpaceOnUse" x="0" y="0" width={VB_W} height={WORD_Y}>
                <AnimatedPath d={DIAL_PATH} stroke="#FFFFFF" strokeWidth={70} fill="none" strokeDasharray={`${DIAL_LEN} ${DIAL_LEN}`} animatedProps={drawProps} />
              </Mask>
            </Defs>
            <Path d={DIAL} fill={LIME} mask="url(#dial-draw)" />
          </Svg>

          {/* crown: button + stem */}
          <Animated.View style={[styles.abs, { left: 396 * s, top: 0 }, crownStyle]}>
            <View style={{ width: 116 * s, height: 36 * s, borderRadius: 9 * s, backgroundColor: LIME }} />
            <View style={{ width: 34 * s, height: 24 * s, marginLeft: 40 * s, marginTop: -2 * s, backgroundColor: LIME }} />
          </Animated.View>

          {/* side pusher */}
          <Animated.View style={[styles.abs, { left: 592 * s, top: 57 * s, width: 50 * s, height: 30 * s }, pusherStyle]}>
            <View style={{ flex: 1, borderRadius: 7 * s, backgroundColor: LIME }} />
          </Animated.View>

          {/* needle: swings around its base */}
          <Animated.View style={[styles.abs, { left: pivotX - nBox / 2, top: pivotY - nBox / 2, width: nBox, height: nBox }, needleStyle]}>
            <Svg width={nBox} height={nBox} viewBox={`${-NEEDLE_LEN} ${-NEEDLE_LEN} ${NEEDLE_LEN * 2} ${NEEDLE_LEN * 2}`}>
              <Polygon points={`-19,0 19,0 0,${-NEEDLE_LEN}`} fill={NEEDLE} />
            </Svg>
          </Animated.View>

          {/* wordmark: wipes in left → right, then a light sweep */}
          <Animated.View style={[styles.abs, styles.wordClip, { top: WORD_Y * s, height: WORD_H * s }, wordClip]}>
            <Image source={WORD} style={{ width: W, height: WORD_H * s }} resizeMode="stretch" />
          </Animated.View>
          <View style={[styles.abs, { top: WORD_Y * s, height: WORD_H * s, width: W, overflow: 'hidden' }]} pointerEvents="none">
            <Animated.View style={[styles.shine, { height: WORD_H * s }, shineStyle]}>
              <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.9)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
          </View>
        </View>

        {/* loading bar */}
        <View style={[styles.track, { width: W * 0.38, marginTop: 44 * s + 24 }]}>
          <Animated.View style={[styles.fill, barStyle]} />
        </View>
      </Pressable>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  root: { backgroundColor: BG[1], zIndex: 1000 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  abs: { position: 'absolute' },
  glow: { position: 'absolute', backgroundColor: 'rgba(255,190,60,0.35)' },
  wordClip: { left: 0, overflow: 'hidden' },
  shine: { position: 'absolute', top: 0, left: 0, width: 70 },
  track: { height: 4, borderRadius: 2, backgroundColor: 'rgba(255,255,255,0.22)', overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 2, backgroundColor: LIME },
});

