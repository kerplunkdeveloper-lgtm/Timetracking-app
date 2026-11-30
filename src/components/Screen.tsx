import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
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
export function Screen({ title, eyebrow, right, children, bottomInset = 120, refreshControl }: Props) {
  const { c, dark, accent } = useTheme();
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
      <LinearGradient
        pointerEvents="none"
        colors={[alpha(accent.base, dark ? 0.11 : 0.06), 'transparent']}
        start={{ x: 0.2, y: 0 }}
        end={{ x: 0.5, y: 1 }}
        style={[styles.ambientGlow, { height: headerH + 150 }]}
      />
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        refreshControl={refreshControl}
        contentContainerStyle={{
          paddingTop: headerH + 4,
          paddingBottom: insets.bottom + bottomInset,
          paddingHorizontal: 18,
          width: '100%',
          maxWidth: 680,
          alignSelf: 'center',
        }}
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
          <Animated.Text numberOfLines={1} ellipsizeMode="tail" style={[styles.smallTitle, { color: c.text }, smallTitle]}>
            {title}
          </Animated.Text>
          <View style={styles.right}>{right}</View>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ambientGlow: { position: 'absolute', top: 0, left: 0, right: 0 },
  header: { position: 'absolute', top: 0, left: 0, right: 0 },
  hairline: { position: 'absolute', left: 0, right: 0, bottom: 0, height: StyleSheet.hairlineWidth },
  headerRow: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, maxWidth: 680, width: '100%', alignSelf: 'center' },
  smallTitle: { fontFamily: fonts.semibold, fontSize: 17, maxWidth: '56%' },
  right: { position: 'absolute', right: 18, flexDirection: 'row', gap: 10, alignItems: 'center' },
  bigTitle: { marginBottom: 18, transformOrigin: 'left' },
});
