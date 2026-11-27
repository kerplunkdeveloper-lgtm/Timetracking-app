import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';

import { human } from '@/lib/format';

import { BottomSheet } from './BottomSheet';
import { Button, Chip, T } from './ui';
import { WheelPicker } from './WheelPicker';

interface Props {
  visible: boolean;
  title: string;
  value: number;
  min?: number;
  maxMinutes?: number;
  presets?: number[];
  color?: string;
  onClose: () => void;
  onSave: (seconds: number) => void;
}

const range = (a: number, b: number, step = 1) => Array.from({ length: Math.floor((b - a) / step) + 1 }, (_, i) => a + i * step);

export function DurationSheet({ visible, title, value, min = 0, maxMinutes = 90, presets, color, onClose, onSave }: Props) {
  const [m, setM] = useState(Math.floor(value / 60));
  const [s, setS] = useState(value % 60);

  useEffect(() => {
    if (visible) {
      setM(Math.floor(value / 60));
      setS(value % 60);
    }
  }, [visible, value]);

  const minutes = useMemo(() => range(0, maxMinutes), [maxMinutes]);
  const seconds = useMemo(() => range(0, 59), []);
  const total = m * 60 + s;
  const chips = presets ?? [0, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300];

  return (
    <BottomSheet visible={visible} onClose={onClose} title={title} subtitle={total ? human(total) : 'Off'}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
        {chips
          .filter((p) => p >= min)
          .map((p) => (
            <Chip
              key={p}
              label={p === 0 ? 'Off' : human(p)}
              active={p === total}
              color={color}
              onPress={() => {
                setM(Math.floor(p / 60));
                setS(p % 60);
              }}
            />
          ))}
      </ScrollView>
      <View style={styles.wheels}>
        <WheelPicker values={minutes} value={m} onChange={setM} label="min" />
        <T variant="title" muted style={{ marginHorizontal: 6 }}>:</T>
        <WheelPicker values={seconds} value={s} onChange={setS} label="sec" />
      </View>
      <Button
        title={total < min ? `Minimum ${human(min)}` : 'Save'}
        icon="checkmark"
        color={color}
        disabled={total < min}
        onPress={() => {
          onSave(total);
          onClose();
        }}
      />
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  chips: { gap: 8, paddingBottom: 8 },
  wheels: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', marginVertical: 12 },
});
