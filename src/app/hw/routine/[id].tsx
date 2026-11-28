import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, interpolate, useAnimatedScrollHandler, useAnimatedStyle, useSharedValue } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { BottomSheet } from '@/components/BottomSheet';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { Stepper } from '@/components/Stepper';
import { Button, IconButton, PressableScale, Row, Segmented, T, Toggle } from '@/components/ui';
import { ExerciseInfo } from '@/components/workout/ExerciseInfo';
import { LevelBars } from '@/components/workout/RoutineCard';
import { previewMusic } from '@/services/audio';
import { MUSIC_TRACKS } from '@/services/soundLibrary';
import { useSettings } from '@/store/settings';
import { useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { amountLabel, type Exercise, exerciseById } from '@/workout/exercises';
import { getRoutine, routineCalories, routineSeconds, sections } from '@/workout/plans';

const HERO = 340;

export default function RoutineScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  // Subscribe so edits / custom changes re-render this screen.
  useWorkout((s) => s.overrides[id ?? '']);
  useWorkout((s) => s.custom);
  useWorkout((s) => s.profile);
  const routine = getRoutine(id ?? '');
  const { c, accentFor, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const rest = useWorkout((s) => s.restSeconds);
  const ready = useWorkout((s) => s.readySeconds);
  const gender = useWorkout((s) => s.profile.gender);
  const voiceOn = useSettings((s) => s.voiceEnabled);
  const musicOn = useSettings((s) => s.musicEnabled);
  const musicTrack = useSettings((s) => s.musicTrack);
  const weight = useSettings((s) => s.bodyWeightKg);
  const done = useWorkout((s) => (routine ? s.completions[routine.id] ?? 0 : 0));
  const [info, setInfo] = useState<{ e: Exercise; amount: number } | null>(null);
  const [settings, setSettings] = useState(false);
  const [heroIdx, setHeroIdx] = useState(0);
  const y = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((e) => {
    y.value = e.contentOffset.y;
  });

  useEffect(() => {
    if (!routine) return;
    const t = setInterval(() => setHeroIdx((i) => (i + 1) % routine.items.length), 3400);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routine?.id, routine?.items.length]);

  const heroStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: interpolate(y.value, [-100, 0, HERO], [-50, 0, HERO * 0.45]) }, { scale: interpolate(y.value, [-120, 0], [1.25, 1], 'clamp') }],
    opacity: interpolate(y.value, [0, HERO * 0.8], [1, 0.2], 'clamp'),
  }));

  if (!routine) {
    return (
      <View style={{ flex: 1, backgroundColor: c.bg, alignItems: 'center', justifyContent: 'center' }}>
        <T variant="heading">Workout not found</T>
        <Button title="Go back" variant="secondary" onPress={() => goBack()} style={{ marginTop: 16 }} />
      </View>
    );
  }

  const a = accentFor(routine.color);
  const hero = exerciseById(routine.items[heroIdx % routine.items.length]?.id)!;
  const seconds = routineSeconds(routine, rest, ready);
  const groups = sections(routine);
  const big = routine.day ? `DAY ${routine.day}` : routine.title;

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Parallax hero */}
      <Animated.View style={[styles.hero, { height: HERO + insets.top }, heroStyle]}>
        <LinearGradient colors={[alpha(a.gradient[0], dark ? 0.55 : 0.4), alpha(a.gradient[1], dark ? 0.25 : 0.18)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <View style={[styles.glow, { backgroundColor: alpha(a.gradient[0], 0.35) }]} />
        <Animated.View key={hero.id} entering={FadeIn.duration(500)} style={{ marginTop: insets.top + 10 }}>
          <ExerciseFigure exercise={hero} size={HERO - 30} gender={gender} />
        </Animated.View>
      </Animated.View>

      <View style={[styles.topBar, { paddingTop: insets.top + 8 }]}>
        <IconButton name="arrow-back" onPress={() => goBack()} size={40} bg={alpha('#000000', 0.35)} color="#fff" accessibilityLabel="Back" />
        <IconButton name="options" onPress={() => setSettings(true)} size={40} bg={alpha('#000000', 0.35)} color="#fff" accessibilityLabel="Workout settings" />
      </View>

      <Animated.ScrollView onScroll={onScroll} scrollEventThrottle={16} contentContainerStyle={{ paddingTop: HERO + insets.top - 34, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        <View style={[styles.sheet, { backgroundColor: c.bg }]}>
          <Animated.View entering={FadeInDown.springify()} style={styles.titleRow}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.big, { color: c.text }]} numberOfLines={2}>{big}</Text>
              {routine.day ? <T variant="bodyStrong" muted>{routine.subtitle}</T> : <T variant="body" muted>{routine.subtitle}</T>}
            </View>
            {routine.level && <LevelBars level={routine.level} color={a.base} />}
          </Animated.View>

          <View style={styles.meta}>
            <View style={styles.metaItem}><Ionicons name="timer-outline" size={18} color={c.textMuted} /><Text style={[styles.metaText, { color: c.text }]}>{Math.max(1, Math.round(seconds / 60))} mins</Text></View>
            <View style={styles.metaItem}><Ionicons name="flame-outline" size={18} color={c.textMuted} /><Text style={[styles.metaText, { color: c.text }]}>{routine.items.length} Exercises</Text></View>
            <View style={styles.metaItem}><Ionicons name="nutrition-outline" size={18} color={c.textMuted} /><Text style={[styles.metaText, { color: c.text }]}>~{routineCalories(routine, weight)} kcal</Text></View>
          </View>

          <PressableScale onPress={() => router.push({ pathname: '/hw/play', params: { id: routine.id } })} scaleTo={0.97} style={[styles.start, { shadowColor: a.base }]}>
            <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={styles.startInner}>
              <Text style={[styles.startText, { color: a.on }]}>{done ? 'Start again' : 'Start'}</Text>
            </LinearGradient>
          </PressableScale>
          {done > 0 && <T variant="caption" muted style={{ textAlign: 'center', marginTop: 8 }}>Completed {done}× · great consistency!</T>}

          <View style={styles.exHead}>
            <Text style={[styles.exTitle, { color: c.text }]}>Exercises</Text>
            <PressableScale onPress={() => router.push({ pathname: '/hw/edit/[id]', params: { id: routine.id } })} style={styles.edit} accessibilityLabel="Edit plan">
              <T variant="bodyStrong" color={a.base}>Edit</T>
              <Ionicons name="chevron-forward" size={16} color={a.base} />
            </PressableScale>
          </View>
          {routine.edited && <T variant="caption" muted style={{ marginTop: -6, marginBottom: 6 }}>Customised by you</T>}

          {groups.map((g) => (
            <View key={g.key}>
              <Text style={[styles.section, { color: c.text }]}>{g.title}</Text>
              {g.items.map(({ item, index }) => {
                const e = exerciseById(item.id)!;
                return (
                  <Animated.View key={`${item.id}-${index}`} entering={FadeInDown.delay(Math.min(index, 8) * 40).springify()}>
                    <PressableScale onPress={() => setInfo({ e, amount: item.amount })} scaleTo={0.98} style={styles.row}>
                      <View style={[styles.thumb, { backgroundColor: alpha(a.base, 0.08) }]}>
                        <ExerciseFigure exercise={e} size={74} playing={false} ground={false} gender={gender} />
                      </View>
                      <View style={[styles.rowBody, { borderBottomColor: c.border }]}>
                        <View style={{ flex: 1 }}>
                          <Text style={[styles.exName, { color: c.text }]}>{e.name}</Text>
                          <Text style={[styles.exAmount, { color: c.textMuted }]}>{amountLabel(e, item.amount)}</Text>
                        </View>
                        <Ionicons name="information-circle-outline" size={20} color={c.textFaint} />
                      </View>
                    </PressableScale>
                  </Animated.View>
                );
              })}
            </View>
          ))}
        </View>
      </Animated.ScrollView>

      <BottomSheet visible={!!info} onClose={() => setInfo(null)}>
        {info && (
          <ScrollView style={{ maxHeight: 560 }} showsVerticalScrollIndicator={false}>
            <ExerciseInfo exercise={info.e} amount={info.amount} figureSize={190} />
          </ScrollView>
        )}
      </BottomSheet>

      <BottomSheet visible={settings} onClose={() => setSettings(false)} title="Workout Settings">
        <View style={{ paddingBottom: 6 }}>
          <T variant="overline" muted style={{ marginBottom: 8 }}>Coach</T>
          <Segmented
            value={gender}
            onChange={(g) => useWorkout.getState().setProfile({ gender: g })}
            options={[
              { value: 'male', label: 'Man', icon: 'man' },
              { value: 'female', label: 'Woman', icon: 'woman' },
            ]}
          />
          <Row icon="cafe" title="Rest timer" subtitle="Seconds between exercises" right={<Stepper value={rest} onChange={(v) => useWorkout.getState().set({ restSeconds: v })} min={0} max={120} step={5} />} />
          <Row icon="hourglass" title="Get-ready countdown" subtitle="Seconds" right={<Stepper value={ready} onChange={(v) => useWorkout.getState().set({ readySeconds: v })} min={3} max={30} />} />
          <Row icon="mic" title="Voice coach" right={<Toggle value={voiceOn} onChange={(v) => useSettings.getState().set('voiceEnabled', v)} />} />
          <Row icon="musical-notes" title="Workout music" subtitle={musicOn ? `${MUSIC_TRACKS.find((m) => m.id === musicTrack)?.name} · ${MUSIC_TRACKS.find((m) => m.id === musicTrack)?.genre}` : 'Off'} right={<Toggle value={musicOn} onChange={(v) => useSettings.getState().set('musicEnabled', v)} />} />
          {musicOn && (
            <View style={styles.tracks}>
              {MUSIC_TRACKS.map((m) => {
                const active = m.id === musicTrack;
                return (
                  <PressableScale key={m.id} onPress={() => { useSettings.getState().set('musicTrack', m.id); previewMusic(m.id, 0.5); }} scaleTo={0.92} style={[styles.track, { backgroundColor: active ? alpha(a.base, 0.16) : c.surfaceAlt, borderColor: active ? a.base : 'transparent' }]}>
                    <Ionicons name={m.icon as never} size={16} color={active ? a.base : c.textMuted} />
                    <Text style={[styles.trackText, { color: active ? a.base : c.text }]}>{m.name}</Text>
                  </PressableScale>
                );
              })}
            </View>
          )}
          <Row icon="musical-notes" title="Sound options" last onPress={() => { setSettings(false); router.push('/sound-settings'); }} />
          <Button title="Done" onPress={() => setSettings(false)} color={a.base} style={{ marginTop: 10 }} />
        </View>
      </BottomSheet>
    </View>
  );
}


const styles = StyleSheet.create({
  hero: { position: 'absolute', left: 0, right: 0, top: 0, alignItems: 'center', overflow: 'hidden' },
  glow: { position: 'absolute', width: 320, height: 320, borderRadius: 160, top: 60 },
  topBar: { position: 'absolute', left: 0, right: 0, top: 0, flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 18, zIndex: 5 },
  sheet: { borderTopLeftRadius: 32, borderTopRightRadius: 32, paddingHorizontal: 20, paddingTop: 24, minHeight: 600 },
  titleRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  big: { fontFamily: fonts.bold, fontSize: 38, lineHeight: 46, letterSpacing: 0.5 },
  meta: { flexDirection: 'row', gap: 18, marginTop: 10, flexWrap: 'wrap' },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  metaText: { fontFamily: fonts.semibold, fontSize: 16 },
  start: { marginTop: 22, borderRadius: 32, shadowOpacity: 0.4, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  startInner: { height: 62, borderRadius: 32, alignItems: 'center', justifyContent: 'center' },
  startText: { fontFamily: fonts.bold, fontSize: 22, letterSpacing: 1 },
  exHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 6 },
  exTitle: { fontFamily: fonts.bold, fontSize: 22 },
  edit: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  section: { fontFamily: fonts.semibold, fontSize: 18, marginTop: 16, marginBottom: 6 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  thumb: { width: 78, height: 78, borderRadius: 16, alignItems: 'center', justifyContent: 'center', marginVertical: 6 },
  rowBody: { flex: 1, flexDirection: 'row', alignItems: 'center', alignSelf: 'stretch', borderBottomWidth: StyleSheet.hairlineWidth },
  exName: { fontFamily: fonts.semibold, fontSize: 17 },
  tracks: { flexDirection: 'row', gap: 6, paddingBottom: 8 },
  track: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 10, borderRadius: 14, borderWidth: 1.5 },
  trackText: { fontFamily: fonts.semibold, fontSize: 12 },
  exAmount: { fontFamily: fonts.medium, fontSize: 15, marginTop: 4 },
});
