// Builds the exercise figure poses for Home Workout from joint angles, so every
// pose keeps true limb lengths. Output: src/workout/poses.json
//
//   node scripts/generate-poses.mjs
//
// Coordinates live in a 100 × 100 box, ground at y = 88. Angles are in degrees:
// 0 = right, 90 = up, -90 = down, 180 = left. "n" = near limbs (drawn bright),
// "f" = far limbs (drawn dimmer).
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'workout', 'poses.json');

const TORSO = 25;
const HEAD = 9;
const UARM = 12;
const FARM = 12;
const THIGH = 19;
const SHIN = 19;

const rad = (d) => (d * Math.PI) / 180;
const step = ([x, y], len, deg) => [x + len * Math.cos(rad(deg)), y - len * Math.sin(rad(deg))];

/**
 * p: { torso, nArm:[upper, fore], fArm, nLeg:[thigh, shin], fLeg, anchor:[jointName, x, y] }
 */
function build(p) {
  const hip = [0, 0];
  const neck = step(hip, TORSO, p.torso);
  const head = step(neck, HEAD, p.headAngle ?? p.torso);
  const nElbow = step(neck, UARM, p.nArm[0]);
  const nHand = step(nElbow, FARM, p.nArm[1]);
  const fElbow = step(neck, UARM, p.fArm[0]);
  const fHand = step(fElbow, FARM, p.fArm[1]);
  const nKnee = step(hip, THIGH, p.nLeg[0]);
  const nFoot = step(nKnee, SHIN, p.nLeg[1]);
  const fKnee = step(hip, THIGH, p.fLeg[0]);
  const fFoot = step(fKnee, SHIN, p.fLeg[1]);
  const pts = { head, neck, hip, nElbow, nHand, fElbow, fHand, nKnee, nFoot, fKnee, fFoot };
  const [name, ax, ay] = p.anchor;
  const [ox, oy] = [ax - pts[name][0], ay - pts[name][1]];
  const out = {};
  for (const [k, [x, y]] of Object.entries(pts)) out[k] = [Math.round((x + ox) * 10) / 10, Math.round((y + oy) * 10) / 10];
  return out;
}

const DOWN = [-90, -90];
const P = {};

// ---------- standing (side view, facing right) ----------
P.stand = build({ torso: 90, nArm: [-96, -88], fArm: [-84, -92], nLeg: DOWN, fLeg: [-93, -92], anchor: ['nFoot', 50, 88] });
P.standArmsFwd = build({ torso: 90, nArm: [2, 0], fArm: [-3, -4], nLeg: DOWN, fLeg: [-93, -92], anchor: ['nFoot', 50, 88] });
P.squatDown = build({ torso: 62, headAngle: 72, nArm: [2, 4], fArm: [-2, 0], nLeg: [-22, -108], fLeg: [-25, -110], anchor: ['nFoot', 52, 88] });
P.calfUp = build({ torso: 90, nArm: [-96, -88], fArm: [-84, -92], nLeg: DOWN, fLeg: [-93, -92], anchor: ['nFoot', 50, 84.5] });

// running / warm-up
P.highKneeA = build({ torso: 90, nArm: [-130, -70], fArm: [-50, 30], nLeg: [5, -90], fLeg: DOWN, anchor: ['fFoot', 50, 86] });
P.highKneeB = build({ torso: 90, nArm: [-50, 30], fArm: [-130, -70], nLeg: DOWN, fLeg: [5, -90], anchor: ['nFoot', 50, 86] });
P.buttKickA = build({ torso: 88, nArm: [-60, 10], fArm: [-125, -70], nLeg: [-100, 150], fLeg: DOWN, anchor: ['fFoot', 50, 86] });
P.buttKickB = build({ torso: 88, nArm: [-125, -70], fArm: [-60, 10], nLeg: DOWN, fLeg: [-100, 150], anchor: ['nFoot', 50, 86] });

// lunges
P.lungeUp = build({ torso: 90, nArm: [-92, -88], fArm: [-88, -92], nLeg: [-76, -90], fLeg: [-108, -95], anchor: ['nFoot', 62, 88] });
P.lungeDown = build({ torso: 88, nArm: [-92, -88], fArm: [-88, -92], nLeg: [-12, -92], fLeg: [-118, -172], anchor: ['nFoot', 62, 88] });

// wall sit (wall drawn by the component)
P.wallSit = build({ torso: 90, nArm: [-35, 25], fArm: [-40, 20], nLeg: [0, -90], fLeg: [3, -90], anchor: ['nFoot', 58, 88] });

// ---------- front view ----------
P.standFront = build({ torso: 90, nArm: [-112, -98], fArm: [-68, -82], nLeg: [-100, -94], fLeg: [-80, -86], anchor: ['nFoot', 44, 88] });
P.jackOut = build({ torso: 90, nArm: [140, 118], fArm: [40, 62], nLeg: [-118, -108], fLeg: [-62, -72], anchor: ['nFoot', 39, 85] });
P.armsSide = build({ torso: 90, nArm: [180, 180], fArm: [0, 0], nLeg: [-100, -94], fLeg: [-80, -86], anchor: ['nFoot', 44, 88] });
P.armCircleA = build({ torso: 90, nArm: [168, 160], fArm: [12, 20], nLeg: [-100, -94], fLeg: [-80, -86], anchor: ['nFoot', 44, 88] });
P.armCircleB = build({ torso: 90, nArm: [192, 200], fArm: [-12, -20], nLeg: [-100, -94], fLeg: [-80, -86], anchor: ['nFoot', 44, 88] });
P.sumoUp = build({ torso: 90, nArm: [-125, 10], fArm: [-55, 170], nLeg: [-112, -100], fLeg: [-68, -80], anchor: ['nFoot', 36, 88] });
P.sumoDown = build({ torso: 90, nArm: [-125, 10], fArm: [-55, 170], nLeg: [-155, -100], fLeg: [-25, -80], anchor: ['nFoot', 36, 88] });

// ---------- floor: push-ups & planks (head to the right) ----------
P.pushHigh = build({ torso: 22, nArm: [-89, -91], fArm: [-93, -95], nLeg: [-158, -158], fLeg: [-160, -160], anchor: ['nFoot', 8, 88] });
P.pushLow = build({ torso: 8, nArm: [-150, -40], fArm: [-153, -42], nLeg: [-172, -172], fLeg: [-173, -173], anchor: ['nFoot', 8, 88] });
P.kneePushHigh = build({ torso: 30, nArm: [-90, -90], fArm: [-94, -94], nLeg: [-150, 162], fLeg: [-152, 160], anchor: ['nKnee', 36, 88] });
P.kneePushLow = build({ torso: 12, nArm: [-150, -42], fArm: [-153, -44], nLeg: [-168, 165], fLeg: [-170, 163], anchor: ['nKnee', 36, 88] });
P.pikeUp = build({ torso: -52, headAngle: -60, nArm: [-58, -58], fArm: [-61, -61], nLeg: [-124, -124], fLeg: [-127, -127], anchor: ['nFoot', 20, 88] });
P.pikeDown = build({ torso: -58, headAngle: -55, nArm: [-138, -60], fArm: [-152, -58], nLeg: [-118, -118], fLeg: [-121, -121], anchor: ['nFoot', 20, 88] });
P.plank = build({ torso: 10, nArm: [-88, 2], fArm: [-92, 0], nLeg: [-170, -170], fLeg: [-171, -171], anchor: ['nFoot', 6, 88] });
P.sidePlank = build({ torso: 24, nArm: [-88, 0], fArm: [92, 90], nLeg: [-156, -156], fLeg: [-158, -158], anchor: ['nFoot', 8, 88] });
P.climberA = build({ torso: 22, nArm: [-89, -91], fArm: [-93, -95], nLeg: [-35, 172], fLeg: [-160, -160], anchor: ['nHand', 70, 88] });
P.climberB = build({ torso: 22, nArm: [-89, -91], fArm: [-93, -95], nLeg: [-158, -158], fLeg: [-38, 170], anchor: ['nHand', 70, 88] });

// burpee & inchworm
P.squatHands = build({ torso: 52, headAngle: 40, nArm: [-70, -95], fArm: [-74, -98], nLeg: [-28, -112], fLeg: [-31, -115], anchor: ['nFoot', 46, 88] });
P.plankHandsFixed = build({ torso: 22, nArm: [-89, -91], fArm: [-93, -95], nLeg: [-158, -158], fLeg: [-160, -160], anchor: ['nHand', 64, 88] });
P.jump = build({ torso: 90, nArm: [78, 86], fArm: [84, 92], nLeg: [-92, -88], fLeg: [-95, -92], anchor: ['nFoot', 44, 82] });
P.standBurpee = build({ torso: 90, nArm: [-96, -88], fArm: [-84, -92], nLeg: DOWN, fLeg: [-93, -92], anchor: ['nFoot', 44, 88] });
P.forwardFold = build({ torso: -55, headAngle: -70, nArm: [-50, -120], fArm: [-54, -124], nLeg: [-92, -92], fLeg: [-95, -95], anchor: ['nFoot', 30, 88] });

// ---------- lying on back (head to the right) ----------
P.crunchDown = build({ torso: 0, headAngle: 8, nArm: [-160, 25], fArm: [-163, 22], nLeg: [128, -112], fLeg: [126, -114], anchor: ['hip', 44, 85] });
P.crunchUp = build({ torso: 32, headAngle: 40, nArm: [-172, -170], fArm: [-175, -172], nLeg: [128, -112], fLeg: [126, -114], anchor: ['hip', 44, 85] });
P.sitUpDown = build({ torso: 0, headAngle: 8, nArm: [40, 170], fArm: [36, 168], nLeg: [128, -112], fLeg: [126, -114], anchor: ['hip', 44, 85] });
P.sitUpUp = build({ torso: 78, headAngle: 70, nArm: [-155, -168], fArm: [-158, -170], nLeg: [128, -112], fLeg: [126, -114], anchor: ['hip', 44, 85] });
P.legDown = build({ torso: 0, headAngle: 6, nArm: [-176, -178], fArm: [-178, -180], nLeg: [181, 181], fLeg: [179, 179], anchor: ['hip', 50, 85] });
P.legUp = build({ torso: 0, headAngle: 6, nArm: [-176, -178], fArm: [-178, -180], nLeg: [92, 92], fLeg: [89, 89], anchor: ['hip', 50, 85] });
P.flutterA = build({ torso: 0, headAngle: 6, nArm: [-176, -178], fArm: [-178, -180], nLeg: [162, 162], fLeg: [176, 176], anchor: ['hip', 50, 85] });
P.flutterB = build({ torso: 0, headAngle: 6, nArm: [-176, -178], fArm: [-178, -180], nLeg: [176, 176], fLeg: [162, 162], anchor: ['hip', 50, 85] });
P.bicycleA = build({ torso: 26, headAngle: 34, nArm: [48, 170], fArm: [44, 168], nLeg: [70, -150], fLeg: [172, 172], anchor: ['hip', 50, 85] });
P.bicycleB = build({ torso: 26, headAngle: 34, nArm: [48, 170], fArm: [44, 168], nLeg: [172, 172], fLeg: [70, -150], anchor: ['hip', 50, 85] });
P.bridgeDown = build({ torso: 0, headAngle: 6, nArm: [-178, -180], fArm: [-180, -182], nLeg: [124, -112], fLeg: [122, -114], anchor: ['neck', 70, 84] });
P.bridgeUp = build({ torso: -24, headAngle: 0, nArm: [-178, -180], fArm: [-180, -182], nLeg: [150, -98], fLeg: [148, -100], anchor: ['neck', 70, 84] });
P.kneeChest = build({ torso: 0, headAngle: 8, nArm: [140, 175], fArm: [138, 173], nLeg: [72, 178], fLeg: [70, 176], anchor: ['hip', 50, 85] });
P.kneeChestHold = build({ torso: 0, headAngle: 8, nArm: [135, 170], fArm: [133, 168], nLeg: [80, 182], fLeg: [78, 180], anchor: ['hip', 50, 85] });

// seated
P.twistL = build({ torso: 66, nArm: [-40, -10], fArm: [-45, -15], nLeg: [32, -22], fLeg: [30, -24], anchor: ['hip', 38, 86] });
P.twistR = build({ torso: 66, nArm: [-5, 30], fArm: [-10, 25], nLeg: [32, -22], fLeg: [30, -24], anchor: ['hip', 38, 86] });
P.hamstring = build({ torso: 34, headAngle: 20, nArm: [-12, -6], fArm: [-15, -9], nLeg: [0, 0], fLeg: [2, 2], anchor: ['hip', 26, 86] });
P.hamstringDeep = build({ torso: 24, headAngle: 12, nArm: [-8, -4], fArm: [-11, -7], nLeg: [0, 0], fLeg: [2, 2], anchor: ['hip', 26, 86] });

// ---------- lying face down (head to the right) ----------
P.prone = build({ torso: 0, headAngle: 0, nArm: [0, 0], fArm: [2, 2], nLeg: [180, 180], fLeg: [178, 178], anchor: ['hip', 40, 85] });
P.supermanUp = build({ torso: 10, headAngle: 16, nArm: [16, 18], fArm: [18, 20], nLeg: [172, 168], fLeg: [170, 166], anchor: ['hip', 40, 85] });
P.cobra = build({ torso: 42, headAngle: 60, nArm: [-82, -96], fArm: [-85, -98], nLeg: [180, 181], fLeg: [178, 179], anchor: ['hip', 38, 85] });
P.cobraHold = build({ torso: 46, headAngle: 66, nArm: [-80, -94], fArm: [-83, -96], nLeg: [180, 181], fLeg: [178, 179], anchor: ['hip', 38, 85] });
P.child = build({ torso: -25, headAngle: -8, nArm: [-12, 0], fArm: [-14, -2], nLeg: [-35, 180], fLeg: [-37, 178], anchor: ['nKnee', 50, 87] });

// all fours
P.quadruped = build({ torso: 2, nArm: [-90, -90], fArm: [-92, -92], nLeg: [-90, 180], fLeg: [-92, 178], anchor: ['nHand', 66, 88] });
P.donkeyKick = build({ torso: 2, nArm: [-90, -90], fArm: [-92, -92], nLeg: [172, 88], fLeg: [-92, 178], anchor: ['nHand', 66, 88] });

// quad stretch (standing on far leg, near foot held behind)
P.quadStretch = build({ torso: 90, nArm: [-118, -155], fArm: [-70, 0], nLeg: [-95, 112], fLeg: [-91, -91], anchor: ['fFoot', 50, 88] });
P.quadStretchHold = build({ torso: 90, nArm: [-120, -150], fArm: [-66, 4], nLeg: [-100, 108], fLeg: [-91, -91], anchor: ['fFoot', 50, 88] });

// ---------- extra strength moves ----------
P.standArmsUp = build({ torso: 90, nArm: [88, 90], fArm: [92, 90], nLeg: DOWN, fLeg: [-93, -92], anchor: ['nFoot', 50, 88] });
P.jumpSquatAir = build({ torso: 90, nArm: [-100, -95], fArm: [-80, -85], nLeg: [-92, -88], fLeg: [-95, -92], anchor: ['nFoot', 50, 80] });
P.bridgeLegLift = build({ torso: -24, headAngle: 0, nArm: [-178, -180], fArm: [-180, -182], nLeg: [118, 118], fLeg: [148, -100], anchor: ['neck', 70, 84] });
P.scissorA = build({ torso: 0, headAngle: 6, nArm: [-176, -178], fArm: [-178, -180], nLeg: [118, 118], fLeg: [150, 150], anchor: ['hip', 50, 85] });
P.scissorB = build({ torso: 0, headAngle: 6, nArm: [-176, -178], fArm: [-178, -180], nLeg: [150, 150], fLeg: [118, 118], anchor: ['hip', 50, 85] });

// ---------- yoga ----------
P.mountainUp = build({ torso: 90, nArm: [96, 86], fArm: [84, 94], nLeg: [-94, -92], fLeg: [-86, -88], anchor: ['nFoot', 47, 88] });
P.tree = build({ torso: 90, nArm: [100, 80], fArm: [80, 100], nLeg: [-148, -22], fLeg: [-90, -90], anchor: ['fFoot', 52, 88] });
P.treeArmsChest = build({ torso: 90, nArm: [-60, 20], fArm: [-120, 160], nLeg: [-148, -22], fLeg: [-90, -90], anchor: ['fFoot', 52, 88] });
P.warrior2 = build({ torso: 90, nArm: [180, 180], fArm: [0, 0], nLeg: [-158, -90], fLeg: [-58, -58], anchor: ['fFoot', 74, 88] });
P.warrior2Prep = build({ torso: 90, nArm: [-120, -100], fArm: [-60, -80], nLeg: [-120, -110], fLeg: [-60, -60], anchor: ['fFoot', 70, 88] });
P.triangle = build({ torso: 140, headAngle: 150, nArm: [-92, -92], fArm: [88, 88], nLeg: [-122, -122], fLeg: [-58, -58], anchor: ['nFoot', 26, 88] });
P.chairPose = build({ torso: 70, nArm: [76, 80], fArm: [80, 84], nLeg: [-28, -110], fLeg: [-31, -112], anchor: ['nFoot', 52, 88] });
P.catPose = build({ torso: 8, headAngle: -60, nArm: [-90, -90], fArm: [-92, -92], nLeg: [-90, 180], fLeg: [-92, 178], anchor: ['nHand', 66, 88] });
P.cowPose = build({ torso: -4, headAngle: 35, nArm: [-90, -90], fArm: [-92, -92], nLeg: [-90, 180], fLeg: [-92, 178], anchor: ['nHand', 66, 88] });

writeFileSync(OUT, JSON.stringify(P, null, 0).replace(/\},"/g, '},\n"') + '\n');
console.log(`✓ ${Object.keys(P).length} poses → ${OUT}`);
