import { memo } from 'react';
import { type StyleProp, StyleSheet, type TextStyle, View } from 'react-native';
import Animated, { Easing, withTiming } from 'react-native-reanimated';

import { fonts } from '@/theme/typography';

interface Props {
  value: string;
  size: number;
  color: string;
  weight?: keyof typeof fonts;
  style?: StyleProp<TextStyle>;
  /** Direction new digits roll in from. */
  direction?: 'down' | 'up';
}

const DURATION = 260;

/**
 * Odometer-style clock text. Every character lives in a fixed-width cell so the
 * layout never jitters, and changed digits roll in with a soft slide + fade.
 */
export function RollingDigits({ value, size, color, weight = 'semibold', style, direction = 'down' }: Props) {
  const chars = value.split('');
  return (
    <View style={styles.row} accessible accessibilityLabel={value}>
      {chars.map((ch, i) => (
        <Cell
          // key by position-from-right so "9:59" -> "10:00" keeps seconds cells stable
          key={chars.length - i}
          ch={ch}
          size={size}
          color={color}
          family={fonts[weight]}
          style={style}
          direction={direction}
        />
      ))}
    </View>
  );
}

const Cell = memo(function Cell({
  ch,
  size,
  color,
  family,
  style,
  direction,
}: {
  ch: string;
  size: number;
  color: string;
  family: string;
  style?: StyleProp<TextStyle>;
  direction: 'down' | 'up';
}) {
  const isSep = ch === ':' || ch === '.';
  const width = isSep ? size * 0.3 : size * 0.6;
  const height = size * 1.18;
  const from = direction === 'down' ? -height * 0.55 : height * 0.55;

  const entering = () => {
    'worklet';
    return {
      initialValues: { opacity: 0, transform: [{ translateY: from }, { scale: 0.92 }] },
      animations: {
        opacity: withTiming(1, { duration: DURATION }),
        transform: [
          { translateY: withTiming(0, { duration: DURATION, easing: Easing.out(Easing.cubic) }) },
          { scale: withTiming(1, { duration: DURATION, easing: Easing.out(Easing.cubic) }) },
        ],
      },
    };
  };
  const exiting = () => {
    'worklet';
    return {
      initialValues: { opacity: 1, transform: [{ translateY: 0 }, { scale: 1 }] },
      animations: {
        opacity: withTiming(0, { duration: DURATION * 0.8 }),
        transform: [
          { translateY: withTiming(-from, { duration: DURATION, easing: Easing.in(Easing.cubic) }) },
          { scale: withTiming(0.92, { duration: DURATION }) },
        ],
      },
    };
  };

  return (
    <View style={{ width, height, overflow: 'hidden' }}>
      <Animated.Text
        key={ch}
        entering={isSep ? undefined : entering}
        exiting={isSep ? undefined : exiting}
        style={[
          styles.char,
          { fontSize: size, lineHeight: height, height, width, color, fontFamily: family, marginTop: isSep ? -size * 0.06 : 0 },
          style,
        ]}
      >
        {ch}
      </Animated.Text>
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  char: { position: 'absolute', top: 0, left: 0, textAlign: 'center', includeFontPadding: false },
});
