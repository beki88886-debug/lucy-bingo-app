import { create } from 'zustand';
import type { UserProfile } from '@workspace/api-client-react';

interface GameState {
  user: UserProfile | null;
  telegramId: string | null;
  isRegistered: boolean;
  setUser: (user: UserProfile) => void;
  setTelegramId: (id: string) => void;
  setRegistered: (v: boolean) => void;
  isAutoMark: boolean;
  toggleAutoMark: () => void;
  soundEnabled: boolean;
  toggleSound: () => void;
}

export const useStore = create<GameState>((set) => ({
  user: null,
  telegramId: null,
  isRegistered: false,
  setUser: (user) => set({ user }),
  setTelegramId: (id) => set({ telegramId: id }),
  setRegistered: (v) => set({ isRegistered: v }),
  isAutoMark: true,
  toggleAutoMark: () => set((state) => ({ isAutoMark: !state.isAutoMark })),
  soundEnabled: true,
  toggleSound: () => set((state) => ({ soundEnabled: !state.soundEnabled })),
}));
