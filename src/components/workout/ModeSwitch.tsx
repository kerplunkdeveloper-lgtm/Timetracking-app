import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useEffect } from 'react';

import { type AppMode, useSettings } from '@/store/settings';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

import { switchAppMode } from '../ModeTransition';

const OPTIONS: { mode: AppMode; title: string; sub: string; icon: string }[] = [
  { mode: 'timers', title: 'Timers', sub: 'Intervals & clock', icon: 'timer' },
  { mode: 'workout', title: 'Workout', sub: 'Plans & AI form', icon: 'barbell' },
  { mode: 'walking', title: 'Walking', sub: 'Steps & GPS', icon: 'footsteps' },
];

/** Three-way switch between Timers, Home Workout, and Walking Tracker. */
export function ModeSwitch() {
  const { c, accent, dark } = useTheme();
  const mode = useSettings((s) => s.appMode);
  const width = useSharedValue(0);
  const idx = OPTIONS.findIndex((o) => o.mode === mode);
  const x = useSharedValue(Math.max(0, idx));

  useEffect(() => {
    x.value = withSpring(Math.max(0, idx), { damping: 18, stiffness: 190 });
  }, [idx, x]);

  const pill = useAnimatedStyle(() => {
    if (width.value <= 0) return { opacity: 0 };
    const w = (width.value - 8) / OPTIONS.length;
    return { opacity: 1, width: w, transform: [{ translateX: 4 + x.value * w }] };
  });

  return (
    <View onLayout={(e) => (width.value = e.nativeEvent.layout.width)} style={[styles.wrap, { backgroundColor: c.surfaceAlt, borderColor: c.border }]}>
      <Animated.View style={[styles.pill, pill]}>
        <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[StyleSheet.absoluteFill, { borderRadius: 18 }]} />
      </Animated.View>
      {OPTIONS.map((o) => {
        const active = o.mode === mode;
        const fg = active ? accent.on : c.text;
        return (
          <Pressable key={o.mode} onPress={() => switchAppMode(o.mode)} style={styles.option} accessibilityRole="tab" accessibilityState={{ selected: active }} accessibilityLabel={o.title}>
            <View style={[styles.icon, { backgroundColor: active ? 'rgba(255,255,255,0.22)' : alpha(accent.base, dark ? 0.16 : 0.12) }]}>
              <Ionicons name={o.icon as never} size={18} color={active ? accent.on : accent.base} />
            </View>
            <Text style={[styles.title, { color: fg }]} numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.85}>{o.title}</Text>
            <Text style={[styles.sub, { color: active ? alpha(accent.on === '#FFFFFF' ? '#FFFFFF' : '#0B0B10', 0.75) : c.textMuted }]} numberOfLines={1}>{o.sub}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flexDirection: 'row', borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, padding: 4, marginBottom: 22 },
  pill: { position: 'absolute', top: 4, bottom: 4, left: 0, borderRadius: 18 },
  option: { flex: 1, alignItems: 'center', paddingVertical: 14, gap: 4 },
  icon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 2 },
  title: { fontFamily: fonts.bold, fontSize: 16 },
  sub: { fontFamily: fonts.medium, fontSize: 11 },
});
