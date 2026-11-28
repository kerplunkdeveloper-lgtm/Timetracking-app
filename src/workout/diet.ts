// General-wellness meal ideas for the Diet Plan. This is not medical advice —
// the screen always shows a disclaimer to consult a doctor or dietitian.
import type { MealSlot } from '@/store/workout';

export type DietType = 'veg' | 'egg' | 'nonveg';
type Tag = 'lowGI' | 'lowSalt' | 'protein' | 'heart' | 'light' | 'soy' | 'crucifer';

export interface Meal {
  id: string;
  name: string;
  slot: MealSlot;
  kcal: number;
  type: DietType;
  tags: Tag[];
  note?: string;
}

export const SLOTS: { id: MealSlot; title: string; time: string; icon: string }[] = [
  { id: 'early', title: 'Early morning', time: '6:30 AM', icon: 'water' },
  { id: 'breakfast', title: 'Breakfast', time: '8:30 AM', icon: 'cafe' },
  { id: 'lunch', title: 'Lunch', time: '1:00 PM', icon: 'restaurant' },
  { id: 'snack', title: 'Evening snack', time: '5:00 PM', icon: 'nutrition' },
  { id: 'dinner', title: 'Dinner', time: '8:00 PM', icon: 'moon' },
];

const M = (m: Meal) => m;

export const MEALS: Meal[] = [
  // early morning
  M({ id: 'lemon_water', name: 'Warm lemon water', slot: 'early', kcal: 10, type: 'veg', tags: ['lowGI', 'lowSalt', 'light', 'heart'] }),
  M({ id: 'methi_water', name: 'Soaked methi (fenugreek) water', slot: 'early', kcal: 10, type: 'veg', tags: ['lowGI', 'lowSalt', 'light'] }),
  M({ id: 'jeera_water', name: 'Jeera water', slot: 'early', kcal: 8, type: 'veg', tags: ['lowGI', 'lowSalt', 'light'] }),
  M({ id: 'almonds', name: '5 soaked almonds + 2 walnuts', slot: 'early', kcal: 90, type: 'veg', tags: ['lowGI', 'lowSalt', 'heart', 'protein'] }),
  M({ id: 'green_tea', name: 'Green tea (no sugar)', slot: 'early', kcal: 5, type: 'veg', tags: ['lowGI', 'lowSalt', 'light', 'heart'] }),

  // breakfast
  M({ id: 'oats_upma', name: 'Vegetable oats upma', slot: 'breakfast', kcal: 280, type: 'veg', tags: ['lowGI', 'heart', 'light'] }),
  M({ id: 'moong_chilla', name: 'Moong dal chilla + mint chutney', slot: 'breakfast', kcal: 260, type: 'veg', tags: ['lowGI', 'protein', 'heart'] }),
  M({ id: 'ragi_dosa', name: 'Ragi dosa + sambar', slot: 'breakfast', kcal: 300, type: 'veg', tags: ['lowGI', 'heart'] }),
  M({ id: 'idli_sambar', name: '2 idli + sambar', slot: 'breakfast', kcal: 280, type: 'veg', tags: ['light', 'lowSalt'] }),
  M({ id: 'besan_chilla', name: 'Besan chilla with veggies', slot: 'breakfast', kcal: 270, type: 'veg', tags: ['lowGI', 'protein'] }),
  M({ id: 'daliya', name: 'Vegetable daliya', slot: 'breakfast', kcal: 260, type: 'veg', tags: ['lowGI', 'heart', 'lowSalt'] }),
  M({ id: 'millet_pongal', name: 'Foxtail millet pongal', slot: 'breakfast', kcal: 290, type: 'veg', tags: ['lowGI', 'heart'] }),
  M({ id: 'paneer_bhurji', name: 'Paneer bhurji + 1 multigrain roti', slot: 'breakfast', kcal: 340, type: 'veg', tags: ['protein', 'lowGI'] }),
  M({ id: 'curd_fruit', name: 'Curd bowl with papaya & seeds', slot: 'breakfast', kcal: 240, type: 'veg', tags: ['light', 'lowSalt', 'protein'] }),
  M({ id: 'egg_omelette', name: '3-egg-white veggie omelette + toast', slot: 'breakfast', kcal: 260, type: 'egg', tags: ['protein', 'lowGI', 'heart'] }),
  M({ id: 'boiled_eggs', name: '2 boiled eggs + fruit', slot: 'breakfast', kcal: 230, type: 'egg', tags: ['protein', 'lowGI', 'light'] }),

  // lunch
  M({ id: 'dal_rice', name: 'Brown rice + dal + sabzi + salad', slot: 'lunch', kcal: 480, type: 'veg', tags: ['heart', 'lowSalt'] }),
  M({ id: 'rajma_roti', name: '2 multigrain roti + rajma + salad', slot: 'lunch', kcal: 500, type: 'veg', tags: ['lowGI', 'protein'] }),
  M({ id: 'quinoa_pulao', name: 'Quinoa veg pulao + raita', slot: 'lunch', kcal: 450, type: 'veg', tags: ['lowGI', 'protein', 'heart'] }),
  M({ id: 'millet_chana', name: 'Ragi roti + chana curry', slot: 'lunch', kcal: 470, type: 'veg', tags: ['lowGI', 'protein'] }),
  M({ id: 'south_meal', name: 'Red rice + sambar + poriyal + buttermilk', slot: 'lunch', kcal: 490, type: 'veg', tags: ['heart', 'lowSalt'] }),
  M({ id: 'kootu_rice', name: 'Kootu + red rice + salad', slot: 'lunch', kcal: 430, type: 'veg', tags: ['heart', 'lowGI', 'lowSalt', 'light'] }),
  M({ id: 'paneer_tikka', name: 'Paneer tikka + salad + 1 roti', slot: 'lunch', kcal: 470, type: 'veg', tags: ['protein', 'lowGI'] }),
  M({ id: 'egg_curry', name: 'Egg curry + 2 roti + salad', slot: 'lunch', kcal: 500, type: 'egg', tags: ['protein'] }),
  M({ id: 'chicken_rice', name: 'Grilled chicken + brown rice + veggies', slot: 'lunch', kcal: 520, type: 'nonveg', tags: ['protein', 'heart', 'lowSalt'] }),
  M({ id: 'fish_curry', name: 'Fish curry + red rice + salad', slot: 'lunch', kcal: 500, type: 'nonveg', tags: ['protein', 'heart'] }),

  // snack
  M({ id: 'sprouts', name: 'Sprouts chaat', slot: 'snack', kcal: 150, type: 'veg', tags: ['lowGI', 'protein', 'lowSalt', 'light'] }),
  M({ id: 'roasted_chana', name: 'Roasted chana (handful)', slot: 'snack', kcal: 140, type: 'veg', tags: ['lowGI', 'protein', 'light'] }),
  M({ id: 'makhana', name: 'Roasted makhana', slot: 'snack', kcal: 120, type: 'veg', tags: ['lowGI', 'lowSalt', 'light', 'heart'] }),
  M({ id: 'buttermilk', name: 'Spiced buttermilk', slot: 'snack', kcal: 60, type: 'veg', tags: ['light', 'lowGI'] }),
  M({ id: 'fruit', name: 'Guava / apple / orange', slot: 'snack', kcal: 80, type: 'veg', tags: ['lowGI', 'lowSalt', 'light', 'heart'] }),
  M({ id: 'cucumber_hummus', name: 'Cucumber + hummus', slot: 'snack', kcal: 130, type: 'veg', tags: ['lowGI', 'heart', 'light'] }),
  M({ id: 'peanut_smoothie', name: 'Banana peanut-butter smoothie', slot: 'snack', kcal: 320, type: 'veg', tags: ['protein'] }),
  M({ id: 'snack_egg', name: '2 boiled eggs with pepper', slot: 'snack', kcal: 140, type: 'egg', tags: ['protein', 'lowGI', 'light'] }),

  // dinner
  M({ id: 'khichdi', name: 'Moong dal khichdi + curd', slot: 'dinner', kcal: 380, type: 'veg', tags: ['light', 'lowSalt', 'heart'] }),
  M({ id: 'soup_paneer', name: 'Vegetable soup + grilled paneer', slot: 'dinner', kcal: 350, type: 'veg', tags: ['lowGI', 'protein', 'light'] }),
  M({ id: 'roti_lauki', name: '2 roti + lauki sabzi + dal', slot: 'dinner', kcal: 400, type: 'veg', tags: ['lowGI', 'heart', 'lowSalt'] }),
  M({ id: 'tofu_stirfry', name: 'Tofu & vegetable stir-fry', slot: 'dinner', kcal: 340, type: 'veg', tags: ['protein', 'lowGI', 'heart', 'soy'] }),
  M({ id: 'millet_upma', name: 'Millet vegetable upma', slot: 'dinner', kcal: 330, type: 'veg', tags: ['lowGI', 'light'] }),
  M({ id: 'egg_bhurji', name: 'Egg bhurji + 1 roti + salad', slot: 'dinner', kcal: 360, type: 'egg', tags: ['protein', 'lowGI'] }),
  M({ id: 'grilled_fish', name: 'Grilled fish + sautéed veggies', slot: 'dinner', kcal: 380, type: 'nonveg', tags: ['protein', 'heart', 'lowGI', 'lowSalt'] }),
  M({ id: 'chicken_soup', name: 'Chicken clear soup + salad', slot: 'dinner', kcal: 300, type: 'nonveg', tags: ['protein', 'light', 'lowGI'] }),
];

export interface Condition {
  id: string;
  title: string;
  icon: string;
  color: string;
  summary: string;
  require?: Tag[];
  prefer?: Tag[];
  avoidTags?: Tag[];
  calories: { male: number; female: number };
  dos: string[];
  avoid: string[];
  water: number;
}

export const CONDITIONS: Condition[] = [
  { id: 'none', title: 'General health', icon: 'heart', color: '#2BD9A0', summary: 'Balanced plate: half veggies, a quarter protein, a quarter whole grains.', calories: { male: 2200, female: 1800 }, water: 8,
    dos: ['Eat a protein source at every meal', 'Fill half your plate with vegetables', 'Choose whole grains over refined', 'Eat dinner 2–3 hours before bed'], avoid: ['Sugary drinks', 'Deep-fried snacks every day', 'Skipping breakfast', 'Late-night heavy meals'] },
  { id: 'weightloss', title: 'Weight loss', icon: 'trending-down', color: '#FF7A3D', summary: 'A gentle calorie deficit with high protein and fibre to stay full.', prefer: ['light', 'protein', 'lowGI'], calories: { male: 1800, female: 1450 }, water: 10,
    dos: ['Protein + fibre at every meal', 'Use a smaller plate', 'Walk 10 minutes after meals', 'Sleep 7–8 hours'], avoid: ['Sugary tea/coffee and juices', 'Fried snacks and sweets', 'Large rice portions at night', 'Mindless snacking'] },
  { id: 'muscle', title: 'Muscle gain', icon: 'barbell', color: '#8B7BFF', summary: 'Slight calorie surplus with ~1.6 g protein per kg body weight.', prefer: ['protein'], calories: { male: 2700, female: 2100 }, water: 10,
    dos: ['Protein within an hour after workouts', 'Add curd, paneer, eggs, dal or chicken daily', 'Eat every 3–4 hours', 'Include healthy fats (nuts, seeds)'], avoid: ['Skipping meals', 'Training on an empty stomach', 'Too much junk food', 'Low sleep'] },
  { id: 'diabetes', title: 'Diabetes', icon: 'water', color: '#4FA3FF', summary: 'Low-glycaemic, high-fibre meals at regular times to keep sugar steady.', require: ['lowGI'], calories: { male: 2000, female: 1600 }, water: 9,
    dos: ['Eat at fixed times — don’t skip meals', 'Prefer millets, dal, sprouts and vegetables', 'Pair carbs with protein', 'Check sugar as your doctor advises'], avoid: ['White rice / maida in large portions', 'Sweets, juices and sugary drinks', 'Ripe banana, mango, chikoo in excess', 'Long gaps between meals'] },
  { id: 'bp', title: 'High blood pressure', icon: 'pulse', color: '#FF5A6E', summary: 'Low-salt, potassium-rich meals (DASH-style) with plenty of vegetables.', require: ['lowSalt'], calories: { male: 2100, female: 1700 }, water: 8,
    dos: ['Limit salt to under 1 teaspoon a day', 'Eat fruits and leafy vegetables daily', 'Use herbs, lemon and spices for flavour', 'Stay active most days'], avoid: ['Pickles, papad and chips', 'Packaged and processed foods', 'Extra salt on salads and curd', 'Too much tea/coffee'] },
  { id: 'pcos', title: 'PCOS / PCOD', icon: 'flower', color: '#F0508C', summary: 'Low-GI, protein-rich, anti-inflammatory meals to support hormone balance.', require: ['lowGI'], prefer: ['protein'], calories: { male: 2000, female: 1600 }, water: 9,
    dos: ['Protein with every meal', 'Choose millets and whole grains', 'Add seeds (flax, pumpkin) and greens', 'Strength training + daily walks'], avoid: ['Sugar and refined flour', 'Sugary drinks', 'Packaged snacks', 'Irregular meal timings'] },
  { id: 'thyroid', title: 'Thyroid', icon: 'medical', color: '#F5B83D', summary: 'Balanced meals with iodised salt and enough protein; keep medicine timing consistent.', prefer: ['protein'], avoidTags: ['soy', 'crucifer'], calories: { male: 2000, female: 1600 }, water: 8,
    dos: ['Take thyroid medicine on an empty stomach as prescribed', 'Use iodised salt', 'Include eggs, dairy, dal and seeds', 'Eat cooked rather than raw cabbage/cauliflower'], avoid: ['Soy within 4 hours of medicine', 'Excess raw cruciferous vegetables', 'Highly processed food', 'Skipping meals'] },
  { id: 'heart', title: 'Heart health / cholesterol', icon: 'heart-circle', color: '#FF4D8D', summary: 'Low saturated fat, high fibre, with oats, nuts, fish and plenty of vegetables.', require: ['heart'], calories: { male: 2100, female: 1700 }, water: 8,
    dos: ['Oats, dal, nuts and seeds daily', 'Cook with less oil', 'Fish or plant protein instead of red meat', 'Plenty of vegetables and fruit'], avoid: ['Ghee/butter in large amounts', 'Deep-fried and bakery items', 'Red and processed meat', 'Smoking and excess alcohol'] },
];

export const conditionById = (id: string) => CONDITIONS.find((c) => c.id === id) ?? CONDITIONS[0];
export const mealById = (id: string) => MEALS.find((m) => m.id === id);

const allowedType = (diet: DietType, m: Meal) => (diet === 'nonveg' ? true : diet === 'egg' ? m.type !== 'nonveg' : m.type === 'veg');

/** Meals suitable for a slot under a condition and diet type, best matches first. */
export function mealsFor(slot: MealSlot, condition: string, diet: DietType): Meal[] {
  const c = conditionById(condition);
  const list = MEALS.filter((m) => m.slot === slot && allowedType(diet, m))
    .filter((m) => !(c.avoidTags ?? []).some((t) => m.tags.includes(t)))
    .filter((m) => (c.require ?? []).every((t) => m.tags.includes(t)));
  const fallback = list.length ? list : MEALS.filter((m) => m.slot === slot && allowedType(diet, m));
  const score = (m: Meal) => (c.prefer ?? []).filter((t) => m.tags.includes(t)).length;
  return [...fallback].sort((a, b) => score(b) - score(a));
}

/** Default meal for a date & slot — rotates through suitable meals so every day differs. */
export function suggestedMeal(slot: MealSlot, condition: string, diet: DietType, dayIndex: number): Meal | undefined {
  const list = mealsFor(slot, condition, diet);
  return list.length ? list[((dayIndex % list.length) + list.length) % list.length] : undefined;
}

export const dateKey = (ts: number) => {
  const d = new Date(ts);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const TAG_LABEL: Record<Tag, string> = {
  lowGI: 'Low GI', lowSalt: 'Low salt', protein: 'High protein', heart: 'Heart-friendly', light: 'Light', soy: 'Soy', crucifer: 'Cruciferous',
};
