import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition, useAnimatedStyle, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { Chip, IconButton, PressableScale, T } from '@/components/ui';
import { FAQ_TOPICS, FAQS, type Faq } from '@/content/faq';
import { haptic } from '@/services/haptics';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

export default function FaqScreen() {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const [q, setQ] = useState('');
  const [topic, setTopic] = useState<Faq['topic'] | 'all'>('all');
  const [open, setOpen] = useState<string | null>(FAQS[0].q);

  const list = useMemo(() => {
    const n = q.trim().toLowerCase();
    return FAQS.filter((f) => (topic === 'all' || f.topic === topic) && (!n || f.q.toLowerCase().includes(n) || f.a.toLowerCase().includes(n)));
  }, [q, topic]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton name="chevron-back" onPress={() => goBack()} size={40} accessibilityLabel="Back" />
        <T variant="heading">Help & FAQ</T>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.springify()} style={[styles.hero, { borderColor: c.border }]}>
          <LinearGradient colors={[alpha(accent.gradient[0], 0.25), alpha(accent.gradient[1], 0.06)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <LinearGradient colors={accent.gradient} style={styles.heroIcon}>
            <Ionicons name="chatbubbles" size={26} color={accent.on} />
          </LinearGradient>
          <Text style={[styles.heroTitle, { color: c.text }]}>How can we help?</Text>
          <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Ionicons name="search" size={18} color={c.textMuted} />
            <TextInput value={q} onChangeText={setQ} placeholder="Search questions" placeholderTextColor={c.textFaint} style={[styles.input, { color: c.text }]} />
          </View>
        </Animated.View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 18 }} style={styles.bleed}>
          <Chip label="All" active={topic === 'all'} onPress={() => setTopic('all')} />
          {FAQ_TOPICS.map((t) => (
            <Chip key={t.id} label={t.id} icon={t.icon as never} active={topic === t.id} onPress={() => setTopic(t.id)} />
          ))}
        </ScrollView>

        {list.length === 0 && (
          <Animated.View entering={FadeIn} style={[styles.empty, { borderColor: c.border }]}>
            <Ionicons name="help-buoy-outline" size={30} color={c.textFaint} />
            <T variant="bodyStrong" style={{ marginTop: 8 }}>No answers found</T>
          </Animated.View>
        )}

        {list.map((f, i) => (
          <Animated.View key={f.q} entering={FadeInDown.delay(Math.min(i, 8) * 35).springify()} layout={LinearTransition.springify().damping(18)}>
            <Item faq={f} open={open === f.q} onToggle={() => { haptic.select(); setOpen((o) => (o === f.q ? null : f.q)); }} />
          </Animated.View>
        ))}
      </ScrollView>
    </View>
  );
}

function Item({ faq, open, onToggle }: { faq: Faq; open: boolean; onToggle: () => void }) {
  const { c, accent } = useTheme();
  const icon = FAQ_TOPICS.find((t) => t.id === faq.topic)?.icon ?? 'help';
  const chevron = useAnimatedStyle(() => ({ transform: [{ rotate: withTiming(open ? '180deg' : '0deg', { duration: 220 }) }] }), [open]);
  return (
    <PressableScale onPress={onToggle} scaleTo={0.99} style={[styles.item, { backgroundColor: c.surface, borderColor: open ? alpha(accent.base, 0.5) : c.border }]}>
      <View style={styles.qRow}>
        <View style={[styles.qIcon, { backgroundColor: alpha(accent.base, 0.14) }]}>
          <Ionicons name={icon as never} size={16} color={accent.base} />
        </View>
        <Text style={[styles.q, { color: c.text }]}>{faq.q}</Text>
        <Animated.View style={chevron}>
          <Ionicons name="chevron-down" size={18} color={c.textMuted} />
        </Animated.View>
      </View>
      {open && (
        <Animated.View entering={FadeInDown.duration(220)} exiting={FadeOut.duration(120)}>
          <T variant="body" muted style={styles.a}>{faq.a}</T>
        </Animated.View>
      )}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 6 },
  hero: { borderRadius: 26, borderWidth: StyleSheet.hairlineWidth, padding: 18, overflow: 'hidden', alignItems: 'center' },
  heroIcon: { width: 56, height: 56, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  heroTitle: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32, marginTop: 10 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 48, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, marginTop: 14, alignSelf: 'stretch' },
  input: { flex: 1, fontFamily: fonts.medium, fontSize: 15 },
  bleed: { marginHorizontal: -18, paddingLeft: 18, marginVertical: 14 },
  empty: { alignItems: 'center', padding: 26, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed' },
  item: { borderRadius: 20, borderWidth: 1, padding: 14, marginBottom: 8 },
  qRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  qIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  q: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21 },
  a: { lineHeight: 22, marginTop: 10, marginLeft: 42 },
});
