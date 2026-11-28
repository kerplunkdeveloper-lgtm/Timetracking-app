import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown, useSharedValue, withDelay, withSpring, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { Confetti } from '@/components/Confetti';
import { Medal } from '@/components/Medal';
import { ProgressRing } from '@/components/ProgressRing';
import { toast } from '@/components/Toast';
import { Button, Card, IconButton, PressableScale, T } from '@/components/ui';
import { clock, dayLabel, human, timeOfDay } from '@/lib/format';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { KIND_INFO } from '@/lib/presets';
import { currentStreak } from '@/lib/stats';
import { haptic } from '@/services/haptics';
import { useAchievements } from '@/store/achievements';
import { useHistory } from '@/store/history';
import { useTimers } from '@/store/timers';
import { alpha, PHASE_COLORS } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const HEADLINES = ['Crushed it!', 'Workout complete', 'That’s how it’s done', 'Strong finish!', 'Another one in the bag'];

export default function SummaryScreen() {
  const { id, fresh, badges } = useLocalSearchParams<{ id: string; fresh?: string; badges?: string }>();
  const newBadges = (badges ?? '')
    .split(',')
    .map((b) => ACHIEVEMENTS.find((a) => a.id === b))
    .filter((a): a is (typeof ACHIEVEMENTS)[number] => !!a);
  const session = useHistory((s) => s.sessions.find((x) => x.id === id));
  const sessions = useHistory((s) => s.sessions);
  const { update, remove, restore } = useHistory.getState();
  const timerExists = useTimers((s) => s.timers.some((t) => t.id === session?.timerId));
  const { c, accentFor } = useTheme();
  const insets = useSafeAreaInsets();
  const isFresh = fresh === '1';

  const [note, setNote] = useState(session?.note ?? '');
  const [headline] = useState(() => HEADLINES[Math.floor(Math.random() * HEADLINES.length)]);
  const ring = useSharedValue(0);

  const ratio = session ? (session.totalRounds ? session.roundsCompleted / session.totalRounds : session.completed ? 1 : 0.5) : 0;
  useEffect(() => {
    ring.value = withDelay(250, withTiming(session?.completed ? 1 : Math.min(1, ratio), { duration: 1300 }));
  }, [ring, ratio, session?.completed]);

  if (!session) {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: c.bg }}>
        <T variant="heading">Session not found</T>
        <Button title="Close" variant="secondary" onPress={() => goBack()} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const a = accentFor(session.color);
  const streak = currentStreak(sessions);

  const close = () => {
    if (note !== (session.note ?? '')) update(session.id, { note: note.trim() || undefined });
    if (isFresh) router.dismissTo('/');
    else goBack();
  };

  const stats = [
    { icon: 'time', label: 'Active time', value: clock(session.activeSeconds), color: a.base },
    { icon: 'flash', label: 'Work', value: human(session.workSeconds), color: a.base },
    { icon: 'pause-circle', label: 'Rest', value: human(session.restSeconds), color: PHASE_COLORS.rest },
    { icon: 'flame', label: 'Calories', value: `${session.calories} kcal`, color: '#FF7A3D' },
    session.amrapRounds !== undefined
      ? { icon: 'infinite', label: 'AMRAP rounds', value: `${session.amrapRounds}`, color: PHASE_COLORS.setRest }
      : { icon: session.kind === 'workout' ? 'list' : 'repeat', label: session.kind === 'workout' ? 'Exercises' : 'Rounds', value: `${session.roundsCompleted}/${session.totalRounds}`, color: PHASE_COLORS.setRest },
    { icon: 'trending-up', label: 'Streak', value: `${streak} day${streak === 1 ? '' : 's'}`, color: PHASE_COLORS.prepare },
  ];

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: insets.top + 12, paddingBottom: insets.bottom + 30, paddingHorizontal: 18 }} keyboardShouldPersistTaps="handled">
        <View style={styles.topRow}>
          <IconButton name={isFresh ? 'close' : 'chevron-down'} onPress={close} accessibilityLabel="Close" size={40} />
          {!isFresh && (
            <IconButton
              name="trash-outline"
              color={c.danger}
              size={40}
              accessibilityLabel="Delete session"
              onPress={() => {
                const removed = remove(session.id);
                goBack();
                if (removed) toast({ message: 'Session deleted', icon: 'trash-outline', actionLabel: 'Undo', onAction: () => restore(removed) });
              }}
            />
          )}
        </View>

        <View style={{ alignItems: 'center', marginTop: 8 }}>
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <ProgressRing size={170} stroke={14} progress={ring} colors={a.gradient} track={alpha(c.text, 0.07)} knob={false}>
              <Animated.View entering={ZoomIn.delay(700).springify().damping(10)}>
                <Ionicons name={session.completed ? 'checkmark' : 'flag'} size={64} color={a.base} />
              </Animated.View>
            </ProgressRing>
          </Animated.View>
          <Animated.View entering={FadeInDown.delay(200).springify()} style={{ alignItems: 'center', marginTop: 18 }}>
            <T variant="display" style={{ textAlign: 'center' }}>{isFresh ? (session.completed ? headline : 'Good effort') : session.timerName}</T>
            <T variant="body" muted style={{ marginTop: 4, textAlign: 'center' }}>
              {isFresh ? session.timerName : `${KIND_INFO[session.kind].title}`} · {dayLabel(session.startedAt)}, {timeOfDay(session.startedAt)}
            </T>
            {!session.completed && (
              <View style={[styles.partial, { backgroundColor: alpha(PHASE_COLORS.prepare, 0.15) }]}>
                <T variant="caption" color={PHASE_COLORS.prepare}>Ended early</T>
              </View>
            )}
          </Animated.View>
        </View>

        {newBadges.length > 0 && (
          <Animated.View entering={FadeInDown.delay(450).springify()} style={[styles.badgeCard, { borderColor: alpha('#F0A020', 0.45) }]}>
            <LinearGradient colors={[alpha('#FFE27A', 0.22), alpha('#F0A020', 0.06)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
            <View style={styles.badgeHead}>
              <Ionicons name="trophy" size={16} color="#F0A020" />
              <T variant="overline" color="#F0A020">
                {newBadges.length === 1 ? 'Achievement unlocked' : `${newBadges.length} achievements unlocked`}
              </T>
            </View>
            {newBadges.slice(0, 3).map((b, i) => (
              <Animated.View key={b.id} entering={ZoomIn.delay(700 + i * 220).springify().damping(9)} style={styles.badgeRow}>
                <Medal icon={b.icon} tier={b.tier} unlocked size={56} />
                <View style={{ flex: 1 }}>
                  <T variant="heading">{b.title}</T>
                  <T variant="caption" muted>{b.description}</T>
                </View>
              </Animated.View>
            ))}
            {newBadges.length > 3 && (
              <T variant="caption" muted style={{ marginTop: 4 }}>+{newBadges.length - 3} more in your trophy case</T>
            )}
            <PressableScale onPress={() => router.push('/achievements')} style={styles.badgeLink}>
              <T variant="bodyStrong" color="#F0A020">View all achievements</T>
              <Ionicons name="arrow-forward" size={16} color="#F0A020" />
            </PressableScale>
          </Animated.View>
        )}

        <View style={styles.grid}>
          {stats.map((s, i) => (
            <Animated.View key={s.label} entering={FadeInDown.delay(300 + i * 70).springify()} style={styles.cell}>
              <Card style={{ padding: 14 }}>
                <View style={[styles.statIcon, { backgroundColor: alpha(s.color, 0.15) }]}>
                  <Ionicons name={s.icon as never} size={16} color={s.color} />
                </View>
                <T variant="heading" style={{ marginTop: 10, fontSize: 19 }} numberOfLines={1}>{s.value}</T>
                <T variant="caption" muted>{s.label}</T>
              </Card>
            </Animated.View>
          ))}
        </View>

        <Animated.View entering={FadeInDown.delay(750).springify()}>
          <Card style={{ marginTop: 6 }}>
            <T variant="overline" muted>How did it feel?</T>
            <View style={styles.stars}>
              {[1, 2, 3, 4, 5].map((n) => (
                <Star
                  key={n}
                  active={(session.rating ?? 0) >= n}
                  color={a.base}
                  faint={c.textFaint}
                  onPress={() => {
                    haptic.select();
                    update(session.id, { rating: n });
                    // A 5-star rating can unlock a badge right here.
                    const unlocked = useAchievements.getState().sync();
                    const first = ACHIEVEMENTS.find((x) => x.id === unlocked[0]);
                    if (first) {
                      haptic.success();
                      toast({ message: `Achievement unlocked: ${first.title}`, icon: 'trophy' });
                    }
                  }}
                />
              ))}
            </View>
            <TextInput
              value={note}
              onChangeText={setNote}
              onBlur={() => update(session.id, { note: note.trim() || undefined })}
              placeholder="Add a note — PRs, weights, how you felt…"
              placeholderTextColor={c.textFaint}
              multiline
              style={[styles.note, { color: c.text, backgroundColor: c.surfaceAlt }]}
            />
          </Card>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(850).springify()} style={{ gap: 10, marginTop: 20 }}>
          <Button title="Done" icon="checkmark" color={a.base} onPress={close} />
          {timerExists && session.timerId && (
            <Button
              title="Do it again"
              icon="refresh"
              variant="secondary"
              onPress={() => {
                if (note !== (session.note ?? '')) update(session.id, { note: note.trim() || undefined });
                router.replace({ pathname: '/run', params: { id: session.timerId! } });
              }}
            />
          )}
        </Animated.View>
      </ScrollView>
      {isFresh && session.completed && <Confetti colors={[...a.gradient, PHASE_COLORS.rest, PHASE_COLORS.prepare, '#FFFFFF']} />}
    </View>
  );
}

function Star({ active, color, faint, onPress }: { active: boolean; color: string; faint: string; onPress: () => void }) {
  const s = useSharedValue(1);
  return (
    <Pressable
      hitSlop={6}
      onPress={() => {
        s.value = 0.6;
        s.value = withSpring(1, { damping: 6, stiffness: 300 });
        onPress();
      }}
    >
      <Animated.View style={{ transform: [{ scale: s }] }}>
        <Ionicons name={active ? 'star' : 'star-outline'} size={34} color={active ? color : faint} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  topRow: { flexDirection: 'row', justifyContent: 'space-between' },
  partial: { marginTop: 10, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 8 },
  badgeCard: { borderRadius: 24, borderWidth: 1, padding: 16, marginTop: 24, overflow: 'hidden', gap: 12 },
  badgeHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  badgeRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  badgeLink: { flexDirection: 'row', alignItems: 'center', gap: 6, alignSelf: 'flex-start', marginTop: 2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -5, marginTop: 26, marginBottom: 8 },
  cell: { width: '50%', padding: 5 },
  statIcon: { width: 32, height: 32, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  stars: { flexDirection: 'row', gap: 10, marginVertical: 12 },
  note: { borderRadius: 16, padding: 14, minHeight: 80, fontFamily: fonts.regular, fontSize: 15, textAlignVertical: 'top' },
});
