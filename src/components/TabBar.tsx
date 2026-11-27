import { Ionicons } from '@expo/vector-icons';
import type { BottomTabBarProps } from 'expo-router/js-tabs';
import { BlurView } from 'expo-blur';
import { useEffect } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { haptic } from '@/services/haptics';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

import type { IconName } from './ui';

const ICONS: Record<string, [IconName, IconName]> = {
  index: ['timer-outline', 'timer'],
  quick: ['stopwatch-outline', 'stopwatch'],
  history: ['stats-chart-outline', 'stats-chart'],
  settings: ['options-outline', 'options'],
};

/** Floating frosted tab bar with a spring-animated selection pill. */
export function TabBar({ state, descriptors, emitter, navigateToTab }: BottomTabBarProps) {
  const { c, dark, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const width = useSharedValue(0);
  const index = useSharedValue(state.index);

  useEffect(() => {
    index.value = withSpring(state.index, { damping: 18, stiffness: 200, mass: 0.8 });
  }, [state.index, index]);

  const n = state.routes.length;
  const pill = useAnimatedStyle(() => {
    const w = (width.value - 12) / n;
    return { width: w, transform: [{ translateX: 6 + index.value * w }] };
  });

  return (
    <View pointerEvents="box-none" style={[styles.wrap, { paddingBottom: Math.max(insets.bottom, 12) }]}>
      <View
        onLayout={(e) => (width.value = e.nativeEvent.layout.width)}
        style={[styles.bar, { borderColor: c.border, shadowColor: dark ? '#000' : '#1A1A2E' }]}
      >
        {Platform.OS === 'ios' ? (
          <BlurView intensity={70} tint={dark ? 'systemChromeMaterialDark' : 'systemChromeMaterialLight'} style={[StyleSheet.absoluteFill, styles.round]} />
        ) : (
          <View style={[StyleSheet.absoluteFill, styles.round, { backgroundColor: alpha(c.bgElevated, 0.98) }]} />
        )}
        <Animated.View style={[styles.pill, { backgroundColor: alpha(accent.base, dark ? 0.18 : 0.14) }, pill]} />
        {state.routes.map((route, i) => {
          const focused = state.index === i;
          const { options } = descriptors[route.key];
          const label = options.title ?? route.name;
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
                  navigateToTab(route.key);
                }
              }}
            >
              <TabIcon name={focused ? on : off} focused={focused} color={focused ? accent.base : c.textMuted} />
              <Text style={[styles.label, { color: focused ? accent.base : c.textMuted, fontFamily: focused ? fonts.semibold : fonts.medium }]}>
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
    borderRadius: 26,
    borderWidth: StyleSheet.hairlineWidth,
    alignItems: 'center',
    shadowOpacity: 0.18,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
    elevation: 12,
  },
  round: { borderRadius: 26, overflow: 'hidden' },
  pill: { position: 'absolute', left: 0, top: 7, bottom: 7, borderRadius: 20 },
  item: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 3, height: '100%' },
  label: { fontSize: 11 },
});
