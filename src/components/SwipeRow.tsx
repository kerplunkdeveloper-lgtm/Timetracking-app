import { Ionicons } from '@expo/vector-icons';
import type { ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { GestureDetector, usePanGesture } from 'react-native-gesture-handler';
import Animated, { interpolate, useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/services/haptics';

import type { IconName } from './ui';

export interface SwipeAction {
  icon: IconName;
  color: string;
  label: string;
  onPress: () => void;
  /** Swiping all the way past the threshold triggers this action directly. */
  destructive?: boolean;
}

interface Props {
  children: ReactNode;
  actions: SwipeAction[];
  radius?: number;
}

const ACTION_W = 72;
const FULL_SWIPE = 220;

/** Swipe left to reveal actions; a long swipe fires the destructive action. */
export function SwipeRow({ children, actions, radius = 24 }: Props) {
  const x = useSharedValue(0);
  const start = useSharedValue(0);
  const armed = useSharedValue(false);
  const open = -ACTION_W * actions.length;
  const destructive = actions.find((a) => a.destructive);

  const fire = (a: SwipeAction) => {
    haptic.medium();
    a.onPress();
  };

  const pan = usePanGesture({
    activeOffsetX: [-14, 14],
    failOffsetY: [-12, 12],
    onBegin: () => {
      'worklet';
      start.value = x.value;
    },
    onUpdate: (e) => {
      'worklet';
      const next = Math.min(0, start.value + e.translationX);
      x.value = next < open ? open + (next - open) * 0.6 : next;
      const isArmed = !!destructive && x.value < -FULL_SWIPE;
      if (isArmed !== armed.value) {
        armed.value = isArmed;
        scheduleOnRN(haptic.rigid);
      }
    },
    onDeactivate: (e) => {
      'worklet';
      if (armed.value && destructive) {
        x.value = withTiming(-600, { duration: 200 });
        armed.value = false;
        scheduleOnRN(fire, destructive);
        return;
      }
      const shouldOpen = x.value < open / 2 || e.velocityX < -600;
      x.value = withSpring(shouldOpen && e.velocityX < 400 ? open : 0, { damping: 20, stiffness: 220 });
    },
  });

  const rowStyle = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));
  const actionsStyle = useAnimatedStyle(() => ({
    opacity: interpolate(x.value, [0, open * 0.4], [0, 1], 'clamp'),
  }));

  const close = () => {
    x.value = withSpring(0, { damping: 20, stiffness: 220 });
  };

  return (
    <View>
      <Animated.View style={[StyleSheet.absoluteFill, styles.actions, actionsStyle]}>
        {actions.map((a) => (
          <Pressable
            key={a.label}
            accessibilityLabel={a.label}
            onPress={() => {
              close();
              fire(a);
            }}
            style={[styles.action, { backgroundColor: a.color, borderRadius: radius - 6 }]}
          >
            <Ionicons name={a.icon} size={22} color="#fff" />
          </Pressable>
        ))}
      </Animated.View>
      <GestureDetector gesture={pan}>
        <Animated.View style={rowStyle}>{children}</Animated.View>
      </GestureDetector>
    </View>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', justifyContent: 'flex-end', alignItems: 'stretch', gap: 8, paddingVertical: 4 },
  action: { width: ACTION_W - 8, alignItems: 'center', justifyContent: 'center' },
});
