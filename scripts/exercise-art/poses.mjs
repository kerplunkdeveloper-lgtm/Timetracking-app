// Pose + highlighted muscles for every exercise. Used to write the image
// prompts for the realistic exercise characters (see build-prompts.mjs).
export const POSES = {
  jumping_jacks: { pose: 'mid jumping jack, arms raised overhead in a wide V, feet jumped wide apart, front view', muscles: 'shoulders (deltoids), calves and outer thighs' },
  high_knees: { pose: 'running in place driving one knee up to hip height, opposite arm swinging forward, side three-quarter view', muscles: 'hip flexors, quadriceps and abdominals' },
  butt_kicks: { pose: 'jogging in place kicking one heel up to touch the glutes, side three-quarter view', muscles: 'hamstrings and calves' },
  arm_circles: { pose: 'standing tall, both arms extended straight out to the sides at shoulder height making circles, front view', muscles: 'shoulders (deltoids)' },
  inchworm: { pose: 'hands walked out on the floor into a high plank from a forward fold, hips slightly raised, side view', muscles: 'hamstrings, shoulders and core' },
  squats: { pose: 'bodyweight squat at the bottom, thighs parallel to the floor, arms extended forward, back straight, side three-quarter view', muscles: 'quadriceps and glutes' },
  sumo_squats: { pose: 'wide-stance sumo squat, toes turned out, thighs parallel, hands clasped at chest, front view', muscles: 'inner thighs (adductors), glutes and quadriceps' },
  lunges: { pose: 'forward lunge, front knee bent 90 degrees over the ankle, back knee just above the floor, torso upright, hands on hips, side view', muscles: 'quadriceps and glutes' },
  wall_sit: { pose: 'wall sit with back flat against a wall, knees bent 90 degrees, arms resting on thighs, side view', muscles: 'quadriceps' },
  calf_raises: { pose: 'standing on the balls of both feet with heels raised high, hands on hips, side three-quarter view', muscles: 'calves (gastrocnemius and soleus)' },
  glute_bridge: { pose: 'lying on the back, knees bent, feet flat, hips lifted high into a straight line from shoulders to knees, side view', muscles: 'glutes and hamstrings' },
  donkey_kicks: { pose: 'on hands and knees, one bent leg kicking the sole of the foot up toward the ceiling, side view', muscles: 'glutes' },
  push_ups: { pose: 'push-up at the bottom, chest just above the floor, elbows at 45 degrees, body in a straight line, side three-quarter view', muscles: 'chest (pectorals), triceps and front shoulders' },
  knee_push_ups: { pose: 'knee push-up, knees on the floor, chest lowered toward the floor, straight line from knees to head, side view', muscles: 'chest (pectorals) and triceps' },
  wide_push_ups: { pose: 'wide-grip push-up at the bottom, hands much wider than shoulders, front three-quarter view', muscles: 'chest (pectorals)' },
  diamond_push_ups: { pose: 'diamond push-up, hands together under the chest forming a diamond, elbows tucked, side three-quarter view', muscles: 'triceps and inner chest' },
  pike_push_ups: { pose: 'pike push-up, hips high in an inverted V, head lowered toward the floor between the hands, side view', muscles: 'shoulders (deltoids) and triceps' },
  arm_raises: { pose: 'standing, both arms raised straight up overhead, front view', muscles: 'shoulders (deltoids) and upper back' },
  superman: { pose: 'lying face down, arms and legs lifted off the floor at the same time, side view', muscles: 'lower back (erector spinae), glutes and rear shoulders' },
  plank: { pose: 'forearm plank, elbows under shoulders, body in a perfectly straight line, side view', muscles: 'abdominals and core' },
  side_plank: { pose: 'side plank on one forearm, hips lifted, top arm reaching to the ceiling, front view', muscles: 'obliques and core' },
  crunches: { pose: 'crunch, lying on the back with knees bent, shoulders curled off the floor, hands behind the head, side view', muscles: 'upper abdominals' },
  sit_ups: { pose: 'sit-up at the top, torso upright, knees bent, feet flat, arms crossed on the chest, side view', muscles: 'abdominals and hip flexors' },
  leg_raises: { pose: 'lying on the back raising both straight legs to 90 degrees, hands under the hips, side view', muscles: 'lower abdominals' },
  bicycle_crunches: { pose: 'bicycle crunch, right elbow twisting toward the left knee, other leg extended, side three-quarter view', muscles: 'obliques and abdominals' },
  flutter_kicks: { pose: 'lying on the back, straight legs hovering just above the floor kicking up and down alternately, side view', muscles: 'lower abdominals' },
  russian_twist: { pose: 'seated in a V-sit leaning back, feet lifted, torso rotated to one side with hands together, front three-quarter view', muscles: 'obliques and abdominals' },
  mountain_climbers: { pose: 'high plank driving one knee toward the chest, side view', muscles: 'abdominals, hip flexors and shoulders' },
  burpees: { pose: 'explosive jump at the top of a burpee, arms reaching overhead, front three-quarter view', muscles: 'full body — quadriceps, glutes, chest and shoulders' },
  cobra_stretch: { pose: 'cobra stretch, lying face down, pressing the chest up with straight arms, hips on the floor, side view', muscles: 'abdominals and lower back (stretch)' },
  childs_pose: { pose: "child's pose, kneeling and sitting back on the heels, arms stretched forward on the floor, forehead down, side view", muscles: 'lower back and lats (stretch)' },
  quad_stretch: { pose: 'standing quad stretch, holding one foot behind the glutes, knees together, side view', muscles: 'quadriceps (stretch)' },
  hamstring_stretch: { pose: 'standing forward fold, legs straight, reaching hands toward the toes, side view', muscles: 'hamstrings (stretch)' },
  knee_to_chest: { pose: 'lying on the back hugging both knees into the chest, side view', muscles: 'lower back and glutes (stretch)' },
  squat_reach_ups: { pose: 'rising out of a squat reaching both arms high overhead, front three-quarter view', muscles: 'quadriceps, glutes and shoulders' },
  jump_squats: { pose: 'jump squat in mid-air, legs extended, arms swung down behind, front three-quarter view', muscles: 'quadriceps, glutes and calves' },
  bridge_leg_lift: { pose: 'glute bridge with hips lifted and one leg extended straight toward the ceiling, side view', muscles: 'glutes and hamstrings' },
  scissors: { pose: 'lying on the back, straight legs raised and crossing over each other in a scissor motion, side view', muscles: 'lower abdominals' },
  mountain_pose: { pose: 'yoga mountain pose, standing tall, feet together, arms by the sides, palms forward, front view', muscles: 'core and postural muscles' },
  tree_pose: { pose: 'yoga tree pose, standing on one leg, other foot on the inner thigh, palms together overhead, front view', muscles: 'standing-leg quadriceps, calves and core' },
  warrior_two: { pose: 'yoga warrior II, wide stance, front knee bent 90 degrees, arms extended out to the sides, gazing over the front hand, front view', muscles: 'quadriceps, glutes and shoulders' },
  triangle_pose: { pose: 'yoga triangle pose, legs straight and wide, one hand reaching down to the shin, other arm reaching up, front view', muscles: 'hamstrings, obliques and inner thighs' },
  chair_pose: { pose: 'yoga chair pose, knees bent as if sitting, arms raised overhead, side three-quarter view', muscles: 'quadriceps, glutes and shoulders' },
  downward_dog: { pose: 'yoga downward dog, hips high in an inverted V, heels reaching to the floor, arms straight, side view', muscles: 'hamstrings, calves and shoulders' },
  cat_cow: { pose: 'on hands and knees in cow pose, belly dropped, chest and gaze lifted, side view', muscles: 'spine — lower back and abdominals' },
  bridge_pose: { pose: 'yoga bridge pose, lying on the back, hips lifted high, hands clasped under the back, side view', muscles: 'glutes, hamstrings and lower back' },
  seated_forward_bend: { pose: 'seated forward bend, legs straight in front, folding forward reaching for the feet, side view', muscles: 'hamstrings and lower back (stretch)' },
};

export const STYLE = (gender) =>
  `Original 3D anatomical fitness illustration of a realistic athletic ${gender === 'female' ? 'woman with hair in a ponytail, wearing a black sports tank top and black fitted shorts' : 'man with short hair, wearing a black t-shirt and black shorts'}, barefoot, smooth light-grey skin with subtle white anatomical muscle definition lines, full body fully in frame and centered, pure black background, soft studio lighting, high detail, clean, no text, no logo, no watermark, no equipment.`;

export function prompt(id, gender) {
  const p = POSES[id];
  if (!p) throw new Error(`No pose for ${id}`);
  return `${STYLE(gender)} Pose: ${p.pose}. The muscles being worked — ${p.muscles} — are highlighted in bright glowing lime green (#C6FF1A); all other muscles stay light grey.`;
}
