import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture, useSimultaneousGestures, useTapGesture } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/services/haptics';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

interface Props {
  value: number;
  onChange: (v: number) => void;
  /** Fired when the finger lifts — good moment to play a preview. */
  onCommit?: (v: number) => void;
  disabled?: boolean;
}

const KNOB = 26;

/** Volume slider: drag or tap the track; tap the speaker icons for 0% / 100%. */
export function Slider({ value, onChange, onCommit, disabled }: Props) {
  const { c, accent } = useTheme();
  const width = useSharedValue(1);
  const v = useSharedValue(value);
  const active = useSharedValue(0);

  useEffect(() => {
    v.value = withSpring(value, { damping: 20, stiffness: 240 });
  }, [value, v]);

  const commit = (x: number) => {
    const rounded = Math.round(x * 100) / 100;
    onChange(rounded);
    onCommit?.(rounded);
  };

  const pan = usePanGesture({
    enabled: !disabled,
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
    enabled: !disabled,
    onActivate: (e) => {
      'worklet';
      scheduleOnRN(commit, Math.min(1, Math.max(0, e.x / width.value)));
    },
  });
  const gesture = useSimultaneousGestures(pan, tap);

  const fill = useAnimatedStyle(() => ({ width: `${v.value * 100}%` }));
  const knob = useAnimatedStyle(() => ({
    left: v.value * width.value - KNOB / 2,
    transform: [{ scale: 1 + active.value * 0.18 }],
  }));

  const tint = disabled ? c.textFaint : accent.base;
  const setTo = (x: number) => {
    haptic.select();
    commit(x);
  };

  return (
    <View style={[styles.row, { opacity: disabled ? 0.45 : 1 }]}>
      <Pressable hitSlop={10} disabled={disabled} onPress={() => setTo(0)} accessibilityLabel="Mute">
        <Ionicons name="volume-mute" size={22} color={value === 0 ? tint : c.textMuted} />
      </Pressable>
      <GestureDetector gesture={gesture}>
        <View style={styles.hit} onLayout={(e) => (width.value = e.nativeEvent.layout.width)}>
          <View style={[styles.track, { backgroundColor: alpha(c.text, 0.1) }]}>
            <Animated.View style={[styles.fill, { backgroundColor: tint }, fill]} />
          </View>
          <Animated.View style={[styles.knob, knob]} />
        </View>
      </GestureDetector>
      <Pressable hitSlop={10} disabled={disabled} onPress={() => setTo(1)} accessibilityLabel="Full volume">
        <Ionicons name="volume-high" size={22} color={value > 0 ? tint : c.textMuted} />
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingVertical: 10 },
  hit: { flex: 1, height: 36, justifyContent: 'center' },
  track: { height: 6, borderRadius: 3, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 3 },
  knob: {
    position: 'absolute',
    width: KNOB,
    height: KNOB,
    borderRadius: KNOB / 2,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 3,
  },
});
