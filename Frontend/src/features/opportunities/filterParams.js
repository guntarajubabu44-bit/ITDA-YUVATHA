export function updateFilterParams(current, key, value) {
  const next = new URLSearchParams(current)
  if (value) next.set(key, value)
  else next.delete(key)
  next.delete('page')
  return next
}

export function clearFilterParams() {
  return new URLSearchParams()
}
