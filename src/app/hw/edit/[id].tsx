import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { BottomSheet } from '@/components/BottomSheet';
import { ExerciseFigure } from '@/components/ExerciseFigure';
import { toast } from '@/components/Toast';
import { Button, Chip, IconButton, PressableScale, T } from '@/components/ui';
import { uid } from '@/lib/id';
import { haptic } from '@/services/haptics';
import { type PlanItem, useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import type { AccentKey } from '@/types';
import { amountLabel, BODY_PARTS, type BodyPart, EXERCISES, exerciseById } from '@/workout/exercises';
import { defaultItems, getRoutine, scale } from '@/workout/plans';

const COLORS: AccentKey[] = ['ember', 'neon', 'ocean', 'orchid', 'rose', 'gold', 'mint'];

export default function EditPlanScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const isCustom = isNew || (id ?? '').startsWith('custom:');
  const customId = isNew ? null : isCustom ? id!.split(':')[1] : null;
  const existingCustom = useWorkout((s) => s.custom.find((w) => w.id === customId));
  const routine = isNew ? undefined : getRoutine(id ?? '');
  const { c, accent, accentFor } = useTheme();
  const insets = useSafeAreaInsets();

  const [items, setItems] = useState<PlanItem[]>(() => (routine ? routine.items.map((x) => ({ ...x })) : []));
  const [title, setTitle] = useState(existingCustom?.title ?? '');
  const [color, setColor] = useState<AccentKey>((existingCustom?.color as AccentKey) ?? 'ocean');
  const [picker, setPicker] = useState<{ mode: 'add' } | { mode: 'replace'; index: number } | null>(null);
  const [filter, setFilter] = useState<BodyPart | 'all'>('all');
  const [q, setQ] = useState('');
  const a = accentFor(isCustom ? color : routine?.color ?? 'ocean');

  const step = (index: number, dir: 1 | -1) => {
    haptic.select();
    setItems((list) =>
      list.map((it, i) => {
        if (i !== index) return it;
        const e = exerciseById(it.id)!;
        const d = e.kind === 'time' ? 5 : 1;
        return { ...it, amount: Math.max(e.kind === 'time' ? 10 : 2, Math.min(e.kind === 'time' ? 300 : 100, it.amount + dir * d)) };
      }),
    );
  };
  const move = (index: number, dir: 1 | -1) => {
    const j = index + dir;
    if (j < 0 || j >= items.length) return;
    haptic.rigid();
    setItems((list) => {
      const next = [...list];
      [next[index], next[j]] = [next[j], next[index]];
      return next;
    });
  };
  const remove = (index: number) => {
    haptic.light();
    setItems((list) => list.filter((_, i) => i !== index));
  };

  const pick = (exId: string) => {
    const e = exerciseById(exId)!;
    haptic.select();
    if (picker?.mode === 'replace') {
      setItems((list) => list.map((it, i) => (i === picker.index ? { id: exId, amount: scale(e, 1) } : it)));
    } else {
      setItems((list) => [...list, { id: exId, amount: scale(e, 1) }]);
    }
    setPicker(null);
  };

  const pickerList = useMemo(() => {
    const replacing = picker?.mode === 'replace' ? exerciseById(items[picker.index]?.id) : undefined;
    const focus = replacing ? replacing.focus[0] : filter;
    const n = q.trim().toLowerCase();
    return EXERCISES.filter((e) => (focus === 'all' || e.focus.includes(focus as BodyPart)) && (!n || e.name.toLowerCase().includes(n)) && e.id !== replacing?.id);
  }, [picker, filter, q, items]);

  const save = () => {
    if (items.length === 0) {
      toast({ message: 'Add at least one exercise', icon: 'alert-circle' });
      return;
    }
    if (isCustom) {
      const name = title.trim() || 'My Workout';
      useWorkout.getState().saveCustom({ id: customId ?? uid(), title: name, color, items, createdAt: existingCustom?.createdAt ?? Date.now() });
      toast({ message: isNew ? `“${name}” created` : 'Workout saved', icon: 'checkmark-circle' });
    } else {
      useWorkout.getState().setOverride(id!, items);
      toast({ message: 'Plan updated', icon: 'checkmark-circle' });
    }
    haptic.success();
    goBack();
  };

  const reset = () =>
    Alert.alert('Reset to default?', 'Your changes to this plan will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: () => {
          useWorkout.getState().setOverride(id!, null);
          setItems(defaultItems(id!).map((x) => ({ ...x })));
          haptic.warning();
        },
      },
    ]);

  const del = () =>
    Alert.alert('Delete workout?', 'This custom workout will be removed.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          const w = useWorkout.getState().deleteCustom(customId!);
          goBack();
          if (w) toast({ message: `Deleted “${w.title}”`, icon: 'trash-outline', actionLabel: 'Undo', onAction: () => useWorkout.getState().restoreCustom(w) });
        },
      },
    ]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8, borderBottomColor: c.border }]}>
        <IconButton name="chevron-back" onPress={() => goBack()} size={40} accessibilityLabel="Back" />
        <T variant="heading">{isNew ? 'New workout' : isCustom ? 'Edit workout' : 'Edit plan'}</T>
        {isCustom && !isNew ? (
          <IconButton name="trash-outline" color={c.danger} onPress={del} size={40} accessibilityLabel="Delete workout" />
        ) : !isCustom && routine?.edited ? (
          <IconButton name="refresh" onPress={reset} size={40} accessibilityLabel="Reset to default" />
        ) : (
          <View style={{ width: 40 }} />
        )}
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 120 }} showsVerticalScrollIndicator={false}>
        {isCustom && (
          <View style={{ marginBottom: 18 }}>
            <View style={[styles.input, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name="create-outline" size={20} color={a.base} />
              <TextInput value={title} onChangeText={setTitle} placeholder="Workout name" placeholderTextColor={c.textFaint} style={[styles.inputText, { color: c.text }]} maxLength={32} />
            </View>
            <View style={styles.colors}>
              {COLORS.map((k) => {
                const ac = accentFor(k);
                return (
                  <PressableScale key={k} onPress={() => setColor(k)} scaleTo={0.85} style={[styles.swatchRing, { borderColor: color === k ? ac.base : 'transparent' }]}>
                    <LinearGradient colors={ac.gradient} style={styles.swatch} />
                  </PressableScale>
                );
              })}
            </View>
          </View>
        )}

        {!isCustom && routine && (
          <T variant="overline" muted style={{ marginBottom: 10, marginLeft: 4 }}>{routine.title} · {items.length} exercises</T>
        )}

        {items.map((it, i) => {
          const e = exerciseById(it.id);
          if (!e) return null;
          return (
            <Animated.View key={`${it.id}-${i}`} entering={FadeInDown.delay(Math.min(i, 8) * 30).springify()} exiting={FadeOut.duration(150)} layout={LinearTransition.springify().damping(18)}>
              <View style={[styles.row, { backgroundColor: c.surface, borderColor: c.border }]}>
                <View style={styles.order}>
                  <PressableScale onPress={() => move(i, -1)} disabled={i === 0} hitSlop={6} accessibilityLabel="Move up">
                    <Ionicons name="chevron-up" size={18} color={i === 0 ? c.border : c.textMuted} />
                  </PressableScale>
                  <PressableScale onPress={() => move(i, 1)} disabled={i === items.length - 1} hitSlop={6} accessibilityLabel="Move down">
                    <Ionicons name="chevron-down" size={18} color={i === items.length - 1 ? c.border : c.textMuted} />
                  </PressableScale>
                </View>
                <View style={[styles.thumb, { backgroundColor: alpha(a.base, 0.08) }]}>
                  <ExerciseFigure exercise={e} size={64} playing={false} ground={false} />
                </View>
                <View style={{ flex: 1, gap: 6 }}>
                  <Text style={[styles.name, { color: c.text }]} numberOfLines={2}>{e.name}</Text>
                  <View style={styles.stepper}>
                    <PressableScale onPress={() => step(i, -1)} scaleTo={0.85} style={[styles.stepBtn, { backgroundColor: c.surfaceAlt }]} accessibilityLabel="Less">
                      <Ionicons name="remove" size={16} color={c.text} />
                    </PressableScale>
                    <Text style={[styles.amount, { color: c.text }]}>{amountLabel(e, it.amount)}</Text>
                    <PressableScale onPress={() => step(i, 1)} scaleTo={0.85} style={[styles.stepBtn, { backgroundColor: c.surfaceAlt }]} accessibilityLabel="More">
                      <Ionicons name="add" size={16} color={c.text} />
                    </PressableScale>
                  </View>
                </View>
                <View style={{ gap: 10, alignItems: 'center' }}>
                  <PressableScale onPress={() => { setQ(''); setPicker({ mode: 'replace', index: i }); }} hitSlop={6} accessibilityLabel="Replace exercise">
                    <Ionicons name="swap-horizontal" size={22} color={a.base} />
                  </PressableScale>
                  <PressableScale onPress={() => remove(i)} hitSlop={6} accessibilityLabel="Remove exercise">
                    <Ionicons name="close-circle" size={20} color={c.textFaint} />
                  </PressableScale>
                </View>
              </View>
            </Animated.View>
          );
        })}

        <PressableScale onPress={() => { setQ(''); setFilter('all'); setPicker({ mode: 'add' }); }} scaleTo={0.98} style={[styles.add, { borderColor: alpha(a.base, 0.5) }]}>
          <Ionicons name="add-circle" size={22} color={a.base} />
          <T variant="bodyStrong" color={a.base}>Add exercise</T>
        </PressableScale>
      </ScrollView>

      <View style={[styles.cta, { paddingBottom: insets.bottom + 14 }]}>
        <LinearGradient colors={['transparent', c.bg]} style={StyleSheet.absoluteFill} pointerEvents="none" />
        <Button title={isNew ? 'Create workout' : 'Save'} icon="checkmark" color={a.base} onPress={save} />
      </View>

      <BottomSheet visible={!!picker} onClose={() => setPicker(null)} title={picker?.mode === 'replace' ? 'Replace with' : 'Add exercise'}>
        <View style={[styles.search, { backgroundColor: c.surfaceAlt }]}>
          <Ionicons name="search" size={16} color={c.textMuted} />
          <TextInput value={q} onChangeText={setQ} placeholder="Search" placeholderTextColor={c.textFaint} style={[styles.searchInput, { color: c.text }]} />
        </View>
        {picker?.mode === 'add' && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 6, paddingVertical: 10 }}>
            <Chip label="All" active={filter === 'all'} onPress={() => setFilter('all')} />
            {BODY_PARTS.map((b) => (
              <Chip key={b.id} label={b.title} active={filter === b.id} onPress={() => setFilter(b.id)} />
            ))}
          </ScrollView>
        )}
        <ScrollView style={{ maxHeight: 420 }} showsVerticalScrollIndicator={false}>
          {pickerList.map((e) => (
            <PressableScale key={e.id} onPress={() => pick(e.id)} scaleTo={0.98} style={[styles.pickRow, { backgroundColor: c.surfaceAlt }]}>
              <ExerciseFigure exercise={e} size={52} playing={false} ground={false} />
              <View style={{ flex: 1 }}>
                <T variant="bodyStrong">{e.name}</T>
                <T variant="caption" muted>{e.kind === 'time' ? `${e.base}s` : `${e.base} reps`} · {['Easy', 'Medium', 'Hard'][e.difficulty - 1]}</T>
              </View>
              <Ionicons name={picker?.mode === 'replace' ? 'swap-horizontal' : 'add'} size={20} color={accent.base} />
            </PressableScale>
          ))}
        </ScrollView>
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  input: { flexDirection: 'row', alignItems: 'center', gap: 10, height: 54, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 14 },
  inputText: { flex: 1, fontFamily: fonts.semibold, fontSize: 17 },
  colors: { flexDirection: 'row', gap: 8, marginTop: 12 },
  swatchRing: { padding: 3, borderRadius: 20, borderWidth: 2 },
  swatch: { width: 30, height: 30, borderRadius: 15 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 20, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  order: { gap: 6, alignItems: 'center' },
  thumb: { width: 66, height: 66, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  name: { fontFamily: fonts.semibold, fontSize: 15 },
  stepper: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  stepBtn: { width: 30, height: 30, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  amount: { fontFamily: fonts.bold, fontSize: 16, minWidth: 50, textAlign: 'center' },
  add: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8, height: 56, borderRadius: 18, borderWidth: 1.5, borderStyle: 'dashed', marginTop: 6 },
  cta: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingHorizontal: 18, paddingTop: 30 },
  search: { flexDirection: 'row', alignItems: 'center', gap: 8, height: 44, borderRadius: 14, paddingHorizontal: 12 },
  searchInput: { flex: 1, fontFamily: fonts.medium, fontSize: 15 },
  pickRow: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 8, paddingRight: 14, borderRadius: 16, marginBottom: 6 },
});
