import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import type { Session } from '@/types';

interface HistoryState {
  sessions: Session[];
  add: (s: Session) => void;
  update: (id: string, patch: Partial<Session>) => void;
  remove: (id: string) => Session | undefined;
  restore: (s: Session) => void;
  clear: () => void;
}

const byNewest = (a: Session, b: Session) => b.startedAt - a.startedAt;

export const useHistory = create<HistoryState>()(
  persist(
    (set, get) => ({
      sessions: [],
      add: (s) => set((st) => ({ sessions: [s, ...st.sessions].sort(byNewest) })),
      update: (id, patch) => set((st) => ({ sessions: st.sessions.map((s) => (s.id === id ? { ...s, ...patch } : s)) })),
      remove: (id) => {
        const s = get().sessions.find((x) => x.id === id);
        set((st) => ({ sessions: st.sessions.filter((x) => x.id !== id) }));
        return s;
      },
      restore: (s) => set((st) => ({ sessions: [...st.sessions.filter((x) => x.id !== s.id), s].sort(byNewest) })),
      clear: () => set({ sessions: [] }),
    }),
    { name: 'bxc.history.v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);
