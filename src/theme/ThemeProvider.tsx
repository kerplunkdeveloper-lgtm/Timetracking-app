import { createContext, type ReactNode, useContext, useMemo } from 'react';
import { useColorScheme } from 'react-native';

import { useSettings } from '@/store/settings';
import type { AccentKey } from '@/types';

import { type Accent, ACCENTS, type Colors, DARK, LIGHT } from './palette';

export interface Theme {
  dark: boolean;
  c: Colors;
  accent: Accent;
  accentFor: (key: AccentKey) => Accent;
}

const ThemeContext = createContext<Theme | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const system = useColorScheme();
  const mode = useSettings((s) => s.themeMode);
  const dark = mode === 'system' ? system !== 'light' : mode === 'dark';

  const value = useMemo<Theme>(
    () => ({
      dark,
      c: dark ? DARK : LIGHT,
      // The app ships a single brand accent: Ember.
      accent: ACCENTS.ember,
      accentFor: (k) => ACCENTS[k] ?? ACCENTS.ember,
    }),
    [dark],
  );
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): Theme {
  const t = useContext(ThemeContext);
  if (!t) throw new Error('useTheme must be used inside ThemeProvider');
  return t;
}
