// The redesigned student UI. Selected by the feature flag in services/uiFlag.js; the classic UI
// in app/router.jsx is unchanged and stays available with ?ui=classic.
import { lazy } from 'react'
import { Navigate, Route, Routes, useParams } from 'react-router-dom'
import ErrorBoundary from '../app/ErrorBoundary'
import ProtectedRoute from '../app/ProtectedRoute'
import NextLayout from './components/NextLayout'
import { LinkButton } from './components/Bits'
import { useNextTranslation } from './i18n'
import Landing from './pages/Landing'

const Home = lazy(() => import('./pages/Home'))
const ProfileWizard = lazy(() => import('./pages/ProfileWizard'))
const Schemes = lazy(() => import('./pages/Schemes'))
const ApplyFlow = lazy(() => import('./pages/ApplyFlow'))
const Alerts = lazy(() => import('./pages/Alerts'))
const TrackerPage = lazy(() =>
  import('./pages/Tracker').then((module) => ({ default: module.TrackerPage })),
)
const ApplicationsPage = lazy(() =>
  import('./pages/Tracker').then((module) => ({ default: module.ApplicationsPage })),
)
// Sign-in, registration (OTP) and help reuse the existing pages and their endpoints.
const AuthPage = lazy(() => import('../pages/AuthPage'))
const HelpPage = lazy(() => import('../features/support/HelpPage'))

const studentRoles = ['student', 'youth']

function NotFound() {
  const { t } = useNextTranslation()
  return (
    <div className="container max-w-xl py-16 text-center">
      <h1 className="font-heading text-2xl font-extrabold">{t('common.notFoundTitle')}</h1>
      <p className="mt-2 text-text-secondary">{t('common.notFoundBody')}</p>
      <LinkButton className="mt-6" to="/">
        {t('common.goHome')}
      </LinkButton>
    </div>
  )
}

export default function NextApp() {
  return (
    <ErrorBoundary>
      <Routes>
        <Route element={<NextLayout />}>
          <Route index element={<Landing />} />
          <Route element={<ProtectedRoute roles={studentRoles} />}>
            <Route path="home" element={<Home />} />
            <Route path="profile" element={<ProfileWizard />} />
            <Route path="schemes" element={<Schemes />} />
            <Route path="schemes/:id/apply" element={<ApplyFlow />} />
            <Route path="applications" element={<ApplicationsPage />} />
            <Route path="applications/:id" element={<TrackerPage />} />
            <Route path="alerts" element={<Alerts />} />
          </Route>
          <Route path="login" element={<AuthPage />} />
          <Route path="student/login" element={<AuthPage />} />
          <Route path="register" element={<AuthPage />} />
          <Route path="help" element={<HelpPage />} />
          <Route path="contact" element={<HelpPage />} />
          {/* Links from the classic UI, notifications and emails keep working. */}
          <Route path="dashboard" element={<Navigate replace to="/home" />} />
          <Route path="student/dashboard" element={<Navigate replace to="/home" />} />
          <Route path="student/applications" element={<Navigate replace to="/applications" />} />
          <Route path="student/applications/:id" element={<RedirectApplication />} />
          <Route path="notifications" element={<Navigate replace to="/alerts" />} />
          <Route path="schemes/:id" element={<RedirectApply />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </ErrorBoundary>
  )
}

function RedirectApplication() {
  const { id } = useParams()
  return <Navigate replace to={`/applications/${encodeURIComponent(id)}`} />
}

function RedirectApply() {
  const { id } = useParams()
  return <Navigate replace to={`/schemes/${encodeURIComponent(id)}/apply`} />
}
