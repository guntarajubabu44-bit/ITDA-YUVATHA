import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import MainLayout from '../components/layout/MainLayout'
import StudentPortalLayout from '../components/layout/StudentPortalLayout'
import { Skeleton } from '../components/ui'
import ErrorBoundary from './ErrorBoundary'
import ProtectedRoute from './ProtectedRoute'

const HomePage = lazy(() => import('../pages/HomePage'))
const StyleguidePage = lazy(() => import('../pages/StyleguidePage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))
const AuthPage = lazy(() => import('../pages/AuthPage'))
const SectionPage = lazy(() => import('../pages/SectionPage'))
const OpportunityListPage = lazy(() => import('../features/opportunities/OpportunityListPage'))
const OpportunityDetailPage = lazy(() => import('../features/opportunities/OpportunityDetailPage'))
const SchemeListPage = lazy(() => import('../features/schemes/SchemeListPage'))
const SchemeDetailPage = lazy(() => import('../features/schemes/SchemeDetailPage'))
const SchemeApplyPage = lazy(() => import('../next/pages/ApplyFlow'))
const StudentApplicationsPage = lazy(() => import('../features/schemes/StudentApplicationsPage'))
const StudentApplicationDetailPage = lazy(
  () => import('../features/schemes/StudentApplicationDetailPage'),
)
const StudentProfilePage = lazy(() => import('../features/youth/StudentProfilePage'))
const SettingsPage = lazy(() => import('../features/youth/SettingsPage'))
const CertificatesPage = lazy(() => import('../features/youth/CertificatesPage'))
const ItdaDirectoryPage = lazy(() => import('../features/itda/ItdaDirectoryPage'))
const ItdaDetailPage = lazy(() => import('../features/itda/ItdaDetailPage'))
const HelpPage = lazy(() => import('../features/support/HelpPage'))
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage'))
const DashboardPage = lazy(() => import('../features/youth/DashboardPage'))
const ApplicationsPage = lazy(() => import('../features/youth/ApplicationsPage'))
const ApplicationDetailPage = lazy(() => import('../features/youth/ApplicationDetailPage'))
const SavedSchemesPage = lazy(() => import('../features/youth/SavedSchemesPage'))
const ApplyPage = lazy(() => import('../features/youth/ApplyPage'))
function RouteFallback() {
  const { t } = useTranslation()
  return (
    <div
      role="status"
      aria-label={t('styleguide.skeleton')}
      className="container-page space-y-5 py-12"
    >
      <Skeleton className="h-10 w-2/3 max-w-lg" />
      <Skeleton className="h-5 w-full max-w-2xl" />
      <Skeleton className="h-56 w-full rounded-3xl" />
    </div>
  )
}

export default function AppRouter() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<HomePage />} />
            <Route path="opportunities" element={<OpportunityListPage />} />
            <Route path="opportunities/:id" element={<OpportunityDetailPage />} />
            <Route path="schemes" element={<SchemeListPage />} />
            <Route path="schemes/:id" element={<SchemeDetailPage />} />
            <Route path="trainings" element={<OpportunityListPage type="training" />} />
            <Route path="trainings/:id" element={<OpportunityDetailPage />} />
            <Route path="jobs" element={<OpportunityListPage type="job" />} />
            <Route path="exams" element={<OpportunityListPage type="exam" />} />
            <Route path="skills" element={<OpportunityListPage type="skill" />} />
            <Route path="apprenticeships" element={<OpportunityListPage type="apprenticeship" />} />
            <Route path="job-fairs" element={<OpportunityListPage type="job_fair" />} />
            <Route path="itdas" element={<ItdaDirectoryPage />} />
            <Route path="itdas/:slug" element={<ItdaDetailPage />} />
            <Route path="styleguide" element={<StyleguidePage />} />
            <Route path="login" element={<AuthPage />} />
            <Route path="student/login" element={<AuthPage />} />
            <Route path="register" element={<AuthPage />} />
            <Route path="help" element={<HelpPage />} />
            <Route path="contact" element={<HelpPage />} />
            <Route path="privacy" element={<SectionPage titleKey="layout.privacy" />} />
            <Route path="404" element={<NotFoundPage />} />
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Route>
          <Route element={<ProtectedRoute roles={['student', 'youth']} />}>
            <Route path="schemes/:id/apply" element={<SchemeApplyPage />} />
          </Route>
          <Route element={<ProtectedRoute roles={['student', 'youth']} />}>
            <Route element={<StudentPortalLayout />}>
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="student/dashboard" element={<DashboardPage />} />
              <Route path="profile" element={<StudentProfilePage />} />
              <Route path="settings" element={<SettingsPage />} />
              <Route path="saved-schemes" element={<SavedSchemesPage />} />
              <Route path="certificates" element={<CertificatesPage />} />
              <Route path="applications" element={<ApplicationsPage />} />
              <Route path="applications/:id" element={<ApplicationDetailPage />} />
              <Route path="student/applications" element={<StudentApplicationsPage />} />
              <Route path="student/applications/:id" element={<StudentApplicationDetailPage />} />
              <Route path="apply/:id" element={<ApplyPage />} />
              <Route path="student/jobs" element={<OpportunityListPage type="job" />} />
              <Route path="student/help" element={<HelpPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
