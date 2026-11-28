import { useEffect, useMemo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withSpring } from 'react-native-reanimated';

import { dayShort, startOfDay } from '@/lib/format';
import { haptic } from '@/services/haptics';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';

import { T } from './ui';

// ---------- Weekly bar chart ----------
export function WeekBars({
  data,
  goalPerDay,
  selected,
  onSelect,
}: {
  data: { date: number; minutes: number; count: number }[];
  goalPerDay: number;
  selected?: number;
  onSelect?: (date: number) => void;
}) {
  const { c, accent } = useTheme();
  const max = Math.max(goalPerDay * 1.25, ...data.map((d) => d.minutes), 10);
  const H = 150;
  const today = useMemo(() => startOfDay(Date.now()), []);
  return (
    <View>
      <View style={[styles.bars, { height: H }]}>
        <View style={[styles.goalLine, { bottom: (goalPerDay / max) * H, borderColor: alpha(accent.base, 0.45) }]}>
          <T variant="caption" style={[styles.goalLabel, { color: accent.base, backgroundColor: c.surface }]}>
            {Math.round(goalPerDay)}m/day
          </T>
        </View>
        {data.map((d, i) => (
          <Bar
            key={d.date}
            index={i}
            height={(d.minutes / max) * H}
            active={selected === d.date}
            today={d.date === today}
            colors={accent.gradient}
            track={c.surfaceAlt}
            onPress={() => {
              haptic.select();
              onSelect?.(d.date);
            }}
          />
        ))}
      </View>
      <View style={styles.labels}>
        {data.map((d) => (
          <View key={d.date} style={{ flex: 1, alignItems: 'center' }}>
            <T variant="caption" color={d.date === today ? accent.base : c.textMuted} style={{ fontSize: 11 }}>
              {dayShort(new Date(d.date).getDay())}
            </T>
            <T variant="caption" faint style={{ fontSize: 10 }}>
              {d.minutes ? `${Math.round(d.minutes)}m` : '–'}
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

function Bar({
  height,
  index,
  active,
  today,
  colors,
  track,
  onPress,
}: {
  height: number;
  index: number;
  active: boolean;
  today: boolean;
  colors: [string, string];
  track: string;
  onPress: () => void;
}) {
  const h = useSharedValue(0);
  useEffect(() => {
    h.value = withDelay(index * 60, withSpring(Math.max(height, 4), { damping: 16, stiffness: 120 }));
  }, [height, index, h]);
  const style = useAnimatedStyle(() => ({ height: h.value }));
  return (
    <Pressable onPress={onPress} style={styles.barSlot} accessibilityLabel={`Day ${index + 1}`}>
      <View style={[styles.barTrack, { backgroundColor: track }]} />
      <Animated.View
        style={[
          styles.bar,
          { backgroundColor: height > 0 ? colors[active || today ? 1 : 0] : 'transparent', opacity: active || today || height === 0 ? 1 : 0.75 },
          style,
        ]}
      />
    </Pressable>
  );
}

// ---------- Month heatmap ----------
export function MonthHeatmap({ year, month, values, onSelect, selected }: { year: number; month: number; values: Map<number, number>; onSelect?: (d: number) => void; selected?: number }) {
  const { c, accent } = useTheme();
  const cells = useMemo(() => {
    const first = new Date(year, month, 1);
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const lead = (first.getDay() + 6) % 7; // Monday first
    const list: (number | null)[] = [
      ...Array(lead).fill(null),
      ...Array.from({ length: daysInMonth }, (_, i) => new Date(year, month, i + 1).getTime()),
    ];
    while (list.length % 7) list.push(null);
    return list;
  }, [year, month]);
  const max = useMemo(() => Math.max(1, ...[...values.values()]), [values]);
  const today = useMemo(() => startOfDay(Date.now()), []);

  return (
    <View>
      <View style={styles.weekHead}>
        {['M', 'T', 'W', 'T', 'F', 'S', 'S'].map((d, i) => (
          <T key={i} variant="caption" faint style={styles.weekHeadCell}>{d}</T>
        ))}
      </View>
      <View style={styles.grid}>
        {cells.map((d, i) => {
          if (d === null) return <View key={i} style={styles.cell} />;
          const v = values.get(d) ?? 0;
          const intensity = v ? 0.25 + 0.75 * Math.min(1, v / max) : 0;
          const isToday = d === today;
          const isSel = selected === d;
          return (
            <View key={i} style={styles.cell}>
              <Pressable
                onPress={() => {
                  haptic.select();
                  onSelect?.(d);
                }}
                style={[
                  styles.day,
                  {
                    backgroundColor: v ? alpha(accent.base, intensity) : c.surfaceAlt,
                    borderColor: isSel ? c.text : isToday ? accent.base : 'transparent',
                  },
                ]}
              >
                <T variant="caption" style={{ fontSize: 12 }} color={v && intensity > 0.6 ? accent.on : isToday ? accent.base : c.textMuted}>
                  {new Date(d).getDate()}
                </T>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// ---------- Stacked breakdown ----------
export function Breakdown({ items }: { items: { label: string; value: number; color: string }[] }) {
  const { c } = useTheme();
  const total = items.reduce((a, i) => a + i.value, 0) || 1;
  return (
    <View>
      <View style={[styles.stack, { backgroundColor: c.surfaceAlt }]}>
        {items.map((i) => (
          <View key={i.label} style={{ flex: i.value / total, backgroundColor: i.color }} />
        ))}
      </View>
      <View style={styles.legend}>
        {items.map((i) => (
          <View key={i.label} style={styles.legendItem}>
            <View style={[styles.dot, { backgroundColor: i.color }]} />
            <T variant="caption" muted>
              {i.label} · {Math.round((i.value / total) * 100)}%
            </T>
          </View>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bars: { flexDirection: 'row', alignItems: 'flex-end', gap: 10 },
  barSlot: { flex: 1, height: '100%', justifyContent: 'flex-end' },
  barTrack: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, borderRadius: 10, opacity: 0.5 },
  bar: { borderRadius: 10, width: '100%' },
  goalLine: { position: 'absolute', left: 0, right: 0, borderTopWidth: 1, borderStyle: 'dashed', zIndex: 2 },
  goalLabel: { position: 'absolute', right: 0, top: -9, fontSize: 10, paddingHorizontal: 4 },
  labels: { flexDirection: 'row', gap: 10, marginTop: 8 },
  weekHead: { flexDirection: 'row', marginBottom: 6 },
  weekHeadCell: { width: `${100 / 7}%`, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, aspectRatio: 1, padding: 3 },
  day: { flex: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center', borderWidth: 1.5 },
  stack: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12, marginTop: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { width: 8, height: 8, borderRadius: 4 },
});
