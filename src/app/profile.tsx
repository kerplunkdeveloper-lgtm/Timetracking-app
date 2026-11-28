import { Ionicons } from '@expo/vector-icons';
import type { ImagePickerOptions } from 'expo-image-picker';
import { useEffect, useMemo, useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import Animated, { FadeInDown, ZoomIn, useAnimatedStyle, useSharedValue, withRepeat, withTiming, Easing } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { goBack } from '@/lib/nav';
import { Avatar } from '@/components/Avatar';
import { getImagePicker } from '@/lib/optionalNative';
import { BottomSheet } from '@/components/BottomSheet';
import { toast } from '@/components/Toast';
import { Button, IconButton, PressableScale, Row, T } from '@/components/ui';
import { human, monthShort } from '@/lib/format';
import { currentStreak, totals } from '@/lib/stats';
import { haptic } from '@/services/haptics';
import { useAchievementList } from '@/store/achievements';
import { useHistory } from '@/store/history';
import { useProfile } from '@/store/profile';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const MAX_NAME = 24;
const PICK: ImagePickerOptions = { mediaTypes: 'images', allowsEditing: true, aspect: [1, 1], shape: 'oval', quality: 0.8 };

export default function ProfileScreen() {
  const { c, accent } = useTheme();
  const insets = useSafeAreaInsets();
  const profile = useProfile();
  const sessions = useHistory((s) => s.sessions);
  const badgeCount = useAchievementList().filter((a) => a.done).length;

  const [name, setName] = useState(profile.name);
  // undefined = unchanged, null = removed, string = newly picked (temporary uri)
  const [photo, setPhoto] = useState<string | null | undefined>(undefined);
  const [sheet, setSheet] = useState(false);
  const [saving, setSaving] = useState(false);

  const shownUri = photo === undefined ? profile.avatarUri : photo;
  const dirty = name.trim() !== profile.name || photo !== undefined;

  const stats = useMemo(() => {
    const t = totals(sessions);
    return [
      { label: 'Workouts', value: `${t.count}`, icon: 'barbell' },
      { label: 'Active', value: human(t.seconds), icon: 'time' },
      { label: 'Streak', value: `${currentStreak(sessions)}d`, icon: 'flame' },
      { label: 'Badges', value: `${badgeCount}`, icon: 'trophy' },
    ];
  }, [sessions, badgeCount]);

  // Slowly rotating halo behind the avatar.
  const spin = useSharedValue(0);
  useEffect(() => {
    spin.value = withRepeat(withTiming(360, { duration: 9000, easing: Easing.linear }), -1);
  }, [spin]);
  const haloStyle = useAnimatedStyle(() => ({ transform: [{ rotate: `${spin.value}deg` }] }));

  const pick = async (from: 'camera' | 'library') => {
    setSheet(false);
    const ImagePicker = getImagePicker();
    if (!ImagePicker) {
      toast({ message: 'Photo picker needs the latest app version', icon: 'cloud-download-outline' });
      return;
    }
    try {
      if (from === 'camera') {
        const perm = await ImagePicker.requestCameraPermissionsAsync();
        if (!perm.granted) {
          toast({ message: 'Allow camera access to take a profile photo', icon: 'camera-outline' });
          return;
        }
      }
      const res = from === 'camera' ? await ImagePicker.launchCameraAsync(PICK) : await ImagePicker.launchImageLibraryAsync(PICK);
      if (!res.canceled && res.assets[0]?.uri) {
        setPhoto(res.assets[0].uri);
        haptic.success();
      }
    } catch {
      toast({ message: 'Could not open the photo picker', icon: 'alert-circle' });
    }
  };

  const save = async () => {
    setSaving(true);
    try {
      profile.setName(name);
      if (photo === null) profile.removeAvatar();
      else if (typeof photo === 'string') await profile.setAvatarFrom(photo);
      haptic.success();
      toast({ message: 'Profile saved', icon: 'checkmark-circle' });
      goBack();
    } catch {
      setSaving(false);
      toast({ message: 'Could not save the photo — try another one', icon: 'alert-circle' });
    }
  };

  const close = () => {
    if (!dirty) return goBack();
    Alert.alert('Discard changes?', 'Your profile changes have not been saved.', [
      { text: 'Keep editing', style: 'cancel' },
      { text: 'Discard', style: 'destructive', onPress: () => goBack() },
    ]);
  };

  const joined = new Date(profile.joinedAt);

  return (
    <KeyboardAvoidingView style={{ flex: 1, backgroundColor: c.bg }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={[styles.header, { paddingTop: Platform.OS === 'ios' ? 14 : insets.top + 8 }]}>
        <IconButton name="close" onPress={close} size={40} accessibilityLabel="Close" />
        <T variant="heading">Profile</T>
        <PressableScale onPress={save} disabled={!dirty || saving} style={[styles.saveBtn, { backgroundColor: accent.base, opacity: dirty ? 1 : 0.45 }]}>
          <Ionicons name="checkmark" size={24} color={accent.on} />
        </PressableScale>
      </View>

      <ScrollView contentContainerStyle={{ padding: 18, paddingBottom: insets.bottom + 40 }} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
        {/* Avatar */}
        <View style={styles.avatarWrap}>
          <Animated.View style={[styles.halo, { borderColor: alpha(accent.base, 0.35) }, haloStyle]}>
            <View style={[styles.haloDot, { backgroundColor: accent.base }]} />
          </Animated.View>
          <Animated.View entering={ZoomIn.springify().damping(12)}>
            <PressableScale onPress={() => setSheet(true)} scaleTo={0.94} accessibilityLabel="Change profile photo">
              <Avatar size={132} ring uri={shownUri} name={name} />
              <View style={[styles.camBadge, { backgroundColor: accent.base, borderColor: c.bg }]}>
                <Ionicons name="camera" size={18} color={accent.on} />
              </View>
            </PressableScale>
          </Animated.View>
          <Text style={[styles.hello, { color: c.text }]} numberOfLines={1}>{name.trim() || 'Your name'}</Text>
          <T variant="caption" muted>Training since {monthShort(joined.getMonth())} {joined.getFullYear()}</T>
        </View>

        {/* Name */}
        <Animated.View entering={FadeInDown.delay(80).springify()}>
          <T variant="overline" muted style={styles.label}>Username</T>
          <View style={[styles.input, { backgroundColor: c.surface, borderColor: c.border }]}>
            <Ionicons name="person-outline" size={20} color={accent.base} />
            <TextInput
              value={name}
              onChangeText={(t) => setName(t.slice(0, MAX_NAME))}
              placeholder="What should we call you?"
              placeholderTextColor={c.textFaint}
              style={[styles.inputText, { color: c.text }]}
              autoCapitalize="words"
              returnKeyType="done"
              maxLength={MAX_NAME}
            />
            <T variant="caption" faint>{name.length}/{MAX_NAME}</T>
          </View>
        </Animated.View>

        {/* Stats */}
        <Animated.View entering={FadeInDown.delay(140).springify()} style={styles.stats}>
          {stats.map((s) => (
            <View key={s.label} style={[styles.stat, { backgroundColor: c.surface, borderColor: c.border }]}>
              <Ionicons name={s.icon as never} size={16} color={accent.base} />
              <Text style={[styles.statValue, { color: c.text }]} numberOfLines={1}>{s.value}</Text>
              <T variant="caption" muted style={{ fontSize: 11 }}>{s.label}</T>
            </View>
          ))}
        </Animated.View>

        <Animated.View entering={FadeInDown.delay(200).springify()} style={[styles.local, { backgroundColor: alpha(c.success, 0.1) }]}>
          <Ionicons name="lock-closed" size={16} color={c.success} />
          <T variant="caption" style={{ flex: 1 }} color={c.text}>
            Your name and photo are saved only on this phone. Nothing is uploaded.
          </T>
        </Animated.View>

        <Button title={saving ? 'Saving…' : 'Save profile'} icon="checkmark" onPress={save} disabled={!dirty || saving} style={{ marginTop: 20 }} />
      </ScrollView>

      <BottomSheet visible={sheet} onClose={() => setSheet(false)} title="Profile photo">
        <View style={{ paddingBottom: 6 }}>
          <Row icon="camera" title="Take a photo" onPress={() => pick('camera')} />
          <Row icon="images" title="Choose from gallery" onPress={() => pick('library')} last={!shownUri} />
          {shownUri && (
            <Row
              icon="trash"
              iconColor={c.danger}
              title="Remove photo"
              last
              onPress={() => {
                setSheet(false);
                setPhoto(null);
                haptic.light();
              }}
            />
          )}
        </View>
      </BottomSheet>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 18, paddingBottom: 8 },
  saveBtn: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  avatarWrap: { alignItems: 'center', marginTop: 10, marginBottom: 22 },
  halo: { position: 'absolute', top: -14, width: 160, height: 160, borderRadius: 80, borderWidth: 1.5, borderStyle: 'dashed' },
  haloDot: { position: 'absolute', top: -5, left: 75, width: 10, height: 10, borderRadius: 5 },
  camBadge: { position: 'absolute', right: 2, bottom: 6, width: 38, height: 38, borderRadius: 19, alignItems: 'center', justifyContent: 'center', borderWidth: 3 },
  hello: { fontFamily: fonts.bold, fontSize: 26, lineHeight: 34, marginTop: 30, maxWidth: '90%' },
  label: { marginLeft: 4, marginBottom: 8 },
  input: { flexDirection: 'row', alignItems: 'center', gap: 12, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, paddingHorizontal: 16, height: 56 },
  inputText: { flex: 1, fontFamily: fonts.semibold, fontSize: 17 },
  stats: { flexDirection: 'row', gap: 8, marginTop: 20 },
  stat: { flex: 1, alignItems: 'center', gap: 3, paddingVertical: 12, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  statValue: { fontFamily: fonts.bold, fontSize: 17 },
  local: { flexDirection: 'row', alignItems: 'center', gap: 8, padding: 12, borderRadius: 14, marginTop: 16 },
});
