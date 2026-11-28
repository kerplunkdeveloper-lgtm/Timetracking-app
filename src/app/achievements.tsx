import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeInDown, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { BottomSheet } from '@/components/BottomSheet';
import { Medal } from '@/components/Medal';
import { ProgressRing } from '@/components/ProgressRing';
import { IconButton, PressableScale, Segmented, T } from '@/components/ui';
import { type AchievementGroup, type AchievementStatus, TIER_COLORS, type Tier } from '@/lib/achievements';
import { dayLabel } from '@/lib/format';
import { useAchievementList, useAchievements } from '@/store/achievements';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const TIERS: { tier: Tier; title: string }[] = [
  { tier: 'gold', title: 'Gold' },
  { tier: 'silver', title: 'Silver' },
  { tier: 'bronze', title: 'Bronze' },
];

export default function AchievementsScreen() {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const sessions = useHistory((s) => s.sessions);
  const goal = useSettings((s) => s.weeklyGoalMinutes);
  const unlocked = useAchievements((s) => s.unlocked);
  const [open, setOpen] = useState<AchievementStatus | null>(null);

  // Record anything already earned (silently) when the screen opens.
  useEffect(() => {
    useAchievements.getState().sync();
  }, [sessions, goal]);

  const all = useAchievementList();
  const [group, setGroup] = useState<'all' | AchievementGroup>('all');
  const list = useMemo(() => (group === 'all' ? all : all.filter((x) => (x.group ?? 'training') === group)), [all, group]);
  const done = list.filter((a) => a.done).length;
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.value = withTiming(done / list.length, { duration: 1200 });
  }, [done, list.length, ring]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton name="chevron-back" onPress={() => goBack()} size={40} accessibilityLabel="Back" />
        <T variant="heading">Achievements</T>
        <View style={{ width: 40 }} />
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <Animated.View entering={FadeInDown.springify()} style={[styles.hero, { backgroundColor: c.surface, borderColor: c.border }]}>
          <ProgressRing size={104} stroke={10} progress={ring} colors={accent.gradient} track={alpha(c.text, 0.07)} knob={false}>
            <Text style={[styles.heroNum, { color: c.text }]}>{done}</Text>
            <T variant="caption" muted style={{ marginTop: -4 }}>of {list.length}</T>
          </ProgressRing>
          <View style={{ flex: 1, gap: 4 }}>
            <T variant="title">{done === list.length ? 'Legend status!' : done === 0 ? 'Your trophy case' : 'Keep collecting'}</T>
            <T variant="caption" muted>
              Every workout counts toward streaks, minutes and milestones. Tap a medal to see how to earn it.
            </T>
          </View>
        </Animated.View>

        <View style={{ marginTop: 16 }}>
          <Segmented
            value={group}
            onChange={setGroup}
            options={[
              { value: 'all', label: 'All' },
              { value: 'training', label: 'Timers' },
              { value: 'workout', label: 'Workout' },
              { value: 'diet', label: 'Diet' },
            ]}
          />
        </View>

        {TIERS.map(({ tier, title }) => {
          const items = list.filter((a) => a.tier === tier);
          const got = items.filter((a) => a.done).length;
          if (!items.length) return null;
          return (
            <View key={tier} style={{ marginTop: 22 }}>
              <View style={styles.tierHead}>
                <View style={[styles.tierDot, { backgroundColor: TIER_COLORS[tier][1] }]} />
                <T variant="overline" muted>{title}</T>
                <T variant="caption" faint>· {got}/{items.length}</T>
              </View>
              <View style={styles.grid}>
                {items.map((a, i) => (
                  <Animated.View key={a.id} entering={FadeInDown.delay(i * 40).springify()} style={styles.cell}>
                    <PressableScale scaleTo={0.92} onPress={() => setOpen(a)} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
                      <Medal icon={a.icon} tier={a.tier} unlocked={a.done} size={58} />
                      <Text style={[styles.name, { color: a.done ? c.text : c.textMuted }]} numberOfLines={1}>{a.title}</Text>
                      {a.done ? (
                        <T variant="caption" faint style={{ fontSize: 10 }}>{unlocked[a.id] ? dayLabel(unlocked[a.id]) : 'Unlocked'}</T>
                      ) : (
                        <View style={[styles.bar, { backgroundColor: alpha(c.text, 0.08) }]}>
                          <View style={{ width: `${(a.current / a.target) * 100}%`, height: '100%', backgroundColor: TIER_COLORS[a.tier][1], borderRadius: 2 }} />
                        </View>
                      )}
                    </PressableScale>
                  </Animated.View>
                ))}
              </View>
            </View>
          );
        })}
      </ScrollView>

      <BottomSheet visible={!!open} onClose={() => setOpen(null)}>
        {open && (
          <View style={{ alignItems: 'center', paddingBottom: 8 }}>
            <Medal icon={open.icon} tier={open.tier} unlocked={open.done} size={110} />
            <Text style={[styles.sheetTitle, { color: c.text }]}>{open.title}</Text>
            <T variant="body" muted style={{ textAlign: 'center' }}>{open.description}</T>
            <View style={[styles.tierPill, { backgroundColor: alpha(TIER_COLORS[open.tier][1], 0.18) }]}>
              <Text style={[styles.tierPillText, { color: TIER_COLORS[open.tier][1] }]}>{open.tier.toUpperCase()}</Text>
            </View>
            {open.done ? (
              <T variant="bodyStrong" color={c.success} style={{ marginTop: 14 }}>
                Unlocked {unlocked[open.id] ? dayLabel(unlocked[open.id]).toLowerCase() : ''}
              </T>
            ) : (
              <View style={{ width: '100%', marginTop: 16 }}>
                <View style={[styles.bigBar, { backgroundColor: alpha(c.text, 0.08) }]}>
                  <View style={{ width: `${(open.current / open.target) * 100}%`, height: '100%', backgroundColor: TIER_COLORS[open.tier][1], borderRadius: 5 }} />
                </View>
                <T variant="caption" muted style={{ textAlign: 'center', marginTop: 8 }}>
                  {open.current} / {open.target}
                </T>
              </View>
            )}
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8 },
  hero: { flexDirection: 'row', alignItems: 'center', gap: 18, padding: 18, borderRadius: 26, borderWidth: StyleSheet.hairlineWidth },
  heroNum: { fontFamily: fonts.bold, fontSize: 30, lineHeight: 40 },
  tierHead: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 10, marginLeft: 4 },
  tierDot: { width: 10, height: 10, borderRadius: 5 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5 },
  cell: { width: '33.33%', padding: 5 },
  card: { alignItems: 'center', gap: 6, paddingVertical: 14, paddingHorizontal: 8, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth },
  name: { fontFamily: fonts.semibold, fontSize: 13, letterSpacing: 0.2 },
  bar: { width: '70%', height: 4, borderRadius: 2, overflow: 'hidden' },
  sheetTitle: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 34, marginTop: 14 },
  tierPill: { marginTop: 10, paddingHorizontal: 10, paddingVertical: 3, borderRadius: 8 },
  tierPillText: { fontFamily: fonts.bold, fontSize: 11, letterSpacing: 1.4 },
  bigBar: { height: 10, borderRadius: 5, overflow: 'hidden' },
});
