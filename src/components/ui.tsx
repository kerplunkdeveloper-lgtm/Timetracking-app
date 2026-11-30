import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import type { ComponentProps, ReactNode } from 'react';
import {
  Pressable,
  type PressableProps,
  type StyleProp,
  StyleSheet,
  Text,
  type TextProps,
  type TextStyle,
  View,
  type ViewStyle,
} from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withSpring, withTiming } from 'react-native-reanimated';

import { haptic } from '@/services/haptics';
import { alpha, readableOn } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts, type as typeScale, type TypeVariant } from '@/theme/typography';

export type IconName = ComponentProps<typeof Ionicons>['name'];

// ---------- Text ----------
export function T({
  variant = 'body',
  color,
  muted,
  faint,
  style,
  ...rest
}: TextProps & { variant?: TypeVariant; color?: string; muted?: boolean; faint?: boolean }) {
  const { c } = useTheme();
  return (
    <Text
      {...rest}
      style={[typeScale[variant], { color: color ?? (faint ? c.textFaint : muted ? c.textMuted : c.text) }, style]}
    />
  );
}

export function Icon({ name, size = 22, color, style }: { name: IconName | string; size?: number; color?: string; style?: StyleProp<TextStyle> }) {
  const { c } = useTheme();
  return <Ionicons name={name as IconName} size={size} color={color ?? c.text} style={style} />;
}

// ---------- Pressable with spring scale ----------
const APressable = Animated.createAnimatedComponent(Pressable);

export function PressableScale({
  children,
  style,
  scaleTo = 0.96,
  hapticOnPress = true,
  onPress,
  ...rest
}: PressableProps & { style?: StyleProp<ViewStyle>; scaleTo?: number; hapticOnPress?: boolean; children?: ReactNode }) {
  const s = useSharedValue(1);
  const anim = useAnimatedStyle(() => ({ transform: [{ scale: s.value }] }));
  return (
    <APressable
      {...rest}
      onPressIn={(e) => {
        s.value = withSpring(scaleTo, { damping: 18, stiffness: 420 });
        rest.onPressIn?.(e);
      }}
      onPressOut={(e) => {
        s.value = withSpring(1, { damping: 14, stiffness: 300 });
        rest.onPressOut?.(e);
      }}
      onPress={(e) => {
        if (hapticOnPress) haptic.select();
        onPress?.(e);
      }}
      style={[style, anim]}
    >
      {children}
    </APressable>
  );
}

// ---------- Card ----------
export function Card({ children, style, padded = true }: { children: ReactNode; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const { c, dark } = useTheme();
  return (
    <View
      style={[
        {
          backgroundColor: c.surface,
          borderRadius: 24,
          borderWidth: StyleSheet.hairlineWidth,
          borderColor: c.border,
          padding: padded ? 18 : 0,
        },
        !dark && styles.lightShadow,
        style,
      ]}
    >
      {children}
    </View>
  );
}

// ---------- Buttons ----------
export function Button({
  title,
  icon,
  onPress,
  variant = 'primary',
  color,
  style,
  size = 'lg',
  disabled,
}: {
  title: string;
  icon?: IconName;
  onPress?: () => void;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  color?: string;
  style?: StyleProp<ViewStyle>;
  size?: 'md' | 'lg';
  disabled?: boolean;
}) {
  const { c, accent } = useTheme();
  const h = size === 'lg' ? 58 : 46;
  const content = (fg: string) => (
    <View style={styles.btnRow}>
      {icon && <Ionicons name={icon} size={size === 'lg' ? 20 : 18} color={fg} />}
      <Text style={[typeScale.bodyStrong, { color: fg, fontSize: size === 'lg' ? 17 : 15 }]}>{title}</Text>
    </View>
  );
  if (variant === 'primary') {
    const grad = color ? ([color, color] as const) : accent.gradient;
    return (
      <PressableScale onPress={onPress} disabled={disabled} style={[{ opacity: disabled ? 0.5 : 1 }, style]}>
        <LinearGradient
          colors={grad}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[styles.btn, { height: h, shadowColor: color ?? accent.base }, styles.glow]}
        >
          {content(color ? readableOn(color) : accent.on)}
        </LinearGradient>
      </PressableScale>
    );
  }
  const bg = variant === 'secondary' ? c.surfaceAlt : variant === 'danger' ? alpha(c.danger, 0.12) : 'transparent';
  const fg = variant === 'danger' ? c.danger : c.text;
  return (
    <PressableScale onPress={onPress} disabled={disabled} style={[styles.btn, { height: h, backgroundColor: bg, opacity: disabled ? 0.5 : 1 }, style]}>
      {content(fg)}
    </PressableScale>
  );
}

export function IconButton({
  name,
  onPress,
  size = 44,
  iconSize = 22,
  color,
  bg,
  style,
  accessibilityLabel,
}: {
  name: IconName;
  onPress?: () => void;
  size?: number;
  iconSize?: number;
  color?: string;
  bg?: string;
  style?: StyleProp<ViewStyle>;
  accessibilityLabel?: string;
}) {
  const { c } = useTheme();
  return (
    <PressableScale
      onPress={onPress}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole="button"
      hitSlop={6}
      scaleTo={0.9}
      style={[
        { width: size, height: size, borderRadius: size / 2, alignItems: 'center', justifyContent: 'center', backgroundColor: bg ?? c.surfaceAlt },
        style,
      ]}
    >
      <Ionicons name={name} size={iconSize} color={color ?? c.text} />
    </PressableScale>
  );
}

// ---------- Toggle ----------
export function Toggle({ value, onChange, color }: { value: boolean; onChange: (v: boolean) => void; color?: string }) {
  const { c, accent } = useTheme();
  const on = color ?? accent.base;
  const knob = useAnimatedStyle(() => ({ transform: [{ translateX: withSpring(value ? 20 : 0, { damping: 16, stiffness: 260 }) }] }), [value]);
  const track = useAnimatedStyle(() => ({ backgroundColor: withTiming(value ? on : c.surfaceAlt, { duration: 200 }) }), [value, on, c.surfaceAlt]);
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityState={{ checked: value }}
      hitSlop={8}
      onPress={() => {
        haptic.select();
        onChange(!value);
      }}
    >
      <Animated.View style={[styles.toggle, track]}>
        <Animated.View style={[styles.knob, knob]} />
      </Animated.View>
    </Pressable>
  );
}

// ---------- Segmented control ----------
export function Segmented<V extends string>({
  options,
  value,
  onChange,
}: {
  options: { value: V; label: string; icon?: IconName }[];
  value: V;
  onChange: (v: V) => void;
}) {
  const { c } = useTheme();
  const width = useSharedValue(0);
  const index = options.findIndex((o) => o.value === value);
  const pill = useAnimatedStyle(() => {
    if (width.value <= 0) return { opacity: 0 };
    const w = width.value / options.length;
    return { opacity: 1, width: w - 6, transform: [{ translateX: withSpring(index * w + 3, { damping: 20, stiffness: 240 }) }] };
  }, [index, options.length]);
  return (
    <View
      onLayout={(e) => (width.value = e.nativeEvent.layout.width)}
      style={[styles.segment, { backgroundColor: c.surfaceAlt }]}
    >
      <Animated.View style={[styles.segmentPill, { backgroundColor: c.bgElevated }, pill]} />
      {options.map((o) => {
        const active = o.value === value;
        return (
          <Pressable
            key={o.value}
            style={styles.segmentItem}
            onPress={() => {
              haptic.select();
              onChange(o.value);
            }}
          >
            {o.icon && <Ionicons name={o.icon} size={16} color={active ? c.text : c.textMuted} />}
            <Text style={[typeScale.caption, { color: active ? c.text : c.textMuted, fontFamily: active ? fonts.semibold : fonts.medium }]}>
              {o.label}
            </Text>
          </Pressable>
        );
      })}
    </View>
  );
}

// ---------- Rows / sections ----------
export function Section({ title, children, style, right }: { title?: string; children: ReactNode; style?: StyleProp<ViewStyle>; right?: ReactNode }) {
  return (
    <View style={[{ marginBottom: 22 }, style]}>
      {(title || right) && (
        <View style={styles.sectionHead}>
          {title ? <T variant="overline" muted>{title}</T> : <View />}
          {right}
        </View>
      )}
      {children}
    </View>
  );
}

export function Row({
  icon,
  iconColor,
  title,
  subtitle,
  right,
  onPress,
  last,
}: {
  icon?: IconName;
  iconColor?: string;
  title: string;
  subtitle?: string;
  right?: ReactNode;
  onPress?: () => void;
  last?: boolean;
}) {
  const { c, accent } = useTheme();
  const tint = iconColor ?? accent.base;
  const body = (
    <View style={[styles.row, !last && { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: c.border }]}>
      {icon && (
        <View style={[styles.rowIcon, { backgroundColor: alpha(tint, 0.14) }]}>
          <Ionicons name={icon} size={18} color={tint} />
        </View>
      )}
      <View style={{ flex: 1 }}>
        <T variant="bodyStrong">{title}</T>
        {subtitle ? <T variant="caption" muted style={{ marginTop: 1 }}>{subtitle}</T> : null}
      </View>
      {right ?? (onPress ? <Ionicons name="chevron-forward" size={18} color={c.textFaint} /> : null)}
    </View>
  );
  return onPress ? (
    <PressableScale scaleTo={0.985} onPress={onPress}>
      {body}
    </PressableScale>
  ) : (
    body
  );
}

export function Chip({ label, active, onPress, icon, color }: { label: string; active?: boolean; onPress?: () => void; icon?: IconName; color?: string }) {
  const { c, accent } = useTheme();
  const tint = color ?? accent.base;
  return (
    <PressableScale
      onPress={onPress}
      scaleTo={0.94}
      style={[
        styles.chip,
        { backgroundColor: active ? alpha(tint, 0.16) : c.surfaceAlt, borderColor: active ? alpha(tint, 0.5) : 'transparent' },
      ]}
    >
      {icon && <Ionicons name={icon} size={14} color={active ? tint : c.textMuted} />}
      <Text style={[typeScale.caption, { color: active ? tint : c.textMuted, fontFamily: fonts.semibold }]}>{label}</Text>
    </PressableScale>
  );
}

export function Badge({ label, color }: { label: string; color: string }) {
  return (
    <View style={[styles.badge, { backgroundColor: alpha(color, 0.15) }]}>
      <Text style={[typeScale.overline, { color, fontSize: 10, letterSpacing: 1 }]}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  lightShadow: {
    shadowColor: '#1A1A2E',
    shadowOpacity: 0.06,
    shadowRadius: 16,
    shadowOffset: { width: 0, height: 6 },
    elevation: 2,
  },
  btn: { borderRadius: 20, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 22 },
  glow: { shadowOpacity: 0.35, shadowRadius: 18, shadowOffset: { width: 0, height: 8 }, elevation: 6 },
  btnRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  toggle: { width: 50, height: 30, borderRadius: 15, padding: 3 },
  knob: {
    width: 24,
    height: 24,
    borderRadius: 12,
    backgroundColor: '#FFFFFF',
    shadowColor: '#000',
    shadowOpacity: 0.2,
    shadowRadius: 3,
    shadowOffset: { width: 0, height: 1 },
    elevation: 2,
  },
  segment: { flexDirection: 'row', borderRadius: 16, height: 44, alignItems: 'center' },
  segmentPill: { position: 'absolute', top: 3, bottom: 3, left: 0, borderRadius: 13 },
  segmentItem: { flex: 1, height: '100%', alignItems: 'center', justifyContent: 'center', flexDirection: 'row', gap: 6 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingHorizontal: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingVertical: 14 },
  rowIcon: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 14, height: 36, borderRadius: 18, borderWidth: 1 },
  badge: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 8 },
});
