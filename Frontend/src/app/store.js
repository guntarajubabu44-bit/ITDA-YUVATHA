import { create } from 'zustand'

export const useAuthStore = create((set) => ({
  accessToken: null,
  refreshToken: null,
  user: null,
<<<<<<< Updated upstream
  hydrated: false,
  setSession: ({ accessToken, user }) => set({ accessToken, user, hydrated: true }),
  clearSession: () => set({ accessToken: null, user: null, hydrated: true }),
=======
  setSession: ({ accessToken, refreshToken = null, user }) => set({ accessToken, refreshToken, user }),
  clearSession: () => set({ accessToken: null, refreshToken: null, user: null }),
>>>>>>> Stashed changes
}))
