import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition } from 'react-native-reanimated';

import { Breakdown, MonthHeatmap, WeekBars } from '@/components/Charts';
import { Medal } from '@/components/Medal';
import { Screen } from '@/components/Screen';
import { SwipeRow } from '@/components/SwipeRow';
import { toast } from '@/components/Toast';
import { Card, IconButton, PressableScale, Segmented, T } from '@/components/ui';
import { clock, dayLabel, human, monthShort, startOfDay, timeOfDay } from '@/lib/format';
import { KIND_INFO } from '@/lib/presets';
import { bestStreak, currentStreak, dayMap, groupByDay, sessionsBetween, startOfWeek, totals, weekBuckets } from '@/lib/stats';
import { useHistory } from '@/store/history';
import { useAchievementList, useAchievements } from '@/store/achievements';
import { useSettings } from '@/store/settings';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import type { Session } from '@/types';

type Range = 'week' | 'month' | 'all';
const DAY = 86400000;

export default function HistoryScreen() {
  const { c, accent, accentFor } = useTheme();
  const sessions = useHistory((s) => s.sessions);
  const { remove, restore } = useHistory.getState();
  const goal = useSettings((s) => s.weeklyGoalMinutes);
  const [range, setRange] = useState<Range>('week');
  const [weekAnchor, setWeekAnchor] = useState(() => startOfWeek(Date.now()));
  const [monthAnchor, setMonthAnchor] = useState(() => {
    const d = new Date();
    return { y: d.getFullYear(), m: d.getMonth() };
  });
  const [selectedDay, setSelectedDay] = useState<number | undefined>();

  const [from, to] = useMemo<[number, number]>(() => {
    if (range === 'week') return [weekAnchor, weekAnchor + 7 * DAY];
    if (range === 'month') return [new Date(monthAnchor.y, monthAnchor.m, 1).getTime(), new Date(monthAnchor.y, monthAnchor.m + 1, 1).getTime()];
    return [0, Infinity];
  }, [range, weekAnchor, monthAnchor]);

  const inRange = useMemo(() => sessionsBetween(sessions, from, to), [sessions, from, to]);
  const listed = useMemo(
    () => (selectedDay !== undefined ? inRange.filter((s) => startOfDay(s.startedAt) === selectedDay) : inRange),
    [inRange, selectedDay],
  );
  const sum = useMemo(() => totals(inRange), [inRange]);
  const streak = useMemo(() => currentStreak(sessions), [sessions]);
  const best = useMemo(() => bestStreak(sessions), [sessions]);
  const buckets = useMemo(() => weekBuckets(sessions, weekAnchor), [sessions, weekAnchor]);
  const heat = useMemo(() => dayMap(sessions), [sessions]);
  const breakdown = useMemo(() => {
    const m = new Map<string, number>();
    inRange.forEach((s) => m.set(s.kind, (m.get(s.kind) ?? 0) + s.activeSeconds));
    return [...m.entries()]
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => ({ label: KIND_INFO[k as Session['kind']].title, value: v, color: accentFor(KIND_INFO[k as Session['kind']].color).base }));
  }, [inRange, accentFor]);
  const groups = useMemo(() => groupByDay(listed), [listed]);
  const unlockedAt = useAchievements((st) => st.unlocked);
  const allBadges = useAchievementList();
  const badges = useMemo(() => {
    const list = allBadges;
    const recent = list
      .filter((b) => b.done)
      .sort((x, y) => (unlockedAt[y.id] ?? 0) - (unlockedAt[x.id] ?? 0))
      .slice(0, 4);
    return { done: list.filter((b) => b.done).length, total: list.length, recent };
  }, [allBadges, unlockedAt]);

  const rangeLabel =
    range === 'week'
      ? `${new Date(weekAnchor).getDate()} ${monthShort(new Date(weekAnchor).getMonth())} – ${new Date(weekAnchor + 6 * DAY).getDate()} ${monthShort(new Date(weekAnchor + 6 * DAY).getMonth())}`
      : range === 'month'
        ? `${monthShort(monthAnchor.m)} ${monthAnchor.y}`
        : 'All time';

  const shift = (dir: 1 | -1) => {
    setSelectedDay(undefined);
    if (range === 'week') setWeekAnchor((w) => startOfWeek(w + dir * 7 * DAY + DAY));
    else setMonthAnchor(({ y, m }) => ({ y: m + dir < 0 ? y - 1 : m + dir > 11 ? y + 1 : y, m: (m + dir + 12) % 12 }));
  };

  const share = () => {
    Share.share({
      message:
        `My Timera ${range === 'all' ? 'all-time' : range} (${rangeLabel})\n` +
        `• ${sum.count} workouts\n• ${human(sum.seconds)} active\n• ${sum.calories} kcal burned\n• ${streak}-day streak 🔥`,
    }).catch(() => {});
  };

  const statCards = [
    { icon: 'time', label: 'Active', value: human(sum.seconds), color: accent.base },
    { icon: 'barbell', label: 'Workouts', value: `${sum.count}`, color: '#8B7BFF' },
    { icon: 'flame', label: 'Calories', value: `${sum.calories}`, color: '#FF7A3D' },
    { icon: 'trophy', label: 'Best streak', value: `${best}d`, color: '#F5B83D' },
  ];

  return (
    <Screen
      eyebrow={streak > 0 ? `🔥 ${streak}-day streak` : 'Your progress'}
      title="History"
      right={<IconButton name="share-outline" onPress={share} size={38} iconSize={19} accessibilityLabel="Share summary" />}
    >
      <Segmented
        value={range}
        onChange={(r) => {
          setRange(r);
          setSelectedDay(undefined);
        }}
        options={[
          { value: 'week', label: 'Week' },
          { value: 'month', label: 'Month' },
          { value: 'all', label: 'All time' },
        ]}
      />

      {range !== 'all' && (
        <View style={styles.rangeNav}>
          <IconButton name="chevron-back" onPress={() => shift(-1)} size={34} iconSize={18} accessibilityLabel="Previous" />
          <Animated.View key={rangeLabel} entering={FadeIn.duration(200)}>
            <T variant="bodyStrong">{rangeLabel}</T>
          </Animated.View>
          <IconButton name="chevron-forward" onPress={() => shift(1)} size={34} iconSize={18} accessibilityLabel="Next" />
        </View>
      )}

      <View style={[styles.stats, range === 'all' && { marginTop: 16 }]}>
        {statCards.map((s, i) => (
          <Animated.View key={s.label} entering={FadeInDown.delay(i * 60).springify()} style={styles.statCell}>
            <Card style={{ padding: 14 }}>
              <Ionicons name={s.icon as never} size={17} color={s.color} />
              <T variant="heading" style={{ marginTop: 8, fontSize: 20 }} numberOfLines={1}>{s.value}</T>
              <T variant="caption" muted>{s.label}</T>
            </Card>
          </Animated.View>
        ))}
      </View>

      <PressableScale scaleTo={0.98} onPress={() => router.push('/achievements')} style={[styles.trophy, { backgroundColor: c.surface, borderColor: c.border }]}>
        <View style={{ flex: 1, gap: 2 }}>
          <T variant="overline" muted>Achievements</T>
          <T variant="heading">
            {badges.done} of {badges.total} unlocked
          </T>
        </View>
        <View style={styles.trophyMedals}>
          {badges.recent.length ? (
            badges.recent.map((b, i) => (
              <View key={b.id} style={{ marginLeft: i ? -12 : 0 }}>
                <Medal icon={b.icon} tier={b.tier} unlocked size={38} shine={false} />
              </View>
            ))
          ) : (
            <Medal icon="trophy" tier="bronze" unlocked={false} size={38} />
          )}
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
      </PressableScale>

      {range === 'week' && (
        <Card style={{ marginTop: 6 }}>
          <View style={styles.cardHead}>
            <T variant="overline" muted>Active minutes</T>
            <T variant="caption" muted>
              {Math.round(sum.seconds / 60)} / {goal} min goal
            </T>
          </View>
          <WeekBars data={buckets} goalPerDay={goal / 7} selected={selectedDay} onSelect={(d) => setSelectedDay((s) => (s === d ? undefined : d))} />
        </Card>
      )}

      {range === 'month' && (
        <Card style={{ marginTop: 6 }}>
          <View style={styles.cardHead}>
            <T variant="overline" muted>Training calendar</T>
            <T variant="caption" muted>{new Set(inRange.map((s) => startOfDay(s.startedAt))).size} active days</T>
          </View>
          <MonthHeatmap year={monthAnchor.y} month={monthAnchor.m} values={heat} selected={selectedDay} onSelect={(d) => setSelectedDay((s) => (s === d ? undefined : d))} />
        </Card>
      )}

      {breakdown.length > 0 && (
        <Card style={{ marginTop: 12 }}>
          <T variant="overline" muted style={{ marginBottom: 12 }}>By workout type</T>
          <Breakdown items={breakdown} />
        </Card>
      )}

      <View style={styles.logHead}>
        <T variant="overline" muted>{selectedDay !== undefined ? dayLabel(selectedDay) : 'Sessions'}</T>
        {selectedDay !== undefined && (
          <PressableScale onPress={() => setSelectedDay(undefined)}>
            <T variant="caption" color={accent.base}>Show all</T>
          </PressableScale>
        )}
      </View>

      {groups.length === 0 ? (
        <Animated.View entering={FadeIn} style={[styles.empty, { borderColor: c.border }]}>
          <Ionicons name="analytics-outline" size={36} color={c.textFaint} />
          <T variant="bodyStrong" style={{ marginTop: 10 }}>No sessions {range === 'all' ? 'yet' : 'in this period'}</T>
          <T variant="caption" muted style={{ textAlign: 'center', marginTop: 4 }}>Finish a workout and it shows up here with all your stats.</T>
        </Animated.View>
      ) : (
        groups.map((g) => (
          <View key={g.day} style={{ marginBottom: 10 }}>
            <T variant="caption" faint style={{ marginLeft: 4, marginBottom: 6 }}>
              {dayLabel(g.day)} · {human(g.items.reduce((a, s) => a + s.activeSeconds, 0))}
            </T>
            {g.items.map((s) => {
              const a = accentFor(s.color);
              return (
                <Animated.View key={s.id} layout={LinearTransition.springify().damping(18)} entering={FadeInDown.springify()}>
                  <SwipeRow
                    radius={20}
                    actions={[
                      {
                        icon: 'trash-outline',
                        color: c.danger,
                        label: 'Delete',
                        destructive: true,
                        onPress: () => {
                          const removed = remove(s.id);
                          if (removed) toast({ message: 'Session deleted', icon: 'trash-outline', actionLabel: 'Undo', onAction: () => restore(removed) });
                        },
                      },
                    ]}
                  >
                    <PressableScale
                      scaleTo={0.98}
                      onPress={() => router.push({ pathname: '/summary', params: { id: s.id } })}
                      style={[styles.session, { backgroundColor: c.surface, borderColor: c.border }]}
                    >
                      <View style={[styles.sessionIcon, { backgroundColor: alpha(a.base, 0.15) }]}>
                        <Ionicons name={(KIND_INFO[s.kind].icon) as never} size={18} color={a.base} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                          <T variant="bodyStrong" numberOfLines={1} style={{ flexShrink: 1 }}>{s.timerName}</T>
                          {!s.completed && <View style={[styles.partialDot, { backgroundColor: '#F5B83D' }]} />}
                        </View>
                        <T variant="caption" muted>
                          {timeOfDay(s.startedAt)} · {s.calories} kcal{s.rating ? ` · ${'★'.repeat(s.rating)}` : ''}
                        </T>
                      </View>
                      <T variant="heading" style={{ fontSize: 17 }}>{clock(s.activeSeconds)}</T>
                    </PressableScale>
                  </SwipeRow>
                </Animated.View>
              );
            })}
          </View>
        ))
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  rangeNav: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginVertical: 14 },
  stats: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  statCell: { width: '50%', padding: 5 },
  trophy: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, marginTop: 6, marginBottom: 6 },
  trophyMedals: { flexDirection: 'row' },
  cardHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  logHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 26, marginBottom: 10, paddingHorizontal: 4 },
  empty: { alignItems: 'center', padding: 32, borderRadius: 24, borderWidth: 1, borderStyle: 'dashed' },
  session: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, marginVertical: 3 },
  sessionIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  partialDot: { width: 7, height: 7, borderRadius: 4 },
});
