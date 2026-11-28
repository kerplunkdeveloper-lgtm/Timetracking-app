import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { IconButton, T } from '@/components/ui';
import { RoutineCard } from '@/components/workout/RoutineCard';
import { useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { exerciseById } from '@/workout/exercises';
import { GOALS, PLAN_FOCI, programRoutines } from '@/workout/plans';

export default function CategoryScreen() {
  const { key } = useLocalSearchParams<{ key: string }>();
  const { c, accentFor } = useTheme();
  const insets = useSafeAreaInsets();
  const gender = useWorkout((s) => s.profile.gender);
  const meta = [...GOALS, ...PLAN_FOCI.map((p) => ({ key: p.focus, title: p.title, subtitle: 'Body focus', color: p.color, icon: p.icon }))].find((g) => g.key === key);
  const routines = programRoutines(key ?? '', gender);
  if (!meta || !routines.length) return null;
  const a = accentFor(meta.color);
  const hero = exerciseById(routines[1].items[Math.min(2, routines[1].items.length - 1)].id)!;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingBottom: insets.bottom + 30 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.hero, { paddingTop: insets.top + 8 }]}>
          <LinearGradient colors={[alpha(a.gradient[0], 0.5), alpha(a.gradient[1], 0.15), c.bg]} locations={[0, 0.7, 1]} style={StyleSheet.absoluteFill} />
          <View style={{ alignSelf: 'stretch' }}>
            <IconButton name="chevron-back" onPress={() => goBack()} size={40} bg={alpha(c.bg, 0.5)} accessibilityLabel="Back" />
          </View>
          <ExerciseFigure exercise={hero} size={210} />
          <Text style={[styles.title, { color: c.text }]}>{meta.title}</Text>
          <T variant="body" muted>{meta.subtitle} · for {gender === 'female' ? 'women' : 'men'}</T>
        </View>
        <View style={{ paddingHorizontal: 18, gap: 10 }}>
          <T variant="overline" muted style={{ marginLeft: 4 }}>Choose your level</T>
          {routines.map((r, i) => (
            <Animated.View key={r.id} entering={FadeInDown.delay(i * 70).springify()}>
              <RoutineCard routine={r} onPress={() => router.push({ pathname: '/hw/routine/[id]', params: { id: r.id } })} />
            </Animated.View>
          ))}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  hero: { alignItems: 'center', paddingHorizontal: 18, paddingBottom: 20 },
  title: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 38 },
});
