import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { CountdownPanel } from '@/components/quick/CountdownPanel';
import { StopwatchPanel } from '@/components/quick/StopwatchPanel';
import { Segmented, T } from '@/components/ui';
import { useTheme } from '@/theme/ThemeProvider';

type Mode = 'countdown' | 'stopwatch';

export default function QuickScreen() {
  const { c } = useTheme();
  const insets = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('countdown');

  // 0 = countdown, 1 = stopwatch. Both panels stay mounted so a running timer
  // keeps going while you peek at the other one.
  const x = useSharedValue(0);
  useEffect(() => {
    x.value = withTiming(mode === 'countdown' ? 0 : 1, { duration: 320, easing: Easing.out(Easing.cubic) });
  }, [mode, x]);

  const countdownStyle = useAnimatedStyle(() => ({
    opacity: 1 - x.value,
    transform: [{ translateX: -x.value * 40 }, { scale: 1 - x.value * 0.03 }],
  }));
  const stopwatchStyle = useAnimatedStyle(() => ({
    opacity: x.value,
    transform: [{ translateX: (1 - x.value) * 40 }, { scale: 0.97 + x.value * 0.03 }],
  }));

  return (
    <View style={{ flex: 1, backgroundColor: c.bg, paddingTop: insets.top + 12 }}>
      <View style={{ flex: 1, width: '100%', maxWidth: 680, alignSelf: 'center' }}>
        <View style={{ paddingHorizontal: 18 }}>
          <T variant="overline" muted style={{ marginBottom: 2 }}>Instant timers</T>
          <T variant="display" style={{ marginBottom: 14 }}>Quick</T>
          <Segmented
            value={mode}
            onChange={setMode}
            options={[
              { value: 'countdown', label: 'Countdown', icon: 'hourglass-outline' },
              { value: 'stopwatch', label: 'Stopwatch', icon: 'stopwatch-outline' },
            ]}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Animated.View
            style={[StyleSheet.absoluteFill, { paddingBottom: insets.bottom + 90 }, countdownStyle]}
            pointerEvents={mode === 'countdown' ? 'auto' : 'none'}
          >
            <CountdownPanel />
          </Animated.View>
          <Animated.View style={[StyleSheet.absoluteFill, stopwatchStyle]} pointerEvents={mode === 'stopwatch' ? 'auto' : 'none'}>
            <StopwatchPanel />
          </Animated.View>
        </View>
      </View>
    </View>
  );
}
