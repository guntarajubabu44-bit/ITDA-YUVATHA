import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import MainLayout from '../components/layout/MainLayout'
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
const ItdaDirectoryPage = lazy(() => import('../features/itda/ItdaDirectoryPage'))
const ItdaDetailPage = lazy(() => import('../features/itda/ItdaDetailPage'))
const HelpPage = lazy(() => import('../features/support/HelpPage'))
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage'))
const NotificationPreferencesPage = lazy(() => import('../features/notifications/NotificationPreferencesPage'))
const DashboardPage = lazy(() => import('../features/youth/DashboardPage'))
const ProfilePage = lazy(() => import('../features/youth/ProfilePage'))
const ApplicationsPage = lazy(() => import('../features/youth/ApplicationsPage'))
const ApplicationDetailPage = lazy(() => import('../features/youth/ApplicationDetailPage'))
const ApplyPage = lazy(() => import('../features/youth/ApplyPage'))
const AdminLayout = lazy(() => import('../features/admin/AdminLayout'))
const AdminDashboardPage = lazy(() => import('../features/admin/AdminDashboardPage'))
const AdminYouthPage = lazy(() => import('../features/admin/AdminYouthPage'))
const AdminOpportunityFormPage = lazy(() => import('../features/admin/AdminOpportunityFormPage'))
const AdminManagePage = lazy(() => import('../features/admin/AdminManagePage'))
const AdminApplicationsPage = lazy(() => import('../features/admin/AdminApplicationsPage'))
const AdminReportsPage = lazy(() => import('../features/admin/AdminReportsPage'))
const AdminMastersPage = lazy(() => import('../features/admin/AdminMastersPage'))
const AdminUsersPage = lazy(() => import('../features/admin/AdminUsersPage'))
const AdminAuditPage = lazy(() => import('../features/admin/AdminAuditPage'))

function RouteFallback() {
  const { t } = useTranslation()
  return (
    <div role="status" aria-label={t('styleguide.skeleton')} className="container-page space-y-5 py-12">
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
            <Route path="register" element={<AuthPage />} />
            <Route path="help" element={<HelpPage />} />
            <Route path="contact" element={<HelpPage />} />
            <Route path="privacy" element={<SectionPage titleKey="layout.privacy" />} />
            <Route element={<ProtectedRoute roles={['youth', 'itda_admin', 'state_admin']} />}>
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="notification-preferences" element={<NotificationPreferencesPage />} />
            </Route>
            <Route element={<ProtectedRoute roles={['youth']} />}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="applications" element={<ApplicationsPage />} />
              <Route path="applications/:id" element={<ApplicationDetailPage />} />
              <Route path="apply/:id" element={<ApplyPage />} />
            </Route>
            <Route path="404" element={<NotFoundPage />} />
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Route>
          <Route element={<ProtectedRoute roles={['itda_admin', 'state_admin']} />}>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="youth" element={<AdminYouthPage />} />
              <Route path="create" element={<AdminOpportunityFormPage />} />
              <Route path="manage" element={<AdminManagePage />} />
              <Route path="applications" element={<AdminApplicationsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="audit" element={<AdminAuditPage />} />
              <Route element={<ProtectedRoute roles={['state_admin']} />}>
                <Route path="masters" element={<AdminMastersPage />} />
                <Route path="users" element={<AdminUsersPage />} />
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
