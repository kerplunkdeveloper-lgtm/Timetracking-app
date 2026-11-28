import { useEffect } from 'react';
import { Text, View } from 'react-native';
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from 'react-native-reanimated';
import Svg, { Circle, Defs, LinearGradient, Path, Stop, Text as SvgText } from 'react-native-svg';

import { GRADE_COLOR, grade } from '@/ai/analyze';
import { useTheme } from '@/theme/ThemeProvider';
import { fonts } from '@/theme/typography';

const ACircle = Animated.createAnimatedComponent(Circle);

/** Animated 0-100 score ring coloured by grade. */
export function ScoreRing({ score, size = 132, stroke = 12, label = '/100' }: { score: number; size?: number; stroke?: number; label?: string }) {
  const { c } = useTheme();
  const r = (size - stroke) / 2;
  const len = 2 * Math.PI * r;
  const p = useSharedValue(0);
  useEffect(() => {
    p.value = 0;
    p.value = withTiming(score / 100, { duration: 1100, easing: Easing.out(Easing.cubic) });
  }, [score, p]);
  const props = useAnimatedProps(() => ({ strokeDashoffset: len * (1 - p.value) }));
  const col = GRADE_COLOR[grade(score)];
  return (
    <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center' }}>
      <Svg width={size} height={size} style={{ position: 'absolute', transform: [{ rotate: '-90deg' }] }}>
        <Circle cx={size / 2} cy={size / 2} r={r} stroke={c.surfaceAlt} strokeWidth={stroke} fill="none" />
        <ACircle cx={size / 2} cy={size / 2} r={r} stroke={col} strokeWidth={stroke} fill="none" strokeLinecap="round" strokeDasharray={`${len} ${len}`} animatedProps={props} />
      </Svg>
      <Text style={{ fontFamily: fonts.bold, fontSize: size * 0.3, color: c.text, lineHeight: size * 0.36 }}>{score}</Text>
      <Text style={{ fontFamily: fonts.regular, fontSize: 12, color: c.textMuted }}>{label}</Text>
    </View>
  );
}

/** Smooth area line of recent scores with the latest value badged. */
export function TrendChart({ values, labels, width, height = 150, color = '#22C55E' }: { values: number[]; labels: string[]; width: number; height?: number; color?: string }) {
  const { c } = useTheme();
  if (values.length < 2) {
    return (
      <View style={{ height: 80, alignItems: 'center', justifyContent: 'center' }}>
        <Text style={{ fontFamily: fonts.regular, color: c.textMuted, fontSize: 13 }}>Do one more scan to see your progress trend</Text>
      </View>
    );
  }
  const padL = 26;
  const padR = 18;
  const padT = 22;
  const padB = 22;
  const w = width - padL - padR;
  const h = height - padT - padB;
  const X = (i: number) => padL + (i / (values.length - 1)) * w;
  const Y = (v: number) => padT + (1 - v / 100) * h;
  let d = `M${X(0)} ${Y(values[0])}`;
  for (let i = 1; i < values.length; i++) {
    const mx = (X(i - 1) + X(i)) / 2;
    d += ` C${mx} ${Y(values[i - 1])} ${mx} ${Y(values[i])} ${X(i)} ${Y(values[i])}`;
  }
  const area = `${d} L${X(values.length - 1)} ${padT + h} L${X(0)} ${padT + h} Z`;
  const last = values[values.length - 1];
  const by = Math.max(2, Y(last) - 26);
  return (
    <Svg width={width} height={height}>
      <Defs>
        <LinearGradient id="trend" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0" stopColor={color} stopOpacity={0.3} />
          <Stop offset="1" stopColor={color} stopOpacity={0} />
        </LinearGradient>
      </Defs>
      {[0, 25, 50, 75, 100].map((g) => (
        <SvgText key={g} x={2} y={Y(g) + 4} fontSize={9} fill={c.textFaint}>{g}</SvgText>
      ))}
      {[25, 50, 75].map((g) => (
        <Path key={g} d={`M${padL} ${Y(g)} H${padL + w}`} stroke={c.border} strokeWidth={1} />
      ))}
      <Path d={area} fill="url(#trend)" />
      <Path d={d} stroke={color} strokeWidth={2.6} fill="none" />
      {values.map((v, i) => (
        <Circle key={i} cx={X(i)} cy={Y(v)} r={i === values.length - 1 ? 5 : 3} fill={i === values.length - 1 ? color : c.surface} stroke={color} strokeWidth={2} />
      ))}
      <Path d={`M${X(values.length - 1) - 16} ${by} h32 a6 6 0 0 1 6 6 v6 a6 6 0 0 1 -6 6 h-32 a6 6 0 0 1 -6 -6 v-6 a6 6 0 0 1 6 -6 Z`} fill={color} />
      <SvgText x={X(values.length - 1)} y={by + 13} fontSize={11} fontWeight="bold" fill="#05070C" textAnchor="middle">{last}</SvgText>
      {labels.map((l, i) =>
        i === 0 || i === labels.length - 1 || (labels.length <= 6 && l) ? (
          <SvgText key={i} x={X(i)} y={height - 4} fontSize={9.5} fill={c.textMuted} textAnchor="middle">{l}</SvgText>
        ) : null,
      )}
    </Svg>
  );
}
