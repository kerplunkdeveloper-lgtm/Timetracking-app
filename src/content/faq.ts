export interface Faq {
  q: string;
  a: string;
  topic: 'Getting started' | 'Workouts' | 'Diet & nutrition' | 'Progress' | 'App & privacy' | 'Safety';
}

export const FAQ_TOPICS: { id: Faq['topic']; icon: string }[] = [
  { id: 'Getting started', icon: 'rocket' },
  { id: 'Workouts', icon: 'barbell' },
  { id: 'Diet & nutrition', icon: 'nutrition' },
  { id: 'Progress', icon: 'stats-chart' },
  { id: 'App & privacy', icon: 'shield-checkmark' },
  { id: 'Safety', icon: 'medkit' },
];

export const FAQS: Faq[] = [
  { topic: 'Getting started', q: 'How do I switch between Timers and Home Workout?', a: 'Go to Settings (or Me) and use the Timers | Home Workout switch under your profile. The menu bar changes to match, and the app remembers your choice next time you open it.' },
  { topic: 'Getting started', q: 'How is my plan created?', a: 'Your 4-week plan is built from the setup quiz — your gender, goal, focus areas, fitness level and how many days a week you want to train. Rest days are scheduled for you, and the workouts get gradually harder each week.' },
  { topic: 'Getting started', q: 'Can I change my goal or answers later?', a: 'Yes. Open Me → Home Workout → Retake setup quiz. Your new plan starts from Day 1; your history and achievements are kept.' },
  { topic: 'Workouts', q: 'Do I need any equipment?', a: 'No. Every exercise uses just your body weight. A mat helps for floor exercises, and a wall or chair is enough for a few moves like wall sits.' },
  { topic: 'Workouts', q: 'How long are the workouts?', a: 'Most take 7–25 minutes depending on the plan and level. The exact time, number of exercises and estimated calories are shown before you start.' },
  { topic: 'Workouts', q: 'Can I edit a workout?', a: 'Yes. Open any plan, tap Edit, then reorder exercises, change reps or seconds with − / +, replace an exercise with ⇄, remove it or add new ones. You can reset to the original anytime.' },
  { topic: 'Workouts', q: 'How do I create my own workout?', a: 'On Training, tap Create in “My workouts”. Name it, add exercises from the library and set reps or time for each. It is saved on your phone and can be edited or deleted later.' },
  { topic: 'Workouts', q: 'What happens if I miss a day in a 30-day challenge?', a: 'Nothing is lost — just continue from the next day. The challenge simply tracks the days you complete. Every 4th day is a rest day to help you recover.' },
  { topic: 'Workouts', q: 'How do I change the rest time between exercises?', a: 'Tap the settings icon on any workout screen, or go to Me → Home Workout → Rest between exercises. You can also add 20 seconds during a rest.' },
  { topic: 'Diet & nutrition', q: 'How does the diet plan work?', a: 'Pick your health condition and food preference (veg, egg or non-veg). Each day suggests meals for early morning, breakfast, lunch, snack and dinner. Tap a slot to assign a different meal from the suitable options, and tick meals as you eat them.' },
  { topic: 'Diet & nutrition', q: 'Is the diet plan safe for my health condition?', a: 'The suggestions follow general wellness guidelines (for example low-GI foods for diabetes or low salt for high BP). They are not medical advice. Always follow your doctor’s or a registered dietitian’s guidance, especially if you take medication.' },
  { topic: 'Diet & nutrition', q: 'How many calories should I eat?', a: 'The daily target is a general estimate based on your goal and gender. Your real needs depend on age, height, weight and activity, so treat it as a starting point and adjust with professional advice.' },
  { topic: 'Diet & nutrition', q: 'Why track water?', a: 'Staying hydrated supports energy, digestion and recovery. Tap the glasses on the Diet Plan screen as you drink. The target changes with your plan.' },
  { topic: 'Progress', q: 'How are calories calculated?', a: 'Calories are estimated from each exercise’s intensity (MET value), how long you did it and your body weight. Log your weight in Report for more accurate numbers.' },
  { topic: 'Progress', q: 'How do I unlock achievements?', a: 'Achievements unlock automatically as you train — first workout, streaks, challenge weeks, yoga sessions, diet days and more. See them all in History → Achievements.' },
  { topic: 'Progress', q: 'How do I track my weight and BMI?', a: 'Open Report, tap Log under Weight to add today’s weight, and set your height under BMI. Your trend chart and BMI update instantly.' },
  { topic: 'App & privacy', q: 'Is my data uploaded anywhere?', a: 'No. Your profile, workouts, diet log and history are stored only on your phone. There are no accounts, ads or tracking.' },
  { topic: 'App & privacy', q: 'Will I lose my progress when the app updates?', a: 'No. Updates keep all your data. Your data is only removed if you uninstall the app or clear its storage.' },
  { topic: 'App & privacy', q: 'Is Timera free?', a: 'Yes — every feature, including plans, challenges, diet and achievements, is free.' },
  { topic: 'Safety', q: 'What should I do if an exercise hurts?', a: 'Stop immediately. Mild muscle soreness a day later is normal, but sharp pain, dizziness, chest pain or shortness of breath are not — rest and consult a doctor.' },
  { topic: 'Safety', q: 'Can beginners do these workouts?', a: 'Yes. Choose Beginner in the quiz or on any plan. Beginner plans use easier variations (like knee push-ups), fewer reps and longer rests.' },
];
