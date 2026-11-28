import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';

import { ExerciseFigure } from '@/components/ExerciseFigure';
import { Screen } from '@/components/Screen';
import { Chip, PressableScale, T } from '@/components/ui';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { BODY_PARTS, type BodyPart, EXERCISES } from '@/workout/exercises';

export default function DiscoverScreen() {
  const { c, accent } = useTheme();
  const [q, setQ] = useState('');
  const [part, setPart] = useState<BodyPart | 'all'>('all');

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return EXERCISES.filter((e) => (part === 'all' || e.focus.includes(part)) && (!needle || e.name.toLowerCase().includes(needle)));
  }, [q, part]);

  return (
    <Screen eyebrow="Exercise library" title="Discover">
      <View style={[styles.search, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Ionicons name="search" size={18} color={c.textMuted} />
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder={`Search ${EXERCISES.length} exercises`}
          placeholderTextColor={c.textFaint}
          style={[styles.searchInput, { color: c.text }]}
          returnKeyType="search"
        />
        {q ? (
          <PressableScale onPress={() => setQ('')} accessibilityLabel="Clear search">
            <Ionicons name="close-circle" size={18} color={c.textFaint} />
          </PressableScale>
        ) : null}
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 18 }} style={styles.bleed}>
        <Chip label="All" active={part === 'all'} onPress={() => setPart('all')} />
        {BODY_PARTS.map((b) => (
          <Chip key={b.id} label={b.title} icon={b.icon as never} active={part === b.id} onPress={() => setPart(b.id)} />
        ))}
      </ScrollView>

      <T variant="caption" muted style={{ marginTop: 14, marginBottom: 8, marginLeft: 4 }}>
        {list.length} exercise{list.length === 1 ? '' : 's'} · tap to see how
      </T>

      {list.length === 0 ? (
        <Animated.View entering={FadeIn} style={[styles.empty, { borderColor: c.border }]}>
          <Ionicons name="search-outline" size={30} color={c.textFaint} />
          <T variant="bodyStrong" style={{ marginTop: 8 }}>No exercises found</T>
        </Animated.View>
      ) : (
        <View style={styles.grid}>
          {list.map((e, i) => (
            <Animated.View key={e.id} entering={FadeInDown.delay(Math.min(i, 10) * 35).springify()} layout={LinearTransition.springify()} style={styles.cell}>
              <PressableScale onPress={() => router.push({ pathname: '/hw/exercise/[id]', params: { id: e.id } })} scaleTo={0.95} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
                <View style={[styles.thumb, { backgroundColor: alpha(accent.base, 0.07) }]}>
                  <ExerciseFigure exercise={e} size={112} playing={false} ground={false} />
                </View>
                <Text style={[styles.name, { color: c.text }]} numberOfLines={1}>{e.name}</Text>
                <View style={styles.meta}>
                  <Ionicons name={e.kind === 'time' ? 'time-outline' : 'repeat'} size={12} color={c.textMuted} />
                  <T variant="caption" muted style={{ fontSize: 11 }}>{e.kind === 'time' ? `${e.base}s` : `${e.base} reps`}</T>
                  <View style={{ flexDirection: 'row', gap: 2, marginLeft: 'auto' }}>
                    {[1, 2, 3].map((d) => (
                      <View key={d} style={{ width: 4, height: 4 + d * 2, borderRadius: 2, alignSelf: 'flex-end', backgroundColor: d <= e.difficulty ? accent.base : alpha(accent.base, 0.25) }} />
                    ))}
                  </View>
                </View>
              </PressableScale>
            </Animated.View>
          ))}
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 50, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14, marginBottom: 12 },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 15 },
  bleed: { marginHorizontal: -18, paddingLeft: 18 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  cell: { width: '50%', padding: 5 },
  card: { borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, padding: 10 },
  thumb: { borderRadius: 14, alignItems: 'center', justifyContent: 'center', height: 112 },
  name: { fontFamily: fonts.semibold, fontSize: 14, marginTop: 8 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, marginTop: 2 },
  empty: { alignItems: 'center', padding: 30, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed' },
});
