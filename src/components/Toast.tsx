import { Ionicons } from '@expo/vector-icons';
import { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeOutDown, SlideInDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { create } from 'zustand';

import { haptic } from '@/services/haptics';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

import type { IconName } from './ui';

interface ToastData {
  id: number;
  message: string;
  icon?: IconName;
  actionLabel?: string;
  onAction?: () => void;
}

const useToastStore = create<{ toast: ToastData | null; show: (t: Omit<ToastData, 'id'>) => void; hide: () => void }>((set) => ({
  toast: null,
  show: (t) => set({ toast: { ...t, id: Date.now() } }),
  hide: () => set({ toast: null }),
}));

export const toast = (t: Omit<ToastData, 'id'>) => useToastStore.getState().show(t);

export function ToastHost() {
  const { toast: t, hide } = useToastStore();
  const { dark } = useTheme();
  const insets = useSafeAreaInsets();

  useEffect(() => {
    if (!t) return;
    const id = setTimeout(hide, t.actionLabel ? 4500 : 2600);
    return () => clearTimeout(id);
  }, [t, hide]);

  if (!t) return null;
  const bg = dark ? '#F5F5F7' : '#16161F';
  const fg = dark ? '#0E0E14' : '#F5F5F7';
  return (
    <View pointerEvents="box-none" style={[StyleSheet.absoluteFill, { justifyContent: 'flex-end' }]}>
      <Animated.View
        key={t.id}
        entering={SlideInDown.springify().damping(18)}
        exiting={FadeOutDown.duration(180)}
        style={[styles.toast, { backgroundColor: bg, marginBottom: insets.bottom + 92 }]}
      >
        {t.icon && <Ionicons name={t.icon} size={18} color={fg} />}
        <Text style={[styles.msg, { color: fg }]} numberOfLines={2}>
          {t.message}
        </Text>
        {t.actionLabel && (
          <Pressable
            hitSlop={10}
            onPress={() => {
              haptic.select();
              t.onAction?.();
              hide();
            }}
          >
            <Text style={[styles.action, { color: fg }]}>{t.actionLabel}</Text>
          </Pressable>
        )}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  toast: {
    marginHorizontal: 16,
    borderRadius: 18,
    paddingHorizontal: 18,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    shadowColor: '#000',
    shadowOpacity: 0.25,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 10 },
    elevation: 10,
  },
  msg: { flex: 1, fontFamily: fonts.medium, fontSize: 14 },
  action: { fontFamily: fonts.bold, fontSize: 14, textDecorationLine: 'underline' },
});
