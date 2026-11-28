import { Ionicons } from '@expo/vector-icons';
import { useMemo, useState } from 'react';
import { Alert, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { type AnalysisMode, MODES } from '@/ai/analyze';
import { exportReports, importReports } from '@/ai/transfer';
import { ReportRow } from '@/components/ai/ReportRow';
import { toast } from '@/components/Toast';
import { PressableScale, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { haptic } from '@/services/haptics';
import { type AnalysisReport, useAnalysis } from '@/store/analysis';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

export default function AnalysisArchive() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const reports = useAnalysis((s) => s.reports);
  const [filter, setFilter] = useState<AnalysisMode | 'all'>('all');
  const list = useMemo(() => (filter === 'all' ? reports : reports.filter((r) => r.mode === filter)), [reports, filter]);

  const groups = useMemo(() => {
    const out: { title: string; items: AnalysisReport[] }[] = [];
    for (const r of list) {
      const title = new Date(r.createdAt).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
      const g = out[out.length - 1];
      if (g?.title === title) g.items.push(r);
      else out.push({ title, items: [r] });
    }
    return out;
  }, [list]);

  const del = (r: AnalysisReport) => {
    const go = () => {
      useAnalysis.getState().remove(r.id);
      haptic.warning();
      toast({ message: 'Report deleted', icon: 'trash', actionLabel: 'Undo', onAction: () => useAnalysis.getState().restore(r) });
    };
    if (Platform.OS === 'web') return go();
    Alert.alert('Delete this report?', 'You can undo right after.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: go },
    ]);
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <PressableScale onPress={goBack} style={[styles.hBtn, { backgroundColor: c.surfaceAlt }]} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={20} color={c.text} />
        </PressableScale>
        <View style={{ flex: 1 }}>
          <Text style={[styles.hTitle, { color: c.text }]}>Analysis Archive</Text>
          <Text style={[styles.hSub, { color: c.textMuted }]}>{reports.length} saved report{reports.length === 1 ? '' : 's'}</Text>
        </View>
        <PressableScale
          onPress={async () => {
            const res = await importReports();
            if (res) toast({ message: res.message, icon: res.ok ? 'download' : 'alert-circle' });
          }}
          style={[styles.hBtn, { backgroundColor: c.surfaceAlt }]}
          accessibilityLabel="Import reports"
        >
          <Ionicons name="download-outline" size={19} color={c.text} />
        </PressableScale>
        <PressableScale
          onPress={async () => {
            const res = await exportReports(list);
            toast({ message: res.message, icon: res.ok ? 'share' : 'alert-circle' });
          }}
          style={[styles.hBtn, { backgroundColor: c.surfaceAlt }]}
          accessibilityLabel="Export reports"
        >
          <Ionicons name="share-outline" size={19} color={c.text} />
        </PressableScale>
      </View>

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 8 }}>
        {(['all', ...MODES.map((m) => m.id)] as const).map((id) => {
          const on = filter === id;
          const label = id === 'all' ? 'All' : MODES.find((m) => m.id === id)!.short;
          return (
            <PressableScale key={id} onPress={() => { haptic.select(); setFilter(id); }} style={[styles.chip, { backgroundColor: on ? c.text : c.surface, borderColor: c.border }]}>
              <Text style={[styles.chipText, { color: on ? c.bg : c.text }]}>{label}</Text>
            </PressableScale>
          );
        })}
      </ScrollView>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40 }}>
        {groups.length === 0 && (
          <View style={{ alignItems: 'center', marginTop: 60 }}>
            <Ionicons name="folder-open-outline" size={40} color={c.textFaint} />
            <T muted style={{ marginTop: 10 }}>No reports here yet</T>
          </View>
        )}
        {groups.map((g) => (
          <Animated.View key={g.title} layout={LinearTransition} style={{ marginBottom: 16 }}>
            <Text style={[styles.group, { color: c.textMuted }]}>{g.title.toUpperCase()}</Text>
            <View style={{ gap: 8 }}>
              {g.items.map((r, i) => (
                <Animated.View key={r.id} entering={FadeInDown.delay(Math.min(i, 8) * 30)} layout={LinearTransition}>
                  <ReportRow r={r} onLongPress={() => del(r)} />
                </Animated.View>
              ))}
            </View>
          </Animated.View>
        ))}
        {groups.length > 0 && <T variant="caption" faint style={{ textAlign: 'center' }}>Long-press a report to delete it</T>}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 16, paddingBottom: 6 },
  hBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  hTitle: { fontFamily: fonts.bold, fontSize: 20 },
  hSub: { fontFamily: fonts.regular, fontSize: 12.5 },
  chip: { paddingHorizontal: 14, height: 34, borderRadius: 17, borderWidth: StyleSheet.hairlineWidth, justifyContent: 'center' },
  chipText: { fontFamily: fonts.semibold, fontSize: 13.5 },
  group: { fontFamily: fonts.semibold, fontSize: 11.5, letterSpacing: 1.4, marginBottom: 8 },
});
