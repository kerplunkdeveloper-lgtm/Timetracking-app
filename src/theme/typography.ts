import { Exo2_800ExtraBold_Italic } from '@expo-google-fonts/exo-2';
import {
  Oswald_300Light,
  Oswald_400Regular,
  Oswald_500Medium,
  Oswald_600SemiBold,
  Oswald_700Bold,
} from '@expo-google-fonts/oswald';

export const FONT_ASSETS = {
  Oswald_300Light,
  Oswald_400Regular,
  Oswald_500Medium,
  Oswald_600SemiBold,
  Oswald_700Bold,
  Exo2_800ExtraBold_Italic,
};

export const fonts = {
  light: 'Oswald_300Light',
  regular: 'Oswald_400Regular',
  medium: 'Oswald_500Medium',
  semibold: 'Oswald_600SemiBold',
  bold: 'Oswald_700Bold',
  heavy: 'Oswald_700Bold',
  /** Big condensed numerals / titles on the workout screen. */
  poster: 'Oswald_700Bold',
  /** Timera wordmark (intro animation). */
  brand: 'Exo2_800ExtraBold_Italic',
} as const;

// Oswald is a tall condensed face: generous line heights avoid clipped ascenders
// on Android, and a touch of positive tracking keeps small text readable.
export const type = {
  display: { fontFamily: fonts.bold, fontSize: 34, letterSpacing: 0.2, lineHeight: 44 },
  title: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: 0.2, lineHeight: 32 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: 0.2, lineHeight: 26 },
  body: { fontFamily: fonts.regular, fontSize: 15, letterSpacing: 0.2, lineHeight: 22 },
  bodyStrong: { fontFamily: fonts.medium, fontSize: 15, letterSpacing: 0.2, lineHeight: 22 },
  caption: { fontFamily: fonts.regular, fontSize: 13, letterSpacing: 0.2, lineHeight: 18 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.6, lineHeight: 15, textTransform: 'uppercase' as const },
} as const;

export type TypeVariant = keyof typeof type;
