import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Footer from './Footer'
import MobileBottomNav from './MobileBottomNav'
import Navbar from './Navbar'
import PwaInstallPrompt from './PwaInstallPrompt'
import YuvathaAssistant from './YuvathaAssistant'

// Each route is its own canonical page. index.html used to say canonical "/" for every route,
// which tells search engines that /schemes, /itdas and the rest are copies of the home page.
function useCanonicalUrl() {
  const { pathname } = useLocation()
  useEffect(() => {
    const url = `${window.location.origin}${pathname}`
    let canonical = document.head.querySelector('link[rel="canonical"]')
    if (!canonical) {
      canonical = document.createElement('link')
      canonical.rel = 'canonical'
      document.head.append(canonical)
    }
    canonical.href = url
    document.head.querySelector('meta[property="og:url"]')?.setAttribute('content', url)
  }, [pathname])
}

export default function MainLayout() {
  const { t } = useTranslation()
  useCanonicalUrl()
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a
        href="#main-content"
        className="sr-only z-50 rounded-xl bg-white px-4 py-3 font-semibold text-forest-800 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:ring-2 focus:ring-forest-600"
      >
        {t('accessibility.skipToContent')}
      </a>
      <Navbar />
      <PwaInstallPrompt />
      <main id="main-content" tabIndex="-1" className="flex-1 outline-none">
        <Outlet />
      </main>
      <Footer />
      <MobileBottomNav />
      <YuvathaAssistant />
    </div>
  )
}
