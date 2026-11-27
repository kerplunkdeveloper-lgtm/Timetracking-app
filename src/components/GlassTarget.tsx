import { BlurTargetView } from 'expo-blur';
import { type ComponentRef, createContext, type ReactNode, type RefObject, useContext, useEffect, useRef, useState } from 'react';
import type { View } from 'react-native';

type Target = RefObject<ComponentRef<typeof View> | null>;

const GlassContext = createContext<{ target: Target | null; setTarget: (t: Target) => void }>({
  target: null,
  setTarget: () => {},
});

/** Holds the content view the glass tab bar should blur (Android needs an explicit target). */
export function GlassProvider({ children }: { children: ReactNode }) {
  const [target, setTarget] = useState<Target | null>(null);
  return <GlassContext.Provider value={{ target, setTarget }}>{children}</GlassContext.Provider>;
}

export const useGlassTarget = () => useContext(GlassContext).target;

interface FocusNav {
  isFocused: () => boolean;
  addListener: (event: 'focus', cb: () => void) => () => void;
}

/**
 * Wraps one tab scene in a BlurTargetView and registers it as the blur source
 * whenever that tab is focused, so the bar always frosts what is behind it.
 */
export function GlassScene({ children, navigation }: { children: ReactNode; navigation: FocusNav }) {
  const ref = useRef<ComponentRef<typeof View>>(null);
  const { setTarget } = useContext(GlassContext);

  useEffect(() => {
    const apply = () => {
      if (navigation.isFocused()) setTarget(ref);
    };
    apply();
    return navigation.addListener('focus', apply);
  }, [navigation, setTarget]);

  return (
    <BlurTargetView ref={ref} style={{ flex: 1 }} collapsable={false}>
      {children}
    </BlurTargetView>
  );
}
