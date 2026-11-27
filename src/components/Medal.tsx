import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withRepeat, withTiming } from 'react-native-reanimated';

import { TIER_COLORS, type Tier } from '@/lib/achievements';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

interface Props {
  icon: string;
  tier: Tier;
  unlocked: boolean;
  size?: number;
  /** Animated light sweep across unlocked medals. */
  shine?: boolean;
}

/** Tiered medal: metallic gradient rim + inner disc, with an optional shine sweep. */
export function Medal({ icon, tier, unlocked, size = 64, shine = true }: Props) {
  const { c, dark } = useTheme();
  const [a, b] = TIER_COLORS[tier];
  const sweep = useSharedValue(-1);

  useEffect(() => {
    if (unlocked && shine) {
      sweep.value = withDelay(
        Math.random() * 1500,
        withRepeat(withTiming(1.6, { duration: 2600, easing: Easing.inOut(Easing.quad) }), -1),
      );
    }
  }, [unlocked, shine, sweep]);

  const sweepStyle = useAnimatedStyle(() => ({ transform: [{ translateX: sweep.value * size }, { rotate: '20deg' }] }));

  if (!unlocked) {
    return (
      <View style={[styles.ring, { width: size, height: size, borderRadius: size / 2, backgroundColor: alpha(c.text, dark ? 0.08 : 0.06) }]}>
        <View style={[styles.inner, { width: size * 0.74, height: size * 0.74, borderRadius: size, backgroundColor: c.surfaceAlt }]}>
          <Ionicons name="lock-closed" size={size * 0.3} color={c.textFaint} />
        </View>
      </View>
    );
  }

  return (
    <View style={{ width: size, height: size, shadowColor: b, shadowOpacity: 0.45, shadowRadius: 10, shadowOffset: { width: 0, height: 4 }, elevation: 6, borderRadius: size / 2 }}>
      <LinearGradient colors={[a, b]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={[styles.ring, { width: size, height: size, borderRadius: size / 2 }]}>
        <LinearGradient colors={[b, a]} start={{ x: 0.1, y: 0 }} end={{ x: 0.9, y: 1 }} style={[styles.inner, { width: size * 0.76, height: size * 0.76, borderRadius: size }]}>
          <Ionicons name={icon as never} size={size * 0.38} color={tier === 'silver' ? '#3C4658' : '#FFFFFF'} />
        </LinearGradient>
        {shine && (
          <Animated.View pointerEvents="none" style={[StyleSheet.absoluteFill, { overflow: 'hidden', borderRadius: size / 2 }]}>
            <Animated.View style={[styles.shine, { height: size * 1.6, top: -size * 0.3, left: -size * 0.5 }, sweepStyle]}>
              <LinearGradient colors={['rgba(255,255,255,0)', 'rgba(255,255,255,0.55)', 'rgba(255,255,255,0)']} start={{ x: 0, y: 0.5 }} end={{ x: 1, y: 0.5 }} style={StyleSheet.absoluteFill} />
            </Animated.View>
          </Animated.View>
        )}
      </LinearGradient>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: { alignItems: 'center', justifyContent: 'center' },
  inner: { alignItems: 'center', justifyContent: 'center' },
  shine: { position: 'absolute', width: 18 },
});
