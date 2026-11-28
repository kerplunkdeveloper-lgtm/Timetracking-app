import AsyncStorage from '@react-native-async-storage/async-storage';
import { create } from 'zustand';
import { createJSONStorage, persist } from 'zustand/middleware';

import { getFileSystem } from '@/lib/optionalNative';

/**
 * Local-only profile. The name lives in AsyncStorage and the photo is copied
 * into the app's private documents folder, so nothing ever leaves the phone.
 */
interface ProfileState {
  name: string;
  avatarUri: string | null;
  joinedAt: number;
  /** User closed the "set up your profile" card on the home screen. */
  promptDismissed: boolean;
  setName: (name: string) => void;
  setAvatarFrom: (pickedUri: string) => Promise<void>;
  removeAvatar: () => void;
  dismissPrompt: () => void;
}

function deleteQuietly(uri: string | null) {
  const fsm = getFileSystem();
  if (!uri || !fsm) return;
  try {
    const f = new fsm.File(uri);
    if (f.exists) f.delete();
  } catch {
    // already gone
  }
}

export const useProfile = create<ProfileState>()(
  persist(
    (set, get) => ({
      name: '',
      avatarUri: null,
      joinedAt: Date.now(),
      promptDismissed: false,
      setName: (name) => set({ name: name.trim().slice(0, 24) }),
      setAvatarFrom: async (pickedUri) => {
        // A unique file name also refreshes any image cache.
        const fsm = getFileSystem();
        if (!fsm) {
          // No file system module: keep the picker's own uri.
          set({ avatarUri: pickedUri });
          return;
        }
        const dest = new fsm.File(fsm.Paths.document, `avatar-${Date.now()}.jpg`);
        await new fsm.File(pickedUri).copy(dest);
        const old = get().avatarUri;
        set({ avatarUri: dest.uri });
        deleteQuietly(old);
      },
      removeAvatar: () => {
        deleteQuietly(get().avatarUri);
        set({ avatarUri: null });
      },
      dismissPrompt: () => set({ promptDismissed: true }),
    }),
    { name: 'timera.profile.v1', storage: createJSONStorage(() => AsyncStorage) },
  ),
);

export function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return '';
  return (parts[0][0] + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
}
