import type { ReactNode } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { type SharedValue, useAnimatedProps } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Stop } from 'react-native-svg';

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

interface Props {
  size: number;
  stroke: number;
  progress: SharedValue<number>;
  colors: [string, string];
  track: string;
  children?: ReactNode;
  /** Shows a glowing knob riding at the head of the arc. */
  knob?: boolean;
  /** 1 = fills clockwise, -1 = drains (countdown feel). */
  direction?: 1 | -1;
}

/** Gradient progress ring driven entirely on the UI thread. */
export function ProgressRing({ size, stroke, progress, colors, track, children, knob = true, direction = 1 }: Props) {
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const cx = size / 2;

  const arcProps = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    const shown = direction === 1 ? p : 1 - p;
    return { strokeDashoffset: C * (1 - shown) };
  });

  const knobProps = useAnimatedProps(() => {
    const p = Math.min(1, Math.max(0, progress.value));
    const shown = direction === 1 ? p : 1 - p;
    const a = shown * 2 * Math.PI - Math.PI / 2;
    return { cx: cx + r * Math.cos(a), cy: cx + r * Math.sin(a), opacity: shown > 0.002 && shown < 0.998 ? 1 : 0 };
  });

  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size}>
        <Defs>
          <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
            <Stop offset="0" stopColor={colors[0]} />
            <Stop offset="1" stopColor={colors[1]} />
          </LinearGradient>
        </Defs>
        <Circle cx={cx} cy={cx} r={r} stroke={track} strokeWidth={stroke} fill="none" />
        <AnimatedCircle
          cx={cx}
          cy={cx}
          r={r}
          stroke="url(#ring)"
          strokeWidth={stroke}
          strokeLinecap="round"
          fill="none"
          strokeDasharray={`${C} ${C}`}
          animatedProps={arcProps}
          transform={`rotate(-90 ${cx} ${cx})`}
        />
        {knob && <AnimatedCircle r={stroke * 0.32} fill="#FFFFFF" animatedProps={knobProps} />}
      </Svg>
      {children ? <View style={[StyleSheet.absoluteFill, styles.center]}>{children}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({ center: { alignItems: 'center', justifyContent: 'center' } });
