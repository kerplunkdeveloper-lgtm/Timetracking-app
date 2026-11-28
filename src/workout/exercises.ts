import POSES from './poses.json';

export type PoseName = keyof typeof POSES;
export type BodyPart = 'fullbody' | 'abs' | 'chest' | 'arms' | 'legs' | 'glutes' | 'shoulders' | 'back' | 'warmup' | 'stretch' | 'yoga';

export interface Exercise {
  id: string;
  name: string;
  focus: BodyPart[];
  /** Counted in reps (user taps Done) or timed (countdown). */
  kind: 'reps' | 'time';
  /** Default reps or seconds at intermediate level. */
  base: number;
  met: number;
  difficulty: 1 | 2 | 3;
  /** Key poses the figure animates between. */
  poses: PoseName[];
  /** ms per pose transition. */
  tempo: number;
  /** 'pingpong' goes A→B→A, 'loop' runs the list in order and wraps. */
  mode?: 'pingpong' | 'loop';
  wall?: boolean;
  /** Seen from the front (wider body) instead of from the side. */
  front?: boolean;
  steps: string[];
  tips: string[];
}

export const BODY_PARTS: { id: BodyPart; title: string; icon: string }[] = [
  { id: 'fullbody', title: 'Full Body', icon: 'body' },
  { id: 'abs', title: 'Abs', icon: 'grid' },
  { id: 'chest', title: 'Chest', icon: 'shield' },
  { id: 'arms', title: 'Arms', icon: 'barbell' },
  { id: 'legs', title: 'Legs', icon: 'walk' },
  { id: 'glutes', title: 'Butt', icon: 'ellipse' },
  { id: 'shoulders', title: 'Shoulders', icon: 'triangle' },
  { id: 'back', title: 'Back', icon: 'git-commit' },
  { id: 'warmup', title: 'Warm-up', icon: 'flame' },
  { id: 'stretch', title: 'Stretch', icon: 'leaf' },
  { id: 'yoga', title: 'Yoga', icon: 'flower' },
];

const E = (e: Exercise) => e;

export const EXERCISES: Exercise[] = [
  // ---------------- warm-up / cardio ----------------
  E({
    id: 'jumping_jacks', front: true, name: 'Jumping Jacks', focus: ['fullbody', 'warmup'], kind: 'time', base: 30, met: 8, difficulty: 1,
    poses: ['standFront', 'jackOut'], tempo: 380,
    steps: ['Stand tall with feet together and arms by your sides.', 'Jump your feet out wide while sweeping your arms overhead.', 'Jump back to the start and repeat at a steady rhythm.'],
    tips: ['Land softly on the balls of your feet.', 'Keep your core lightly braced.'],
  }),
  E({
    id: 'high_knees', name: 'High Knees', focus: ['fullbody', 'legs', 'warmup'], kind: 'time', base: 30, met: 8, difficulty: 2,
    poses: ['highKneeA', 'highKneeB'], tempo: 300,
    steps: ['Stand tall and run on the spot.', 'Drive each knee up to hip height.', 'Pump your arms in rhythm with your legs.'],
    tips: ['Stay on the balls of your feet.', 'Keep your chest up — don’t lean back.'],
  }),
  E({
    id: 'butt_kicks', name: 'Butt Kicks', focus: ['legs', 'warmup'], kind: 'time', base: 30, met: 7, difficulty: 1,
    poses: ['buttKickA', 'buttKickB'], tempo: 300,
    steps: ['Jog on the spot.', 'Kick each heel up toward your glutes.', 'Keep a quick, light rhythm.'],
    tips: ['Keep your knees pointing down.', 'Breathe steadily.'],
  }),
  E({
    id: 'arm_circles', front: true, name: 'Arm Circles', focus: ['shoulders', 'warmup'], kind: 'time', base: 30, met: 3, difficulty: 1,
    poses: ['armCircleA', 'armsSide', 'armCircleB', 'armsSide'], tempo: 260, mode: 'loop',
    steps: ['Stand with arms straight out to the sides.', 'Draw small circles with your hands.', 'Halfway through, switch direction.'],
    tips: ['Keep shoulders down and relaxed.', 'Gradually make the circles bigger.'],
  }),
  E({
    id: 'inchworm', name: 'Inchworm', focus: ['fullbody', 'warmup', 'stretch'], kind: 'reps', base: 6, met: 5, difficulty: 2,
    poses: ['stand', 'forwardFold', 'pushHigh', 'forwardFold'], tempo: 900, mode: 'loop',
    steps: ['Stand tall, then fold forward and place hands on the floor.', 'Walk your hands out to a high plank.', 'Walk your hands back to your feet and stand up.'],
    tips: ['Bend your knees slightly if your hamstrings are tight.', 'Keep your core tight in the plank.'],
  }),

  // ---------------- legs ----------------
  E({
    id: 'squats', name: 'Squats', focus: ['glutes', 'legs', 'fullbody'], kind: 'reps', base: 15, met: 5.5, difficulty: 1,
    poses: ['standArmsFwd', 'squatDown'], tempo: 750,
    steps: ['Stand with feet shoulder-width apart, arms forward.', 'Push your hips back and bend your knees as if sitting on a chair.', 'Lower until thighs are near parallel, then drive up through your heels.'],
    tips: ['Keep your chest up and back straight.', 'Knees track over your toes.'],
  }),
  E({
    id: 'sumo_squats', front: true, name: 'Sumo Squats', focus: ['glutes', 'legs'], kind: 'reps', base: 15, met: 5.5, difficulty: 1,
    poses: ['sumoUp', 'sumoDown'], tempo: 750,
    steps: ['Stand with feet wide, toes turned out.', 'Lower your hips straight down, knees pushing out.', 'Squeeze your glutes to stand back up.'],
    tips: ['Keep your torso upright.', 'Don’t let knees cave in.'],
  }),
  E({
    id: 'lunges', name: 'Lunges', focus: ['glutes', 'legs'], kind: 'reps', base: 12, met: 5, difficulty: 2,
    poses: ['lungeUp', 'lungeDown'], tempo: 800,
    steps: ['Stand with one foot forward in a long stride.', 'Lower until both knees are bent about 90°.', 'Push back up and switch legs halfway.'],
    tips: ['Front knee stays above the ankle.', 'Keep your torso tall.'],
  }),
  E({
    id: 'wall_sit', name: 'Wall Sit', focus: ['legs'], kind: 'time', base: 30, met: 4, difficulty: 2,
    poses: ['wallSit'], tempo: 1200, wall: true,
    steps: ['Lean your back against a wall.', 'Slide down until thighs are parallel to the floor.', 'Hold the position, breathing steadily.'],
    tips: ['Knees above ankles, not past toes.', 'Press your whole back into the wall.'],
  }),
  E({
    id: 'calf_raises', name: 'Calf Raises', focus: ['legs'], kind: 'reps', base: 20, met: 3, difficulty: 1,
    poses: ['stand', 'calfUp'], tempo: 550,
    steps: ['Stand tall, feet hip-width apart.', 'Rise up onto the balls of your feet.', 'Lower slowly with control.'],
    tips: ['Hold onto a wall for balance if needed.', 'Pause briefly at the top.'],
  }),
  E({
    id: 'glute_bridge', name: 'Glute Bridge', focus: ['glutes', 'legs', 'abs'], kind: 'reps', base: 15, met: 3.5, difficulty: 1,
    poses: ['bridgeDown', 'bridgeUp'], tempo: 800,
    steps: ['Lie on your back, knees bent, feet flat.', 'Squeeze your glutes and lift your hips.', 'Hold briefly, then lower slowly.'],
    tips: ['Push through your heels.', 'Don’t arch your lower back at the top.'],
  }),
  E({
    id: 'donkey_kicks', name: 'Donkey Kicks', focus: ['glutes', 'legs'], kind: 'reps', base: 12, met: 4, difficulty: 1,
    poses: ['quadruped', 'donkeyKick'], tempo: 650,
    steps: ['Start on hands and knees.', 'Keeping the knee bent, kick one leg up toward the ceiling.', 'Lower with control; switch legs halfway.'],
    tips: ['Keep your back flat.', 'Squeeze your glute at the top.'],
  }),

  // ---------------- chest / arms / shoulders ----------------
  E({
    id: 'push_ups', name: 'Push-ups', focus: ['chest', 'arms'], kind: 'reps', base: 10, met: 8, difficulty: 2,
    poses: ['pushHigh', 'pushLow'], tempo: 750,
    steps: ['Start in a high plank, hands slightly wider than shoulders.', 'Lower your chest toward the floor, elbows at about 45°.', 'Push back up to straight arms.'],
    tips: ['Keep your body in one straight line.', 'Switch to knee push-ups if your form breaks.'],
  }),
  E({
    id: 'knee_push_ups', name: 'Knee Push-ups', focus: ['chest', 'arms'], kind: 'reps', base: 10, met: 5, difficulty: 1,
    poses: ['kneePushHigh', 'kneePushLow'], tempo: 750,
    steps: ['Start on your knees with hands under shoulders.', 'Lower your chest toward the floor.', 'Press back up.'],
    tips: ['Keep hips in line with your shoulders.', 'Great way to build up to full push-ups.'],
  }),
  E({
    id: 'wide_push_ups', name: 'Wide Push-ups', focus: ['chest'], kind: 'reps', base: 10, met: 8, difficulty: 2,
    poses: ['pushHigh', 'pushLow'], tempo: 800,
    steps: ['Place your hands wider than shoulder-width.', 'Lower your chest between your hands.', 'Push back up.'],
    tips: ['Focus on squeezing your chest.', 'Don’t let hips sag.'],
  }),
  E({
    id: 'diamond_push_ups', name: 'Diamond Push-ups', focus: ['arms', 'chest'], kind: 'reps', base: 8, met: 8, difficulty: 3,
    poses: ['pushHigh', 'pushLow'], tempo: 850,
    steps: ['Form a diamond shape with your thumbs and index fingers under your chest.', 'Lower your chest to your hands, elbows close to your body.', 'Press back up.'],
    tips: ['Targets triceps hard — go slow.', 'Drop to your knees if needed.'],
  }),
  E({
    id: 'pike_push_ups', name: 'Pike Push-ups', focus: ['shoulders', 'arms'], kind: 'reps', base: 8, met: 6, difficulty: 3,
    poses: ['pikeUp', 'pikeDown'], tempo: 850,
    steps: ['Start in a downward-dog shape with hips high.', 'Bend your elbows to lower your head toward the floor.', 'Press back up.'],
    tips: ['Keep your hips high throughout.', 'Look toward your feet.'],
  }),
  E({
    id: 'arm_raises', front: true, name: 'Lateral Arm Raises', focus: ['shoulders', 'arms'], kind: 'time', base: 30, met: 3, difficulty: 1,
    poses: ['standFront', 'armsSide'], tempo: 700,
    steps: ['Stand tall with arms by your sides.', 'Raise both arms out to shoulder height.', 'Lower slowly and repeat.'],
    tips: ['Hold water bottles for extra challenge.', 'Don’t shrug your shoulders.'],
  }),
  E({
    id: 'superman', name: 'Superman', focus: ['back', 'shoulders'], kind: 'reps', base: 12, met: 3.5, difficulty: 1,
    poses: ['prone', 'supermanUp'], tempo: 850,
    steps: ['Lie face down with arms stretched forward.', 'Lift your arms, chest and legs off the floor together.', 'Hold for a moment, then lower.'],
    tips: ['Look at the floor to keep your neck neutral.', 'Lift with your back and glutes.'],
  }),

  // ---------------- abs ----------------
  E({
    id: 'plank', name: 'Plank', focus: ['abs', 'fullbody'], kind: 'time', base: 30, met: 4, difficulty: 2,
    poses: ['plank'], tempo: 1200,
    steps: ['Rest on your forearms and toes.', 'Keep your body in a straight line from head to heels.', 'Hold, breathing steadily.'],
    tips: ['Squeeze glutes and core.', 'Don’t let your hips sag or pike up.'],
  }),
  E({
    id: 'side_plank', name: 'Side Plank', focus: ['abs'], kind: 'time', base: 20, met: 4, difficulty: 2,
    poses: ['sidePlank'], tempo: 1200,
    steps: ['Lie on your side and prop up on one forearm.', 'Lift your hips so your body forms a straight line.', 'Hold, then switch sides halfway.'],
    tips: ['Stack your feet or stagger them for balance.', 'Keep hips lifted.'],
  }),
  E({
    id: 'crunches', name: 'Crunches', focus: ['abs'], kind: 'reps', base: 15, met: 3.8, difficulty: 1,
    poses: ['crunchDown', 'crunchUp'], tempo: 650,
    steps: ['Lie on your back, knees bent, feet flat.', 'Curl your shoulders off the floor using your abs.', 'Lower slowly back down.'],
    tips: ['Don’t pull on your neck.', 'Exhale as you crunch up.'],
  }),
  E({
    id: 'sit_ups', name: 'Sit-ups', focus: ['abs'], kind: 'reps', base: 12, met: 4, difficulty: 2,
    poses: ['sitUpDown', 'sitUpUp'], tempo: 850,
    steps: ['Lie on your back with knees bent and hands behind your head.', 'Sit all the way up, reaching toward your knees.', 'Roll back down with control.'],
    tips: ['Keep your feet planted.', 'Move smoothly — no jerking.'],
  }),
  E({
    id: 'leg_raises', name: 'Leg Raises', focus: ['abs'], kind: 'reps', base: 12, met: 3.8, difficulty: 2,
    poses: ['legDown', 'legUp'], tempo: 900,
    steps: ['Lie flat with legs straight and arms by your sides.', 'Raise your legs until they point to the ceiling.', 'Lower slowly without touching the floor.'],
    tips: ['Press your lower back into the floor.', 'Bend your knees slightly to make it easier.'],
  }),
  E({
    id: 'bicycle_crunches', name: 'Bicycle Crunches', focus: ['abs'], kind: 'reps', base: 16, met: 4, difficulty: 2,
    poses: ['bicycleA', 'bicycleB'], tempo: 550,
    steps: ['Lie on your back, hands behind your head, legs lifted.', 'Bring one knee in while extending the other leg.', 'Rotate your torso toward the bent knee and alternate.'],
    tips: ['Move with control, not speed.', 'Keep your lower back down.'],
  }),
  E({
    id: 'flutter_kicks', name: 'Flutter Kicks', focus: ['abs'], kind: 'time', base: 30, met: 4, difficulty: 2,
    poses: ['flutterA', 'flutterB'], tempo: 300,
    steps: ['Lie on your back with legs straight and slightly raised.', 'Kick your legs up and down in small, quick movements.', 'Keep going for the full time.'],
    tips: ['Place hands under your hips for support.', 'Keep your core tight.'],
  }),
  E({
    id: 'russian_twist', name: 'Russian Twist', focus: ['abs'], kind: 'reps', base: 20, met: 4, difficulty: 2,
    poses: ['twistL', 'twistR'], tempo: 500,
    steps: ['Sit leaning back slightly with knees bent.', 'Twist your torso, bringing your hands to one side.', 'Twist to the other side and keep alternating.'],
    tips: ['Lift your feet for extra challenge.', 'Keep your chest open.'],
  }),
  E({
    id: 'mountain_climbers', name: 'Mountain Climbers', focus: ['abs', 'fullbody'], kind: 'time', base: 30, met: 8, difficulty: 2,
    poses: ['climberA', 'climberB'], tempo: 280,
    steps: ['Start in a high plank.', 'Drive one knee toward your chest.', 'Quickly switch legs, as if running in place.'],
    tips: ['Keep hips low and level.', 'Hands stay under your shoulders.'],
  }),
  E({
    id: 'burpees', name: 'Burpees', focus: ['fullbody'], kind: 'reps', base: 8, met: 10, difficulty: 3,
    poses: ['standBurpee', 'squatHands', 'plankHandsFixed', 'squatHands', 'jump'], tempo: 420, mode: 'loop',
    steps: ['Squat down and place your hands on the floor.', 'Jump your feet back into a plank.', 'Jump your feet forward and leap up with arms overhead.'],
    tips: ['Add a push-up for an extra challenge.', 'Land softly.'],
  }),

  // ---------------- stretch ----------------
  E({
    id: 'cobra_stretch', name: 'Cobra Stretch', focus: ['stretch', 'abs', 'back'], kind: 'time', base: 30, met: 2.3, difficulty: 1,
    poses: ['prone', 'cobra', 'cobraHold'], tempo: 1100, mode: 'pingpong',
    steps: ['Lie face down with hands under your shoulders.', 'Press up, lifting your chest while hips stay down.', 'Hold and breathe deeply.'],
    tips: ['Keep shoulders away from your ears.', 'Only go as high as is comfortable.'],
  }),
  E({
    id: 'childs_pose', name: 'Child’s Pose', focus: ['stretch', 'back'], kind: 'time', base: 30, met: 2.3, difficulty: 1,
    poses: ['child'], tempo: 1400,
    steps: ['Kneel and sit back on your heels.', 'Fold forward and reach your arms out on the floor.', 'Relax and breathe into your back.'],
    tips: ['Widen your knees for a deeper stretch.', 'Let your forehead rest down.'],
  }),
  E({
    id: 'quad_stretch', name: 'Standing Quad Stretch', focus: ['stretch', 'legs'], kind: 'time', base: 30, met: 2.3, difficulty: 1,
    poses: ['quadStretch', 'quadStretchHold'], tempo: 1300,
    steps: ['Stand on one leg.', 'Pull the other heel toward your glutes with your hand.', 'Hold, then switch legs halfway.'],
    tips: ['Keep knees together.', 'Hold a wall for balance.'],
  }),
  E({
    id: 'hamstring_stretch', name: 'Seated Hamstring Stretch', focus: ['stretch', 'legs'], kind: 'time', base: 30, met: 2.3, difficulty: 1,
    poses: ['hamstring', 'hamstringDeep'], tempo: 1300,
    steps: ['Sit with your legs straight in front of you.', 'Hinge forward from your hips, reaching toward your toes.', 'Hold and breathe.'],
    tips: ['Keep your back long rather than rounded.', 'Never bounce.'],
  }),
  E({
    id: 'knee_to_chest', name: 'Knee to Chest', focus: ['stretch', 'back'], kind: 'time', base: 30, met: 2.3, difficulty: 1,
    poses: ['kneeChest', 'kneeChestHold'], tempo: 1300,
    steps: ['Lie on your back.', 'Hug both knees in toward your chest.', 'Hold and gently rock side to side.'],
    tips: ['Relax your shoulders.', 'Great for the lower back.'],
  }),

  // ---------------- extra glutes / core ----------------
  E({
    id: 'squat_reach_ups', name: 'Squat Reach Ups', focus: ['glutes', 'legs', 'fullbody'], kind: 'reps', base: 10, met: 6, difficulty: 1,
    poses: ['squatDown', 'standArmsUp'], tempo: 750,
    steps: ['Squat down with your arms forward.', 'Drive up and reach both arms overhead.', 'Lower back into the squat and repeat.'],
    tips: ['Stretch tall at the top.', 'Keep your weight in your heels.'],
  }),
  E({
    id: 'jump_squats', name: 'Jump Squats', focus: ['glutes', 'legs', 'fullbody'], kind: 'reps', base: 10, met: 9, difficulty: 3,
    poses: ['squatDown', 'jumpSquatAir'], tempo: 520,
    steps: ['Lower into a squat.', 'Explode up into a jump.', 'Land softly back into the squat.'],
    tips: ['Land on the balls of your feet.', 'Use your arms for momentum.'],
  }),
  E({
    id: 'bridge_leg_lift', name: 'Hip Bridge & Leg Lift', focus: ['glutes', 'abs'], kind: 'reps', base: 10, met: 4, difficulty: 2,
    poses: ['bridgeDown', 'bridgeLegLift'], tempo: 850,
    steps: ['Lie on your back, knees bent.', 'Lift your hips and extend one leg up.', 'Lower with control; switch legs halfway.'],
    tips: ['Keep hips level.', 'Squeeze the glute of the supporting leg.'],
  }),
  E({
    id: 'scissors', name: 'Scissors', focus: ['abs'], kind: 'reps', base: 20, met: 4, difficulty: 2,
    poses: ['scissorA', 'scissorB'], tempo: 380,
    steps: ['Lie on your back with both legs raised.', 'Lower one leg while the other stays up.', 'Switch in a smooth scissor motion.'],
    tips: ['Press your lower back into the floor.', 'Slow is harder — and better.'],
  }),

  // ---------------- yoga ----------------
  E({
    id: 'mountain_pose', front: true, name: 'Mountain Pose', focus: ['yoga', 'stretch'], kind: 'time', base: 30, met: 2.5, difficulty: 1,
    poses: ['standFront', 'mountainUp'], tempo: 1500,
    steps: ['Stand tall with feet together.', 'Inhale and sweep your arms overhead.', 'Exhale and lower; repeat with your breath.'],
    tips: ['Lengthen through the crown of your head.', 'Breathe slowly through your nose.'],
  }),
  E({
    id: 'tree_pose', front: true, name: 'Tree Pose', focus: ['yoga', 'legs'], kind: 'time', base: 30, met: 2.5, difficulty: 2,
    poses: ['treeArmsChest', 'tree'], tempo: 1500,
    steps: ['Stand on one leg and place the other foot on your inner leg.', 'Bring palms together, then raise them overhead.', 'Hold; switch legs halfway.'],
    tips: ['Fix your gaze on one point.', 'Avoid pressing the foot on your knee.'],
  }),
  E({
    id: 'warrior_two', front: true, name: 'Warrior II', focus: ['yoga', 'legs'], kind: 'time', base: 30, met: 3, difficulty: 2,
    poses: ['warrior2Prep', 'warrior2'], tempo: 1500,
    steps: ['Step your feet wide apart.', 'Bend your front knee over your ankle.', 'Stretch your arms out and gaze over your front hand.'],
    tips: ['Keep your torso upright.', 'Switch sides halfway.'],
  }),
  E({
    id: 'triangle_pose', front: true, name: 'Triangle Pose', focus: ['yoga', 'stretch'], kind: 'time', base: 30, met: 2.5, difficulty: 2,
    poses: ['warrior2Prep', 'triangle'], tempo: 1600,
    steps: ['Stand with feet wide, legs straight.', 'Reach forward and tilt down toward your front shin.', 'Raise your other arm straight up and hold.'],
    tips: ['Keep both sides of your waist long.', 'Switch sides halfway.'],
  }),
  E({
    id: 'chair_pose', name: 'Chair Pose', focus: ['yoga', 'legs', 'glutes'], kind: 'time', base: 30, met: 3, difficulty: 2,
    poses: ['standArmsUp', 'chairPose'], tempo: 1500,
    steps: ['Stand with feet together and arms up.', 'Bend your knees and sit back as if into a chair.', 'Hold with arms reaching up.'],
    tips: ['Weight in your heels.', 'Draw your belly in.'],
  }),
  E({
    id: 'downward_dog', name: 'Downward Dog', focus: ['yoga', 'stretch', 'shoulders'], kind: 'time', base: 30, met: 2.5, difficulty: 1,
    poses: ['plankHandsFixed', 'pikeUp'], tempo: 1600,
    steps: ['Start in a high plank.', 'Lift your hips up and back into an upside-down V.', 'Press your heels toward the floor and hold.'],
    tips: ['Bend your knees if your hamstrings are tight.', 'Spread your fingers wide.'],
  }),
  E({
    id: 'cat_cow', name: 'Cat-Cow', focus: ['yoga', 'back', 'stretch'], kind: 'time', base: 30, met: 2.3, difficulty: 1,
    poses: ['catPose', 'cowPose'], tempo: 1500,
    steps: ['Start on hands and knees.', 'Inhale, drop your belly and look up (cow).', 'Exhale, round your back and tuck your chin (cat).'],
    tips: ['Move slowly with your breath.', 'Great for back stiffness.'],
  }),
  E({
    id: 'bridge_pose', name: 'Bridge Pose', focus: ['yoga', 'glutes', 'back'], kind: 'time', base: 30, met: 2.5, difficulty: 1,
    poses: ['bridgeDown', 'bridgeUp'], tempo: 1600,
    steps: ['Lie on your back, knees bent.', 'Lift your hips and open your chest.', 'Hold and breathe, then lower slowly.'],
    tips: ['Keep knees hip-width apart.', 'Press firmly through your feet.'],
  }),
  E({
    id: 'seated_forward_bend', name: 'Seated Forward Bend', focus: ['yoga', 'stretch'], kind: 'time', base: 30, met: 2.3, difficulty: 1,
    poses: ['hamstring', 'hamstringDeep'], tempo: 1600,
    steps: ['Sit with legs straight.', 'Inhale to lengthen your spine.', 'Exhale and fold forward from your hips.'],
    tips: ['Lead with your chest, not your head.', 'Never force the stretch.'],
  }),
];

const BY_ID = new Map(EXERCISES.map((e) => [e.id, e]));
export const exerciseById = (id: string) => BY_ID.get(id);

/** Flattened pose data (head, neck, hip, nElbow, nHand, fElbow, fHand, nKnee, nFoot, fKnee, fFoot). */
export const JOINTS = ['head', 'neck', 'hip', 'nElbow', 'nHand', 'fElbow', 'fHand', 'nKnee', 'nFoot', 'fKnee', 'fFoot'] as const;

export function poseFrames(e: Exercise): number[][] {
  const frames = e.poses.map((name) => {
    const p = POSES[name] as Record<(typeof JOINTS)[number], number[]>;
    return JOINTS.flatMap((j) => p[j]);
  });
  if (frames.length === 1) {
    // Static hold: add a gentle "breathing" frame.
    const b = [...frames[0]];
    b[1] += 0.9; // head y
    b[3] += 0.7; // neck y
    frames.push(b);
  }
  return frames;
}

export function amountLabel(e: Exercise, amount: number) {
  if (e.kind === 'reps') return `x${amount}`;
  const m = Math.floor(amount / 60);
  const s = amount % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}
