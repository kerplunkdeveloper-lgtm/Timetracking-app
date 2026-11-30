import { memo, useEffect, useMemo } from 'react';
import { type ImageSourcePropType, View } from 'react-native';
import Animated, { cancelAnimation, Easing, type SharedValue, useAnimatedProps, useAnimatedStyle, useDerivedValue, useSharedValue, withRepeat, withTiming } from 'react-native-reanimated';
import Svg, { Defs, Ellipse, LinearGradient, Path, RadialGradient, Rect, Stop } from 'react-native-svg';

import { useWorkout } from '@/store/workout';
import { alpha } from '@/theme/palette';
import { useTheme } from '@/theme/ThemeProvider';
import { type Exercise, poseFrames } from '@/workout/exercises';
import { EXERCISE_ART } from '@/workout/exerciseArt';
import { BODY, type Body, fills, type Gender, J, OPACITY, shapes } from '@/workout/figure';

const APath = Animated.createAnimatedComponent(Path);
const AEllipse = Animated.createAnimatedComponent(Ellipse);

export type { Gender } from '@/workout/figure';

/* ------------------------------------------------------------- component */
interface Props {
  exercise: Exercise;
  size: number;
  playing?: boolean;
  /** Legacy accent tint — the characters use their own outfit colours. */
  color?: string;
  ground?: boolean;
  gender?: Gender;
}

/**
 * Original illustrated athlete (man or woman) with a shaped torso, tapered
 * muscular limbs, outfit and hair. Animates through the exercise's key poses
 * on the UI thread when `playing`; otherwise renders a lightweight still.
 */
export const ExerciseFigure = memo(function ExerciseFigure(props: Props) {
  const profileGender = useWorkout((s) => s.profile.gender);
  const g: Gender = props.gender ?? (profileGender === 'female' ? 'female' : 'male');
  // Realistic artwork when it exists for this exercise + gender; otherwise the illustrated athlete.
  const art = EXERCISE_ART[props.exercise.id]?.[g];
  if (art) return <ArtFigure source={art} size={props.size} playing={props.playing !== false} />;
  return props.playing === false ? <StaticFigure {...props} g={g} /> : <AnimatedFigure {...props} g={g} />;
});

/** Realistic exercise image on its dark card, with a slow "breathing" motion while playing. */
function ArtFigure({ source, size, playing }: { source: ImageSourcePropType; size: number; playing: boolean }) {
  const t = useSharedValue(0);
  useEffect(() => {
    cancelAnimation(t);
    t.value = 0;
    if (playing) t.value = withRepeat(withTiming(1, { duration: 1600, easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(t);
  }, [playing, t]);
  const style = useAnimatedStyle(() => ({ transform: [{ scale: 1 + t.value * 0.025 }, { translateY: -t.value * size * 0.008 }] }));
  return (
    <View style={{ width: size, height: size, borderRadius: size * 0.08, overflow: 'hidden', backgroundColor: '#000' }}>
      <Animated.Image source={source} resizeMode="contain" style={[{ width: size, height: size }, style]} />
    </View>
  );
}

function Defs2({ id, b }: { id: string; b: Body }) {
  return (
    <Defs>
      <RadialGradient id={`head-${id}`} cx="36%" cy="32%" r="72%">
        <Stop offset="0" stopColor={b.skinLight} />
        <Stop offset="0.55" stopColor={b.skin} />
        <Stop offset="1" stopColor={b.skinShade} />
      </RadialGradient>
      <LinearGradient id={`top-${id}`} x1="0" y1="0" x2="1" y2="1">
        <Stop offset="0" stopColor={b.top} />
        <Stop offset="1" stopColor={b.topShade} />
      </LinearGradient>
    </Defs>
  );
}

function Floor({ ground, wallX }: { ground: boolean; wallX: number | null }) {
  const { c } = useTheme();
  return (
    <>
      {ground && <Rect x={4} y={89.2} width={92} height={1.1} rx={0.55} fill={alpha(c.text, 0.1)} />}
      {wallX !== null && <Rect x={wallX} y={20} width={2.2} height={69} rx={1} fill={alpha(c.text, 0.18)} />}
    </>
  );
}

function StaticFigure({ exercise, size, ground = true, g }: Props & { g: Gender }) {
  const f = useMemo(() => poseFrames(exercise)[0], [exercise]);
  const b = BODY[g];
  const id = `s-${g}-${exercise.id}`;
  const d = useMemo(() => shapes((j, axis) => f[j * 2 + axis], b, !!exercise.front, g === 'female'), [f, b, exercise.front, g]);
  const fl = useMemo(() => fills(b, id), [b, id]);
  const lowest = Math.max(f[J.nFoot * 2 + 1], f[J.fFoot * 2 + 1]);
  const lift = Math.max(0, 88 - lowest);
  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs2 id={id} b={b} />
      <Floor ground={ground} wallX={exercise.wall ? f[J.hip * 2] - 7.5 : null} />
      {ground && <Ellipse cx={f[J.hip * 2]} cy={90} rx={Math.max(8, 21 - lift * 1.2)} ry={2.1} fill="rgba(0,0,0,0.16)" />}
      {d.map((path, i) => (
        <Path key={i} d={path} fill={fl[i]} opacity={OPACITY[i] ?? 1} />
      ))}
    </Svg>
  );
}

function coord(t: number, frames: number[][], loop: boolean, j: number, axis: 0 | 1) {
  'worklet';
  const n = frames.length;
  const fl = Math.floor(t);
  const i = ((fl % n) + n) % n;
  const k = loop ? (i + 1) % n : Math.min(i + 1, n - 1);
  const raw = t - fl;
  const e = loop ? raw * raw * (3 - 2 * raw) : raw;
  const a = frames[i][j * 2 + axis];
  return a + (frames[k][j * 2 + axis] - a) * e;
}

function AnimatedFigure({ exercise, size, ground = true, g }: Props & { g: Gender }) {
  const b = BODY[g];
  const frames = useMemo(() => poseFrames(exercise), [exercise]);
  const loop = exercise.mode === 'loop';
  const count = frames.length;
  const front = !!exercise.front;
  const female = g === 'female';
  const t = useSharedValue(0);

  useEffect(() => {
    cancelAnimation(t);
    t.value = 0;
    t.value = loop
      ? withRepeat(withTiming(count, { duration: exercise.tempo * count, easing: Easing.linear }), -1, false)
      : withRepeat(withTiming(count - 1, { duration: exercise.tempo * (count - 1), easing: Easing.inOut(Easing.sin) }), -1, true);
    return () => cancelAnimation(t);
  }, [loop, count, exercise.tempo, t]);

  const id = `a-${g}-${exercise.id}`;
  const fl = useMemo(() => fills(b, id), [b, id]);
  // Build every body shape once per frame; each <Path> just picks its own.
  const body = useDerivedValue(() => {
    const tv = t.value;
    return shapes((j, axis) => coord(tv, frames, loop, j, axis), b, front, female);
  });
  const shadow = useAnimatedProps(() => {
    const lowest = Math.max(coord(t.value, frames, loop, J.nFoot, 1), coord(t.value, frames, loop, J.fFoot, 1));
    const lift = Math.max(0, 88 - lowest);
    return { cx: coord(t.value, frames, loop, J.hip, 0), rx: Math.max(8, 21 - lift * 1.2), opacity: Math.max(0.25, 1 - lift / 10) };
  });

  return (
    <Svg width={size} height={size} viewBox="0 0 100 100">
      <Defs2 id={id} b={b} />
      <Floor ground={ground} wallX={exercise.wall ? frames[0][J.hip * 2] - 7.5 : null} />
      {ground && <AEllipse animatedProps={shadow} cy={90} ry={2.1} fill="rgba(0,0,0,0.16)" />}
      {fl.map((fill, i) => (
        <AnimShape key={i} i={i} body={body} fill={fill} />
      ))}
    </Svg>
  );
}

function AnimShape({ i, body, fill }: { i: number; body: SharedValue<string[]>; fill: string }) {
  const props = useAnimatedProps(() => ({ d: body.value[i] }));
  return <APath animatedProps={props} fill={fill} opacity={OPACITY[i] ?? 1} />;
}
