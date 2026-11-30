import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Alert, Share, StyleSheet, View } from 'react-native';

import { Avatar } from '@/components/Avatar';
import { CreditsCard } from '@/components/CreditsCard';
import { Screen } from '@/components/Screen';
import { checkForUpdatesManually } from '@/components/UpdatePrompt';
import { ModeSwitch } from '@/components/workout/ModeSwitch';
import { Stepper } from '@/components/Stepper';
import { toast } from '@/components/Toast';
import { Card, PressableScale, Row, Section, Segmented, T, Toggle } from '@/components/ui';
import { hm } from '@/lib/format';
import { seedTimers } from '@/lib/presets';
import { currentVersion } from '@/services/appUpdate';
import { haptic } from '@/services/haptics';
import { soundById } from '@/services/soundLibrary';
import { ensurePermission, sendTestNotification } from '@/services/notifications';
import { useHistory } from '@/store/history';
import { useProfile } from '@/store/profile';
import { useSettings } from '@/store/settings';
import { useTimers } from '@/store/timers';
import { useWalking } from '@/store/walking';
import { useWorkout } from '@/store/workout';
import { alpha, APP_ACCENTS, appAccent } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeMode } from '@/types';

export default function SettingsScreen() {
  const { c, dark } = useTheme();
  const profileName = useProfile((p) => p.name);
  const appMode = useSettings((st) => st.appMode);
  const restSeconds = useWorkout((w) => w.restSeconds);
  const readySeconds = useWorkout((w) => w.readySeconds);
  const dailyStepGoal = useWalking((w) => w.dailyGoal);
  const strideCm = useWalking((w) => w.strideCm);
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
      title: 'Timera export',
      message: JSON.stringify({ app: 'Timera', profile: { name: useProfile.getState().name }, exportedAt: new Date().toISOString(), timers: useTimers.getState().timers, sessions }, null, 2),
    }).catch(() => {});
  };

  return (
    <Screen eyebrow="Make it yours" title="Settings">
      {/* Profile */}
      <PressableScale onPress={() => router.push('/profile')} scaleTo={0.98} style={[styles.profile, { backgroundColor: c.surface, borderColor: c.border }]}>
        <Avatar size={60} ring />
        <View style={{ flex: 1 }}>
          <T variant="heading" numberOfLines={1}>{profileName || 'Set up your profile'}</T>
          <T variant="caption" muted>{profileName ? 'Edit name & photo' : 'Add your name and a photo'}</T>
        </View>
        <Ionicons name="chevron-forward" size={18} color={c.textFaint} />
      </PressableScale>

      {/* App mode */}
      <ModeSwitch />

      {appMode === 'workout' && (
        <Section title="Home Workout">
          <Card padded={false} style={{ paddingHorizontal: 16 }}>
            <Row icon="cafe" title="Rest between exercises" subtitle="Seconds" right={<Stepper value={restSeconds} onChange={(v) => useWorkout.getState().set({ restSeconds: v })} min={0} max={120} step={5} />} />
            <Row icon="hourglass" title="Get-ready countdown" subtitle="Seconds" right={<Stepper value={readySeconds} onChange={(v) => useWorkout.getState().set({ readySeconds: v })} min={3} max={30} step={1} />} />
            <Row icon="calendar" title="My 4-week plan" subtitle="Your personalised schedule" onPress={() => router.push('/hw/plan')} />
            <Row icon="nutrition" title="Diet plan" subtitle="Meals by health condition" onPress={() => router.push('/hw/diet')} />
            <Row icon="help-buoy" title="Help & FAQ" onPress={() => router.push('/hw/faq')} />
            <Row icon="refresh-circle" title="Retake setup quiz" subtitle="Change gender, goal or level" last onPress={() => router.push('/hw/setup')} />
          </Card>
        </Section>
      )}

      {appMode === 'walking' && (
        <Section title="Walking Tracker">
          <Card padded={false} style={{ paddingHorizontal: 16 }}>
            <Row icon="footsteps" title="Daily step goal" subtitle="Steps per day" right={<Stepper value={dailyStepGoal} onChange={(v) => useWalking.getState().setDailyGoal(v)} min={1000} max={50000} step={500} />} />
            <Row icon="resize" title="Stride length" subtitle="Centimeters per step" last right={<Stepper value={strideCm} onChange={(v) => useWalking.getState().setStrideCm(v)} min={40} max={120} step={2} suffix=" cm" />} />
          </Card>
        </Section>
      )}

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
            {APP_ACCENTS.map((k) => {
              const a = appAccent(k, dark);
              const active = s.accent === k;
              return (
                <PressableScale
                  key={k}
                  scaleTo={0.94}
                  accessibilityLabel={`${a.name} accent`}
                  onPress={() => s.set('accent', k)}
                  style={[styles.accentCard, { borderColor: active ? a.base : c.border, backgroundColor: active ? alpha(a.base, dark ? 0.12 : 0.08) : c.surfaceAlt }]}
                >
                  <View style={[styles.swatchRing, { borderColor: active ? a.base : 'transparent' }]}>
                    <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.swatch}>
                      {active && <Ionicons name="checkmark" size={16} color={a.on} />}
                    </LinearGradient>
                  </View>
                  <T variant="bodyStrong" color={active ? a.base : c.text}>{a.name}</T>
                </PressableScale>
              );
            })}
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
          <Row
            icon="phone-portrait"
            title="Lock-screen timer"
            subtitle="Live workout card with Pause, Skip & End"
            right={
              <Toggle
                value={s.liveTimer}
                onChange={async (v) => {
                  if (v && !(await ensurePermission())) {
                    toast({ message: 'Allow notifications to show the lock-screen timer', icon: 'notifications-off' });
                    return;
                  }
                  s.set('liveTimer', v);
                }}
              />
            }
          />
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
                toast({ message: 'Notifications are disabled for Timera', icon: 'notifications-off' });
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

      {/* About */}
      <Section title="About">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <Row icon="shield-checkmark" title="Privacy Policy" subtitle="Your workouts stay on your phone" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'privacy' } })} />
          <Row icon="document-text" title="Terms of Use" subtitle="Rules, safety & disclaimers" onPress={() => router.push({ pathname: '/legal/[doc]', params: { doc: 'terms' } })} />
          <Row icon="cloud-download" title="Check for updates" subtitle={`You have v${currentVersion()}`} last onPress={checkForUpdatesManually} />
        </Card>
      </Section>

      <CreditsCard />
    </Screen>
  );
}

const styles = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 14, borderRadius: 24, borderWidth: StyleSheet.hairlineWidth, marginBottom: 22 },
  accentRow: { flexDirection: 'row', gap: 10 },
  accentCard: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: 10, padding: 10, borderRadius: 18, borderWidth: 1.5 },
  swatchRing: { padding: 3, borderRadius: 24, borderWidth: 2 },
  swatch: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
