import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { useTheme } from '@/theme/ThemeProvider';

import type { IconName } from './ui';

/** Thick iOS-style slider (0..1) that you can drag or tap anywhere. */
export function Slider({ value, onChange, iconLeft, iconRight }: { value: number; onChange: (v: number) => void; iconLeft?: IconName; iconRight?: IconName }) {
  const { c, accent } = useTheme();
  const width = useSharedValue(1);
  const v = useSharedValue(value);
  const active = useSharedValue(0);

  useEffect(() => {
    v.value = value;
  }, [value, v]);

  const commit = (x: number) => onChange(Math.round(x * 100) / 100);

  const pan = usePanGesture({
    minDistance: 1,
    onBegin: (e) => {
      'worklet';
      active.value = withSpring(1);
      v.value = Math.min(1, Math.max(0, e.x / width.value));
    },
    onUpdate: (e) => {
      'worklet';
      v.value = Math.min(1, Math.max(0, e.x / width.value));
    },
    onFinalize: () => {
      'worklet';
      active.value = withSpring(0);
      scheduleOnRN(commit, v.value);
    },
  });
  const tap = useTapGesture({
    onActivate: (e) => {
      'worklet';
      v.value = withSpring(Math.min(1, Math.max(0, e.x / width.value)), { damping: 20 });
      scheduleOnRN(commit, Math.min(1, Math.max(0, e.x / width.value)));
    },
  });
  const gesture = useSimultaneousGestures(pan, tap);

  const fill = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  const track = useAnimatedStyle(() => ({ transform: [{ scaleY: 1 + active.value * 0.15 }] }));

  return (
    <View style={styles.row}>
      {iconLeft && <Ionicons name={iconLeft} size={18} color={c.textMuted} />}
      <GestureDetector gesture={gesture}>
        <Animated.View onLayout={(e) => (width.value = e.nativeEvent.layout.width)} style={[styles.track, { backgroundColor: c.surfaceAlt }, track]}>
          <Animated.View style={[styles.fill, { backgroundColor: accent.base }, fill]} />
        </Animated.View>
      </GestureDetector>
      {iconRight && <Ionicons name={iconRight} size={18} color={c.textMuted} />}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12 },
  track: { flex: 1, height: 30, borderRadius: 12, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 12 },
});
