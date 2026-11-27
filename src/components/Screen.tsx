import { BlurView } from 'expo-blur';
import type { ReactNode } from 'react';
import { Platform, type RefreshControlProps, StyleSheet, View } from 'react-native';
import Animated, { interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

import { T } from './ui';

interface Props {
  title: string;
  eyebrow?: string;
  right?: ReactNode;
  children: ReactNode;
  bottomInset?: number;
  refreshControl?: React.ReactElement<RefreshControlProps>;
}

/** Tab screen with a large title that collapses into a frosted compact header. */
export function Screen({ title, eyebrow, right, children, bottomInset = 120 }: Props) {
  const { c, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });

  const headerBg = useAnimatedStyle(() => ({ opacity: interpolate(y.value, [10, 60], [0, 1], 'clamp') }));
  const smallTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [40, 70], [0, 1], 'clamp'),
    transform: [{ translateY: interpolate(y.value, [40, 70], [6, 0], 'clamp') }],
  }));
  const bigTitle = useAnimatedStyle(() => ({
    opacity: interpolate(y.value, [0, 50], [1, 0], 'clamp'),
    transform: [
      { scale: interpolate(y.value, [-120, 0], [1.12, 1], 'clamp') },
      { translateX: interpolate(y.value, [-120, 0], [12, 0], 'clamp') },
    ],
  }));

  const headerH = insets.top + 52;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingTop: headerH + 4, paddingBottom: insets.bottom + bottomInset, paddingHorizontal: 18 }}
      >
        <Animated.View style={[styles.bigTitle, bigTitle]}>
          {eyebrow ? <T variant="overline" muted style={{ marginBottom: 4 }}>{eyebrow}</T> : null}
          <T variant="display">{title}</T>
        </Animated.View>
        {children}
      </Animated.ScrollView>

      <View pointerEvents="box-none" style={[styles.header, { height: headerH, paddingTop: insets.top }]}>
        <Animated.View style={[StyleSheet.absoluteFill, headerBg]}>
          {Platform.OS === 'ios' ? (
            <BlurView intensity={60} tint={dark ? 'dark' : 'light'} style={StyleSheet.absoluteFill} />
          ) : (
            <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha(c.bg, 0.96) }]} />
          )}
          <View style={[styles.hairline, { backgroundColor: c.border }]} />
        </Animated.View>
        <View style={styles.headerRow}>
          <Animated.Text style={[styles.smallTitle, { color: c.text }, smallTitle]}>{title}</Animated.Text>
          <View style={styles.right}>{right}</View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  hairline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  headerRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18 },
  smallTitle: { fontFamily: fonts.semibold, fontSize: 17 },
  right: { position: 'absolute', right: 18, flexDirection: 'row', gap: 10, alignItems: 'center' },
  bigTitle: { marginBottom: 18, transformOrigin: 'left' },
});
