// Chooses between the classic student UI and the redesigned one ("next").
// Order of precedence:
//   1. ?ui=next or ?ui=classic in the URL (also remembered on this device)
//   2. the choice remembered on this device
//   3. VITE_STUDENT_UI=next at build time (default: classic)
export const UI_STORAGE_KEY = 'yuvatha-student-ui'
export const UI_VARIANTS = ['classic', 'next']

function validVariant(value) {
  return UI_VARIANTS.includes(value) ? value : null
}

export function resolveUiVariant({
  search = typeof window === 'undefined' ? '' : window.location.search,
  storage = typeof window === 'undefined' ? null : safeStorage(),
  buildDefault = import.meta.env.VITE_STUDENT_UI,
} = {}) {
  const fromUrl = validVariant(new URLSearchParams(search).get('ui'))
  if (fromUrl) {
    try {
      storage?.setItem(UI_STORAGE_KEY, fromUrl)
    } catch {
      // Private browsing can refuse storage; the URL choice still applies to this visit.
    }
    return fromUrl
  }
  let remembered = null
  try {
    remembered = validVariant(storage?.getItem(UI_STORAGE_KEY))
  } catch {
    remembered = null
  }
  return remembered || validVariant(buildDefault) || 'classic'
}

function safeStorage() {
  try {
    return window.localStorage
  } catch {
    return null
  }
}

export function switchUiVariant(variant) {
  const url = new URL(window.location.href)
  url.searchParams.set('ui', variant)
  window.location.assign(url.toString())
}
