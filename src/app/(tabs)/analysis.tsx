import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { GRADE_COLOR, grade, METRIC_KEYS, METRIC_LABEL, MODES, modeById } from '@/ai/analyze';
import { exportReports, importReports } from '@/ai/transfer';
import { poseCameraAvailable } from '@/components/ai/PoseCamera';
import { ReportRow } from '@/components/ai/ReportRow';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toast';
import { Card, PressableScale, T } from '@/components/ui';
import { haptic } from '@/services/haptics';
import { useAnalysis } from '@/store/analysis';
import { useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { EXERCISES } from '@/workout/exercises';

const NEON = '#3DFF8A';

export default function AnalysisTab() {
  const { c } = useTheme();
  const reports = useAnalysis((s) => s.reports);
  const facing = useAnalysis((s) => s.facing);
  const gender = useWorkout((s) => s.profile.gender);
  const [modeId, setModeId] = useState(MODES[0].id);
  const [mountNow] = useState(() => Date.now());
  const mode = modeById(modeId);
  const figure = EXERCISES.find((e) => e.id === mode.figure) ?? EXERCISES[0];
  const cameraOk = poseCameraAvailable();

  const latestPosture = reports.find((r) => r.mode === 'posture' && r.metrics);
  const stats = useMemo(() => {
    const weekAgo = mountNow - 7 * 864e5;
    return {
      total: reports.length,
      best: reports.length ? Math.max(...reports.map((r) => r.score)) : 0,
      week: reports.filter((r) => r.createdAt >= weekAgo).length,
      reps: reports.reduce((t, r) => t + (r.reps?.length ?? 0), 0),
    };
  }, [reports, mountNow]);

  const start = (demo = false) => {
    haptic.medium();
    router.push({ pathname: '/ai/live', params: { mode: modeId, demo: demo ? '1' : '0' } });
  };
  const doImport = async () => {
    const res = await importReports();
    if (res) toast({ message: res.message, icon: res.ok ? 'download' : 'alert-circle' });
  };
  const doExport = async () => {
    const res = await exportReports(reports);
    toast({ message: res.message, icon: res.ok ? 'share' : 'alert-circle' });
  };

  return (
    <Screen eyebrow="On-device · 33-point AI" title="AI Analysis">
      {/* mode chips */}
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingBottom: 14 }} style={{ marginHorizontal: -20 }}>
        <View style={{ width: 12 }} />
        {MODES.map((m) => {
          const on = m.id === modeId;
          return (
            <PressableScale key={m.id} onPress={() => { haptic.select(); setModeId(m.id); }} style={[styles.chip, { backgroundColor: on ? c.text : c.surface, borderColor: c.border }]}>
              <Ionicons name={m.icon as never} size={15} color={on ? c.bg : c.textMuted} />
              <Text style={[styles.chipText, { color: on ? c.bg : c.text }]}>{m.short}</Text>
            </PressableScale>
          );
        })}
        <View style={{ width: 12 }} />
      </ScrollView>

      {/* hero */}
      <Animated.View entering={FadeInDown.springify()}>
        <LinearGradient colors={['#0E1A2B', '#05070C']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <View style={styles.glow} />
          <View style={styles.heroTop}>
            <View style={styles.ready}>
              <View style={styles.readyDot} />
              <Text style={styles.readyText}>{cameraOk ? 'AI ready' : 'Demo mode'}</Text>
            </View>
            <View style={styles.camSwitch}>
              {(['front', 'back'] as const).map((f) => (
                <PressableScale key={f} onPress={() => { haptic.select(); useAnalysis.getState().setFacing(f); }} style={[styles.camOpt, facing === f && { backgroundColor: NEON }]}>
                  <Ionicons name={f === 'front' ? 'person-circle' : 'camera'} size={14} color={facing === f ? '#05070C' : '#FFFFFF'} />
                  <Text style={[styles.camText, { color: facing === f ? '#05070C' : '#FFFFFF' }]}>{f === 'front' ? 'Front' : 'Back'}</Text>
                </PressableScale>
              ))}
            </View>
          </View>
          <View style={styles.heroBody}>
            <View style={{ flex: 1 }}>
              <Animated.Text key={mode.id} entering={FadeIn} style={styles.heroTitle}>{mode.name.toUpperCase()}</Animated.Text>
              <Text style={styles.heroText}>{mode.blurb}</Text>
              <View style={styles.viewHint}>
                <Ionicons name="phone-portrait-outline" size={13} color={NEON} />
                <Text style={styles.viewText}>{mode.view}</Text>
              </View>
            </View>
            <View style={styles.figureWrap}>
              <ExerciseFigure exercise={figure} size={128} gender={gender} ground={false} />
              <View style={styles.scanFrame} />
            </View>
          </View>
          <PressableScale onPress={() => start(false)}>
            <LinearGradient colors={['#5BFF9E', '#16C964']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.go}>
              <Ionicons name="scan" size={18} color="#05070C" />
              <Text style={styles.goText}>{cameraOk ? 'START AI ANALYSIS' : 'START DEMO ANALYSIS'}</Text>
            </LinearGradient>
          </PressableScale>
          {cameraOk && (
            <PressableScale onPress={() => start(true)} style={{ alignSelf: 'center', marginTop: 10 }}>
              <Text style={styles.demoLink}>or try the live demo simulation</Text>
            </PressableScale>
          )}
        </LinearGradient>
      </Animated.View>

      {/* stats */}
      <View style={styles.stats}>
        {[
          { label: 'Scans', value: stats.total, icon: 'scan' },
          { label: 'Best score', value: stats.best || '--', icon: 'trophy' },
          { label: 'This week', value: stats.week, icon: 'calendar' },
          { label: 'Reps tracked', value: stats.reps, icon: 'repeat' },
        ].map((s, i) => (
          <Animated.View key={s.label} entering={FadeInDown.delay(60 + i * 40).springify()} style={{ flex: 1 }}>
            <Card style={{ padding: 10, alignItems: 'center' }}>
              <Ionicons name={s.icon as never} size={16} color={GRADE_COLOR.good} />
              <Text style={[styles.statVal, { color: c.text }]}>{s.value}</Text>
              <Text style={[styles.statLabel, { color: c.textMuted }]} numberOfLines={1}>{s.label}</Text>
            </Card>
          </Animated.View>
        ))}
      </View>

      {/* latest posture */}
      {latestPosture && (
        <Animated.View entering={FadeInDown.delay(120).springify()}>
          <PressableScale onPress={() => router.push({ pathname: '/ai/report/[id]', params: { id: latestPosture.id } })} scaleTo={0.98}>
            <Card>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="body" size={17} color={GRADE_COLOR.good} />
                <Text style={[styles.cardTitle, { color: c.text }]}>Latest Body Alignment</Text>
                <View style={[styles.badge, { backgroundColor: alpha(GRADE_COLOR[grade(latestPosture.score)], 0.15) }]}>
                  <Text style={[styles.badgeText, { color: GRADE_COLOR[grade(latestPosture.score)] }]}>{latestPosture.score}/100</Text>
                </View>
              </View>
              <View style={{ gap: 8, marginTop: 12 }}>
                {METRIC_KEYS.slice(0, 6).map((k) => {
                  const v = latestPosture.metrics?.[k] ?? 0;
                  const col = GRADE_COLOR[grade(v)];
                  return (
                    <View key={k} style={styles.bar}>
                      <Text style={[styles.barLabel, { color: c.text }]}>{METRIC_LABEL[k]}</Text>
                      <View style={[styles.track, { backgroundColor: c.surfaceAlt }]}>
                        <View style={[styles.fill, { width: `${v}%`, backgroundColor: col }]} />
                      </View>
                      <Text style={[styles.barVal, { color: col }]}>{v}%</Text>
                    </View>
                  );
                })}
              </View>
            </Card>
          </PressableScale>
        </Animated.View>
      )}

      {/* recent */}
      <View style={styles.sectionHead}>
        <T variant="heading">Saved Reports</T>
        {reports.length > 0 && (
          <PressableScale onPress={() => router.push('/ai/history')}>
            <Text style={[styles.link, { color: GRADE_COLOR.good }]}>View all</Text>
          </PressableScale>
        )}
      </View>
      {reports.length === 0 ? (
        <Card style={{ alignItems: 'center', paddingVertical: 26 }}>
          <Ionicons name="analytics-outline" size={34} color={c.textFaint} />
          <T muted style={{ marginTop: 8, textAlign: 'center' }}>Your analysis reports will appear here.{'\n'}Run your first scan above.</T>
        </Card>
      ) : (
        <View style={{ gap: 8 }}>
          {reports.slice(0, 5).map((r, i) => (
            <Animated.View key={r.id} entering={FadeInDown.delay(i * 40).springify()}>
              <ReportRow r={r} />
            </Animated.View>
          ))}
        </View>
      )}

      {/* import / export */}
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
        <PressableScale onPress={doImport} style={[styles.io, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Ionicons name="download-outline" size={18} color={c.text} />
          <Text style={[styles.ioText, { color: c.text }]}>Import</Text>
        </PressableScale>
        <PressableScale onPress={doExport} style={[styles.io, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Ionicons name="share-outline" size={18} color={c.text} />
          <Text style={[styles.ioText, { color: c.text }]}>Export all</Text>
        </PressableScale>
      </View>
      <T variant="caption" faint style={{ textAlign: 'center', marginTop: 12 }}>
        Video never leaves your phone · only scores are saved
      </T>
    </Screen>
  );
}

const styles = StyleSheet.create({
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 38, borderRadius: 19, borderWidth: StyleSheet.hairlineWidth },
  chipText: { fontFamily: fonts.semibold, fontSize: 14 },
  hero: { borderRadius: 28, padding: 18, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(61,255,138,0.18)' },
  glow: { position: 'absolute', right: -60, top: -40, width: 220, height: 220, borderRadius: 110, backgroundColor: 'rgba(61,255,138,0.10)' },
  heroTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  ready: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 26, borderRadius: 13, borderWidth: 1, borderColor: 'rgba(61,255,138,0.5)' },
  readyDot: { width: 7, height: 7, borderRadius: 4, backgroundColor: NEON },
  readyText: { fontFamily: fonts.semibold, fontSize: 12, color: NEON },
  camSwitch: { flexDirection: 'row', backgroundColor: 'rgba(255,255,255,0.08)', borderRadius: 16, padding: 3 },
  camOpt: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, height: 28, borderRadius: 14 },
  camText: { fontFamily: fonts.semibold, fontSize: 12 },
  heroBody: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: 14 },
  heroTitle: { fontFamily: fonts.bold, fontSize: 22, color: '#FFFFFF', letterSpacing: 0.6, lineHeight: 28 },
  heroText: { fontFamily: fonts.regular, fontSize: 13.5, color: 'rgba(255,255,255,0.7)', marginTop: 4, lineHeight: 19 },
  viewHint: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10 },
  viewText: { flex: 1, fontFamily: fonts.regular, fontSize: 12, color: 'rgba(255,255,255,0.6)' },
  figureWrap: { width: 128, height: 128, alignItems: 'center', justifyContent: 'center' },
  scanFrame: { position: 'absolute', top: 4, left: 4, right: 4, bottom: 4, borderRadius: 18, borderWidth: 1.5, borderColor: 'rgba(61,255,138,0.35)', borderStyle: 'dashed' },
  go: { height: 54, borderRadius: 27, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  goText: { fontFamily: fonts.bold, fontSize: 15.5, color: '#05070C', letterSpacing: 1 },
  demoLink: { fontFamily: fonts.medium, fontSize: 13, color: 'rgba(255,255,255,0.6)', textDecorationLine: 'underline' },
  stats: { flexDirection: 'row', gap: 8, marginVertical: 14 },
  statVal: { fontFamily: fonts.bold, fontSize: 20, marginTop: 2 },
  statLabel: { fontFamily: fonts.regular, fontSize: 11 },
  cardTitle: { flex: 1, fontFamily: fonts.semibold, fontSize: 16 },
  badge: { paddingHorizontal: 9, height: 24, borderRadius: 12, justifyContent: 'center' },
  badgeText: { fontFamily: fonts.semibold, fontSize: 12.5 },
  bar: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  barLabel: { width: 128, fontFamily: fonts.regular, fontSize: 13 },
  track: { flex: 1, height: 7, borderRadius: 4, overflow: 'hidden' },
  fill: { height: '100%', borderRadius: 4 },
  barVal: { width: 40, textAlign: 'right', fontFamily: fonts.semibold, fontSize: 13 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 20, marginBottom: 10 },
  link: { fontFamily: fonts.semibold, fontSize: 14 },
  io: { flex: 1, height: 50, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  ioText: { fontFamily: fonts.semibold, fontSize: 14.5 },
});
