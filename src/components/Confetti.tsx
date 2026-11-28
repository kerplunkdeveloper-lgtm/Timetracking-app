import { memo, useEffect, useMemo } from 'react';
import { StyleSheet, useWindowDimensions, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from 'react-native-reanimated';

interface Piece {
  x: number;
  drift: number;
  size: number;
  color: string;
  delay: number;
  spin: number;
  duration: number;
  round: boolean;
}

const hash = (n: number) => {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
};

/** Lightweight celebratory burst — pure Reanimated, no extra dependency. */
export function Confetti({ colors, count = 46 }: { colors: string[]; count?: number }) {
  const { width, height } = useWindowDimensions();
  const pieces = useMemo<Piece[]>(
    () =>
      Array.from({ length: count }, (_, i) => ({
        x: hash(i * 7 + 1) * width,
        drift: (hash(i * 7 + 2) - 0.5) * 160,
        size: 6 + hash(i * 7 + 3) * 8,
        color: colors[i % colors.length],
        delay: hash(i * 7 + 4) * 450,
        spin: (hash(i * 7 + 5) - 0.5) * 1080,
        duration: 1800 + hash(i * 7 + 6) * 1400,
        round: hash(i * 7 + 7) > 0.6,
      })),
    [count, width, colors],
  );
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {pieces.map((p, i) => (
        <Bit key={i} p={p} fall={height + 60} />
      ))}
    </View>
  );
}

const Bit = memo(function Bit({ p, fall }: { p: Piece; fall: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    t.value = withDelay(p.delay, withTiming(1, { duration: p.duration, easing: Easing.out(Easing.quad) }));
  }, [p, t]);
  const style = useAnimatedStyle(() => ({
    opacity: t.value < 0.85 ? 1 : (1 - t.value) / 0.15,
    transform: [
      { translateY: -40 + t.value * fall },
      { translateX: p.drift * t.value },
      { rotate: `${p.spin * t.value}deg` },
      { rotateX: `${t.value * 720}deg` },
    ],
  }));
  return (
    <Animated.View
      style={[
        { position: 'absolute', left: p.x, top: 0, width: p.size, height: p.round ? p.size : p.size * 0.45, borderRadius: p.round ? p.size / 2 : 2, backgroundColor: p.color },
        style,
      ]}
    />
  );
});
