import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { GRADE_COLOR, grade, modeById, POSTURE_TYPES } from '@/ai/analyze';
import { PressableScale } from '@/components/ui';
import type { AnalysisReport } from '@/store/analysis';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

export function ReportRow({ r, onLongPress }: { r: AnalysisReport; onLongPress?: () => void }) {
  const { c } = useTheme();
  const m = modeById(r.mode);
  const col = GRADE_COLOR[grade(r.score)];
  const d = new Date(r.createdAt);
  const detail = r.reps ? `${r.reps.length} reps` : r.holdSec !== undefined ? `${r.holdSec}s hold` : r.postureType ? POSTURE_TYPES[r.postureType].name : '';
  return (
    <PressableScale
      onPress={() => router.push({ pathname: '/ai/report/[id]', params: { id: r.id } })}
      onLongPress={onLongPress}
      style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}
    >
      <View style={[styles.icon, { backgroundColor: alpha(col, 0.14) }]}>
        <Ionicons name={m.icon as never} size={20} color={col} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.name, { color: c.text }]}>{m.name}</Text>
        <Text style={[styles.sub, { color: c.textMuted }]} numberOfLines={1}>
          {d.toLocaleDateString(undefined, { day: 'numeric', month: 'short' })} · {d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
          {detail ? ` · ${detail}` : ''}
          {r.camera === 'demo' ? ' · demo' : ''}
        </Text>
      </View>
      <View style={[styles.score, { borderColor: col }]}>
        <Text style={[styles.scoreText, { color: col }]}>{r.score}</Text>
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth },
  icon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.semibold, fontSize: 15 },
  sub: { fontFamily: fonts.regular, fontSize: 12.5, marginTop: 1 },
  score: { width: 44, height: 44, borderRadius: 22, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontFamily: fonts.bold, fontSize: 15 },
});
