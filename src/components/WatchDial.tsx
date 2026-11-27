import { memo } from 'react';
import Svg, { Line, Text as SvgText } from 'react-native-svg';

import { fonts } from '@/theme/typography';

interface Props {
  size: number;
  color: string;
  majorColor: string;
  /** Show 5…60 numerals inside the bezel. */
  numbers?: boolean;
  count?: number;
  inset?: number;
}

/** Static watch bezel: 60 minor ticks, longer major ticks every 5, optional numerals. */
export const WatchDial = memo(function WatchDial({ size, color, majorColor, numbers = false, count = 60, inset = 0 }: Props) {
  const c = size / 2;
  const R = c - inset;
  const ticks = Array.from({ length: count }, (_, i) => {
    const major = i % 5 === 0;
    const a = (i / count) * Math.PI * 2 - Math.PI / 2;
    const r1 = R - (major ? size * 0.055 : size * 0.028);
    return (
      <Line
        key={i}
        x1={c + Math.cos(a) * r1}
        y1={c + Math.sin(a) * r1}
        x2={c + Math.cos(a) * R}
        y2={c + Math.sin(a) * R}
        stroke={major ? majorColor : color}
        strokeWidth={major ? 2.4 : 1.2}
        strokeLinecap="round"
      />
    );
  });
  const labels = numbers
    ? Array.from({ length: 12 }, (_, i) => {
        const n = i === 0 ? 60 : i * 5;
        const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
        const r = R - size * 0.11;
        return (
          <SvgText
            key={n}
            x={c + Math.cos(a) * r}
            y={c + Math.sin(a) * r + size * 0.018}
            fill={majorColor}
            fontSize={size * 0.05}
            fontFamily={fonts.medium}
            textAnchor="middle"
          >
            {n}
          </SvgText>
        );
      })
    : null;
  return (
    <Svg width={size} height={size} style={{ position: 'absolute' }} pointerEvents="none">
      {ticks}
      {labels}
    </Svg>
  );
});
