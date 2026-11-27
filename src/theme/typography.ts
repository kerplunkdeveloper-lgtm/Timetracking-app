import {
  Outfit_300Light,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
} from '@expo-google-fonts/outfit';

export const FONT_ASSETS = {
  Outfit_300Light,
  Outfit_400Regular,
  Outfit_500Medium,
  Outfit_600SemiBold,
  Outfit_700Bold,
  Outfit_800ExtraBold,
};

export const fonts = {
  light: 'Outfit_300Light',
  regular: 'Outfit_400Regular',
  medium: 'Outfit_500Medium',
  semibold: 'Outfit_600SemiBold',
  bold: 'Outfit_700Bold',
  heavy: 'Outfit_800ExtraBold',
} as const;

export const type = {
  display: { fontFamily: fonts.heavy, fontSize: 34, letterSpacing: -0.8, lineHeight: 40 },
  title: { fontFamily: fonts.bold, fontSize: 24, letterSpacing: -0.4, lineHeight: 30 },
  heading: { fontFamily: fonts.semibold, fontSize: 18, letterSpacing: -0.2, lineHeight: 24 },
  body: { fontFamily: fonts.regular, fontSize: 15, lineHeight: 21 },
  bodyStrong: { fontFamily: fonts.semibold, fontSize: 15, lineHeight: 21 },
  caption: { fontFamily: fonts.medium, fontSize: 13, lineHeight: 17 },
  overline: { fontFamily: fonts.semibold, fontSize: 11, letterSpacing: 1.4, lineHeight: 14, textTransform: 'uppercase' as const },
} as const;

export type TypeVariant = keyof typeof type;
