import { create } from 'zustand'

export const useAuthStore = create((set) => ({
  accessToken: null,
  user: null,
  hydrated: false,
  setSession: ({ accessToken, user }) => set({ accessToken, user, hydrated: true }),
  clearSession: () => set({ accessToken: null, user: null, hydrated: true }),
}))
