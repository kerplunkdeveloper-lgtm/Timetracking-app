import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { StyleSheet, View } from 'react-native';

import { clock, human } from '@/lib/format';
import { KIND_INFO } from '@/lib/presets';
import { timerDuration } from '@/lib/sequence';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import type { WorkoutTimer } from '@/types';

import { Badge, PressableScale, T } from './ui';

export function describeTimer(t: WorkoutTimer): string {
  if (t.kind === 'custom') {
    const n = t.blocks.filter((b) => b.kind === 'work').length;
    return `${n} exercise${n === 1 ? '' : 's'} × ${t.rounds}${t.sets > 1 ? ` · ${t.sets} sets` : ''}`;
  }
  if (t.kind === 'amrap') return `${human(t.work)} as many rounds as possible`;
  if (t.kind === 'emom') return `${t.rounds} min · ${human(t.work)} each${t.sets > 1 ? ` · ${t.sets} sets` : ''}`;
  return `${human(t.work)} / ${human(t.rest)} × ${t.rounds}${t.sets > 1 ? ` · ${t.sets} sets` : ''}`;
}

interface Props {
  timer: WorkoutTimer;
  onPress: () => void;
  onPlay: () => void;
  onLongPress?: () => void;
}

export function TimerCard({ timer, onPress, onPlay, onLongPress }: Props) {
  const { c, accentFor, dark } = useTheme();
  const a = accentFor(timer.color);
  const info = KIND_INFO[timer.kind];
  return (
    <PressableScale
      onPress={onPress}
      onLongPress={onLongPress}
      delayLongPress={350}
      scaleTo={0.975}
      style={[styles.card, { backgroundColor: c.surface, borderColor: c.border }, !dark && styles.shadow]}
    >
      <LinearGradient
        colors={[alpha(a.gradient[0], dark ? 0.16 : 0.12), alpha(a.gradient[1], 0)]}
        start={{ x: 0, y: 0 }}
        end={{ x: 0.9, y: 0.6 }}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />
      <View style={[styles.icon, { backgroundColor: alpha(a.base, 0.16) }]}>
        <Ionicons name={timer.icon as never} size={22} color={a.base} />
      </View>
      <View style={{ flex: 1, gap: 4 }}>
        <View style={styles.titleRow}>
          <T variant="heading" numberOfLines={1} style={{ flexShrink: 1 }}>
            {timer.name}
          </T>
          {timer.favorite && <Ionicons name="star" size={14} color="#F5B83D" />}
        </View>
        <T variant="caption" muted numberOfLines={1}>
          {describeTimer(timer)}
        </T>
        <View style={styles.meta}>
          <Badge label={info.title} color={a.base} />
          <View style={styles.metaItem}>
            <Ionicons name="time-outline" size={13} color={c.textMuted} />
            <T variant="caption" muted>
              {clock(timerDuration(timer))}
            </T>
          </View>
        </View>
      </View>
      <PressableScale
        onPress={onPlay}
        scaleTo={0.88}
        accessibilityLabel={`Start ${timer.name}`}
        style={[styles.play, { shadowColor: a.base }]}
      >
        <LinearGradient colors={a.gradient} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.playInner}>
          <Ionicons name="play" size={20} color={a.on} style={{ marginLeft: 3 }} />
        </LinearGradient>
      </PressableScale>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderRadius: 24,
    borderWidth: StyleSheet.hairlineWidth,
    overflow: 'hidden',
    marginVertical: 4,
  },
  shadow: { shadowColor: '#1A1A2E', shadowOpacity: 0.06, shadowRadius: 14, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  icon: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 2 },
  metaItem: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  play: { shadowOpacity: 0.4, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 6, borderRadius: 26 },
  playInner: { width: 52, height: 52, borderRadius: 26, alignItems: 'center', justifyContent: 'center' },
});
