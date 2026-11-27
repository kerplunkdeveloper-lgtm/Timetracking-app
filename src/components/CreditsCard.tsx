import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';

import { haptic } from '@/services/haptics';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

import { toast } from './Toast';
import { PressableScale } from './ui';

const URL = 'https://www.kerplunkmedia.com/';
const BORDER = 1.6;
const RADIUS = 24;

/** "Timera 2026 · Developed by Kerplunk Media" with a light streak spinning around its border. */
export function CreditsCard() {
  const { c, accent, dark } = useTheme();
  const [size, setSize] = useState({ w: 0, h: 0 });
  const spin = useSharedValue(0);

  useEffect(() => {
    spin.value = withRepeat(withTiming(360, { duration: 3200, easing: Easing.linear }), -1, false);
  }, [spin]);

  // A square larger than the card's diagonal, rotating behind a 1.6px window = spinning border.
  const diag = Math.ceil(Math.hypot(size.w, size.h)) + 4;
  const spinStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));

  const open = async () => {
    haptic.light();
    try {
      await Linking.openURL(URL);
    } catch {
      toast({ message: 'Could not open kerplunkmedia.com', icon: 'alert-circle' });
    }
  };

  return (
    <PressableScale onPress={open} scaleTo={0.97} accessibilityRole="link" accessibilityLabel="Developed by Kerplunk Media. Opens kerplunkmedia.com" style={styles.outer}>
      <View style={styles.frame} onLayout={(e) => setSize({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}>
        {/* spinning border */}
        {size.w > 0 && (
          <Animated.View
            pointerEvents="none"
            style={[styles.spinner, { width: diag, height: diag, left: (size.w - diag) / 2, top: (size.h - diag) / 2 }, spinStyle]}
          >
            <LinearGradient
              colors={['transparent', 'transparent', accent.gradient[0], '#FFFFFF', accent.gradient[1], 'transparent', 'transparent']}
              locations={[0, 0.3, 0.44, 0.5, 0.56, 0.7, 1]}
              start={{ x: 0, y: 0.5 }}
              end={{ x: 1, y: 0.5 }}
              style={StyleSheet.absoluteFill}
            />
          </Animated.View>
        )}
        {/* static faint rim so the card is outlined between sweeps */}
        <View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rim, { borderColor: alpha(accent.base, 0.25) }]} />

        {/* card body */}
        <View style={[styles.inner, { backgroundColor: dark ? '#0F0F15' : c.surface }]}>
          <LinearGradient colors={[alpha(accent.gradient[0], 0.12), 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <Text style={[styles.brand, { color: c.text }]}>
            TIMERA <Text style={{ color: accent.base }}>2026</Text>
          </Text>
          <Text style={[styles.powered, { color: c.textFaint }]}>POWERED BY</Text>
          <View style={styles.devRow}>
            <Text style={[styles.dev, { color: c.textMuted }]}>Developed by </Text>
            <Text style={[styles.devName, { color: accent.base }]}>Kerplunk Media</Text>
            <Ionicons name="open-outline" size={15} color={accent.base} style={{ marginLeft: 6 }} />
          </View>
          <Text style={[styles.version, { color: c.textFaint }]}>Version {Constants.expoConfig?.version ?? '1.0.0'}</Text>
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  outer: { marginTop: 8 },
  frame: { borderRadius: RADIUS, overflow: 'hidden', padding: BORDER },
  spinner: { position: 'absolute' },
  rim: { borderRadius: RADIUS, borderWidth: BORDER },
  inner: { borderRadius: RADIUS - BORDER, alignItems: 'center', paddingVertical: 20, paddingHorizontal: 16, overflow: 'hidden' },
  brand: { fontFamily: fonts.brand, fontSize: 26, letterSpacing: 2, lineHeight: 34 },
  powered: { fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 3, marginTop: 8 },
  devRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  dev: { fontFamily: fonts.regular, fontSize: 15, letterSpacing: 0.3 },
  devName: { fontFamily: fonts.semibold, fontSize: 15, letterSpacing: 0.3, textDecorationLine: 'underline' },
  version: { fontFamily: fonts.regular, fontSize: 11, letterSpacing: 0.4, marginTop: 10 },
});
