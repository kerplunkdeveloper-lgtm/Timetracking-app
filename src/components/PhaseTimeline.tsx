import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, LinearTransition } from 'react-native-reanimated';

import { phaseColor } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import type { AccentKey, Phase } from '@/types';

/** Proportional coloured strip previewing every phase of a workout. */
export function PhaseTimeline({ phases, color, height = 10, activeIndex }: { phases: Phase[]; color: AccentKey; height?: number; activeIndex?: number }) {
  const { accentFor, c } = useTheme();
  const a = accentFor(color);
  const shown = phases.slice(0, 160); // keep very long sequences cheap to render
  return (
    <View style={[styles.row, { height, backgroundColor: c.surfaceAlt, borderRadius: height / 2 }]}>
      {shown.map((p) => (
        <Animated.View
          key={`${p.index}-${p.kind}-${p.seconds}`}
          entering={FadeIn.duration(250)}
          layout={LinearTransition.duration(250)}
          style={{
            flexGrow: p.seconds,
            flexBasis: 0,
            backgroundColor: phaseColor(p.kind, a),
            opacity: activeIndex === undefined || p.index >= activeIndex ? 1 : 0.28,
            marginRight: 1.5,
          }}
        />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({ row: { flexDirection: 'row', overflow: 'hidden' } });
