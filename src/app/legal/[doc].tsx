import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { Linking, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { Button, IconButton, PressableScale, T } from '@/components/ui';
import { COMPANY, LEGAL, type LegalDocId, WEBSITE } from '@/content/legal';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: LegalDocId }>();
  const d = LEGAL[doc === 'terms' ? 'terms' : 'privacy'];
  const other = LEGAL[d.id === 'privacy' ? 'terms' : 'privacy'];
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();

  // Reading progress bar under the header.
  const progress = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    const max = Math.max(1, e.contentSize.height - e.layoutMeasurement.height);
    progress.value = Math.min(1, Math.max(0, e.contentOffset.y / max));
  });
  const barStyle = useAnimatedStyle(() => ({ width: `${progress.value * 100}%` }));

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8, borderBottomColor: c.border }]}>
        <IconButton name="chevron-back" onPress={() => goBack()} size={40} accessibilityLabel="Back" />
        <T variant="heading">{d.title}</T>
        <View style={{ width: 40 }} />
        <View style={[styles.track, { backgroundColor: alpha(c.text, 0.06) }]}>
          <Animated.View style={[styles.bar, { backgroundColor: accent.base }, barStyle]} />
        </View>
      </View>

      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {/* Hero */}
        <Animated.View entering={FadeInDown.springify()} style={[styles.hero, { borderColor: c.border, backgroundColor: c.surface }]}>
          <LinearGradient colors={[alpha(accent.gradient[0], 0.16), 'transparent']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.heroIcon}>
            <Ionicons name={d.icon as never} size={26} color={accent.on} />
          </LinearGradient>
          <Text style={[styles.heroTitle, { color: c.text }]}>{d.title}</Text>
          <View style={[styles.updated, { backgroundColor: alpha(c.text, 0.06) }]}>
            <Ionicons name="calendar-outline" size={12} color={c.textMuted} />
            <T variant="caption" muted>Last updated {d.updated}</T>
          </View>
          <T variant="body" muted style={{ marginTop: 12, lineHeight: 23 }}>{d.intro}</T>
        </Animated.View>

        {/* Sections */}
        {d.sections.map((sec, i) => (
          <Animated.View key={sec.title} entering={FadeInDown.delay(80 + Math.min(i, 6) * 50).springify()} style={styles.section}>
            <View style={styles.secHead}>
              <View style={[styles.num, { backgroundColor: alpha(accent.base, 0.15) }]}>
                <Text style={[styles.numText, { color: accent.base }]}>{i + 1}</Text>
              </View>
              <Text style={[styles.secTitle, { color: c.text }]}>{sec.title}</Text>
            </View>
            {sec.body ? <T variant="body" muted style={styles.body}>{sec.body}</T> : null}
            {sec.bullets?.map((b) => (
              <View key={b} style={styles.bulletRow}>
                <View style={[styles.dot, { backgroundColor: accent.base }]} />
                <T variant="body" muted style={{ flex: 1, lineHeight: 22 }}>{b}</T>
              </View>
            ))}
          </Animated.View>
        ))}

        {/* Footer */}
        <View style={[styles.footer, { borderColor: c.border, backgroundColor: c.surface }]}>
          <T variant="bodyStrong">Questions?</T>
          <T variant="caption" muted style={{ textAlign: 'center' }}>Timera is developed by {COMPANY}.</T>
          <Button title="Visit kerplunkmedia.com" icon="open-outline" size="md" onPress={() => Linking.openURL(WEBSITE).catch(() => {})} style={{ alignSelf: 'stretch', marginTop: 10 }} />
        </View>

        <PressableScale onPress={() => router.replace({ pathname: '/legal/[doc]', params: { doc: other.id } })} style={[styles.crossLink, { borderColor: c.border }]}>
          <Ionicons name={other.icon as never} size={18} color={accent.base} />
          <T variant="bodyStrong" style={{ flex: 1 }}>Read our {other.title}</T>
          <Ionicons name="arrow-forward" size={18} color={c.textMuted} />
        </PressableScale>
      </Animated.ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  track: { position: 'absolute', left: 0, right: 0, bottom: -1, height: 2 },
  bar: { height: '100%' },
  hero: { borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, padding: 20, overflow: 'hidden', marginBottom: 10 },
  heroIcon: { width: 52, height: 52, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontFamily: fonts.bold, fontSize: 28, lineHeight: 38, marginTop: 14 },
  updated: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', paddingHorizontal: 10, paddingVertical: 4, borderRadius: 10, marginTop: 6 },
  section: { marginTop: 18 },
  secHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 6 },
  num: { width: 26, height: 26, borderRadius: 9, alignItems: 'center', justifyContent: 'center' },
  numText: { fontFamily: fonts.bold, fontSize: 13 },
  secTitle: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: 0.3, flex: 1 },
  body: { lineHeight: 23, marginLeft: 36 },
  bulletRow: { flexDirection: 'row', gap: 10, marginLeft: 36, marginTop: 6 },
  dot: { width: 6, height: 6, borderRadius: 3, marginTop: 9 },
  footer: { alignItems: 'center', gap: 4, padding: 18, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, marginTop: 28 },
  crossLink: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, marginTop: 12 },
});
