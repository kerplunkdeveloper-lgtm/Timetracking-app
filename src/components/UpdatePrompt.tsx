import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useEffect, useState } from 'react';
import { Linking, Modal, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInDown,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withSequence,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { create } from 'zustand';

import { applyOtaUpdate, type AvailableUpdate, checkForUpdates, snooze } from '@/services/appUpdate';
import { haptic } from '@/services/haptics';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

import { toast } from './Toast';
import { Button, T } from './ui';

const useUpdateStore = create<{ update: AvailableUpdate | null; set: (u: AvailableUpdate | null) => void }>((set) => ({
  update: null,
  set: (update) => set({ update }),
}));

/** Manual check from Settings → About. */
export async function checkForUpdatesManually() {
  toast({ message: 'Checking for updates…', icon: 'cloud-download-outline' });
  const u = await checkForUpdates({ manual: true });
  if (u) useUpdateStore.getState().set(u);
  else toast({ message: 'You’re on the latest version', icon: 'checkmark-circle' });
}

/** Mount once at the root: checks on launch and renders the update popup. */
export function UpdateHost({ enabled }: { enabled: boolean }) {
  const { update, set } = useUpdateStore();

  useEffect(() => {
    if (!enabled) return;
    // Give the intro and first screen a moment before checking.
    const id = setTimeout(() => {
      checkForUpdates().then((u) => u && set(u));
    }, 2500);
    return () => clearTimeout(id);
  }, [enabled, set]);

  return <UpdateModal update={update} onClose={() => set(null)} />;
}

function UpdateModal({ update, onClose }: { update: AvailableUpdate | null; onClose: () => void }) {
  const { c, accent, dark } = useTheme();
  const [busy, setBusy] = useState(false);
  const bob = useSharedValue(0);
  const scale = useSharedValue(0.9);

  useEffect(() => {
    if (!update) return;
    haptic.success();
    scale.value = 0.9;
    scale.value = withSpring(1, { damping: 14, stiffness: 180 });
    bob.value = withRepeat(withSequence(withTiming(-6, { duration: 900, easing: Easing.inOut(Easing.sin) }), withTiming(0, { duration: 900, easing: Easing.inOut(Easing.sin) })), -1);
  }, [update, bob, scale]);

  const cardStyle = useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const iconStyle = useAnimatedStyle(() => ({ transform: [{ translateY: bob.value }] }));

  if (!update) return null;
  const isApk = update.kind === 'apk';
  const force = isApk && update.force;

  const primary = async () => {
    haptic.medium();
    if (isApk) {
      await Linking.openURL(update.url).catch(() => toast({ message: 'Could not open the download link', icon: 'alert-circle' }));
      if (!force) onClose();
    } else {
      setBusy(true);
      await applyOtaUpdate().catch(() => {
        setBusy(false);
        toast({ message: 'Restart the app to finish updating', icon: 'refresh' });
      });
    }
  };

  const later = () => {
    if (isApk) snooze(update.latest);
    onClose();
  };

  return (
    <Modal transparent visible animationType="none" statusBarTranslucent onRequestClose={force ? () => {} : later}>
      <Animated.View entering={FadeIn.duration(200)} style={[styles.backdrop, { backgroundColor: c.overlay }]}>
        <Animated.View style={[styles.card, { backgroundColor: c.bgElevated, borderColor: c.border }, cardStyle]}>
          {/* header */}
          <LinearGradient colors={[alpha(accent.gradient[0], dark ? 0.35 : 0.25), alpha(accent.gradient[1], 0.05)]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.head}>
            <Animated.View style={iconStyle}>
              <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.icon}>
                <Ionicons name={isApk ? 'rocket' : 'sparkles'} size={34} color={accent.on} />
              </LinearGradient>
            </Animated.View>
            <Text style={[styles.title, { color: c.text }]}>{isApk ? 'New version available' : 'Update ready'}</Text>
            {isApk ? (
              <View style={[styles.versionPill, { backgroundColor: alpha(c.text, 0.08) }]}>
                <Text style={[styles.vOld, { color: c.textMuted }]}>v{update.current}</Text>
                <Ionicons name="arrow-forward" size={14} color={accent.base} />
                <Text style={[styles.vNew, { color: accent.base }]}>v{update.latest}</Text>
              </View>
            ) : (
              <T variant="caption" muted style={{ marginTop: 4 }}>Downloaded in the background · v{update.current}</T>
            )}
          </LinearGradient>

          {/* body */}
          <View style={styles.body}>
            {isApk && update.notes.length > 0 && (
              <>
                <T variant="overline" muted style={{ marginBottom: 8 }}>What’s new</T>
                <ScrollView style={{ maxHeight: 180 }} showsVerticalScrollIndicator={false}>
                  {update.notes.map((n, i) => (
                    <Animated.View key={i} entering={FadeInDown.delay(150 + i * 60).springify()} style={styles.note}>
                      <Ionicons name="checkmark-circle" size={18} color={accent.base} />
                      <T variant="body" style={{ flex: 1, lineHeight: 21 }}>{n}</T>
                    </Animated.View>
                  ))}
                </ScrollView>
              </>
            )}
            {!isApk && <T variant="body" muted style={{ lineHeight: 22 }}>New improvements and fixes are ready. Restart Timera to start using them — it only takes a second.</T>}

            <View style={[styles.safe, { backgroundColor: alpha(c.success, 0.1) }]}>
              <Ionicons name="shield-checkmark" size={15} color={c.success} />
              <T variant="caption" style={{ flex: 1 }} color={c.text}>
                {isApk
                  ? `Your timers, history and settings are kept.${update.sizeMb ? ` · ${update.sizeMb} MB` : ''}`
                  : 'Your timers, history and settings are kept.'}
              </T>
            </View>

            <Button
              title={isApk ? 'Download update' : busy ? 'Restarting…' : 'Restart now'}
              icon={isApk ? 'cloud-download' : 'refresh'}
              onPress={primary}
              disabled={busy}
              style={{ marginTop: 16 }}
            />
            {force ? (
              <T variant="caption" muted style={{ textAlign: 'center', marginTop: 10 }}>This update is required to keep using Timera.</T>
            ) : (
              <Button title={isApk ? 'Later' : 'Next time I open the app'} variant="ghost" size="md" onPress={later} style={{ marginTop: 4 }} />
            )}
            {isApk && (
              <T variant="caption" faint style={{ textAlign: 'center', marginTop: 4 }}>
                After downloading, open the file and tap Install.
              </T>
            )}
          </View>
        </Animated.View>
      </Animated.View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 22 },
  card: { width: '100%', maxWidth: 420, borderRadius: 30, borderWidth: StyleSheet.hairlineWidth, overflow: 'hidden' },
  head: { alignItems: 'center', paddingTop: 26, paddingBottom: 20, paddingHorizontal: 20 },
  icon: { width: 72, height: 72, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: fonts.bold, fontSize: 24, lineHeight: 32, marginTop: 14, textAlign: 'center' },
  versionPill: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 12, paddingVertical: 5, borderRadius: 12, marginTop: 8 },
  vOld: { fontFamily: fonts.medium, fontSize: 14, textDecorationLine: 'line-through' },
  vNew: { fontFamily: fonts.bold, fontSize: 15 },
  body: { padding: 20, paddingTop: 16 },
  note: { flexDirection: 'row', gap: 10, alignItems: 'flex-start', marginBottom: 8 },
  safe: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 10, borderRadius: 12, marginTop: 8 },
});
