import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GRADE_COLOR, grade, METRIC_KEYS, METRIC_LABEL, type MetricKey, modeById, type Note, POSTURE_TYPES, postureCards, type PostureResult } from '@/ai/analyze';
import { unpackPose } from '@/ai/pose';
import { exportPdf, exportReports } from '@/ai/transfer';
import { BodyFigure, METRIC_FIGURE_JOINT } from '@/components/ai/BodyFigure';
import { ScoreRing, TrendChart } from '@/components/ai/Charts';
import { BottomSheet } from '@/components/BottomSheet';
import { toast } from '@/components/Toast';
import { Card, PressableScale, T } from '@/components/ui';
import { goBack } from '@/lib/nav';
import { haptic } from '@/services/haptics';
import { useAnalysis } from '@/store/analysis';
import { useProfile } from '@/store/profile';
import { useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

export default function AnalysisReport() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const reports = useAnalysis((s) => s.reports);
  const name = useProfile((s) => s.name);
  const gender = useWorkout((s) => s.profile.gender);
  const [sheet, setSheet] = useState(false);
  const r = reports.find((x) => x.id === id);
  const pose = useMemo(() => unpackPose(r?.pose), [r?.pose]);

  const same = useMemo(() => (r ? reports.filter((x) => x.mode === r.mode).sort((a, b) => a.createdAt - b.createdAt) : []), [reports, r]);
  const prev = r ? same.filter((x) => x.createdAt < r.createdAt).pop() : undefined;
  const trend = same.slice(-10);

  if (!r) {
    return (
      <View style={[styles.root, { backgroundColor: c.bg, paddingTop: insets.top + 40, alignItems: 'center' }]}>
        <T variant="heading">Report not found</T>
        <PressableScale onPress={goBack} style={{ marginTop: 14 }}>
          <T color={c.textMuted}>Go back</T>
        </PressableScale>
      </View>
    );
  }

  const m = modeById(r.mode);
  const delta = prev ? r.score - prev.score : null;
  const posture: PostureResult | null = r.metrics && r.view ? { view: r.view, metrics: r.metrics as Record<MetricKey, number>, score: r.score } : null;
  const flags = r.metrics
    ? METRIC_KEYS.filter((k) => (r.metrics![k] ?? 100) < 85).map((k) => ({ joint: METRIC_FIGURE_JOINT[k], grade: grade(r.metrics![k]!) }))
    : [];
  const cardW = width - 32;
  const triW = (cardW - 36 - 16) / 3;
  const date = new Date(r.createdAt);

  const doPdf = async () => {
    setSheet(false);
    const res = await exportPdf(r, name);
    toast({ message: res.message, icon: res.ok ? 'document-text' : 'alert-circle' });
  };
  const doJson = async () => {
    setSheet(false);
    const res = await exportReports([r]);
    toast({ message: res.message, icon: res.ok ? 'share' : 'alert-circle' });
  };
  const doDelete = () => {
    setSheet(false);
    const copy = r;
    useAnalysis.getState().remove(r.id);
    haptic.warning();
    goBack();
    toast({ message: 'Report deleted', icon: 'trash', actionLabel: 'Undo', onAction: () => useAnalysis.getState().restore(copy) });
  };

  return (
    <View style={[styles.root, { backgroundColor: c.bg }]}>
      <View style={[styles.header, { paddingTop: insets.top + 6 }]}>
        <PressableScale onPress={goBack} style={[styles.hBtn, { backgroundColor: c.surfaceAlt }]} accessibilityLabel="Back">
          <Ionicons name="chevron-back" size={20} color={c.text} />
        </PressableScale>
        <View style={{ flex: 1 }}>
          <Text style={[styles.hTitle, { color: c.text }]} numberOfLines={1}>{m.name}</Text>
          <Text style={[styles.hSub, { color: c.textMuted }]}>
            {date.toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' })} · {date.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}
          </Text>
        </View>
        <PressableScale onPress={() => setSheet(true)} style={[styles.hBtn, { backgroundColor: c.surfaceAlt }]} accessibilityLabel="Export or delete">
          <Ionicons name="ellipsis-horizontal" size={20} color={c.text} />
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: insets.bottom + 40, gap: 14 }} showsVerticalScrollIndicator={false}>
        {/* score hero */}
        <Animated.View entering={FadeInDown.springify()}>
          <Card>
            <View style={styles.cardHead}>
              <Ionicons name="pulse" size={18} color={GRADE_COLOR.good} />
              <Text style={[styles.cardTitle, { color: c.text }]}>{r.mode === 'posture' ? 'Overall Posture Score' : r.mode === 'plank' ? 'Plank Score' : 'Form Score'}</Text>
              {delta !== null && (
                <View style={[styles.delta, { backgroundColor: alpha(delta >= 0 ? GRADE_COLOR.good : GRADE_COLOR.bad, 0.14) }]}>
                  <Ionicons name={delta >= 0 ? 'trending-up' : 'trending-down'} size={13} color={delta >= 0 ? GRADE_COLOR.good : GRADE_COLOR.bad} />
                  <Text style={[styles.deltaText, { color: delta >= 0 ? GRADE_COLOR.good : GRADE_COLOR.bad }]}>{delta >= 0 ? `+${delta}` : delta}</Text>
                </View>
              )}
            </View>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 18, marginTop: 10 }}>
              <ScoreRing score={r.score} />
              <View style={{ flex: 1, gap: 8 }}>
                <Text style={[styles.verdict, { color: c.text }]}>{r.score >= 85 ? 'Excellent' : r.score >= 70 ? 'Good — room to improve' : 'Needs work'}</Text>
                {r.postureType && (
                  <View style={[styles.pill, { borderColor: POSTURE_TYPES[r.postureType].color, backgroundColor: alpha(POSTURE_TYPES[r.postureType].color, 0.1) }]}>
                    <Text style={[styles.pillText, { color: POSTURE_TYPES[r.postureType].color }]}>{POSTURE_TYPES[r.postureType].name}</Text>
                  </View>
                )}
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
                  {r.reps && <Meta icon="repeat" text={`${r.reps.length} reps`} />}
                  {r.holdSec !== undefined && <Meta icon="timer" text={`${r.holdSec}s hold`} />}
                  {r.view && <Meta icon="eye" text={`${r.view} view`} />}
                  <Meta icon={r.camera === 'demo' ? 'sparkles' : 'camera'} text={r.camera === 'demo' ? 'demo' : `${r.camera} cam`} />
                  <Meta icon="time" text={`${r.durationSec}s`} />
                </View>
              </View>
            </View>
          </Card>
        </Animated.View>

        {/* alignment bars */}
        {r.metrics && (
          <Animated.View entering={FadeInDown.delay(60).springify()}>
            <Card>
              <View style={styles.cardHead}>
                <Ionicons name="options" size={17} color={GRADE_COLOR.good} />
                <Text style={[styles.cardTitle, { color: c.text }]}>Body Alignment</Text>
                <Text style={[styles.overline, { color: c.textMuted }]}>KINEMATIC PRECISION</Text>
              </View>
              <View style={{ gap: 10, marginTop: 12 }}>
                {METRIC_KEYS.map((k) => {
                  const v = r.metrics![k] ?? 0;
                  const col = GRADE_COLOR[grade(v)];
                  return (
                    <View key={k} style={styles.bar}>
                      <Text style={[styles.barLabel, { color: c.text }]}>{k === 'symmetry' && r.view === 'side' ? 'Plumb Line' : METRIC_LABEL[k]}</Text>
                      <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
                        <View style={[styles.fill, { width: `${v}%`, backgroundColor: col }]} />
                      </View>
                      <Text style={[styles.barVal, { color: col }]}>{v}%</Text>
                    </View>
                  );
                })}
              </View>
            </Card>
          </Animated.View>
        )}

        {/* reps */}
        {r.reps && r.reps.length > 0 && (
          <Animated.View entering={FadeInDown.delay(60).springify()}>
            <Card>
              <View style={styles.cardHead}>
                <Ionicons name="stats-chart" size={17} color={GRADE_COLOR.good} />
                <Text style={[styles.cardTitle, { color: c.text }]}>Rep by Rep</Text>
                <Text style={[styles.overline, { color: c.textMuted }]}>FORM SCORE</Text>
              </View>
              <View style={styles.repChart}>
                {r.reps.map((x) => (
                  <View key={x.n} style={styles.repCol}>
                    <Text style={[styles.repScore, { color: GRADE_COLOR[grade(x.score)] }]}>{x.score}</Text>
                    <View style={[styles.repBar, { height: `${Math.max(8, x.score * 0.8)}%`, backgroundColor: GRADE_COLOR[grade(x.score)] }]} />
                    <Text style={[styles.repN, { color: c.textMuted }]}>{x.n}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </Animated.View>
        )}

        {/* posture type */}
        {posture && r.postureType && (
          <Animated.View entering={FadeInDown.delay(100).springify()}>
            <Card>
              <View style={styles.cardHead}>
                <Ionicons name="body" size={17} color={GRADE_COLOR.good} />
                <Text style={[styles.cardTitle, { color: c.text }]}>Posture Type</Text>
                <Text style={[styles.overline, { color: c.textMuted }]}>CLASSIFICATION</Text>
              </View>
              <View style={styles.tri}>
                {postureCards(posture).map((t) => {
                  const on = t === r.postureType;
                  const info = POSTURE_TYPES[t];
                  return (
                    <View key={t} style={[styles.typeCard, { width: triW, borderColor: on ? info.color : c.border, backgroundColor: on ? alpha(info.color, 0.1) : c.surfaceAlt }]}>
                      {on && <Ionicons name="checkmark-circle" size={16} color={info.color} style={{ position: 'absolute', top: 6, right: 6 }} />}
                      <BodyFigure pose={t === 'good' ? null : pose} variant={t === 'good' ? 'ideal' : 'current'} size={triW - 18} gender={gender} plumb={false} />
                      <Text style={[styles.typeName, { color: on ? info.color : c.textMuted }]} numberOfLines={1}>{info.name}</Text>
                    </View>
                  );
                })}
              </View>
              <T variant="caption" muted style={{ marginTop: 10 }}>{POSTURE_TYPES[r.postureType].about}</T>
            </Card>
          </Animated.View>
        )}

        {/* comparison */}
        {pose && (
          <Animated.View entering={FadeInDown.delay(140).springify()}>
            <Card>
              <View style={styles.cardHead}>
                <Ionicons name="git-compare" size={17} color={GRADE_COLOR.good} />
                <Text style={[styles.cardTitle, { color: c.text }]}>{r.mode === 'posture' ? 'Posture Comparison' : 'Your Position'}</Text>
                <Text style={[styles.overline, { color: c.textMuted }]}>VISUAL TRIAD</Text>
              </View>
              <View style={styles.tri}>
                {(
                  [
                    ['current', 'Current', c.text],
                    ['ideal', 'Ideal', GRADE_COLOR.good],
                    ['issues', flags.length ? 'Detected Issues' : 'No Issues', flags.length ? GRADE_COLOR.warn : GRADE_COLOR.good],
                  ] as const
                ).map(([v, label, col]) => (
                  <View key={v} style={[styles.typeCard, { width: triW, borderColor: c.border, backgroundColor: v === 'ideal' ? alpha(GRADE_COLOR.good, 0.07) : v === 'issues' && flags.length ? alpha(GRADE_COLOR.warn, 0.07) : c.surfaceAlt }]}>
                    <BodyFigure pose={pose} variant={v} size={triW - 14} gender={gender} flags={flags} />
                    <Text style={[styles.typeName, { color: col }]}>{label}</Text>
                  </View>
                ))}
              </View>
            </Card>
          </Animated.View>
        )}

        <NotesCard title="Key Insights" icon="sparkles" notes={r.insights} delay={180} />
        <NotesCard title="AI Recommendations" icon="bulb" overline="ACTION PLAN" notes={r.recommendations} delay={220} />

        {/* trend */}
        <Animated.View entering={FadeInDown.delay(260).springify()}>
          <Card>
            <View style={styles.cardHead}>
              <Ionicons name="trending-up" size={17} color={GRADE_COLOR.good} />
              <Text style={[styles.cardTitle, { color: c.text }]}>Progress History</Text>
              <Text style={[styles.overline, { color: c.textMuted }]}>LAST {trend.length}</Text>
            </View>
            <View style={{ marginTop: 10 }}>
              <TrendChart
                values={trend.map((x) => x.score)}
                labels={trend.map((x) => new Date(x.createdAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' }))}
                width={cardW - 36}
              />
            </View>
          </Card>
        </Animated.View>

        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Action icon="document-text" label="Full Report (PDF)" onPress={doPdf} primary />
          <Action icon="refresh" label="New Scan" onPress={() => router.replace({ pathname: '/ai/live', params: { mode: r.mode } })} />
        </View>
        <T variant="caption" faint style={{ textAlign: 'center', paddingHorizontal: 20 }}>
          On-device AI estimate for guidance only — not a medical assessment.
        </T>
      </ScrollView>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title="Report options">
        <SheetRow icon="document-text" label="Export PDF report" onPress={doPdf} />
        <SheetRow icon="code-download" label="Export as file (JSON)" onPress={doJson} />
        <SheetRow icon="trash" label="Delete report" danger onPress={doDelete} />
      </BottomSheet>
    </View>
  );
}

function Meta({ icon, text }: { icon: string; text: string }) {
  const { c } = useTheme();
  return (
    <View style={[styles.meta, { backgroundColor: c.surfaceAlt }]}>
      <Ionicons name={icon as never} size={12} color={c.textMuted} />
      <Text style={[styles.metaText, { color: c.textMuted }]}>{text}</Text>
    </View>
  );
}

function NotesCard({ title, icon, notes, overline, delay }: { title: string; icon: string; notes: Note[]; overline?: string; delay: number }) {
  const { c } = useTheme();
  const ICON = { good: 'checkmark-circle-outline', warn: 'warning-outline', bad: 'alert-circle-outline' } as const;
  return (
    <Animated.View entering={FadeInDown.delay(delay).springify()}>
      <Card>
        <View style={styles.cardHead}>
          <Ionicons name={icon as never} size={17} color={GRADE_COLOR.warn} />
          <Text style={[styles.cardTitle, { color: c.text }]}>{title}</Text>
          {overline && <Text style={[styles.overline, { color: c.textMuted }]}>{overline}</Text>}
        </View>
        <View style={{ gap: 12, marginTop: 12 }}>
          {notes.map((n, i) => (
            <View key={i} style={{ flexDirection: 'row', gap: 10, alignItems: 'flex-start' }}>
              <Ionicons name={ICON[n.tone]} size={18} color={GRADE_COLOR[n.tone]} style={{ marginTop: 1 }} />
              <Text style={[styles.note, { color: c.text }]}>{n.text}</Text>
            </View>
          ))}
        </View>
      </Card>
    </Animated.View>
  );
}

function Action({ icon, label, onPress, primary }: { icon: string; label: string; onPress: () => void; primary?: boolean }) {
  const { c } = useTheme();
  return (
    <PressableScale onPress={onPress} style={[styles.action, { backgroundColor: primary ? c.text : c.surface, borderColor: c.border }]}>
      <Ionicons name={icon as never} size={17} color={primary ? c.bg : c.text} />
      <Text style={[styles.actionText, { color: primary ? c.bg : c.text }]}>{label}</Text>
    </PressableScale>
  );
}

function SheetRow({ icon, label, onPress, danger }: { icon: string; label: string; onPress: () => void; danger?: boolean }) {
  const { c } = useTheme();
  const col = danger ? c.danger : c.text;
  return (
    <PressableScale onPress={onPress} style={[styles.sheetRow, { backgroundColor: c.surfaceAlt }]}>
      <Ionicons name={icon as never} size={20} color={col} />
      <Text style={[styles.sheetText, { color: col }]}>{label}</Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingBottom: 8 },
  hBtn: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  hTitle: { fontFamily: fonts.bold, fontSize: 20 },
  hSub: { fontFamily: fonts.regular, fontSize: 12.5 },
  cardHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  cardTitle: { fontFamily: fonts.semibold, fontSize: 16, flex: 1 },
  overline: { fontFamily: fonts.semibold, fontSize: 10, letterSpacing: 1.2 },
  delta: { flexDirection: 'row', alignItems: 'center', gap: 3, paddingHorizontal: 8, height: 24, borderRadius: 12 },
  deltaText: { fontFamily: fonts.semibold, fontSize: 12 },
  verdict: { fontFamily: fonts.semibold, fontSize: 18 },
  pill: { alignSelf: 'flex-start', borderWidth: 1.2, borderRadius: 14, paddingHorizontal: 10, height: 26, justifyContent: 'center' },
  pillText: { fontFamily: fonts.semibold, fontSize: 12.5 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, height: 24, borderRadius: 12 },
  metaText: { fontFamily: fonts.regular, fontSize: 11.5, textTransform: 'capitalize' },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barLabel: { width: 130, fontFamily: fonts.regular, fontSize: 13.5 },
  track: { flex: 1, height: 7, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  barVal: { width: 42, textAlign: 'right', fontFamily: fonts.semibold, fontSize: 13.5 },
  repChart: { flexDirection: 'row', alignItems: 'flex-end', gap: 5, height: 130, marginTop: 12 },
  repCol: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'flex-end', gap: 3 },
  repBar: { width: '100%', borderRadius: 5 },
  repScore: { fontFamily: fonts.semibold, fontSize: 10 },
  repN: { fontFamily: fonts.regular, fontSize: 10 },
  tri: { flexDirection: 'row', gap: 8, marginTop: 12 },
  typeCard: { borderRadius: 16, borderWidth: 1.2, alignItems: 'center', paddingTop: 8, paddingBottom: 8 },
  typeName: { fontFamily: fonts.semibold, fontSize: 12, marginTop: 4, paddingHorizontal: 4 },
  note: { flex: 1, fontFamily: fonts.regular, fontSize: 14.5, lineHeight: 21 },
  action: { flex: 1, height: 52, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  actionText: { fontFamily: fonts.semibold, fontSize: 14.5 },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 16, marginBottom: 8 },
  sheetText: { fontFamily: fonts.medium, fontSize: 15.5 },
});
