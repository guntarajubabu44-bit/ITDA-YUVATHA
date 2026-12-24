import { Outlet } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import Footer from './Footer'
import MobileBottomNav from './MobileBottomNav'
import Navbar from './Navbar'
import PwaInstallPrompt from './PwaInstallPrompt'
<<<<<<< Updated upstream
import YuvathaAssistant from './YuvathaAssistant'
=======
import PwaUpdatePrompt from './PwaUpdatePrompt'
import { OfflineBanner } from '../ui'
>>>>>>> Stashed changes

export default function MainLayout() {
  const { t } = useTranslation()
  return (
    <div className="flex min-h-screen flex-col bg-canvas">
      <a href="#main-content" className="sr-only z-50 rounded-xl bg-white px-4 py-3 font-semibold text-forest-800 focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:ring-2 focus:ring-forest-600">
        {t('accessibility.skipToContent')}
      </a>
      <Navbar />
      <OfflineBanner />
      <PwaInstallPrompt />
      <PwaUpdatePrompt />
      <main id="main-content" tabIndex="-1" className="flex-1 outline-none"><Outlet /></main>
      <Footer />
      <MobileBottomNav />
      <YuvathaAssistant />
    </div>
  )
}
