import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useRootNavigationState } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition, useSharedValue, withTiming } from 'react-native-reanimated';

import { Avatar } from '@/components/Avatar';
import { ProgressRing } from '@/components/ProgressRing';
import { Screen } from '@/components/Screen';
import { SwipeRow } from '@/components/SwipeRow';
import { TimerCard } from '@/components/TimerCard';
import { toast } from '@/components/Toast';
import { Chip, IconButton, PressableScale, T } from '@/components/ui';
import { greeting } from '@/lib/format';
import { KIND_INFO, KIND_ORDER } from '@/lib/presets';
import { currentStreak, sessionsBetween, startOfWeek, totals } from '@/lib/stats';
import { haptic } from '@/services/haptics';
import { useHistory } from '@/store/history';
import { useProfile } from '@/store/profile';
import { useSettings } from '@/store/settings';
import { useTimers } from '@/store/timers';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import type { TimerKind } from '@/types';

let jumpedToWorkout = false;

type Filter = 'all' | 'favorites' | TimerKind;

export default function TimersScreen() {
  const { c, accent, accentFor, dark } = useTheme();
  const timers = useTimers((s) => s.timers);
  const { remove, restore, duplicate, toggleFavorite } = useTimers.getState();
  const sessions = useHistory((s) => s.sessions);
  const goal = useSettings((s) => s.weeklyGoalMinutes);
  const profileName = useProfile((p) => p.name);
  const promptDismissed = useProfile((p) => p.promptDismissed);
  const dismissPrompt = useProfile((p) => p.dismissPrompt);
  const [filter, setFilter] = useState<Filter>('all');
  const [weekStart] = useState(() => startOfWeek(Date.now()));

  const week = useMemo(() => totals(sessionsBetween(sessions, weekStart, Infinity)), [sessions, weekStart]);
  const streak = useMemo(() => currentStreak(sessions), [sessions]);
  const weekMinutes = Math.round(week.seconds / 60);
  const goalProgress = useSharedValue(0);
  useEffect(() => {
    goalProgress.value = withTiming(Math.min(1, weekMinutes / Math.max(1, goal)), { duration: 1200 });
  }, [weekMinutes, goal, goalProgress]);

  const lastUsed = useMemo(
    () => [...timers].filter((t) => t.lastUsedAt).sort((a, b) => (b.lastUsedAt ?? 0) - (a.lastUsedAt ?? 0))[0],
    [timers],
  );

  const kindsPresent = useMemo(() => KIND_ORDER.filter((k) => timers.some((t) => t.kind === k)), [timers]);
  const visible = useMemo(() => {
    const list = filter === 'all' ? timers : filter === 'favorites' ? timers.filter((t) => t.favorite) : timers.filter((t) => t.kind === filter);
    return [...list].sort((a, b) => Number(b.favorite) - Number(a.favorite));
  }, [timers, filter]);

  const start = (id: string) => router.push({ pathname: '/run', params: { id } });

  // App opened in Home Workout mode: land on Training once (settings are hydrated before tabs mount).
  // One-time jump to Training when the app was last used in Home Workout mode.
  // Waits until the root navigator is mounted and settings are hydrated —
  // navigating earlier throws "Attempted to navigate before mounting".
  const navReady = !!useRootNavigationState()?.key;
  useEffect(() => {
    if (!navReady || jumpedToWorkout) return;
    const go = () => {
      if (jumpedToWorkout) return;
      jumpedToWorkout = true;
      const mode = useSettings.getState().appMode;
      if (mode === 'timers') return;
      requestAnimationFrame(() => {
        try {
          router.navigate(mode === 'walking' ? '/walking' : '/workout');
        } catch {}
      });
    };
    if (useSettings.persist.hasHydrated()) go();
    else return useSettings.persist.onFinishHydration(go);
  }, [navReady]);

  return (
    <Screen
      eyebrow={profileName ? `${greeting()}, ${profileName.split(' ')[0]}` : greeting()}
      title="Your Timers"
      right={
        <>
          <IconButton name="add" accessibilityLabel="New timer" onPress={() => router.push('/editor')} bg={alpha(accent.base, 0.15)} color={accent.base} size={38} iconSize={22} />
          <PressableScale onPress={() => router.push('/profile')} scaleTo={0.9} accessibilityLabel="Your profile">
            <Avatar size={38} />
          </PressableScale>
        </>
      }
    >
      {!profileName && !promptDismissed && (
        <Animated.View entering={FadeInDown.springify()} exiting={FadeOut.duration(150)}>
          <PressableScale onPress={() => router.push('/profile')} scaleTo={0.98} style={[styles.prompt, { backgroundColor: c.surface, borderColor: alpha(accent.base, 0.4) }]}>
            <Avatar size={44} />
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Make it yours</T>
              <T variant="caption" muted>Add your name and a profile photo</T>
            </View>
            <IconButton name="close" size={30} iconSize={16} onPress={dismissPrompt} accessibilityLabel="Dismiss" />
          </PressableScale>
        </Animated.View>
      )}

      {/* Hero: weekly goal + streak + resume */}
      <Animated.View entering={FadeInDown.duration(500).springify()}>
        <LinearGradient
          colors={dark ? ['#1B1B26', '#121219'] : ['#FFFFFF', '#F1F1F6']}
          style={[styles.hero, { borderColor: c.border }]}
        >
          <LinearGradient
            colors={[alpha(accent.gradient[0], 0.28), alpha(accent.gradient[1], 0)]}
            start={{ x: 1, y: 0 }}
            end={{ x: 0.2, y: 1 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroTop}>
            <ProgressRing size={96} stroke={10} progress={goalProgress} colors={accent.gradient} track={alpha(c.text, 0.08)} knob={false}>
              <T variant="heading" style={{ fontSize: 20 }}>{weekMinutes}</T>
              <T variant="caption" muted style={{ fontSize: 10, marginTop: -2 }}>/ {goal} min</T>
            </ProgressRing>
            <View style={{ flex: 1, gap: 10 }}>
              <T variant="overline" muted>This week</T>
              <View style={styles.statsRow}>
                <Stat icon="flame" color="#FF7A3D" value={`${streak}`} label="day streak" />
                <Stat icon="barbell" color={accent.base} value={`${week.count}`} label="sessions" />
                <Stat icon="nutrition" color="#2BD9A0" value={`${week.calories}`} label="kcal" />
              </View>
            </View>
          </View>
          {lastUsed && (
            <PressableScale onPress={() => start(lastUsed.id)} style={[styles.resume, { backgroundColor: alpha(c.text, dark ? 0.06 : 0.04) }]}>
              <View style={[styles.resumeIcon, { backgroundColor: accentFor(lastUsed.color).base }]}>
                <Ionicons name="play" size={14} color={accentFor(lastUsed.color).on} style={{ marginLeft: 2 }} />
              </View>
              <View style={{ flex: 1 }}>
                <T variant="caption" muted>Jump back in</T>
                <T variant="bodyStrong" numberOfLines={1}>{lastUsed.name}</T>
              </View>
              <Ionicons name="arrow-forward" size={18} color={c.textMuted} />
            </PressableScale>
          )}
        </LinearGradient>
      </Animated.View>

      {/* Quick create */}
      <View style={styles.sectionHead}>
        <T variant="overline" muted>Quick create</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10, paddingRight: 18 }} style={{ marginHorizontal: -18, paddingLeft: 18 }}>
        {KIND_ORDER.map((k, i) => {
          const info = KIND_INFO[k];
          const a = accentFor(info.color);
          return (
            <Animated.View key={k} entering={FadeInDown.delay(80 + i * 45).springify()}>
              <PressableScale
                onPress={() => router.push({ pathname: '/editor', params: { kind: k } })}
                style={[styles.kind, { backgroundColor: c.surface, borderColor: c.border }]}
              >
                <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.kindIcon}>
                  <Ionicons name={info.icon as never} size={18} color={a.on} />
                </LinearGradient>
                <T variant="bodyStrong">{info.title}</T>
                <T variant="caption" muted numberOfLines={2} style={{ fontSize: 11, lineHeight: 14 }}>
                  {info.tagline}
                </T>
              </PressableScale>
            </Animated.View>
          );
        })}
      </ScrollView>

      {/* Filters */}
      <View style={[styles.sectionHead, { marginTop: 26 }]}>
        <T variant="overline" muted>My timers · {timers.length}</T>
        <T variant="caption" faint>Swipe ← for actions</T>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 18 }} style={{ marginHorizontal: -18, paddingLeft: 18, marginBottom: 10 }}>
        <Chip label="All" active={filter === 'all'} onPress={() => setFilter('all')} />
        <Chip label="Favorites" icon="star" active={filter === 'favorites'} onPress={() => setFilter('favorites')} />
        {kindsPresent.map((k) => (
          <Chip key={k} label={KIND_INFO[k].title} active={filter === k} onPress={() => setFilter(k)} />
        ))}
      </ScrollView>

      {visible.length === 0 ? (
        <Animated.View entering={FadeInDown} style={[styles.empty, { borderColor: c.border }]}>
          <Ionicons name={filter === 'favorites' ? 'star-outline' : 'timer-outline'} size={34} color={c.textFaint} />
          <T variant="bodyStrong" style={{ marginTop: 10 }}>
            {filter === 'favorites' ? 'No favorites yet' : 'No timers here'}
          </T>
          <T variant="caption" muted style={{ textAlign: 'center', marginTop: 4 }}>
            {filter === 'favorites' ? 'Long-press any timer to star it.' : 'Tap + to build your first workout.'}
          </T>
        </Animated.View>
      ) : (
        visible.map((t, i) => (
          <Animated.View key={t.id} entering={FadeInDown.delay(Math.min(i, 8) * 50).springify()} layout={LinearTransition.springify().damping(18)}>
            <SwipeRow
              actions={[
                {
                  icon: 'copy-outline',
                  color: '#5B6BFF',
                  label: 'Duplicate',
                  onPress: () => {
                    duplicate(t.id);
                    toast({ message: `Duplicated “${t.name}”`, icon: 'copy-outline' });
                  },
                },
                {
                  icon: 'trash-outline',
                  color: c.danger,
                  label: 'Delete',
                  destructive: true,
                  onPress: () => {
                    const removed = remove(t.id);
                    if (removed)
                      toast({ message: `Deleted “${removed.name}”`, icon: 'trash-outline', actionLabel: 'Undo', onAction: () => restore(removed) });
                  },
                },
              ]}
            >
              <TimerCard
                timer={t}
                onPress={() => router.push({ pathname: '/editor', params: { id: t.id } })}
                onPlay={() => start(t.id)}
                onLongPress={() => {
                  haptic.heavy();
                  toggleFavorite(t.id);
                  toast({ message: t.favorite ? 'Removed from favorites' : 'Added to favorites', icon: t.favorite ? 'star-outline' : 'star' });
                }}
              />
            </SwipeRow>
          </Animated.View>
        ))
      )}
    </Screen>
  );
}

function Stat({ icon, color, value, label }: { icon: string; color: string; value: string; label: string }) {
  return (
    <View style={{ flex: 1 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
        <Ionicons name={icon as never} size={14} color={color} />
        <T variant="heading" style={{ fontSize: 19 }}>{value}</T>
      </View>
      <T variant="caption" muted style={{ fontSize: 11 }}>{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  prompt: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, paddingRight: 8, borderRadius: 20, borderWidth: 1, marginBottom: 14 },
  hero: { borderRadius: 28, padding: 18, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden', gap: 16 },
  heroTop: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  statsRow: { flexDirection: 'row', gap: 8 },
  resume: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18 },
  resumeIcon: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 24, marginBottom: 10, paddingHorizontal: 4 },
  kind: { width: 128, padding: 14, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, gap: 6, height: 132 },
  kindIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 4 },
  empty: { alignItems: 'center', padding: 32, borderRadius: 24, borderWidth: 1, borderStyle: 'dashed' },
});
