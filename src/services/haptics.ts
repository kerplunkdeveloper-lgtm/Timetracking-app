import * as Haptics from 'expo-haptics';
import { Platform } from 'react-native';

import { useSettings } from '@/store/settings';

const enabled = () => Platform.OS !== 'web' && useSettings.getState().haptics;
const safe = (p: Promise<unknown>) => p.catch(() => {});

export const haptic = {
  light: () => enabled() && safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)),
  medium: () => enabled() && safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium)),
  heavy: () => enabled() && safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Heavy)),
  rigid: () => enabled() && safe(Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Rigid)),
  select: () => enabled() && safe(Haptics.selectionAsync()),
  success: () => enabled() && safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)),
  warning: () => enabled() && safe(Haptics.notificationAsync(Haptics.NotificationFeedbackType.Warning)),
};
