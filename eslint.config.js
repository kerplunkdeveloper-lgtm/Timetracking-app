// https://docs.expo.dev/guides/using-eslint/
const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  {
    ignores: ['dist/*', 'scripts/*'],
  },
  {
    rules: {
      // Reanimated shared values are mutable by design (`sv.value = withTiming(...)`),
      // which the React Compiler rules misread as mutating hook arguments.
      'react-hooks/immutability': 'off',
      // Refs are read during render intentionally for stable press-and-hold / initial scroll offsets.
      'react-hooks/refs': 'warn',
      // Date.now()/Math.random() are used deliberately for "today" anchors and confetti layouts.
      'react-hooks/purity': 'warn',
      // Sheets reset their draft state when re-opened; this is the intended sync point.
      'react-hooks/set-state-in-effect': 'warn',
      // expo-notifications re-exports its enums in a way eslint-plugin-import can't follow; tsc checks these.
      'import/namespace': 'off',
    },
  },
]);
