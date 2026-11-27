import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withDelay,
  withRepeat,
  withSequence,
  withTiming,
  ZoomIn,
} from 'react-native-reanimated';

import { readableOn } from '@/theme/palette';

import { PressableScale, type IconName } from './ui';

interface Props {
  icon: IconName;
  colors: [string, string];
  onPress: () => void;
  /** Running: emits ripple rings. Idle: gently breathes to invite a tap. */
  active: boolean;
  size?: number;
  accessibilityLabel: string;
}

function Ripple({ active, delay, color, size }: { active: boolean; delay: number; color: string; size: number }) {
  const t = useSharedValue(0);
  useEffect(() => {
    if (active) {
      t.value = 0;
      t.value = withDelay(delay, withRepeat(withTiming(1, { duration: 1800, easing: Easing.out(Easing.quad) }), -1));
    } else {
      cancelAnimation(t);
      t.value = withTiming(0, { duration: 200 });
    }
  }, [active, delay, t]);
  const style = useAnimatedStyle(() => ({
    opacity: active ? 0.55 * (1 - t.value) : 0,
    transform: [{ scale: 1 + t.value * 0.75 }],
  }), [active]);
  return <Animated.View pointerEvents="none" style={[styles.ripple, { width: size, height: size, borderRadius: size / 2, borderColor: color }, style]} />;
}

/** Hero play/pause button: gradient orb with ripples while running and a breathing idle glow. */
export function GlowButton({ icon, colors, onPress, active, size = 92, accessibilityLabel }: Props) {
  const breathe = useSharedValue(1);
  useEffect(() => {
    if (!active) {
      breathe.value = withRepeat(withSequence(withTiming(1.05, { duration: 1100 }), withTiming(1, { duration: 1100 })), -1);
    } else {
      cancelAnimation(breathe);
      breathe.value = withTiming(1, { duration: 200 });
    }
  }, [active, breathe]);
  const orb = useAnimatedStyle(() => ({ transform: [{ scale: breathe.value }] }));
  const fg = readableOn(colors[0]);

  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Ripple active={active} delay={0} color={colors[1]} size={size} />
      <Ripple active={active} delay={900} color={colors[0]} size={size} />
      <Animated.View style={orb}>
        <PressableScale onPress={onPress} scaleTo={0.9} accessibilityLabel={accessibilityLabel} style={[styles.shadow, { shadowColor: colors[1], borderRadius: size / 2 }]}>
          <LinearGradient colors={colors} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center' }}>
            <LinearGradient
              colors={['rgba(255,255,255,0.35)', 'rgba(255,255,255,0)']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 0.6 }}
              style={[StyleSheet.absoluteFill, { borderRadius: size / 2 }]}
            />
            <Animated.View key={icon} entering={ZoomIn.duration(200)}>
              <Ionicons name={icon} size={size * 0.38} color={fg} style={{ marginLeft: icon === 'play' ? size * 0.05 : 0 }} />
            </Animated.View>
          </LinearGradient>
        </PressableScale>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  ripple: { position: 'absolute', borderWidth: 2 },
  shadow: { shadowOpacity: 0.5, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 12 },
});
