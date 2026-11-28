import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';

import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { amountLabel, BODY_PARTS, type Exercise } from '@/workout/exercises';

import { ExerciseFigure } from '../ExerciseFigure';
import { T } from '../ui';

/** Animated demo + muscles + steps + tips for one exercise. */
export function ExerciseInfo({ exercise, amount, figureSize = 220 }: { exercise: Exercise; amount?: number; figureSize?: number }) {
  const { c, accent } = useTheme();
  const parts = exercise.focus.map((f) => BODY_PARTS.find((b) => b.id === f)!).filter(Boolean);
  return (
    <View>
      <View style={[styles.stage, { backgroundColor: alpha(accent.base, 0.07), borderColor: alpha(accent.base, 0.18) }]}>
        <ExerciseFigure exercise={exercise} size={figureSize} />
      </View>
      <View style={styles.titleRow}>
        <Text style={[styles.title, { color: c.text }]}>{exercise.name}</Text>
        <View style={[styles.amount, { backgroundColor: alpha(accent.base, 0.15) }]}>
          <Text style={[styles.amountText, { color: accent.base }]}>
            {amount !== undefined ? amountLabel(exercise, amount) : exercise.kind === 'reps' ? 'Reps' : 'Timed'}
          </Text>
        </View>
      </View>
      <View style={styles.chips}>
        {parts.map((p) => (
          <View key={p.id} style={[styles.chip, { backgroundColor: c.surfaceAlt }]}>
            <Ionicons name={p.icon as never} size={12} color={c.textMuted} />
            <T variant="caption" muted style={{ fontSize: 12 }}>{p.title}</T>
          </View>
        ))}
        <View style={[styles.chip, { backgroundColor: c.surfaceAlt }]}>
          <Ionicons name="speedometer-outline" size={12} color={c.textMuted} />
          <T variant="caption" muted style={{ fontSize: 12 }}>{['Easy', 'Medium', 'Hard'][exercise.difficulty - 1]}</T>
        </View>
      </View>

      <T variant="overline" muted style={styles.section}>How to do it</T>
      {exercise.steps.map((s, i) => (
        <View key={i} style={styles.step}>
          <View style={[styles.stepNo, { backgroundColor: accent.base }]}>
            <Text style={[styles.stepNoText, { color: accent.on }]}>{i + 1}</Text>
          </View>
          <T variant="body" style={{ flex: 1, lineHeight: 22 }}>{s}</T>
        </View>
      ))}

      <T variant="overline" muted style={styles.section}>Tips</T>
      {exercise.tips.map((t, i) => (
        <View key={i} style={styles.step}>
          <Ionicons name="bulb-outline" size={18} color="#F5B83D" />
          <T variant="body" muted style={{ flex: 1, lineHeight: 22 }}>{t}</T>
        </View>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  stage: { alignItems: 'center', borderRadius: 26, borderWidth: 1, paddingVertical: 6 },
  titleRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, gap: 10 },
  title: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 34, flex: 1 },
  amount: { paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12 },
  amountText: { fontFamily: fonts.bold, fontSize: 16 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 8 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  section: { marginTop: 18, marginBottom: 8 },
  step: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 10 },
  stepNo: { width: 24, height: 24, borderRadius: 8, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNoText: { fontFamily: fonts.bold, fontSize: 12 },
});
