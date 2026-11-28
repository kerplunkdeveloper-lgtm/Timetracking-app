// BMI maths + the matching food and exercise plan.
import type { MealSlot } from '@/store/workout';

import { type DietType, type Meal, mealsFor, SLOTS } from './diet';

export type BmiBand = 'under' | 'healthy' | 'over' | 'obese1' | 'obese2';

export interface BandInfo {
  id: BmiBand;
  label: string;
  short: string;
  color: string;
  /** Upper limit (exclusive) of this band. */
  max: number;
}

/** WHO bands, or the lower WHO Asia-Pacific cut-offs recommended for South Asians. */
export function bands(asian: boolean): BandInfo[] {
  return [
    { id: 'under', label: 'Underweight', short: 'Under', color: '#4FA3FF', max: 18.5 },
    { id: 'healthy', label: 'Healthy weight', short: 'Healthy', color: '#22C55E', max: asian ? 23 : 25 },
    { id: 'over', label: 'Overweight', short: 'Over', color: '#F5B83D', max: asian ? 27.5 : 30 },
    { id: 'obese1', label: 'Obese (class I)', short: 'Obese', color: '#FF7A3D', max: asian ? 32.5 : 35 },
    { id: 'obese2', label: 'Obese (class II+)', short: 'Obese II', color: '#EF4444', max: Infinity },
  ];
}

export const bmiValue = (heightCm: number, kg: number) => (heightCm > 0 ? kg / (heightCm / 100) ** 2 : 0);

export function bandFor(bmi: number, asian: boolean): BandInfo {
  return bands(asian).find((b) => bmi < b.max) ?? bands(asian)[4];
}

/** Healthy weight range (kg) for a height. */
export function healthyRange(heightCm: number, asian: boolean): [number, number] {
  const m2 = (heightCm / 100) ** 2;
  return [Math.round(18.5 * m2 * 10) / 10, Math.round((asian ? 22.9 : 24.9) * m2 * 10) / 10];
}

export interface Targets {
  bmr: number;
  maintain: number;
  calories: number;
  proteinG: [number, number];
  waterL: number;
  /** kg to gain (+) or lose (−) to reach the healthy range; 0 if already in it. */
  toGoal: number;
  /** Rough weeks to reach it at a safe 0.5 kg/week. */
  weeks: number;
}

/** Mifflin–St Jeor BMR × light activity, adjusted for the goal. */
export function targets(heightCm: number, kg: number, age: number, female: boolean, asian: boolean): Targets {
  const bmr = 10 * kg + 6.25 * heightCm - 5 * age + (female ? -161 : 5);
  const maintain = bmr * 1.45;
  const band = bandFor(bmiValue(heightCm, kg), asian).id;
  const floor = female ? 1200 : 1500;
  const delta = band === 'under' ? 350 : band === 'healthy' ? 0 : band === 'over' ? -400 : -500;
  const calories = Math.max(floor, Math.round((maintain + delta) / 10) * 10);
  const [lo, hi] = healthyRange(heightCm, asian);
  const toGoal = kg < lo ? Math.round((lo - kg) * 10) / 10 : kg > hi ? -Math.round((kg - hi) * 10) / 10 : 0;
  const perKg: [number, number] = band === 'under' ? [1.4, 1.8] : band === 'healthy' ? [1.0, 1.4] : [1.2, 1.6];
  return {
    bmr: Math.round(bmr),
    maintain: Math.round(maintain),
    calories,
    proteinG: [Math.round(kg * perKg[0]), Math.round(kg * perKg[1])],
    waterL: Math.round(kg * 0.035 * 10) / 10,
    toGoal,
    weeks: Math.ceil(Math.abs(toGoal) / 0.5),
  };
}

/* ------------------------------------------------------------------- plan */
export interface BmiPlan {
  headline: string;
  goal: string;
  eat: string[];
  limit: string[];
  /** Program key in the Home Workout library. */
  program: 'muscle' | 'fitness' | 'fatloss';
  programWhy: string;
  week: { day: string; what: string; icon: string }[];
  tips: string[];
}

const PLANS: Record<'under' | 'healthy' | 'over' | 'obese', BmiPlan> = {
  under: {
    headline: 'Build healthy weight & muscle',
    goal: 'Gain 0.25–0.5 kg a week with a calorie surplus and strength training.',
    eat: ['Paneer, eggs, chicken, fish', 'Dal, rajma, chana', 'Whole milk, curd, lassi', 'Nuts, peanut butter, dates', 'Banana & mango smoothies', 'Ghee or oil in moderation', 'Rice, roti, oats, potatoes'],
    limit: ['Skipping meals', 'Too much tea/coffee before meals', 'Junk food “empty” calories', 'Long cardio sessions'],
    program: 'muscle',
    programWhy: 'Bodyweight strength builds lean mass so the extra calories become muscle.',
    week: [
      { day: 'Mon', what: 'Upper-body strength', icon: 'barbell' },
      { day: 'Tue', what: 'Lower-body strength', icon: 'walk' },
      { day: 'Wed', what: 'Rest + mobility', icon: 'leaf' },
      { day: 'Thu', what: 'Full-body strength', icon: 'body' },
      { day: 'Fri', what: 'Core + light yoga', icon: 'flower' },
      { day: 'Sat', what: 'Full-body strength', icon: 'barbell' },
      { day: 'Sun', what: 'Rest', icon: 'moon' },
    ],
    tips: ['Eat 5–6 times a day', 'Add a protein food to every meal', 'Sleep 7–9 hours for recovery', 'Progress reps every week'],
  },
  healthy: {
    headline: 'Maintain & get stronger',
    goal: 'Keep your weight steady and build fitness, strength and stamina.',
    eat: ['Balanced plate: ½ veggies, ¼ protein, ¼ grains', 'Dal, paneer, eggs, fish', 'Seasonal fruits', 'Whole grains: millets, brown rice, oats', 'Curd & buttermilk', 'Nuts & seeds (a handful)'],
    limit: ['Sugary drinks & sweets', 'Deep-fried snacks', 'Late-night heavy meals', 'Excess salt'],
    program: 'fitness',
    programWhy: 'A balanced mix of strength, cardio and mobility keeps you fit for life.',
    week: [
      { day: 'Mon', what: 'Full-body workout', icon: 'body' },
      { day: 'Tue', what: '30-min brisk walk', icon: 'walk' },
      { day: 'Wed', what: 'Core + abs', icon: 'grid' },
      { day: 'Thu', what: 'Yoga & stretching', icon: 'flower' },
      { day: 'Fri', what: 'Full-body workout', icon: 'body' },
      { day: 'Sat', what: 'Cardio / sport', icon: 'bicycle' },
      { day: 'Sun', what: 'Rest', icon: 'moon' },
    ],
    tips: ['Stay active 150+ min a week', 'Strength train 2–3 days', 'Keep sugar low', 'Re-check BMI monthly'],
  },
  over: {
    headline: 'Lose fat steadily',
    goal: 'Lose about 0.5 kg a week with a small calorie deficit and daily movement.',
    eat: ['High-protein: dal, paneer, eggs, chicken, fish', 'Lots of vegetables & salads', 'Millets, oats, brown rice (small portions)', 'Sprouts & chana', 'Buttermilk, green tea', 'Fruits instead of sweets'],
    limit: ['Sugar, sweets, bakery items', 'Fried snacks (samosa, bajji)', 'White rice & maida in large portions', 'Sugary drinks & juices', 'Late-night eating'],
    program: 'fatloss',
    programWhy: 'HIIT and full-body circuits burn the most calories while keeping muscle.',
    week: [
      { day: 'Mon', what: 'Fat-burn HIIT', icon: 'flame' },
      { day: 'Tue', what: '40-min brisk walk', icon: 'walk' },
      { day: 'Wed', what: 'Full-body strength', icon: 'body' },
      { day: 'Thu', what: 'Fat-burn HIIT', icon: 'flame' },
      { day: 'Fri', what: 'Yoga + core', icon: 'flower' },
      { day: 'Sat', what: 'Long walk / cycling', icon: 'bicycle' },
      { day: 'Sun', what: 'Rest', icon: 'moon' },
    ],
    tips: ['Walk 8,000–10,000 steps daily', 'Eat dinner 2–3 h before bed', 'Fill half the plate with veggies', 'Drink water before meals'],
  },
  obese: {
    headline: 'Start gently, lose safely',
    goal: 'Begin with low-impact movement and a calorie deficit; aim for 0.5 kg a week.',
    eat: ['Vegetables at every meal', 'Lean protein: dal, paneer, eggs, fish', 'Small portions of millets/oats', 'Sprouts, salads, soups', 'Water, buttermilk, green tea'],
    limit: ['All sugary drinks', 'Sweets, fried & packaged foods', 'Large rice/roti portions', 'Alcohol', 'Eating out often'],
    program: 'fatloss',
    programWhy: 'Start with the beginner level; it’s low-impact and builds up gradually.',
    week: [
      { day: 'Mon', what: '20–30 min walk', icon: 'walk' },
      { day: 'Tue', what: 'Beginner full-body', icon: 'body' },
      { day: 'Wed', what: '20–30 min walk', icon: 'walk' },
      { day: 'Thu', what: 'Gentle yoga & stretch', icon: 'flower' },
      { day: 'Fri', what: 'Beginner full-body', icon: 'body' },
      { day: 'Sat', what: '30-min walk', icon: 'walk' },
      { day: 'Sun', what: 'Rest', icon: 'moon' },
    ],
    tips: ['Talk to a doctor before starting', 'Choose low-impact moves (no jumping)', 'Track meals for 2 weeks', 'Celebrate every 2 kg lost'],
  },
};

export function planFor(band: BmiBand): BmiPlan {
  return PLANS[band === 'obese1' || band === 'obese2' ? 'obese' : band];
}

/** One sample day of meals from the diet library matched to the band and diet type. */
export function sampleDay(band: BmiBand, diet: DietType): { slot: (typeof SLOTS)[number]; meal: Meal }[] {
  const condition = band === 'under' ? 'muscle' : band === 'healthy' ? 'none' : 'weightloss';
  const out: { slot: (typeof SLOTS)[number]; meal: Meal }[] = [];
  for (const slot of SLOTS) {
    const list = mealsFor(slot.id as MealSlot, condition, diet);
    if (!list.length) continue;
    const sorted = [...list].sort((a, b) => a.kcal - b.kcal);
    const meal = band === 'under' ? sorted[sorted.length - 1] : band === 'healthy' ? sorted[Math.floor(sorted.length / 2)] : sorted[0];
    out.push({ slot, meal });
  }
  return out;
}
