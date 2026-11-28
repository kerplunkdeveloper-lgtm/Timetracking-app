import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient as SvgGradient, Path, Stop } from 'react-native-svg';

import { BottomSheet } from '@/components/BottomSheet';
import { WeekBars } from '@/components/Charts';
import { Screen } from '@/components/Screen';
import { toast } from '@/components/Toast';
import { Button, Card, PressableScale, T } from '@/components/ui';
import { WheelPicker } from '@/components/WheelPicker';
import { clock, dayLabel, monthShort, timeOfDay } from '@/lib/format';
import { totals, weekBuckets } from '@/lib/stats';
import { haptic } from '@/services/haptics';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { bmi, bmiCategory, useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const KG = Array.from({ length: 171 }, (_, i) => i + 30);
const DEC = Array.from({ length: 10 }, (_, i) => i);
const CM = Array.from({ length: 101 }, (_, i) => i + 120);

export default function ReportScreen() {
  const { c, accent } = useTheme();
  const { width } = useWindowDimensions();
  const sessions = useHistory((s) => s.sessions);
  const weights = useWorkout((s) => s.weights);
  const heightCm = useWorkout((s) => s.heightCm);
  const bodyWeight = useSettings((s) => s.bodyWeightKg);
  const goal = useSettings((s) => s.weeklyGoalMinutes);
  const [sheet, setSheet] = useState<'weight' | 'height' | null>(null);

  const workouts = useMemo(() => sessions.filter((s) => s.kind === 'workout'), [sessions]);
  const sum = useMemo(() => totals(workouts), [workouts]);
  const buckets = useMemo(() => weekBuckets(workouts), [workouts]);
  const latest = weights.length ? weights[weights.length - 1].kg : bodyWeight;
  const first = weights.length ? weights[0].kg : latest;
  const diff = Math.round((latest - first) * 10) / 10;
  const bmiValue = bmi(heightCm, latest);
  const cat = bmiCategory(bmiValue);

  const [kgWhole, setKgWhole] = useState(Math.floor(latest));
  const [kgDec, setKgDec] = useState(Math.round((latest % 1) * 10));
  const [cm, setCm] = useState(heightCm);

  const stats = [
    { icon: 'barbell', label: 'Workouts', value: `${sum.count}`, color: accent.base },
    { icon: 'time', label: 'Minutes', value: `${Math.round(sum.seconds / 60)}`, color: '#8B7BFF' },
    { icon: 'flame', label: 'Kcal', value: `${sum.calories}`, color: '#FF7A3D' },
  ];

  return (
    <Screen eyebrow="Your progress" title="Report">
      <View style={styles.stats}>
        {stats.map((s, i) => (
          <Animated.View key={s.label} entering={FadeInDown.delay(i * 60).springify()} style={{ flex: 1 }}>
            <Card style={{ padding: 14, alignItems: 'center' }}>
              <Ionicons name={s.icon as never} size={18} color={s.color} />
              <Text style={[styles.statValue, { color: c.text }]}>{s.value}</Text>
              <T variant="caption" muted>{s.label}</T>
            </Card>
          </Animated.View>
        ))}
      </View>

      <Card style={{ marginTop: 12 }}>
        <View style={styles.cardHead}>
          <T variant="overline" muted>This week</T>
          <T variant="caption" muted>{Math.round(buckets.reduce((a, b) => a + b.minutes, 0))} min</T>
        </View>
        <WeekBars data={buckets} goalPerDay={goal / 7} />
      </Card>

      {/* Weight */}
      <Card style={{ marginTop: 12 }}>
        <View style={styles.cardHead}>
          <T variant="overline" muted>Weight</T>
          <PressableScale onPress={() => setSheet('weight')} style={[styles.addBtn, { backgroundColor: alpha(accent.base, 0.15) }]}>
            <Ionicons name="add" size={16} color={accent.base} />
            <T variant="caption" color={accent.base}>Log</T>
          </PressableScale>
        </View>
        <View style={styles.weightRow}>
          <Text style={[styles.weightBig, { color: c.text }]}>
            {latest.toFixed(1)}
            <Text style={{ fontSize: 16, color: c.textMuted }}> kg</Text>
          </Text>
          {weights.length > 1 && (
            <View style={[styles.diff, { backgroundColor: alpha(diff <= 0 ? c.success : '#F5B83D', 0.15) }]}>
              <Ionicons name={diff <= 0 ? 'trending-down' : 'trending-up'} size={14} color={diff <= 0 ? c.success : '#F5B83D'} />
              <T variant="caption" color={diff <= 0 ? c.success : '#F5B83D'}>{diff > 0 ? '+' : ''}{diff} kg</T>
            </View>
          )}
        </View>
        <WeightChart width={width - 36 - 36} points={weights} color={accent.base} />
      </Card>

      {/* BMI */}
      <Card style={{ marginTop: 12 }}>
        <View style={styles.cardHead}>
          <T variant="overline" muted>BMI</T>
          <PressableScale onPress={() => setSheet('height')} style={[styles.addBtn, { backgroundColor: c.surfaceAlt }]}>
            <Ionicons name="resize" size={14} color={c.textMuted} />
            <T variant="caption" muted>{heightCm} cm</T>
          </PressableScale>
        </View>
        <View style={styles.weightRow}>
          <Text style={[styles.weightBig, { color: c.text }]}>{bmiValue.toFixed(1)}</Text>
          <View style={[styles.diff, { backgroundColor: alpha(cat.color, 0.15) }]}>
            <T variant="caption" color={cat.color}>{cat.label}</T>
          </View>
        </View>
        <BmiScale value={bmiValue} />
        <PressableScale onPress={() => router.push('/hw/bmi')} style={[styles.bmiLink, { backgroundColor: c.surfaceAlt }]}>
          <Ionicons name="speedometer" size={16} color={accent.base} />
          <Text style={[styles.bmiLinkText, { color: c.text }]}>BMI calculator & personal plan</Text>
          <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
        </PressableScale>
      </Card>

      {/* Recent */}
      <T variant="overline" muted style={{ marginTop: 24, marginBottom: 10, marginLeft: 4 }}>Recent workouts</T>
      {workouts.length === 0 ? (
        <View style={[styles.empty, { borderColor: c.border }]}>
          <Ionicons name="barbell-outline" size={30} color={c.textFaint} />
          <T variant="caption" muted style={{ marginTop: 8, textAlign: 'center' }}>Finish a workout from Training and it shows up here.</T>
        </View>
      ) : (
        workouts.slice(0, 12).map((s) => (
          <PressableScale key={s.id} onPress={() => router.push({ pathname: '/summary', params: { id: s.id } })} scaleTo={0.98} style={[styles.recent, { backgroundColor: c.surface, borderColor: c.border }]}>
            <View style={[styles.recentIcon, { backgroundColor: alpha(accent.base, 0.15) }]}>
              <Ionicons name="body" size={18} color={accent.base} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong" numberOfLines={1}>{s.timerName}</T>
              <T variant="caption" muted>{dayLabel(s.startedAt)} · {timeOfDay(s.startedAt)} · {s.calories} kcal</T>
            </View>
            <Text style={[styles.recentTime, { color: c.text }]}>{clock(s.activeSeconds)}</Text>
          </PressableScale>
        ))
      )}

      <BottomSheet visible={sheet === 'weight'} onClose={() => setSheet(null)} title="Log weight" subtitle={`${kgWhole}.${kgDec} kg`}>
        <View style={styles.wheels}>
          <WheelPicker values={KG} value={kgWhole} onChange={setKgWhole} format={(v) => String(v)} width={110} />
          <Text style={[styles.dot, { color: c.textMuted }]}>.</Text>
          <WheelPicker values={DEC} value={kgDec} onChange={setKgDec} format={(v) => String(v)} label="kg" width={90} />
        </View>
        <Button
          title="Save weight"
          icon="checkmark"
          onPress={() => {
            useWorkout.getState().logWeight(kgWhole + kgDec / 10);
            haptic.success();
            toast({ message: `Logged ${kgWhole}.${kgDec} kg`, icon: 'checkmark-circle' });
            setSheet(null);
          }}
        />
      </BottomSheet>

      <BottomSheet visible={sheet === 'height'} onClose={() => setSheet(null)} title="Your height" subtitle={`${cm} cm`}>
        <View style={styles.wheels}>
          <WheelPicker values={CM} value={cm} onChange={setCm} format={(v) => String(v)} label="cm" width={130} />
        </View>
        <Button
          title="Save height"
          icon="checkmark"
          onPress={() => {
            useWorkout.getState().set({ heightCm: cm });
            haptic.success();
            setSheet(null);
          }}
        />
      </BottomSheet>
    </Screen>
  );
}

function WeightChart({ width, points, color }: { width: number; points: { ts: number; kg: number }[]; color: string }) {
  const { c } = useTheme();
  const H = 120;
  if (points.length < 2) {
    return (
      <View style={[styles.chartEmpty, { height: H, borderColor: c.border }]}>
        <T variant="caption" muted style={{ textAlign: 'center' }}>Log your weight on different days to see your trend.</T>
      </View>
    );
  }
  const data = points.slice(-30);
  const min = Math.min(...data.map((p) => p.kg)) - 1;
  const max = Math.max(...data.map((p) => p.kg)) + 1;
  const x = (i: number) => 8 + (i / (data.length - 1)) * (width - 16);
  const y = (kg: number) => 10 + (1 - (kg - min) / (max - min)) * (H - 30);
  const line = data.map((p, i) => `${i ? 'L' : 'M'} ${x(i)} ${y(p.kg)}`).join(' ');
  const area = `${line} L ${x(data.length - 1)} ${H - 18} L ${x(0)} ${H - 18} Z`;
  const firstD = new Date(data[0].ts);
  const lastD = new Date(data[data.length - 1].ts);
  return (
    <View>
      <Svg width={width} height={H}>
        <Defs>
          <SvgGradient id="wfill" x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={color} stopOpacity={0.35} />
            <Stop offset="1" stopColor={color} stopOpacity={0} />
          </SvgGradient>
        </Defs>
        <Path d={area} fill="url(#wfill)" />
        <Path d={line} stroke={color} strokeWidth={2.5} fill="none" strokeLinejoin="round" strokeLinecap="round" />
        {data.map((p, i) => (
          <Circle key={p.ts} cx={x(i)} cy={y(p.kg)} r={i === data.length - 1 ? 5 : 3} fill={i === data.length - 1 ? color : c.surface} stroke={color} strokeWidth={2} />
        ))}
      </Svg>
      <View style={styles.chartLabels}>
        <T variant="caption" faint style={{ fontSize: 10 }}>{firstD.getDate()} {monthShort(firstD.getMonth())}</T>
        <T variant="caption" faint style={{ fontSize: 10 }}>{lastD.getDate()} {monthShort(lastD.getMonth())}</T>
      </View>
    </View>
  );
}

function BmiScale({ value }: { value: number }) {
  const { c } = useTheme();
  const MIN = 15;
  const MAX = 35;
  const pos = Math.min(1, Math.max(0, (value - MIN) / (MAX - MIN)));
  return (
    <View style={{ marginTop: 12 }}>
      <LinearGradient colors={['#4FA3FF', '#2BD9A0', '#F5B83D', '#FF5A6E']} locations={[0, 0.35, 0.6, 1]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.scale} />
      <View style={[styles.marker, { left: `${pos * 100}%`, borderColor: c.bg, backgroundColor: c.text }]} />
      <View style={styles.scaleLabels}>
        {['15', '18.5', '25', '30', '35'].map((l) => (
          <T key={l} variant="caption" faint style={{ fontSize: 10 }}>{l}</T>
        ))}
      </View>
      <T variant="caption" muted style={{ marginTop: 6 }}>BMI is a general screening tool, not a diagnosis.</T>
    </View>
  );
}


const styles = StyleSheet.create({
  bmiLink: { marginTop: 14, height: 46, borderRadius: 14, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 14 },
  bmiLinkText: { flex: 1, fontFamily: fonts.semibold, fontSize: 14 },
  stats: { flexDirection: 'row', gap: 8 },
  statValue: { fontFamily: fonts.bold, fontSize: 22, lineHeight: 30, marginTop: 4 },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  addBtn: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  weightRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  weightBig: { fontFamily: fonts.bold, fontSize: 34, lineHeight: 42 },
  diff: { flexDirection: 'row', alignItems: 'center', gap: 4, paddingHorizontal: 8, paddingVertical: 4, borderRadius: 10 },
  chartEmpty: { borderRadius: 14, borderWidth: 1, borderStyle: 'dashed', alignItems: 'center', justifyContent: 'center', paddingHorizontal: 20 },
  chartLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: -14 },
  scale: { height: 10, borderRadius: 5 },
  marker: { position: 'absolute', top: -4, width: 18, height: 18, borderRadius: 9, marginLeft: -9, borderWidth: 3 },
  scaleLabels: { flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 },
  empty: { alignItems: 'center', padding: 26, borderRadius: 20, borderWidth: 1, borderStyle: 'dashed' },
  recent: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  recentIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  recentTime: { fontFamily: fonts.semibold, fontSize: 16 },
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 12 },
  dot: { fontFamily: fonts.bold, fontSize: 30 },
});
