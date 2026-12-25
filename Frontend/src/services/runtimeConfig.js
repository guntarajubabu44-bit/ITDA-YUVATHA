export const USE_MOCK_API = import.meta.env.DEV && import.meta.env.VITE_USE_MOCK_API === 'true'
export const USE_HOME_V2 = import.meta.env.VITE_FF_HOME_V2 === 'true'
// Registration V2 stays off until product sign-off.
export const USE_ONBOARDING_V2 = import.meta.env.VITE_FF_ONBOARDING_V2 === 'true'
export const USE_MYPATH = import.meta.env.VITE_FF_MYPATH === 'true'

// Keep the short /api base for the MSW development contract. A real backend
// deployment uses its versioned prefix (/api/v1), documented in README.md.
export const API_BASE_URL = import.meta.env.VITE_API_URL || (USE_MOCK_API ? '/api' : '/api/v1')
