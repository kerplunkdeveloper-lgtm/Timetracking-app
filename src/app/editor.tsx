import { Ionicons } from '@expo/vector-icons';
import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { DurationSheet } from '@/components/DurationSheet';
import { PhaseTimeline } from '@/components/PhaseTimeline';
import { RollingDigits } from '@/components/RollingDigits';
import { Stepper } from '@/components/Stepper';
import { toast } from '@/components/Toast';
import { Button, Card, Chip, IconButton, PressableScale, Row, Section, T, Toggle } from '@/components/ui';
import { uid } from '@/lib/id';
import { clock, human } from '@/lib/format';
import { block, KIND_INFO, KIND_ORDER, templateFor } from '@/lib/presets';
import { buildPhases, sumByKind, totalDuration } from '@/lib/sequence';
import { haptic } from '@/services/haptics';
import { useTimers } from '@/store/timers';
import { ACCENT_KEYS, alpha, PHASE_COLORS } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import type { TimerKind, WorkoutTimer } from '@/types';

const ICONS = ['flash', 'flame', 'barbell', 'fitness', 'bicycle', 'walk', 'heart', 'body', 'leaf', 'water', 'rocket', 'trophy', 'repeat', 'infinite', 'construct', 'football'];

type DurationField = 'work' | 'rest' | 'prepare' | 'warmup' | 'cooldown' | 'setRest';
type SheetTarget = { field: DurationField } | { blockId: string } | null;

const FIELD_META: Record<DurationField, { title: string; icon: string; min: number }> = {
  work: { title: 'Work', icon: 'flash', min: 1 },
  rest: { title: 'Rest', icon: 'pause', min: 0 },
  prepare: { title: 'Get ready', icon: 'hourglass-outline', min: 0 },
  warmup: { title: 'Warm-up', icon: 'sunny-outline', min: 0 },
  cooldown: { title: 'Cool-down', icon: 'snow-outline', min: 0 },
  setRest: { title: 'Break between sets', icon: 'cafe-outline', min: 0 },
};

export default function EditorScreen() {
  const { id, kind } = useLocalSearchParams<{ id?: string; kind?: TimerKind }>();
  const existing = useTimers((s) => s.timers.find((t) => t.id === id));
  const { save, remove, restore } = useTimers.getState();
  const { c, accentFor } = useTheme();
  const insets = useSafeAreaInsets();

  const [t, setT] = useState<WorkoutTimer>(
    () => existing ?? { ...templateFor(kind ?? 'hiit'), id: uid(), createdAt: Date.now() },
  );
  const [nameTouched, setNameTouched] = useState(!!existing);
  const [sheet, setSheet] = useState<SheetTarget>(null);

  const a = accentFor(t.color);
  const phases = useMemo(() => buildPhases(t), [t]);
  const total = totalDuration(phases);
  const work = sumByKind(phases, ['work']);
  const patch = (p: Partial<WorkoutTimer>) => setT((x) => ({ ...x, ...p }));

  const switchKind = (k: TimerKind) => {
    if (k === t.kind) return;
    haptic.select();
    const tpl = templateFor(k);
    setT((x) => ({
      ...x,
      ...tpl,
      name: nameTouched ? x.name : tpl.name,
      id: x.id,
      createdAt: x.createdAt,
      favorite: x.favorite,
      timesUsed: x.timesUsed,
      lastUsedAt: x.lastUsedAt,
    }));
  };

  const persist = () => {
    const name = t.name.trim() || KIND_INFO[t.kind].title;
    const final = { ...t, name };
    if (final.kind === 'custom' && !final.blocks.some((b) => b.kind === 'work' && b.seconds > 0)) {
      toast({ message: 'Add at least one exercise block', icon: 'alert-circle' });
      haptic.warning();
      return null;
    }
    save(final);
    return final;
  };

  const onSave = () => {
    const saved = persist();
    if (!saved) return;
    haptic.success();
    toast({ message: existing ? 'Timer updated' : 'Timer created', icon: 'checkmark-circle' });
    goBack();
  };

  const onStart = () => {
    const saved = persist();
    if (!saved) return;
    goBack();
    setTimeout(() => router.push({ pathname: '/run', params: { id: saved.id } }), 60);
  };

  const onDelete = () => {
    const removed = remove(t.id);
    goBack();
    if (removed) toast({ message: `Deleted “${removed.name}”`, icon: 'trash-outline', actionLabel: 'Undo', onAction: () => restore(removed) });
  };

  const sheetValue = !sheet ? 0 : 'field' in sheet ? t[sheet.field] : t.blocks.find((b) => b.id === sheet.blockId)?.seconds ?? 0;
  const sheetTitle = !sheet ? '' : 'field' in sheet ? FIELD_META[sheet.field].title : t.blocks.find((b) => b.id === sheet.blockId)?.name || 'Block';
  const sheetMin = !sheet ? 0 : 'field' in sheet ? FIELD_META[sheet.field].min : 1;

  const durationRow = (field: DurationField, opts: { last?: boolean; subtitle?: string; color?: string } = {}) => (
    <Row
      icon={FIELD_META[field].icon as never}
      iconColor={opts.color}
      title={FIELD_META[field].title}
      subtitle={opts.subtitle}
      last={opts.last}
      onPress={() => setSheet({ field })}
      right={
        <View style={styles.valuePill}>
          <T variant="bodyStrong" color={t[field] ? c.text : c.textFaint}>{t[field] ? human(t[field]) : 'Off'}</T>
          <Ionicons name="chevron-expand" size={14} color={c.textFaint} />
        </View>
      }
    />
  );

  const showRest = t.kind !== 'amrap' && t.kind !== 'emom' && t.kind !== 'custom';

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 8 }]}>
        <IconButton name="close" onPress={() => goBack()} accessibilityLabel="Close" size={38} iconSize={20} />
        <T variant="heading">{existing ? 'Edit timer' : 'New timer'}</T>
        <PressableScale onPress={onSave} style={[styles.saveBtn, { backgroundColor: a.base }]}>
          <T variant="bodyStrong" color={a.on}>Save</T>
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Live preview */}
        <Animated.View entering={FadeInDown.springify()}>
          <Card style={{ marginBottom: 22, overflow: 'hidden' }}>
            <View style={styles.previewTop}>
              <View>
                <T variant="overline" muted>Total time</T>
                <RollingDigits value={clock(total)} size={44} color={c.text} weight="bold" direction="up" />
              </View>
              <View style={{ alignItems: 'flex-end', gap: 4 }}>
                <Legend color={a.base} label={`Work ${human(work)}`} />
                <Legend color={PHASE_COLORS.rest} label={`Rest ${human(sumByKind(phases, ['rest', 'setRest']))}`} />
                <T variant="caption" muted>{phases.length} intervals</T>
              </View>
            </View>
            <PhaseTimeline phases={phases} color={t.color} height={12} />
          </Card>
        </Animated.View>

        {/* Name */}
        <Section title="Name">
          <View style={[styles.input, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Ionicons name={t.icon as never} size={20} color={a.base} />
            <TextInput
              value={t.name}
              onChangeText={(name) => {
                setNameTouched(true);
                patch({ name });
              }}
              placeholder="Timer name"
              placeholderTextColor={c.textFaint}
              style={[styles.inputText, { color: c.text }]}
              maxLength={40}
              returnKeyType="done"
            />
          </View>
        </Section>

        {/* Type */}
        <Section title="Type">
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {KIND_ORDER.map((k) => (
              <Chip key={k} label={KIND_INFO[k].title} icon={KIND_INFO[k].icon as never} active={t.kind === k} color={a.base} onPress={() => switchKind(k)} />
            ))}
          </ScrollView>
          <T variant="caption" muted style={{ marginTop: 8, marginLeft: 4 }}>{KIND_INFO[t.kind].tagline}</T>
        </Section>

        {/* Timing */}
        {t.kind !== 'custom' ? (
          <Section title="Intervals">
            <Card padded={false} style={{ paddingHorizontal: 16 }}>
              {durationRow('work', {
                color: a.base,
                subtitle: t.kind === 'amrap' ? 'Total AMRAP window' : t.kind === 'emom' ? 'Length of each interval' : undefined,
              })}
              {showRest && durationRow('rest', { color: PHASE_COLORS.rest })}
              {t.kind !== 'amrap' && (
                <Row
                  icon="repeat"
                  iconColor={a.base}
                  title={t.kind === 'emom' ? 'Intervals' : 'Rounds'}
                  right={<Stepper value={t.rounds} onChange={(rounds) => patch({ rounds })} max={99} color={a.base} />}
                />
              )}
              <Row icon="layers" iconColor={PHASE_COLORS.setRest} title="Sets" last={t.sets <= 1} right={<Stepper value={t.sets} onChange={(sets) => patch({ sets })} max={20} color={a.base} />} />
              {t.sets > 1 && durationRow('setRest', { last: true, color: PHASE_COLORS.setRest })}
            </Card>
          </Section>
        ) : (
          <Section title="Sequence" right={<T variant="caption" faint>Repeated every round</T>}>
            {t.blocks.map((b, i) => (
              <Animated.View key={b.id} entering={FadeInDown.springify()} exiting={FadeOut.duration(150)} layout={LinearTransition.springify().damping(18)}>
                <View style={[styles.block, { backgroundColor: c.surface, borderColor: c.border }]}>
                  <Pressable
                    onPress={() => {
                      haptic.select();
                      patch({ blocks: t.blocks.map((x) => (x.id === b.id ? { ...x, kind: x.kind === 'work' ? 'rest' : 'work' } : x)) });
                    }}
                    style={[styles.blockKind, { backgroundColor: alpha(b.kind === 'work' ? a.base : PHASE_COLORS.rest, 0.16) }]}
                    accessibilityLabel={`Block type ${b.kind}, tap to switch`}
                  >
                    <Ionicons name={b.kind === 'work' ? 'flash' : 'pause'} size={16} color={b.kind === 'work' ? a.base : PHASE_COLORS.rest} />
                  </Pressable>
                  <TextInput
                    value={b.name}
                    onChangeText={(name) => patch({ blocks: t.blocks.map((x) => (x.id === b.id ? { ...x, name } : x)) })}
                    placeholder={b.kind === 'work' ? 'Exercise' : 'Rest'}
                    placeholderTextColor={c.textFaint}
                    style={[styles.blockName, { color: c.text }]}
                    maxLength={28}
                  />
                  <Pressable onPress={() => setSheet({ blockId: b.id })} style={[styles.blockTime, { backgroundColor: c.surfaceAlt }]}>
                    <T variant="bodyStrong">{human(b.seconds)}</T>
                  </Pressable>
                  <View style={{ gap: 2 }}>
                    <Pressable
                      hitSlop={4}
                      disabled={i === 0}
                      onPress={() => {
                        haptic.select();
                        const blocks = [...t.blocks];
                        [blocks[i - 1], blocks[i]] = [blocks[i], blocks[i - 1]];
                        patch({ blocks });
                      }}
                    >
                      <Ionicons name="chevron-up" size={16} color={i === 0 ? c.border : c.textMuted} />
                    </Pressable>
                    <Pressable
                      hitSlop={4}
                      disabled={i === t.blocks.length - 1}
                      onPress={() => {
                        haptic.select();
                        const blocks = [...t.blocks];
                        [blocks[i + 1], blocks[i]] = [blocks[i], blocks[i + 1]];
                        patch({ blocks });
                      }}
                    >
                      <Ionicons name="chevron-down" size={16} color={i === t.blocks.length - 1 ? c.border : c.textMuted} />
                    </Pressable>
                  </View>
                  <Pressable
                    hitSlop={8}
                    accessibilityLabel="Remove block"
                    onPress={() => {
                      haptic.light();
                      patch({ blocks: t.blocks.filter((x) => x.id !== b.id) });
                    }}
                  >
                    <Ionicons name="close-circle" size={22} color={c.textFaint} />
                  </Pressable>
                </View>
              </Animated.View>
            ))}
            <View style={styles.addRow}>
              <Button
                title="Exercise"
                icon="add"
                variant="secondary"
                size="md"
                style={{ flex: 1 }}
                onPress={() => patch({ blocks: [...t.blocks, block(`Exercise ${t.blocks.filter((x) => x.kind === 'work').length + 1}`, 40)] })}
              />
              <Button title="Rest" icon="add" variant="secondary" size="md" style={{ flex: 1 }} onPress={() => patch({ blocks: [...t.blocks, block('Rest', 15, 'rest')] })} />
            </View>
            <Card padded={false} style={{ paddingHorizontal: 16, marginTop: 12 }}>
              <Row icon="repeat" iconColor={a.base} title="Rounds" right={<Stepper value={t.rounds} onChange={(rounds) => patch({ rounds })} color={a.base} />} />
              <Row icon="layers" iconColor={PHASE_COLORS.setRest} title="Sets" last={t.sets <= 1} right={<Stepper value={t.sets} onChange={(sets) => patch({ sets })} max={20} color={a.base} />} />
              {t.sets > 1 && durationRow('setRest', { last: true, color: PHASE_COLORS.setRest })}
            </Card>
          </Section>
        )}

        {/* Extras */}
        <Section title="Warm-up & cool-down">
          <Card padded={false} style={{ paddingHorizontal: 16 }}>
            {durationRow('prepare', { color: PHASE_COLORS.prepare, subtitle: 'Countdown before the first interval' })}
            {durationRow('warmup', { color: PHASE_COLORS.warmup })}
            {durationRow('cooldown', { color: PHASE_COLORS.cooldown })}
            <Row
              icon="play-skip-forward"
              iconColor={c.textMuted}
              title="Skip last rest"
              subtitle="Go straight to the next set"
              last
              right={<Toggle value={t.skipLastRest} onChange={(skipLastRest) => patch({ skipLastRest })} color={a.base} />}
            />
          </Card>
        </Section>

        {/* Look */}
        <Section title="Color">
          <View style={styles.swatches}>
            {ACCENT_KEYS.map((k) => {
              const ac = accentFor(k);
              const active = t.color === k;
              return (
                <PressableScale key={k} onPress={() => patch({ color: k })} scaleTo={0.85} accessibilityLabel={ac.name}>
                  <View style={[styles.swatchRing, { borderColor: active ? ac.base : 'transparent' }]}>
                    <View style={[styles.swatch, { backgroundColor: ac.base }]}>
                      {active && (
                        <Animated.View entering={FadeIn}>
                          <Ionicons name="checkmark" size={18} color={ac.on} />
                        </Animated.View>
                      )}
                    </View>
                  </View>
                </PressableScale>
              );
            })}
          </View>
        </Section>
        <Section title="Icon">
          <View style={styles.icons}>
            {ICONS.map((ic) => {
              const active = t.icon === ic;
              return (
                <PressableScale
                  key={ic}
                  onPress={() => patch({ icon: ic })}
                  scaleTo={0.85}
                  style={[styles.iconCell, { backgroundColor: active ? alpha(a.base, 0.18) : c.surface, borderColor: active ? a.base : c.border }]}
                >
                  <Ionicons name={ic as never} size={20} color={active ? a.base : c.textMuted} />
                </PressableScale>
              );
            })}
          </View>
        </Section>

        <Button title="Save & start" icon="play" onPress={onStart} color={a.base} style={{ marginTop: 8 }} />
        {existing && <Button title="Delete timer" icon="trash-outline" variant="danger" onPress={onDelete} style={{ marginTop: 12 }} />}
      </ScrollView>

      <DurationSheet
        visible={!!sheet}
        title={sheetTitle}
        value={sheetValue}
        min={sheetMin}
        color={a.base}
        maxMinutes={t.kind === 'amrap' || (sheet && 'field' in sheet && ['warmup', 'cooldown'].includes(sheet.field)) ? 90 : 59}
        onClose={() => setSheet(null)}
        onSave={(sec) => {
          if (!sheet) return;
          if ('field' in sheet) patch({ [sheet.field]: sec } as Partial<WorkoutTimer>);
          else patch({ blocks: t.blocks.map((b) => (b.id === sheet.blockId ? { ...b, seconds: sec } : b)) });
        }}
      />
    </KeyboardAvoidingView>
  );
}

function Legend({ color, label }: { color: string; label: string }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <View style={{ width: 8, height: 8, borderRadius: 4, backgroundColor: color }} />
      <T variant="caption" muted>{label}</T>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8 },
  saveBtn: { paddingHorizontal: 18, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  previewTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end', marginBottom: 16 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, height: 56 },
  inputText: { flex: 1, fontFamily: fonts.semibold, fontSize: 17 },
  valuePill: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  block: { flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, paddingRight: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, marginBottom: 8 },
  blockKind: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  blockName: { flex: 1, fontFamily: fonts.semibold, fontSize: 15, paddingVertical: 6 },
  blockTime: { paddingHorizontal: 12, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  addRow: { flexDirection: 'row', gap: 10, marginTop: 4 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  swatchRing: { padding: 3, borderRadius: 26, borderWidth: 2 },
  swatch: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  icons: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  iconCell: { width: 52, height: 52, borderRadius: 16, alignItems: 'center', justifyContent: 'center', borderWidth: 1 },
});
