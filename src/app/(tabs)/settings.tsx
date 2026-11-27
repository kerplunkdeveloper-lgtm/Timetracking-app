import { Ionicons } from '@expo/vector-icons';
import Constants from 'expo-constants';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Alert, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeIn } from 'react-native-reanimated';

import { Screen } from '@/components/Screen';
import { Slider } from '@/components/Slider';
import { Stepper } from '@/components/Stepper';
import { toast } from '@/components/Toast';
import { Card, PressableScale, Row, Section, Segmented, T, Toggle } from '@/components/ui';
import { hm } from '@/lib/format';
import { seedTimers } from '@/lib/presets';
import { playCue, say, SOUND_PACKS } from '@/services/audio';
import { haptic } from '@/services/haptics';
import { ensurePermission, sendTestNotification } from '@/services/notifications';
import { useHistory } from '@/store/history';
import { useSettings } from '@/store/settings';
import { useTimers } from '@/store/timers';
import { ACCENT_KEYS, ACCENTS, alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import type { ThemeMode } from '@/types';

const PRO_FEATURES = [
  { icon: 'infinite', label: 'Unlimited timers' },
  { icon: 'color-palette', label: 'All themes & colors' },
  { icon: 'musical-notes', label: '4 sound packs' },
  { icon: 'mic', label: 'Voice coach' },
  { icon: 'stats-chart', label: 'Full history & stats' },
  { icon: 'notifications', label: 'Smart reminders' },
];

export default function SettingsScreen() {
  const { c, accent } = useTheme();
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
      {/* Pro banner */}
      <Animated.View entering={FadeIn.duration(500)}>
        <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.pro}>
          <View style={styles.proHead}>
            <View style={styles.proBadge}>
              <Ionicons name="diamond" size={14} color={accent.on} />
              <T variant="overline" color={accent.on}>BXC Pro</T>
            </View>
            <T variant="caption" color={alpha(accent.on, 0.85)}>All features unlocked</T>
          </View>
          <T variant="title" color={accent.on} style={{ marginTop: 10 }}>Train like a pro.</T>
          <View style={styles.proGrid}>
            {PRO_FEATURES.map((f) => (
              <View key={f.label} style={styles.proItem}>
                <Ionicons name={f.icon as never} size={14} color={accent.on} />
                <T variant="caption" color={accent.on}>{f.label}</T>
              </View>
            ))}
          </View>
        </LinearGradient>
      </Animated.View>

      {/* Appearance */}
      <Section title="Appearance" style={{ marginTop: 24 }}>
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
          <View style={styles.swatches}>
            {ACCENT_KEYS.map((k) => {
              const a = ACCENTS[k];
              const active = s.accent === k;
              return (
                <PressableScale key={k} onPress={() => s.set('accent', k)} scaleTo={0.85} accessibilityLabel={a.name} style={{ alignItems: 'center', gap: 4 }}>
                  <View style={[styles.swatchRing, { borderColor: active ? a.base : 'transparent' }]}>
                    <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.swatch}>
                      {active && <Ionicons name="checkmark" size={16} color={a.on} />}
                    </LinearGradient>
                  </View>
                  <T variant="caption" style={{ fontSize: 10 }} color={active ? a.base : c.textFaint}>{a.name}</T>
                </PressableScale>
              );
            })}
          </View>
        </Card>
      </Section>

      {/* Sound */}
      <Section title="Sound & voice">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <Row icon="volume-high" title="Sound effects" right={<Toggle value={s.soundsEnabled} onChange={(v) => s.set('soundsEnabled', v)} />} />
          {s.soundsEnabled && (
            <Animated.View entering={FadeIn}>
              <Slider value={s.volume} onChange={(v) => s.set('volume', v)} iconLeft="volume-low" iconRight="volume-high" />
              <View style={styles.packs}>
                {SOUND_PACKS.map((p) => {
                  const active = s.soundPack === p.key;
                  return (
                    <PressableScale
                      key={p.key}
                      onPress={() => {
                        s.set('soundPack', p.key);
                        playCue('go', p.key);
                      }}
                      style={[styles.pack, { backgroundColor: active ? alpha(accent.base, 0.12) : c.surfaceAlt, borderColor: active ? accent.base : 'transparent' }]}
                    >
                      <Ionicons name={p.icon as never} size={18} color={active ? accent.base : c.textMuted} />
                      <T variant="bodyStrong" style={{ marginTop: 6 }}>{p.name}</T>
                      <T variant="caption" muted style={{ fontSize: 11 }} numberOfLines={1}>{p.description}</T>
                    </PressableScale>
                  );
                })}
              </View>
            </Animated.View>
          )}
          <Row icon="mic" title="Voice coach" subtitle="Announces intervals, halfway & countdown" right={<Toggle value={s.voiceEnabled} onChange={(v) => {
            s.set('voiceEnabled', v);
            if (v) setTimeout(() => say('Voice coach on. Let’s go!'), 150);
          }} />} />
          {s.voiceEnabled && (
            <Animated.View entering={FadeIn} style={{ paddingBottom: 12 }}>
              <Segmented
                value={String(s.voiceRate)}
                onChange={(v) => {
                  s.set('voiceRate', Number(v));
                  setTimeout(() => say('Round three. Go!', { interrupt: true }), 100);
                }}
                options={[
                  { value: '0.85', label: 'Calm' },
                  { value: '1', label: 'Normal' },
                  { value: '1.15', label: 'Hype' },
                ]}
              />
            </Animated.View>
          )}
          <Row icon="timer-outline" title="3-2-1 countdown beeps" right={<Toggle value={s.countdownBeeps} onChange={(v) => s.set('countdownBeeps', v)} />} />
          <Row icon="git-commit-outline" title="Halfway alert" right={<Toggle value={s.halfwayAlert} onChange={(v) => s.set('halfwayAlert', v)} />} />
          <Row icon="musical-note" title="Play over music" subtitle="Ducks your music instead of pausing it" last right={<Toggle value={s.mixWithMusic} onChange={(v) => s.set('mixWithMusic', v)} />} />
        </Card>
      </Section>

      {/* Workout */}
      <Section title="Workout">
        <Card padded={false} style={{ paddingHorizontal: 16 }}>
          <Row icon="pulse" title="Haptic feedback" right={<Toggle value={s.haptics} onChange={(v) => { s.set('haptics', v); if (v) haptic.heavy(); }} />} />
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
  pro: { borderRadius: 28, padding: 20 },
  proHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  proBadge: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: 'rgba(255,255,255,0.18)', paddingHorizontal: 10, paddingVertical: 5, borderRadius: 10 },
  proGrid: { flexDirection: 'row', flexWrap: 'wrap', marginTop: 14, rowGap: 8 },
  proItem: { width: '50%', flexDirection: 'row', alignItems: 'center', gap: 6 },
  swatches: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'space-between', rowGap: 10 },
  swatchRing: { padding: 3, borderRadius: 24, borderWidth: 2 },
  swatch: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
  packs: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, paddingBottom: 6 },
  pack: { width: '48.6%', padding: 12, borderRadius: 16, borderWidth: 1.5 },
});
