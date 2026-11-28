import { memo, useEffect, useState } from 'react';
import { type NativeScrollEvent, type NativeSyntheticEvent, StyleSheet, View } from 'react-native';
import Animated, {
  type SharedValue,
  interpolate,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';

import { haptic } from '@/services/haptics';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const ITEM_H = 46;
const VISIBLE = 5;

interface Props {
  values: number[];
  value: number;
  onChange: (v: number) => void;
  format?: (v: number) => string;
  label?: string;
  width?: number;
}

/** iOS-style 3D wheel picker built on a snapping ScrollView. */
export function WheelPicker({ values, value, onChange, format = (v) => String(v).padStart(2, '0'), label, width = 96 }: Props) {
  const { c, accent } = useTheme();
  const ref = useAnimatedRef<Animated.ScrollView>();
  const y = useSharedValue(Math.max(0, values.indexOf(value)) * ITEM_H);
  const lastIndex = useSharedValue(Math.max(0, values.indexOf(value)));
  const [initialOffset] = useState(() => Math.max(0, values.indexOf(value)) * ITEM_H);

  useEffect(() => {
    const i = values.indexOf(value);
    if (i >= 0 && Math.round(y.value / ITEM_H) !== i) {
      ref.current?.scrollTo({ y: i * ITEM_H, animated: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  const onScroll = useAnimatedScrollHandler({
    onScroll: (e) => {
      y.value = e.contentOffset.y;
      const i = Math.round(e.contentOffset.y / ITEM_H);
      if (i !== lastIndex.value) {
        lastIndex.value = i;
        scheduleOnRN(haptic.select);
      }
    },
  });

  const settle = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const i = Math.min(values.length - 1, Math.max(0, Math.round(e.nativeEvent.contentOffset.y / ITEM_H)));
    if (values[i] !== value) onChange(values[i]);
  };

  return (
    <View style={{ width, height: ITEM_H * VISIBLE }}>
      <View
        pointerEvents="none"
        style={[styles.highlight, { top: ITEM_H * 2, backgroundColor: alpha(accent.base, 0.12), borderColor: alpha(accent.base, 0.35) }]}
      />
      <Animated.ScrollView
        ref={ref}
        onScroll={onScroll}
        scrollEventThrottle={16}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        showsVerticalScrollIndicator={false}
        contentOffset={{ x: 0, y: initialOffset }}
        contentContainerStyle={{ paddingVertical: ITEM_H * 2 }}
        onMomentumScrollEnd={settle}
        onScrollEndDrag={(e) => {
          if (!e.nativeEvent.velocity || Math.abs(e.nativeEvent.velocity.y) < 0.05) settle(e);
        }}
        nestedScrollEnabled
      >
        {values.map((v, i) => (
          <Item key={v} index={i} y={y} text={format(v)} color={c.text} />
        ))}
      </Animated.ScrollView>
      {label ? (
        <View pointerEvents="none" style={[styles.labelWrap, { top: ITEM_H * 2 }]}>
          <Animated.Text style={[styles.label, { color: accent.base }]}>{label}</Animated.Text>
        </View>
      ) : null}
    </View>
  );
}

const Item = memo(function Item({ index, y, text, color }: { index: number; y: SharedValue<number>; text: string; color: string }) {
  const style = useAnimatedStyle(() => {
    const d = (y.value - index * ITEM_H) / ITEM_H;
    return {
      opacity: interpolate(Math.abs(d), [0, 1, 2, 3], [1, 0.55, 0.22, 0.05]),
      transform: [
        { perspective: 400 },
        { rotateX: `${interpolate(d, [-3, 0, 3], [60, 0, -60])}deg` },
        { scale: interpolate(Math.abs(d), [0, 2], [1, 0.84]) },
      ],
    };
  });
  return (
    <Animated.View style={[styles.item, style]}>
      <Animated.Text style={[styles.itemText, { color }]}>{text}</Animated.Text>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  highlight: { position: 'absolute', left: 4, right: 4, height: ITEM_H, borderRadius: 14, borderWidth: 1 },
  item: { height: ITEM_H, alignItems: 'center', justifyContent: 'center' },
  itemText: { fontFamily: fonts.semibold, fontSize: 26 },
  labelWrap: { position: 'absolute', right: 8, height: ITEM_H, justifyContent: 'center' },
  label: { fontFamily: fonts.semibold, fontSize: 12 },
});
