import { lazy, Suspense } from 'react'
import { resolveUiVariant } from './services/uiFlag'

// Each UI is its own chunk, so a visitor downloads only the one they use.
const ClassicApp = lazy(() => import('./app/router'))
const NextApp = lazy(() => import('./next/NextApp'))

const variant = resolveUiVariant()

export default function App() {
  const Selected = variant === 'next' ? NextApp : ClassicApp
  return (
    <Suspense fallback={<div aria-busy="true" className="min-h-screen" />}>
      <Selected />
    </Suspense>
  )
}
