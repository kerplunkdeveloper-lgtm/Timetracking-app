import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { playTabBubble } from '@/services/audio';
import { haptic } from '@/services/haptics';
import { type AppMode, useSettings } from '@/store/settings';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

import { useGlassTarget } from './GlassTarget';

import type { IconName } from './ui';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['timer-outline', 'timer'],
  quick: ['stopwatch-outline', 'stopwatch'],
  history: ['stats-chart-outline', 'stats-chart'],
  settings: ['options-outline', 'options'],
  workout: ['barbell-outline', 'barbell'],
  discover: ['compass-outline', 'compass'],
  report: ['pulse-outline', 'pulse'],
  analysis: ['scan-outline', 'scan'],
  walking: ['footsteps-outline', 'footsteps'],
};

/** Which tabs each app mode shows, in order. Settings is shared ("Me" in workout mode). */
export const MODE_TABS: Record<AppMode, string[]> = {
  timers: ['index', 'quick', 'history', 'settings'],
  workout: ['workout', 'discover', 'analysis', 'report', 'settings'],
  walking: ['walking', 'history', 'settings'],
};

/** Floating frosted-glass tab bar with a spring-animated selection pill. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { c, dark, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const target = useGlassTarget();
  const mode = useSettings((s) => s.appMode);
  const width = useSharedValue(0);

  // Only the current mode's tabs are shown; the pill tracks the position among them.
  const visible = MODE_TABS[mode].map((name) => state.routes.find((r) => r.name === name)).filter((r): r is (typeof state.routes)[number] => !!r);
  const focusedKey = state.routes[state.index]?.key;
  const visibleIndex = Math.max(0, visible.findIndex((r) => r.key === focusedKey));
  const index = useSharedValue(visibleIndex);

  useEffect(() => {
    index.value = withSpring(visibleIndex, { damping: 18, stiffness: 200, mass: 0.8 });
  }, [visibleIndex, index]);

  const n = visible.length;
  const pill = useAnimatedStyle(() => {
    if (width.value <= 0) return { opacity: 0 };
    const w = (width.value - 12) / n;
    return { opacity: 1, width: w, transform: [{ translateX: 6 + index.value * w }] };
  });

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View
        onLayout={(e) => (width.value = e.nativeEvent.layout.width)}
        style={[styles.bar, { shadowColor: dark ? '#000' : '#1A1A2E', shadowOpacity: dark ? 0.45 : 0.16 }]}
      >
        {/* Glass: real blur of the content behind + tint + sheen + bright edge */}
        <View style={[StyleSheet.absoluteFill, styles.round]} pointerEvents="none">
          <BlurView
            intensity={Platform.OS === 'ios' ? 55 : 90}
            tint={Platform.OS === 'ios' ? (dark ? 'systemUltraThinMaterialDark' : 'systemUltraThinMaterialLight') : dark ? 'dark' : 'light'}
            // Until the active tab registers its blur target, fall back to the tinted glass layer.
            blurMethod={target ? 'dimezisBlurViewSdk31Plus' : 'none'}
            blurTarget={target ?? undefined}
            blurReductionFactor={3}
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, { backgroundColor: dark ? 'rgba(18,18,26,0.42)' : 'rgba(255,255,255,0.45)' }]} />
          <LinearGradient
            colors={[dark ? 'rgba(255,255,255,0.10)' : 'rgba(255,255,255,0.75)', 'rgba(255,255,255,0)']}
            start={{ x: 0, y: 0 }}
            end={{ x: 0, y: 0.6 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={[StyleSheet.absoluteFill, styles.round, styles.edge, { borderColor: dark ? 'rgba(255,255,255,0.14)' : 'rgba(255,255,255,0.9)' }]} />
          <View style={[StyleSheet.absoluteFill, styles.round, styles.edgeOuter, { borderColor: dark ? 'rgba(0,0,0,0.35)' : 'rgba(14,14,20,0.08)' }]} />
        </View>
        <Animated.View style={[styles.pill, { backgroundColor: alpha(accent.base, dark ? 0.2 : 0.14), borderColor: alpha(accent.base, dark ? 0.35 : 0.25) }, pill]}>
          <LinearGradient colors={['rgba(255,255,255,0.18)', 'rgba(255,255,255,0)']} style={[StyleSheet.absoluteFill, { borderRadius: 20 }]} />
        </Animated.View>
        {visible.map((route, i) => {
          const focused = route.key === focusedKey;
          const { options } = descriptors[route.key];
          const label = route.name === 'settings' && mode === 'workout' ? 'Me' : (options.title ?? route.name);
          const [off, on] = ICONS[route.name] ?? ['ellipse-outline', 'ellipse'];
          return (
            <Pressable
              key={route.key}
              accessibilityRole="tab"
              accessibilityState={{ selected: focused }}
              accessibilityLabel={label}
              style={styles.item}
              onPress={() => {
                const event = emitter.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
                if (!focused && !event.defaultPrevented) {
                  haptic.select();
                  playTabBubble(i);
                  navigateToTab(route.key);
                }
              }}
            >
              <TabIcon name={route.name === 'settings' && mode === 'workout' ? (focused ? 'person' : 'person-outline') : focused ? on : off} focused={focused} color={focused ? accent.base : c.textMuted} />
              <Text
                numberOfLines={1}
                adjustsFontSizeToFit
                minimumFontScale={0.82}
                style={[styles.label, { color: focused ? accent.base : c.textMuted, fontFamily: focused ? fonts.semibold : fonts.medium }]}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function TabIcon({ name, focused, color }: { name: IconName; focused: boolean; color: string }) {
  const s = useSharedValue(1);
  useEffect(() => {
    if (focused) {
      s.value = 0.75;
      s.value = withSpring(1, { damping: 8, stiffness: 300 });
    }
  }, [focused, s]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <Animated.View style={style}>
      <Ionicons name={name} size={22} color={color} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 16 },
  bar: {
    flexDirection: 'row',
    height: 66,
    width: '100%',
    maxWidth: 520,
    alignSelf: 'center',
    borderRadius: 26,
    alignItems: 'center',
    shadowRadius: 28,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  round: { borderRadius: 26, overflow: 'hidden' },
  pill: { position: 'absolute', left: 0, top: 7, bottom: 7, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  edge: { borderWidth: 1 },
  edgeOuter: { borderWidth: StyleSheet.hairlineWidth },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%', paddingHorizontal: 2 },
  label: { fontSize: 11 },
});
