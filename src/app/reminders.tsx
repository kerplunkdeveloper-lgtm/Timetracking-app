import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useState } from 'react';
import { ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { FadeInDown, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BottomSheet } from '@/components/BottomSheet';
import { SwipeRow } from '@/components/SwipeRow';
import { toast } from '@/components/Toast';
import { Button, Card, IconButton, PressableScale, T, Toggle } from '@/components/ui';
import { WheelPicker } from '@/components/WheelPicker';
import { hm } from '@/lib/format';
import { uid } from '@/lib/id';
import { haptic } from '@/services/haptics';
import { cancelReminder, ensurePermission, scheduleReminder } from '@/services/notifications';
import { useSettings } from '@/store/settings';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';
import type { Reminder } from '@/types';

const DAYS = [
  { n: 2, l: 'M' },
  { n: 3, l: 'T' },
  { n: 4, l: 'W' },
  { n: 5, l: 'T' },
  { n: 6, l: 'F' },
  { n: 7, l: 'S' },
  { n: 1, l: 'S' },
];
const HOURS = Array.from({ length: 24 }, (_, i) => i);
const MINUTES = Array.from({ length: 12 }, (_, i) => i * 5);

function daysLabel(days: number[]) {
  const set = new Set(days);
  if (set.size === 7) return 'Every day';
  if (set.size === 5 && [2, 3, 4, 5, 6].every((d) => set.has(d))) return 'Weekdays';
  if (set.size === 2 && set.has(1) && set.has(7)) return 'Weekends';
  const names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  return DAYS.filter((d) => set.has(d.n)).map((d) => names[d.n - 1]).join(', ');
}

export default function RemindersScreen() {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const reminders = useSettings((s) => s.reminders);
  const { upsertReminder, removeReminder } = useSettings.getState();
  const [draft, setDraft] = useState<Reminder | null>(null);

  const commit = async (r: Reminder) => {
    if (r.enabled && !(await ensurePermission())) {
      toast({ message: 'Enable notifications for BXC Track to get reminders', icon: 'notifications-off' });
      upsertReminder({ ...r, enabled: false, notificationIds: [] });
      return;
    }
    const ids = await scheduleReminder(r).catch(() => []);
    upsertReminder({ ...r, notificationIds: ids });
  };

  const newDraft = (): Reminder => ({ id: uid(), label: 'Time to train', hour: 7, minute: 0, weekdays: [2, 3, 4, 5, 6], enabled: true, notificationIds: [] });

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <View style={[styles.header, { paddingTop: insets.top + 8 }]}>
        <IconButton name="chevron-back" onPress={() => router.back()} size={40} accessibilityLabel="Back" />
        <T variant="heading">Reminders</T>
        <IconButton name="add" onPress={() => setDraft(newDraft())} size={40} bg={alpha(accent.base, 0.15)} color={accent.base} accessibilityLabel="Add reminder" />
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }}>
        <Animated.View entering={FadeInDown.springify()}>
          <Card style={{ flexDirection: 'row', gap: 14, alignItems: 'center', marginBottom: 18 }}>
            <View style={[styles.heroIcon, { backgroundColor: alpha(accent.base, 0.15) }]}>
              <Ionicons name="alarm" size={24} color={accent.base} />
            </View>
            <View style={{ flex: 1 }}>
              <T variant="bodyStrong">Consistency beats intensity</T>
              <T variant="caption" muted>Schedule nudges on the days you train. Each arrives with a custom chime.</T>
            </View>
          </Card>
        </Animated.View>

        {reminders.length === 0 && (
          <View style={[styles.empty, { borderColor: c.border }]}>
            <Ionicons name="notifications-outline" size={34} color={c.textFaint} />
            <T variant="bodyStrong" style={{ marginTop: 10 }}>No reminders yet</T>
            <Button title="Add reminder" icon="add" size="md" style={{ marginTop: 16 }} onPress={() => setDraft(newDraft())} />
          </View>
        )}

        {reminders.map((r, i) => (
          <Animated.View key={r.id} entering={FadeInDown.delay(i * 50).springify()} layout={LinearTransition.springify()}>
            <SwipeRow
              actions={[
                {
                  icon: 'trash-outline',
                  color: c.danger,
                  label: 'Delete',
                  destructive: true,
                  onPress: async () => {
                    await cancelReminder(r);
                    removeReminder(r.id);
                    toast({ message: 'Reminder deleted', icon: 'trash-outline', actionLabel: 'Undo', onAction: () => commit({ ...r, notificationIds: [] }) });
                  },
                },
              ]}
            >
              <PressableScale scaleTo={0.98} onPress={() => setDraft(r)} style={[styles.item, { backgroundColor: c.surface, borderColor: c.border, opacity: r.enabled ? 1 : 0.6 }]}>
                <View style={{ flex: 1 }}>
                  <T variant="display" style={{ fontSize: 30, lineHeight: 36 }}>{hm(r.hour, r.minute)}</T>
                  <T variant="caption" muted>
                    {r.label} · {daysLabel(r.weekdays)}
                  </T>
                </View>
                <Toggle value={r.enabled} onChange={(enabled) => commit({ ...r, enabled })} />
              </PressableScale>
            </SwipeRow>
          </Animated.View>
        ))}
      </ScrollView>

      <BottomSheet visible={!!draft} onClose={() => setDraft(null)} title={draft && reminders.some((r) => r.id === draft.id) ? 'Edit reminder' : 'New reminder'}>
        {draft && (
          <View>
            <View style={styles.wheels}>
              <WheelPicker values={HOURS} value={draft.hour} onChange={(hour) => setDraft({ ...draft, hour })} format={(h) => `${h % 12 || 12} ${h < 12 ? 'AM' : 'PM'}`} width={130} />
              <T variant="title" muted>:</T>
              <WheelPicker values={MINUTES} value={draft.minute - (draft.minute % 5)} onChange={(minute) => setDraft({ ...draft, minute })} width={96} />
            </View>
            <View style={styles.days}>
              {DAYS.map((d) => {
                const on = draft.weekdays.includes(d.n);
                return (
                  <PressableScale
                    key={d.n}
                    scaleTo={0.85}
                    onPress={() => {
                      haptic.select();
                      setDraft({ ...draft, weekdays: on ? draft.weekdays.filter((x) => x !== d.n) : [...draft.weekdays, d.n] });
                    }}
                    style={[styles.day, { backgroundColor: on ? accent.base : c.surfaceAlt }]}
                  >
                    <T variant="bodyStrong" color={on ? accent.on : c.textMuted}>{d.l}</T>
                  </PressableScale>
                );
              })}
            </View>
            <TextInput
              value={draft.label}
              onChangeText={(label) => setDraft({ ...draft, label })}
              placeholder="Label"
              placeholderTextColor={c.textFaint}
              style={[styles.input, { backgroundColor: c.surfaceAlt, color: c.text }]}
              maxLength={40}
            />
            <Button
              title="Save reminder"
              icon="checkmark"
              disabled={draft.weekdays.length === 0}
              onPress={async () => {
                const r = { ...draft, enabled: true };
                setDraft(null);
                await commit(r);
                haptic.success();
                toast({ message: `Reminder set for ${hm(r.hour, r.minute)}`, icon: 'alarm' });
              }}
            />
          </View>
        )}
      </BottomSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8 },
  heroIcon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  empty: { alignItems: 'center', padding: 32, borderRadius: 24, borderWidth: 1, borderStyle: 'dashed' },
  item: { flexDirection: 'row', alignItems: 'center', padding: 18, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, marginVertical: 4 },
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginBottom: 12 },
  days: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: 14 },
  day: { width: 42, height: 42, borderRadius: 21, alignItems: 'center', justifyContent: 'center' },
  input: { height: 52, borderRadius: 16, paddingHorizontal: 16, fontFamily: fonts.semibold, fontSize: 15, marginBottom: 16 },
});
