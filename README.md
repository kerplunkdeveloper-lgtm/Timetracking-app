# BXC Track

A premium interval & workout timer for iOS and Android, built with Expo (SDK 58) and React Native.

## Features

**Timers**
- Seven timer types: HIIT, Tabata, EMOM, AMRAP, Rounds (boxing), Stretch and fully custom circuits
- Custom circuits: named exercise/rest blocks, reorder, repeat for rounds and sets
- Get-ready countdown, warm-up, cool-down, set breaks, "skip last rest"
- Live timeline preview and total time while editing
- Favorites (long-press), duplicate & delete (swipe left) with undo

**Workout screen**
- Gradient progress ring that drains on the UI thread, odometer-style rolling digits
- Background tint follows the phase colour; heartbeat pulse in the last 3 seconds
- Gestures: swipe ← → to skip intervals, double-tap to pause/resume, long-press to lock controls
- AMRAP round counter, "up next" card, overall progress timeline, one-tap mute
- Accurate timestamp-based engine — survives pauses, skips, screen lock and app switching

**Sound, voice & notifications**
- Four synthesized sound packs (Studio, Arena, Digital, Zen) + volume control
- Voice coach: interval names, "halfway", "ten seconds", round announcements, adjustable pace
- Plays over music (ducks instead of stopping it)
- Background cues: every phase change is scheduled as a local notification with a custom sound when the app is backgrounded or locked
- Weekly workout reminders with custom days, time, label and chime

**History & stats**
- Auto-logged sessions with active/work/rest time, rounds, calories, rating and notes
- Week bar chart with goal line, month calendar heatmap, breakdown by workout type
- Current & best streaks, weekly minutes goal, share summary, JSON export

**Look & feel**
- Light, dark and automatic themes; seven accent colours
- Outfit typeface, frosted tab bar, collapsing headers, spring animations, haptics everywhere
- Onboarding, confetti on completion, custom app icon & splash

## Run it

```bash
npm install
npx expo start          # scan with a development build (see below)
```

Expo Go can run most of the app, but custom notification sounds, background audio and
the native config need a development build:

```bash
npx expo run:android    # needs Android Studio / SDK locally
npx expo run:ios        # needs Xcode (macOS)
```

## Build an installable APK (cloud, no Android Studio needed)

```bash
npx eas-cli@latest login
npx eas-cli@latest build -p android --profile preview      # APK for sideloading
npx eas-cli@latest build -p android --profile production   # AAB for Play Store
npx eas-cli@latest build -p ios --profile production       # iOS (Apple account required)
```

## Scripts

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint (expo config) |
| `npm run generate:assets` | Re-synthesize all sound effects and re-render the icons |

## Project layout

```
src/
  app/            Expo Router screens (tabs, editor, run, summary, reminders, onboarding)
  components/     UI kit: ProgressRing, RollingDigits, WheelPicker, BottomSheet, SwipeRow, TabBar…
  engine/         useWorkoutEngine — the timing/cue engine
  lib/            Phase sequencing, formatting, stats, presets
  services/       Audio + voice, haptics, notifications
  store/          Zustand stores persisted to AsyncStorage (timers, history, settings)
  theme/          Palette, typography, ThemeProvider
scripts/          Sound synthesizer and icon renderer (pure Node, no dependencies)
```

## Notes

- `.npmrc` sets `legacy-peer-deps=true` to work around an upstream react / react-dom patch-version
  peer conflict in the SDK 58 template.
- On Android 12+, background cue notifications use inexact scheduling and may arrive a few seconds late
  under aggressive battery optimisation. In-app cues are always exact.
