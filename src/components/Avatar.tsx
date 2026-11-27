import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, Text, View } from 'react-native';

import { initials, useProfile } from '@/store/profile';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

interface Props {
  size?: number;
  /** Gradient ring around the avatar. */
  ring?: boolean;
  /** Override (used for live preview before saving). */
  uri?: string | null;
  name?: string;
}

/** Profile photo, or initials on the accent gradient, or a person icon. */
export function Avatar({ size = 40, ring = false, uri, name }: Props) {
  const { accent, c } = useTheme();
  const storedUri = useProfile((s) => s.avatarUri);
  const storedName = useProfile((s) => s.name);
  const src = uri !== undefined ? uri : storedUri;
  const label = initials(name !== undefined ? name : storedName);
  const pad = ring ? Math.max(2, size * 0.045) : 0;
  const inner = size - pad * 2 - (ring ? Math.max(2, size * 0.035) * 2 : 0);

  const face = src ? (
    <Image source={{ uri: src }} style={{ width: inner, height: inner, borderRadius: inner / 2 }} contentFit="cover" transition={200} />
  ) : (
    <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.center, { width: inner, height: inner, borderRadius: inner / 2 }]}>
      {label ? (
        <Text style={{ fontFamily: fonts.bold, fontSize: inner * 0.38, color: accent.on, letterSpacing: 0.5 }}>{label}</Text>
      ) : (
        <Ionicons name="person" size={inner * 0.5} color={accent.on} />
      )}
    </LinearGradient>
  );

  if (!ring) return <View style={{ width: size, height: size }}>{face}</View>;
  return (
    <LinearGradient colors={accent.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={[styles.center, { width: size, height: size, borderRadius: size / 2 }]}>
      <View style={[styles.center, { width: size - pad * 2, height: size - pad * 2, borderRadius: size, backgroundColor: c.bg }]}>{face}</View>
    </LinearGradient>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden' } });
