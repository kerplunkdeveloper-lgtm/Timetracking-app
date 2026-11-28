import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';

import { haptic } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';

import { RollingDigits } from './RollingDigits';

interface Props {
  value: number;
  onChange: (v: number) => void;
  min?: number;
  max?: number;
  color?: string;
  step?: number;
  suffix?: string;
}

/** − value + with press-and-hold acceleration. */
export function Stepper({ value, onChange, min = 1, max = 99, color, step: stepSize = 1, suffix = '' }: Props) {
  const { c, accent } = useTheme();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const current = useRef(value);
  useEffect(() => {
    current.current = value;
  }, [value]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);

  const step = (dir: 1 | -1) => {
    const next = Math.min(max, Math.max(min, current.current + dir * stepSize));
    if (next !== current.current) {
      current.current = next;
      onChange(next);
      haptic.select();
    }
  };
  const hold = (dir: 1 | -1, delay = 380) => {
    timer.current = setTimeout(() => {
      step(dir);
      hold(dir, Math.max(60, delay * 0.78));
    }, delay);
  };
  const release = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
  };

  const btn = (dir: 1 | -1) => {
    const disabled = dir === 1 ? value >= max : value <= min;
    return (
      <Pressable
        accessibilityLabel={dir === 1 ? 'Increase' : 'Decrease'}
        hitSlop={6}
        onPressIn={() => {
          step(dir);
          hold(dir);
        }}
        onPressOut={release}
        style={({ pressed }) => [
          styles.btn,
          { backgroundColor: c.surfaceAlt, opacity: disabled ? 0.35 : 1, transform: [{ scale: pressed ? 0.9 : 1 }] },
        ]}
      >
        <Ionicons name={dir === 1 ? 'add' : 'remove'} size={20} color={c.text} />
      </Pressable>
    );
  };

  return (
    <View style={styles.row}>
      {btn(-1)}
      <View style={styles.value}>
        <RollingDigits value={`${value}${suffix}`} size={22} color={color ?? accent.base} weight="bold" direction={'up'} />
      </View>
      {btn(1)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  btn: { width: 36, height: 36, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  value: { minWidth: 44, alignItems: 'center' },
});
