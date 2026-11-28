import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, LinearTransition, useSharedValue, withTiming, ZoomIn } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { BottomSheet } from '@/components/BottomSheet';
import { toast } from '@/components/Toast';
import { ProgressRing } from '@/components/ProgressRing';
import { IconButton, PressableScale, Segmented, T } from '@/components/ui';
import { dayShort, monthShort, startOfDay } from '@/lib/format';
import { ACHIEVEMENTS } from '@/lib/achievements';
import { haptic } from '@/services/haptics';
import { useAchievements } from '@/store/achievements';
import { type MealSlot, useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import { CONDITIONS, conditionById, dateKey, type DietType, type Meal, mealById, mealsFor, SLOTS, suggestedMeal, TAG_LABEL } from '@/workout/diet';
import { isPlanRestDay, PLAN_DAYS, planDay } from '@/workout/plans';

const DAY = 86400000;

export default function DietScreen() {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useWorkout((s) => s.profile);
  const slotsByDate = useWorkout((s) => s.dietSlots);
  const checks = useWorkout((s) => s.dietChecks);
  const waterByDate = useWorkout((s) => s.water);
  const [selected, setSelected] = useState(() => startOfDay(Date.now()));
  const [weekStart, setWeekStart] = useState(() => {
    const d = startOfDay(Date.now());
    return d - ((new Date(d).getDay() + 6) % 7) * DAY;
  });
  const [picker, setPicker] = useState<MealSlot | null>(null);
  const [condSheet, setCondSheet] = useState(false);

  const cond = conditionById(profile.condition);
  const diet = profile.diet as DietType;
  const key = dateKey(selected);
  const dayIndex = Math.floor(selected / DAY);
  const assigned = useMemo(() => slotsByDate[key] ?? {}, [slotsByDate, key]);
  const water = waterByDate[key] ?? 0;
  const target = cond.calories[profile.gender];

  const meals = useMemo(
    () =>
      SLOTS.map((s) => {
        const id = assigned[s.id];
        const meal = (id && mealById(id)) || suggestedMeal(s.id, profile.condition, diet, dayIndex + SLOTS.indexOf(s));
        return { slot: s, meal, custom: !!id, eaten: !!checks[`${key}:${s.id}`] };
      }),
    [assigned, profile.condition, diet, dayIndex, checks, key],
  );
  const eatenKcal = meals.reduce((a, m) => a + (m.eaten && m.meal ? m.meal.kcal : 0), 0);
  const planKcal = meals.reduce((a, m) => a + (m.meal?.kcal ?? 0), 0);
  const ring = useSharedValue(0);
  useEffect(() => {
    ring.value = withTiming(Math.min(1, eatenKcal / Math.max(1, target)), { duration: 700 });
  }, [eatenKcal, target, ring]);

  // Workout for the selected date from My Plan.
  const planDayNum = Math.floor((selected - profile.planStart) / DAY) + 1;
  const workout = profile.onboarded && planDayNum >= 1 && planDayNum <= PLAN_DAYS ? planDay(profile, planDayNum) : undefined;
  const isRest = profile.onboarded && planDayNum >= 1 && planDayNum <= PLAN_DAYS && isPlanRestDay(planDayNum, profile.daysPerWeek);

  const week = useMemo(() => Array.from({ length: 7 }, (_, i) => weekStart + i * DAY), [weekStart]);
  const today = useMemo(() => startOfDay(Date.now()), []);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton name="chevron-back" onPress={() => goBack()} size={40} accessibilityLabel="Back" />
        <T variant="heading">Diet Plan</T>
        <IconButton name="help-circle-outline" onPress={() => router.push('/hw/faq')} size={40} accessibilityLabel="Diet FAQ" />
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {/* Condition + preference */}
        <PressableScale onPress={() => setCondSheet(true)} scaleTo={0.98} style={[styles.cond, { borderColor: alpha(cond.color, 0.5) }]}>
          <LinearGradient colors={[alpha(cond.color, 0.22), alpha(cond.color, 0.05)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
          <View style={[styles.condIcon, { backgroundColor: alpha(cond.color, 0.2) }]}>
            <Ionicons name={cond.icon as never} size={22} color={cond.color} />
          </View>
          <View style={{ flex: 1 }}>
            <T variant="overline" muted>Plan for</T>
            <Text style={[styles.condTitle, { color: c.text }]}>{cond.title}</Text>
            <T variant="caption" muted numberOfLines={2}>{cond.summary}</T>
          </View>
          <Ionicons name="swap-horizontal" size={18} color={c.textMuted} />
        </PressableScale>

        <View style={{ marginTop: 12 }}>
          <Segmented
            value={diet}
            onChange={(v) => useWorkout.getState().setProfile({ diet: v })}
            options={[
              { value: 'veg', label: 'Veg', icon: 'leaf' },
              { value: 'egg', label: 'Egg', icon: 'egg' },
              { value: 'nonveg', label: 'Non-veg', icon: 'fish' },
            ]}
          />
        </View>

        {/* Week calendar */}
        <View style={styles.weekHead}>
          <IconButton name="chevron-back" size={32} iconSize={16} onPress={() => setWeekStart((w) => w - 7 * DAY)} accessibilityLabel="Previous week" />
          <T variant="bodyStrong">{monthShort(new Date(weekStart).getMonth())} {new Date(weekStart).getDate()} – {new Date(weekStart + 6 * DAY).getDate()}</T>
          <IconButton name="chevron-forward" size={32} iconSize={16} onPress={() => setWeekStart((w) => w + 7 * DAY)} accessibilityLabel="Next week" />
        </View>
        <View style={styles.week}>
          {week.map((d) => {
            const active = d === selected;
            const k = dateKey(d);
            const done = SLOTS.filter((s) => checks[`${k}:${s.id}`]).length;
            return (
              <PressableScale key={d} onPress={() => { haptic.select(); setSelected(d); }} scaleTo={0.9} style={[styles.dayCell, { backgroundColor: active ? accent.base : c.surface, borderColor: d === today ? accent.base : c.border }]}>
                <Text style={[styles.dayName, { color: active ? accent.on : c.textMuted }]}>{dayShort(new Date(d).getDay())}</Text>
                <Text style={[styles.dayNum, { color: active ? accent.on : c.text }]}>{new Date(d).getDate()}</Text>
                <View style={styles.dots}>
                  {SLOTS.map((s, i) => (
                    <View key={s.id} style={[styles.dotMini, { backgroundColor: i < done ? (active ? accent.on : accent.base) : alpha(active ? accent.on : c.text, 0.18) }]} />
                  ))}
                </View>
              </PressableScale>
            );
          })}
        </View>

        {/* Summary */}
        <Animated.View key={key} entering={FadeIn.duration(250)} style={[styles.summary, { backgroundColor: c.surface, borderColor: c.border }]}>
          <ProgressRing size={96} stroke={9} progress={ring} colors={accent.gradient} track={alpha(c.text, 0.07)} knob={false}>
            <Text style={[styles.kcal, { color: c.text }]}>{eatenKcal}</Text>
            <T variant="caption" muted style={{ fontSize: 10, marginTop: -2 }}>/ {target} kcal</T>
          </ProgressRing>
          <View style={{ flex: 1, gap: 8 }}>
            <T variant="caption" muted>Planned today · {planKcal} kcal</T>
            <T variant="overline" muted>Water · {water}/{cond.water} glasses</T>
            <View style={styles.waterRow}>
              {Array.from({ length: cond.water }, (_, i) => (
                <PressableScale key={i} onPress={() => { haptic.light(); useWorkout.getState().setWater(key, i < water ? i : i + 1); }} scaleTo={0.8} accessibilityLabel={`Glass ${i + 1}`}>
                  <Ionicons name={i < water ? 'water' : 'water-outline'} size={20} color={i < water ? '#4FA3FF' : c.textFaint} />
                </PressableScale>
              ))}
            </View>
          </View>
        </Animated.View>

        {/* Workout of the day */}
        {profile.onboarded && (workout || isRest) && (
          <PressableScale
            onPress={() => workout && router.push({ pathname: '/hw/routine/[id]', params: { id: workout.id } })}
            scaleTo={0.98}
            style={[styles.workout, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <View style={[styles.condIcon, { backgroundColor: alpha(accent.base, 0.15) }]}>
              <Ionicons name={isRest ? 'cafe' : 'barbell'} size={20} color={accent.base} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="overline" muted>Workout · Day {planDayNum}</T>
              <T variant="bodyStrong">{isRest ? 'Rest & recovery day' : `${workout!.items.length} exercises · My Plan`}</T>
            </View>
            {!isRest && <Ionicons name="play-circle" size={28} color={accent.base} />}
          </PressableScale>
        )}

        {/* Meal slots */}
        <T variant="overline" muted style={{ marginTop: 20, marginBottom: 10, marginLeft: 4 }}>Meals · tap to change</T>
        {meals.map(({ slot, meal, custom, eaten }, i) => (
          <Animated.View key={`${key}-${slot.id}`} entering={FadeInDown.delay(i * 50).springify()} layout={LinearTransition}>
            <View style={[styles.meal, { backgroundColor: c.surface, borderColor: eaten ? alpha(c.success, 0.5) : c.border }]}>
              <View style={styles.timeCol}>
                <Ionicons name={slot.icon as never} size={18} color={accent.base} />
                <T variant="caption" muted style={{ fontSize: 10 }}>{slot.time}</T>
              </View>
              <PressableScale onPress={() => setPicker(slot.id)} scaleTo={0.98} style={{ flex: 1 }}>
                <T variant="overline" muted>{slot.title}{custom ? ' · assigned' : ''}</T>
                <T variant="bodyStrong" numberOfLines={2} style={{ textDecorationLine: eaten ? 'line-through' : 'none' }}>{meal?.name ?? 'Pick a meal'}</T>
                {meal && (
                  <View style={styles.tags}>
                    <Text style={[styles.kcalTag, { color: accent.base }]}>{meal.kcal} kcal</Text>
                    {meal.tags.filter((t) => t !== 'soy' && t !== 'crucifer').slice(0, 2).map((t) => (
                      <View key={t} style={[styles.tag, { backgroundColor: c.surfaceAlt }]}>
                        <Text style={[styles.tagText, { color: c.textMuted }]}>{TAG_LABEL[t]}</Text>
                      </View>
                    ))}
                  </View>
                )}
              </PressableScale>
              <PressableScale
                onPress={() => {
                  haptic.success();
                  useWorkout.getState().toggleDiet(`${key}:${slot.id}`);
                  const fresh = useAchievements.getState().sync();
                  const first = ACHIEVEMENTS.find((x) => x.id === fresh[0]);
                  if (first) toast({ message: `Achievement unlocked: ${first.title}`, icon: 'trophy' });
                }}
                scaleTo={0.85}
                accessibilityLabel={eaten ? 'Mark not eaten' : 'Mark eaten'}
                style={[styles.eat, { backgroundColor: eaten ? c.success : 'transparent', borderColor: eaten ? c.success : alpha(c.text, 0.2) }]}
              >
                {eaten && <Animated.View entering={ZoomIn}><Ionicons name="checkmark" size={18} color="#fff" /></Animated.View>}
              </PressableScale>
            </View>
          </Animated.View>
        ))}

        {/* Guidance */}
        <View style={[styles.guide, { backgroundColor: c.surface, borderColor: c.border }]}>
          <T variant="overline" color={c.success}>Do</T>
          {cond.dos.map((d) => (
            <View key={d} style={styles.guideRow}><Ionicons name="checkmark-circle" size={16} color={c.success} /><T variant="body" style={{ flex: 1 }}>{d}</T></View>
          ))}
          <T variant="overline" color={c.danger} style={{ marginTop: 12 }}>Limit / avoid</T>
          {cond.avoid.map((d) => (
            <View key={d} style={styles.guideRow}><Ionicons name="close-circle" size={16} color={c.danger} /><T variant="body" style={{ flex: 1 }}>{d}</T></View>
          ))}
        </View>
        <View style={[styles.disclaimer, { backgroundColor: alpha('#F5B83D', 0.12) }]}>
          <Ionicons name="medkit-outline" size={16} color="#F5B83D" />
          <T variant="caption" style={{ flex: 1 }}>
            These are general wellness suggestions, not medical advice. If you have a health condition, are pregnant or take medication, follow your doctor’s or a registered dietitian’s guidance.
          </T>
        </View>
      </ScrollView>

      {/* Meal picker */}
      <BottomSheet visible={!!picker} onClose={() => setPicker(null)} title={SLOTS.find((s) => s.id === picker)?.title} subtitle={`Suited to ${cond.title.toLowerCase()} · ${diet === 'veg' ? 'vegetarian' : diet === 'egg' ? 'eggetarian' : 'non-veg'}`}>
        <ScrollView style={{ maxHeight: 440 }} showsVerticalScrollIndicator={false}>
          {picker &&
            mealsFor(picker, profile.condition, diet).map((m: Meal) => {
              const active = meals.find((x) => x.slot.id === picker)?.meal?.id === m.id;
              return (
                <PressableScale
                  key={m.id}
                  onPress={() => { haptic.select(); useWorkout.getState().assignMeal(key, picker, m.id); setPicker(null); }}
                  scaleTo={0.98}
                  style={[styles.pick, { backgroundColor: active ? alpha(accent.base, 0.12) : c.surfaceAlt, borderColor: active ? accent.base : 'transparent' }]}
                >
                  <View style={{ flex: 1 }}>
                    <T variant="bodyStrong">{m.name}</T>
                    <T variant="caption" muted>{m.kcal} kcal · {m.tags.filter((t) => t !== 'soy' && t !== 'crucifer').map((t) => TAG_LABEL[t]).join(' · ')}</T>
                  </View>
                  {active && <Ionicons name="checkmark-circle" size={22} color={accent.base} />}
                </PressableScale>
              );
            })}
          {picker && assigned[picker] && (
            <PressableScale onPress={() => { useWorkout.getState().assignMeal(key, picker, null); setPicker(null); }} style={styles.resetPick}>
              <Ionicons name="refresh" size={16} color={c.textMuted} />
              <T variant="bodyStrong" muted>Use suggested meal</T>
            </PressableScale>
          )}
        </ScrollView>
      </BottomSheet>

      {/* Condition picker */}
      <BottomSheet visible={condSheet} onClose={() => setCondSheet(false)} title="Health condition" subtitle="Meals and tips adapt to your choice">
        <ScrollView style={{ maxHeight: 460 }}>
          {CONDITIONS.map((cd) => {
            const active = cd.id === profile.condition;
            return (
              <PressableScale key={cd.id} onPress={() => { useWorkout.getState().setProfile({ condition: cd.id }); setCondSheet(false); haptic.select(); }} scaleTo={0.98} style={[styles.pick, { backgroundColor: active ? alpha(cd.color, 0.14) : c.surfaceAlt, borderColor: active ? cd.color : 'transparent' }]}>
                <Ionicons name={cd.icon as never} size={20} color={cd.color} />
                <View style={{ flex: 1 }}>
                  <T variant="bodyStrong">{cd.title}</T>
                  <T variant="caption" muted numberOfLines={2}>{cd.summary}</T>
                </View>
              </PressableScale>
            );
          })}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 6 },
  cond: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 22, borderWidth: 1, overflow: 'hidden' },
  condIcon: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  condTitle: { fontFamily: fonts.bold, fontSize: 19 },
  weekHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 18, marginBottom: 8 },
  week: { flexDirection: 'row', gap: 6 },
  dayCell: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 16, borderWidth: 1 },
  dayName: { fontFamily: fonts.medium, fontSize: 11 },
  dayNum: { fontFamily: fonts.bold, fontSize: 18 },
  dots: { flexDirection: 'row', gap: 2, marginTop: 4 },
  dotMini: { width: 4, height: 4, borderRadius: 2 },
  summary: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 16, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, marginTop: 14 },
  kcal: { fontFamily: fonts.bold, fontSize: 22 },
  waterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  workout: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, marginTop: 12 },
  meal: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 20, borderWidth: 1, marginBottom: 8 },
  timeCol: { alignItems: 'center', gap: 3, width: 46 },
  tags: { flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 5, flexWrap: 'wrap' },
  kcalTag: { fontFamily: fonts.bold, fontSize: 12 },
  tag: { paddingHorizontal: 6, paddingVertical: 2, borderRadius: 6 },
  tagText: { fontFamily: fonts.medium, fontSize: 10 },
  eat: { width: 34, height: 34, borderRadius: 17, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  guide: { padding: 16, borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, marginTop: 16, gap: 6 },
  guideRow: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  disclaimer: { flexDirection: 'row', gap: 8, padding: 12, borderRadius: 14, marginTop: 12, alignItems: 'flex-start' },
  pick: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 14, borderRadius: 16, borderWidth: 1.5, marginBottom: 8 },
  resetPick: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, padding: 12 },
});
