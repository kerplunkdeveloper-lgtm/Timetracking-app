import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { type ReactNode, useEffect, useMemo, useState } from 'react';
import { Alert, BackHandler, Platform, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Animated, { FadeIn, FadeInDown, FadeOut, LinearTransition } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useShallow } from 'zustand/react/shallow';

import { goBack } from '@/lib/nav';
import { BottomSheet } from '@/components/BottomSheet';
import { Slider } from '@/components/Slider';
import { toast } from '@/components/Toast';
import { IconButton, PressableScale, T, Toggle } from '@/components/ui';
import { configureAudio, previewClockTick, previewCountdown, previewCue, previewMusic, previewTabBubble, previewVoice, warmUp } from '@/services/audio';
import { haptic } from '@/services/haptics';
import { INTERVAL_SOUNDS, MUSIC_TRACKS, SOUND_CATEGORIES, type SoundId, soundById, TICK_STYLES } from '@/services/soundLibrary';
import { isLanguageAvailable, langInfo, VOICE_LANGS } from '@/services/voice';
import { SOUND_DEFAULTS, type SoundSettings, useSettings } from '@/store/settings';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const pick = (s: SoundSettings): SoundSettings =>
  Object.fromEntries(Object.keys(SOUND_DEFAULTS).map((k) => [k, s[k as keyof SoundSettings]])) as unknown as SoundSettings;

export default function SoundSettingsScreen() {
  const { c, accent, dark } = useTheme();
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  // useShallow keeps the picked object stable between renders (a fresh object each
  // time would make the store subscription re-render forever).
  const saved = useSettings(useShallow(pick));
  const [draft, setDraft] = useState<SoundSettings>(saved);
  const [libraryOpen, setLibraryOpen] = useState(false);

  const dirty = useMemo(() => (Object.keys(SOUND_DEFAULTS) as (keyof SoundSettings)[]).some((k) => draft[k] !== saved[k]), [draft, saved]);
  const up = (p: Partial<SoundSettings>) => setDraft((d) => ({ ...d, ...p }));
  const current = soundById(draft.intervalSound);

  const save = () => {
    useSettings.getState().patch(draft);
    configureAudio(); // ducking may have changed
    warmUp(draft.intervalSound);
    haptic.success();
    toast({ message: 'Sound settings saved', icon: 'checkmark-circle' });
    goBack();
  };

  const close = () => {
    if (!dirty) return goBack();
    Alert.alert('Discard changes?', 'Your sound changes have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => goBack() },
    ]);
  };

  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => {
      close();
      return true;
    });
    return () => sub.remove();
  });

  const reset = () => {
    haptic.warning();
    setDraft({ ...SOUND_DEFAULTS });
    toast({ message: 'Defaults restored — tap ✓ to save', icon: 'refresh' });
  };

  const voiceOff = !draft.voiceEnabled;

  // Warn when the chosen voice language has no installed voice on this device.
  const [langMissing, setLangMissing] = useState(false);
  useEffect(() => {
    let alive = true;
    isLanguageAvailable(draft.voiceLang).then((ok) => alive && setLangMissing(!ok));
    return () => {
      alive = false;
    };
  }, [draft.voiceLang]);

  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      {/* Header */}
      <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 8, borderBottomColor: c.border }]}>
        <IconButton name="close" onPress={close} accessibilityLabel="Close without saving" size={44} />
        <Text style={[styles.headerTitle, { color: c.text }]}>Sound settings</Text>
        <PressableScale
          onPress={save}
          scaleTo={0.88}
          accessibilityLabel="Save sound settings"
          style={[styles.saveBtn, { backgroundColor: accent.base, shadowColor: accent.base, opacity: dirty ? 1 : 0.55 }]}
        >
          <Ionicons name="checkmark" size={26} color={accent.on} />
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} showsVerticalScrollIndicator={false}>
        {/* Master volume */}
        <Label>Master volume</Label>
        <Animated.View entering={FadeInDown.springify()} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }]}>
          <Slider value={draft.volume} onChange={(volume) => up({ volume })} onCommit={(volume) => previewCue('go', { ...draft, volume })} />
        </Animated.View>

        {/* Default interval sound */}
        <Animated.View entering={FadeInDown.delay(60).springify()}>
          <PressableScale
            onPress={() => setLibraryOpen(true)}
            scaleTo={0.98}
            style={[styles.card, styles.soundRow, { backgroundColor: c.surface, borderColor: c.border }]}
          >
            <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.soundIcon}>
              <Ionicons name={current.icon as never} size={20} color={accent.on} />
            </LinearGradient>
            <View style={{ flex: 1 }}>
              <Text style={[styles.rowTitle, { color: c.text }]}>Default interval sound</Text>
              <T variant="caption" muted>{current.sport}</T>
            </View>
            <Text style={[styles.value, { color: accent.base }]} numberOfLines={1}>{current.name}</Text>
            <Ionicons name="chevron-forward" size={20} color={c.textFaint} />
          </PressableScale>
        </Animated.View>

        <Label>Sound settings</Label>
        <Animated.View entering={FadeInDown.delay(120).springify()} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, paddingVertical: 6 }]}>
          {/* Voice */}
          <ToggleRow title="Voice assist" value={draft.voiceEnabled} onChange={(voiceEnabled) => up({ voiceEnabled })} />
          <View style={{ opacity: voiceOff ? 0.4 : 1 }} pointerEvents={voiceOff ? 'none' : 'auto'}>
            <View style={styles.langRow}>
              {VOICE_LANGS.map((l) => {
                const active = draft.voiceLang === l.id;
                return (
                  <PressableScale
                    key={l.id}
                    scaleTo={0.94}
                    onPress={() => {
                      up({ voiceLang: l.id });
                      previewVoice(l.sample, { ...draft, voiceLang: l.id });
                    }}
                    style={[
                      styles.langChip,
                      { backgroundColor: active ? alpha(accent.base, dark ? 0.16 : 0.1) : c.surfaceAlt, borderColor: active ? accent.base : 'transparent' },
                    ]}
                  >
                    <Text style={[styles.langNative, { color: active ? accent.base : c.text }]}>{l.native}</Text>
                    <T variant="caption" muted style={{ fontSize: 11 }}>{l.name}</T>
                  </PressableScale>
                );
              })}
            </View>
            {langMissing && (
              <Animated.View entering={FadeIn} style={[styles.langWarn, { backgroundColor: alpha('#F5B83D', 0.14) }]}>
                <Ionicons name="information-circle" size={16} color="#F5B83D" />
                <T variant="caption" style={{ flex: 1 }} color={c.text}>
                  {langInfo(draft.voiceLang).name} voice isn’t installed on this phone. Add it in your phone’s Settings → Text-to-speech (Google Speech Services → Install voice data).
                </T>
              </Animated.View>
            )}
            <ToggleRow sub title="3-2-1 countdown" value={draft.voiceCountdown} onChange={(voiceCountdown) => up({ voiceCountdown })} />
            <ToggleRow sub title="10 sec left" value={draft.voiceTenSec} onChange={(voiceTenSec) => up({ voiceTenSec })} />
            <ToggleRow sub title="Half way" value={draft.halfwayAlert} onChange={(halfwayAlert) => up({ halfwayAlert })} />
            <ToggleRow sub title="Interval name" value={draft.voiceIntervalName} onChange={(voiceIntervalName) => up({ voiceIntervalName })} />
            <View style={styles.subSlider}>
              <Slider
                value={draft.voiceVolume}
                disabled={voiceOff}
                onChange={(voiceVolume) => up({ voiceVolume })}
                onCommit={(voiceVolume) => previewVoice(langInfo(draft.voiceLang).sample, { ...draft, voiceVolume })}
              />
            </View>
          </View>
          <Divider />

          {/* Ticking */}
          <ToggleRow title="3-2-1 countdown alert" hint="Premium beeps in the last 3 seconds" value={draft.countdownAlert} onChange={(countdownAlert) => { up({ countdownAlert }); if (countdownAlert) [3, 2, 1].forEach((n, i) => setTimeout(() => previewCountdown(n, draft), i * 700)); }} />
          <Divider />
          <ToggleRow title="Ticking sound" hint="Ticks every second while running · stops on pause" value={draft.countdownBeeps} onChange={(countdownBeeps) => up({ countdownBeeps })} />
          <View style={styles.subSlider}>
            <Slider
              value={draft.tickVolume}
              disabled={!draft.countdownBeeps}
              onChange={(tickVolume) => up({ tickVolume })}
              onCommit={(tickVolume) => previewClockTick({ ...draft, tickVolume })}
            />
          </View>
          <View style={[styles.tickStyles, { opacity: draft.countdownBeeps ? 1 : 0.4 }]} pointerEvents={draft.countdownBeeps ? 'auto' : 'none'}>
            {TICK_STYLES.map((t) => {
              const active = draft.tickStyle === t.id;
              return (
                <PressableScale
                  key={t.id}
                  scaleTo={0.95}
                  onPress={() => {
                    up({ tickStyle: t.id });
                    previewClockTick(draft, t.id);
                  }}
                  style={[
                    styles.tickStyle,
                    { backgroundColor: active ? alpha(accent.base, dark ? 0.16 : 0.1) : c.surfaceAlt, borderColor: active ? accent.base : 'transparent' },
                  ]}
                >
                  <Ionicons name={t.icon as never} size={20} color={active ? accent.base : c.textMuted} />
                  <Text style={[styles.tickName, { color: active ? accent.base : c.text }]} numberOfLines={1}>{t.name}</Text>
                  <T variant="caption" muted style={{ fontSize: 11, textAlign: 'center' }} numberOfLines={2}>{t.description}</T>
                </PressableScale>
              );
            })}
          </View>
          <Divider />

          {/* Interval sound */}
          <ToggleRow title="Interval sound" hint="Plays when work, rest and finish start" value={draft.intervalSoundEnabled} onChange={(intervalSoundEnabled) => up({ intervalSoundEnabled })} />
          <View style={styles.subSlider}>
            <Slider
              value={draft.intervalVolume}
              disabled={!draft.intervalSoundEnabled}
              onChange={(intervalVolume) => up({ intervalVolume })}
              onCommit={(intervalVolume) => previewCue('go', { ...draft, intervalVolume })}
            />
          </View>
          <Divider />

          <ToggleRow
            title="Vibration"
            value={draft.haptics}
            onChange={(haptics) => {
              up({ haptics });
              if (haptics) haptic.heavy();
            }}
          />
          <Divider />
          <ToggleRow title="Ducking" hint="Lower your music during cues instead of pausing it" value={draft.mixWithMusic} onChange={(mixWithMusic) => up({ mixWithMusic })} />
          <Divider />
          <ToggleRow
            title="Tab sounds"
            hint="Soft bubble when switching tabs"
            value={draft.uiSounds}
            onChange={(uiSounds) => {
              up({ uiSounds });
              if (uiSounds) previewTabBubble(draft);
            }}
          />
          <View style={styles.subSlider}>
            <Slider
              value={draft.uiVolume}
              disabled={!draft.uiSounds}
              onChange={(uiVolume) => up({ uiVolume })}
              onCommit={(uiVolume) => previewTabBubble({ ...draft, uiVolume })}
            />
          </View>
        </Animated.View>

        <Label>Workout music</Label>
        <Animated.View entering={FadeInDown.delay(150).springify()} style={[styles.card, { backgroundColor: c.surface, borderColor: c.border, paddingVertical: 6 }]}>
          <ToggleRow title="Music during workouts" hint="Original tracks · lowers while the coach speaks" value={draft.musicEnabled} onChange={(musicEnabled) => up({ musicEnabled })} />
          <View style={{ opacity: draft.musicEnabled ? 1 : 0.4 }} pointerEvents={draft.musicEnabled ? 'auto' : 'none'}>
            {MUSIC_TRACKS.map((m) => {
              const active = draft.musicTrack === m.id;
              return (
                <PressableScale key={m.id} onPress={() => { up({ musicTrack: m.id }); previewMusic(m.id, draft.volume * draft.musicVolume); }} scaleTo={0.98} style={[styles.libRow, { backgroundColor: active ? alpha(accent.base, dark ? 0.16 : 0.1) : c.surfaceAlt, borderColor: active ? accent.base : 'transparent' }]}>
                  <View style={[styles.libIcon, { backgroundColor: active ? accent.base : alpha(c.text, 0.06) }]}>
                    <Ionicons name={m.icon as never} size={20} color={active ? accent.on : c.textMuted} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={[styles.libName, { color: c.text }]}>{m.name}</Text>
                    <T variant="caption" muted>{m.genre} · {m.bpm} BPM</T>
                  </View>
                  {active && <Ionicons name="checkmark-circle" size={22} color={accent.base} />}
                </PressableScale>
              );
            })}
            <View style={styles.subSlider}>
              <Slider value={draft.musicVolume} onChange={(musicVolume) => up({ musicVolume })} onCommit={(musicVolume) => previewMusic(draft.musicTrack, draft.volume * musicVolume)} />
            </View>
          </View>
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(180).springify()}>
          <Pressable onPress={reset} style={({ pressed }) => [styles.reset, { borderColor: alpha(c.danger, 0.5), opacity: pressed ? 0.7 : 1 }]}>
            <Ionicons name="refresh" size={22} color={c.danger} />
            <Text style={[styles.resetText, { color: c.danger }]}>Reset sounds to defaults</Text>
          </Pressable>
        </Animated.View>
      </ScrollView>

      {/* Sound library */}
      <BottomSheet visible={libraryOpen} onClose={() => setLibraryOpen(false)} title="Interval sound" subtitle={`${INTERVAL_SOUNDS.length} sounds for every sport`}>
        <ScrollView style={{ maxHeight: height * 0.68 }} showsVerticalScrollIndicator={false}>
          {SOUND_CATEGORIES.map((cat) => (
            <View key={cat} style={{ marginBottom: 14 }}>
              <T variant="overline" muted style={{ marginLeft: 4, marginBottom: 8 }}>{cat}</T>
              {INTERVAL_SOUNDS.filter((s) => s.category === cat).map((s) => {
                const active = s.id === draft.intervalSound;
                return (
                  <Animated.View key={s.id} layout={LinearTransition}>
                    <PressableScale
                      scaleTo={0.98}
                      onPress={() => {
                        up({ intervalSound: s.id as SoundId });
                        previewCue('go', draft, s.id);
                      }}
                      style={[
                        styles.libRow,
                        {
                          backgroundColor: active ? alpha(accent.base, dark ? 0.16 : 0.1) : c.surfaceAlt,
                          borderColor: active ? accent.base : 'transparent',
                        },
                      ]}
                    >
                      <View style={[styles.libIcon, { backgroundColor: active ? accent.base : alpha(c.text, 0.06) }]}>
                        <Ionicons name={s.icon as never} size={20} color={active ? accent.on : c.textMuted} />
                      </View>
                      <View style={{ flex: 1 }}>
                        <Text style={[styles.libName, { color: c.text }]}>{s.name}</Text>
                        <T variant="caption" muted>{s.sport}</T>
                      </View>
                      <Pressable
                        hitSlop={8}
                        accessibilityLabel={`Preview ${s.name} finish sound`}
                        onPress={() => previewCue('finish', draft, s.id)}
                        style={[styles.previewBtn, { backgroundColor: alpha(c.text, 0.06) }]}
                      >
                        <Ionicons name="play" size={14} color={c.text} style={{ marginLeft: 2 }} />
                      </Pressable>
                      {active && (
                        <Animated.View entering={FadeIn.duration(150)} exiting={FadeOut.duration(100)}>
                          <Ionicons name="checkmark-circle" size={24} color={accent.base} />
                        </Animated.View>
                      )}
                    </PressableScale>
                  </Animated.View>
                );
              })}
            </View>
          ))}
        </ScrollView>
        <T variant="caption" muted style={{ textAlign: 'center', marginTop: 6 }}>
          Tap a sound to select & hear it · ▶ plays the finish cue
        </T>
      </BottomSheet>
    </View>
  );
}

function Label({ children }: { children: ReactNode }) {
  const { c } = useTheme();
  return <Text style={[styles.label, { color: c.textMuted }]}>{children}</Text>;
}

function Divider() {
  const { c } = useTheme();
  return <View style={[styles.divider, { backgroundColor: c.border }]} />;
}

function ToggleRow({ title, hint, value, onChange, sub }: { title: string; hint?: string; value: boolean; onChange: (v: boolean) => void; sub?: boolean }) {
  const { c } = useTheme();
  return (
    <View style={[styles.toggleRow, sub && { paddingLeft: 22 }]}>
      <View style={{ flex: 1 }}>
        <Text style={[sub ? styles.subTitle : styles.rowTitle, { color: c.text }]}>{title}</Text>
        {hint ? <T variant="caption" muted>{hint}</T> : null}
      </View>
      <Toggle value={value} onChange={onChange} />
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  headerTitle: { fontFamily: fonts.semibold, fontSize: 22, letterSpacing: 1, textTransform: 'uppercase' },
  saveBtn: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOpacity: 0.4,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
    elevation: 6,
  },
  label: { fontFamily: fonts.semibold, fontSize: 15, letterSpacing: 1.2, textTransform: 'uppercase', marginLeft: 6, marginBottom: 10, marginTop: 6 },
  card: { borderRadius: 22, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 18, marginBottom: 14 },
  soundRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 16 },
  soundIcon: { width: 40, height: 40, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  rowTitle: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: 0.6, textTransform: 'uppercase' },
  subTitle: { fontFamily: fonts.medium, fontSize: 16, letterSpacing: 0.5, textTransform: 'uppercase' },
  value: { fontFamily: fonts.semibold, fontSize: 15, letterSpacing: 0.6, textTransform: 'uppercase', maxWidth: 130 },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 14 },
  subSlider: { paddingLeft: 4, paddingBottom: 4 },
  langRow: { flexDirection: 'row', gap: 8, paddingLeft: 22, paddingBottom: 6 },
  langChip: { flex: 1, alignItems: 'center', paddingVertical: 10, borderRadius: 14, borderWidth: 1.5 },
  langNative: { fontFamily: fonts.semibold, fontSize: 16 },
  langWarn: { flexDirection: 'row', gap: 8, padding: 10, borderRadius: 12, marginLeft: 22, marginBottom: 8, alignItems: 'flex-start' },
  tickStyles: { flexDirection: 'row', gap: 8, paddingBottom: 12 },
  tickStyle: { flex: 1, alignItems: 'center', gap: 4, paddingVertical: 12, paddingHorizontal: 6, borderRadius: 16, borderWidth: 1.5 },
  tickName: { fontFamily: fonts.semibold, fontSize: 13, letterSpacing: 0.3, textAlign: 'center' },
  divider: { height: StyleSheet.hairlineWidth, marginVertical: 6 },
  reset: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 64,
    borderRadius: 22,
    borderWidth: 1.5,
    borderStyle: 'dashed',
    marginTop: 8,
  },
  resetText: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: 1, textTransform: 'uppercase' },
  libRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 12, borderRadius: 18, borderWidth: 1.5, marginBottom: 8 },
  libIcon: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  libName: { fontFamily: fonts.semibold, fontSize: 16, letterSpacing: 0.4 },
  previewBtn: { width: 34, height: 34, borderRadius: 17, alignItems: 'center', justifyContent: 'center' },
});
