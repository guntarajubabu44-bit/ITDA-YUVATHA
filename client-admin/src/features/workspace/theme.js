import { create } from 'zustand'

const storageKey = 'yuvatha-admin-theme'

function storedTheme() {
  try {
    const value = window.localStorage.getItem(storageKey)
    if (value === 'dark' || value === 'light') return value
  } catch {
    // Storage can be unavailable (private mode, blocked cookies): fall back to the system setting.
  }
  return window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light'
}

export function applyTheme(theme) {
  const root = document.documentElement
  root.classList.toggle('dark', theme === 'dark')
  root.dataset.theme = theme
  root.style.colorScheme = theme
}

export const useThemeStore = create((set, get) => ({
  theme: typeof window === 'undefined' ? 'light' : storedTheme(),
  setTheme: (theme) => {
    try {
      window.localStorage.setItem(storageKey, theme)
    } catch {
      // The choice still applies for this visit.
    }
    applyTheme(theme)
    set({ theme })
  },
  toggleTheme: () => get().setTheme(get().theme === 'dark' ? 'light' : 'dark'),
}))
