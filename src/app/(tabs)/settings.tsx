import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Alert, Share, StyleSheet, View } from 'react-native';

import { Screen } from '@/components/Screen';
import { Stepper } from '@/components/Stepper';
import { toast } from '@/components/Toast';
import { Card, Row, Section, Segmented, T, Toggle } from '@/components/ui';
import { hm } from '@/lib/format';
import { seedTimers } from '@/lib/presets';
import { haptic } from '@/services/haptics';
import { soundById } from '@/services/soundLibrary';
import { ensurePermission, sendTestNotification } from '@/services/notifications';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { useTimers } from '@/store/timers';
import { ACCENTS } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeMode } from '@/types';

export default function SettingsScreen() {
  const { c } = useTheme();
  const s = useSettings();
  const sessions = useHistory((h) => h.sessions);
  const nextReminder = s.reminders.filter((r) => r.enabled)[0];

  const setBackgroundAlerts = async (v: boolean) => {
    if (v && !(await ensurePermission())) {
      toast({ message: 'Allow notifications in system settings to get background cues', icon: 'notifications-off' });
      return;
    }
    s.set('backgroundAlerts', v);
  };

  const exportData = () => {
    Share.share({
      title: 'BXC Track export',
      message: JSON.stringify({ app: 'BXC Track', exportedAt: new Date().toISOString(), timers: useTimers.getState().timers, sessions }, null, 2),
    }).catch(() => {});
  };

  return (
    <Screen eyebrow="Make it yours" title="Settings">
      {/* Appearance */}
      <Section title="Appearance">
        <Card>
          <Segmented<ThemeMode>
            value={s.themeMode}
            onChange={(v) => s.set('themeMode', v)}
            options={[
              { value: 'system', label: 'Auto', icon: 'phone-portrait-outline' },
              { value: 'light', label: 'Light', icon: 'sunny-outline' },
              { value: 'dark', label: 'Dark', icon: 'moon-outline' },
            ]}
          />
          <T variant="caption" muted style={{ marginTop: 16, marginBottom: 10 }}>Accent color</T>
          <View style={styles.accentRow}>
            <View style={[styles.swatchRing, { borderColor: ACCENTS.ember.base }]}>
              <LinearGradient colors={ACCENTS.ember.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.swatch}>
                <Ionicons name="checkmark" size={16} color={ACCENTS.ember.on} />
              </LinearGradient>
            </View>
            <T variant="bodyStrong" color={ACCENTS.ember.base}>{ACCENTS.ember.name}</T>
          </View>
        </Card>
      </Section>

      {/* Sound */}
      <Section title="Sound">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <Row
            icon="musical-note"
            title="Sound settings"
            subtitle={`${soundById(s.intervalSound).name} · Voice ${s.voiceEnabled ? 'on' : 'off'} · Vibration ${s.haptics ? 'on' : 'off'}`}
            last
            onPress={() => router.push('/sound-settings')}
          />
        </Card>
      </Section>

      {/* Workout */}
      <Section title="Workout">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <Row icon="sunny" title="Keep screen awake" right={<Toggle value={s.keepAwake} onChange={(v) => s.set('keepAwake', v)} />} />
          <Row icon="notifications" title="Background cues" subtitle="Notifications when the app is closed or locked" right={<Toggle value={s.backgroundAlerts} onChange={setBackgroundAlerts} />} />
          <Row icon="flag" title="Weekly goal" subtitle="Active minutes" right={<Stepper value={s.weeklyGoalMinutes} onChange={(v) => s.set('weeklyGoalMinutes', v)} min={30} max={1200} step={10} />} />
          <Row icon="body" title="Body weight" subtitle="For calorie estimates" last right={<Stepper value={s.bodyWeightKg} onChange={(v) => s.set('bodyWeightKg', v)} min={30} max={200} suffix="kg" />} />
        </Card>
      </Section>

      {/* Reminders */}
      <Section title="Reminders">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <Row
            icon="alarm"
            title="Workout reminders"
            subtitle={nextReminder ? `${s.reminders.filter((r) => r.enabled).length} active · next at ${hm(nextReminder.hour, nextReminder.minute)}` : 'Never miss a session'}
            onPress={() => router.push('/reminders')}
          />
          <Row
            icon="paper-plane"
            title="Send test notification"
            last
            onPress={async () => {
              if (!(await ensurePermission())) {
                toast({ message: 'Notifications are disabled for BXC Track', icon: 'notifications-off' });
                return;
              }
              await sendTestNotification();
              toast({ message: 'Test notification arrives in 2s', icon: 'paper-plane' });
            }}
          />
        </Card>
      </Section>

      {/* Data */}
      <Section title="Data">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <Row icon="download-outline" title="Export timers & history" subtitle="Share as JSON" onPress={exportData} />
          <Row
            icon="refresh"
            iconColor="#8B7BFF"
            title="Restore sample timers"
            onPress={() => {
              const existing = useTimers.getState().timers;
              const names = new Set(existing.map((t) => t.name));
              seedTimers()
                .filter((t) => !names.has(t.name))
                .forEach((t) => useTimers.getState().save(t));
              toast({ message: 'Sample timers restored', icon: 'checkmark-circle' });
            }}
          />
          <Row
            icon="trash"
            iconColor={c.danger}
            title="Clear workout history"
            subtitle={`${sessions.length} sessions`}
            last
            onPress={() =>
              Alert.alert('Clear history?', 'This permanently deletes every logged session.', [
                { text: 'Cancel', style: 'cancel' },
                {
                  text: 'Clear',
                  style: 'destructive',
                  onPress: () => {
                    useHistory.getState().clear();
                    haptic.warning();
                  },
                },
              ])
            }
          />
        </Card>
      </Section>

      <View style={{ alignItems: 'center', marginTop: 8, gap: 4 }}>
        <T variant="bodyStrong" muted>BXC Track</T>
        <T variant="caption" faint>Version {Constants.expoConfig?.version ?? '1.0.0'}</T>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  accentRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  swatchRing: { padding: 3, borderRadius: 24, borderWidth: 2 },
  swatch: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
