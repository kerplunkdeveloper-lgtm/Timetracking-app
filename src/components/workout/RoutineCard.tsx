import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { human } from '@/lib/format';
import { useSettings } from '@/store/settings';
import { useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { exerciseById } from '@/workout/exercises';
import { LEVELS, type Routine, routineCalories, routineSeconds } from '@/workout/plans';

import { ExerciseFigure } from '../ExerciseFigure';
import { PressableScale } from '../ui';

export function LevelBars({ level, color }: { level?: Routine['level']; color: string }) {
  const bars = LEVELS.find((l) => l.id === level)?.bars ?? 0;
  if (!bars) return null;
  return (
    <View style={styles.bars}>
      {[1, 2, 3].map((b) => (
        <View key={b} style={[styles.bar, { height: 4 + b * 3, backgroundColor: b <= bars ? color : alpha(color, 0.25) }]} />
      ))}
    </View>
  );
}

/** Large gradient routine card with an animated figure of its signature move. */
export function RoutineCard({ routine, onPress, compact = false }: { routine: Routine; onPress: () => void; compact?: boolean }) {
  const { c, accentFor, dark } = useTheme();
  const a = accentFor(routine.color);
  const rest = useWorkout((s) => s.restSeconds);
  const weight = useSettings((s) => s.bodyWeightKg);
  const done = useWorkout((s) => s.completions[routine.id] ?? 0);
  // Show the most characteristic exercise (skip the warm-up opener).
  const signature = exerciseById(routine.items[Math.min(1, routine.items.length - 1)]?.id ?? routine.items[0]?.id ?? 'squats')!;
  const seconds = routineSeconds(routine, rest);
  const h = compact ? 150 : 132;

  return (
    <PressableScale onPress={onPress} scaleTo={0.97} style={[styles.card, { height: h, width: compact ? 230 : undefined, borderColor: c.border }]}>
      <LinearGradient
        colors={dark ? [alpha(a.gradient[0], 0.32), alpha(a.gradient[1], 0.12)] : [alpha(a.gradient[0], 0.28), alpha(a.gradient[1], 0.1)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[StyleSheet.absoluteFill, { backgroundColor: alpha(c.surface, dark ? 0.55 : 0.5) }]} />
      <View style={styles.figure} pointerEvents="none">
        <ExerciseFigure exercise={signature} size={h * 0.95} playing={false} color={a.base} ground={false} />
      </View>
      <View style={styles.body}>
        <View style={[styles.icon, { backgroundColor: alpha(a.base, 0.2) }]}>
          <Ionicons name={routine.icon as never} size={16} color={a.base} />
        </View>
        <Text style={[styles.title, { color: c.text }]} numberOfLines={2}>{routine.title}</Text>
        <View style={styles.meta}>
          <Text style={[styles.metaText, { color: c.textMuted }]}>{human(seconds)} · {routine.items.length} ex</Text>
          {!compact && <Text style={[styles.metaText, { color: c.textMuted }]}>· ~{routineCalories(routine, weight)} kcal</Text>}
        </View>
        <View style={styles.footer}>
          <LevelBars level={routine.level} color={a.base} />
          {done > 0 && (
            <View style={[styles.done, { backgroundColor: alpha(c.success, 0.15) }]}>
              <Ionicons name="checkmark" size={11} color={c.success} />
              <Text style={[styles.doneText, { color: c.success }]}>{done}×</Text>
            </View>
          )}
        </View>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 24, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth },
  figure: { position: 'absolute', right: -6, bottom: -4, opacity: 0.95 },
  body: { flex: 1, padding: 14, justifyContent: 'space-between', maxWidth: '68%' },
  icon: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 18, lineHeight: 23, marginTop: 6 },
  meta: { flexDirection: 'row', gap: 4, flexWrap: 'wrap' },
  metaText: { fontFamily: fonts.medium, fontSize: 12 },
  footer: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 2 },
  bar: { width: 4, borderRadius: 2 },
  done: { flexDirection: 'row', alignItems: 'center', gap: 2, paddingHorizontal: 6, paddingVertical: 2, borderRadius: 8 },
  doneText: { fontFamily: fonts.bold, fontSize: 10 },
});
