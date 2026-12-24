import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import MainLayout from '../components/layout/MainLayout'
import { Skeleton } from '../components/ui'
import ErrorBoundary from './ErrorBoundary'
import ProtectedRoute from './ProtectedRoute'
import { useAuthStore } from './store'

const HomePage = lazy(() => import('../pages/HomePage'))
const StyleguidePage = lazy(() => import('../pages/StyleguidePage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))
const AuthPage = lazy(() => import('../pages/AuthPage'))
const SectionPage = lazy(() => import('../pages/SectionPage'))
const SafetyTipsPage = lazy(() => import('../pages/SafetyTipsPage'))
const OpportunityListPage = lazy(() => import('../features/opportunities/OpportunityListPage'))
const OpportunityDetailPage = lazy(() => import('../features/opportunities/OpportunityDetailPage'))
const ItdaDirectoryPage = lazy(() => import('../features/itda/ItdaDirectoryPage'))
const ItdaDetailPage = lazy(() => import('../features/itda/ItdaDetailPage'))
const HelpPage = lazy(() => import('../features/support/HelpPage'))
const NotificationsPage = lazy(() => import('../features/notifications/NotificationsPage'))
const NotificationPreferencesPage = lazy(() => import('../features/notifications/NotificationPreferencesPage'))
const DashboardPage = lazy(() => import('../features/youth/DashboardPage'))
const ProfilePage = lazy(() => import('../features/youth/ProfilePage'))
const StudentSettingsPage = lazy(() => import('../features/youth/StudentSettingsPage'))
const ApplicationsPage = lazy(() => import('../features/youth/ApplicationsPage'))
const ApplicationDetailPage = lazy(() => import('../features/youth/ApplicationDetailPage'))
const ApplyPage = lazy(() => import('../features/youth/ApplyPage'))
const SavedOpportunitiesPage = lazy(() => import('../features/youth/SavedOpportunitiesPage'))
const DigitalCvPage = lazy(() => import('../features/youth/DigitalCvPage'))
const AdminLayout = lazy(() => import('../features/admin/AdminLayout'))
const AdminDashboardPage = lazy(() => import('../features/admin/AdminDashboardPage'))
const AdminYouthPage = lazy(() => import('../features/admin/AdminYouthPage'))
const AdminOpportunityFormPage = lazy(() => import('../features/admin/AdminOpportunityFormPage'))
const AdminManagePage = lazy(() => import('../features/admin/AdminManagePage'))
const AdminApplicationsPage = lazy(() => import('../features/admin/AdminApplicationsPage'))
const StateAdminApplicationsPage = lazy(() => import('../features/admin/StateAdminApplicationsPage'))
const StateAdminApplicationPage = lazy(() => import('../features/admin/StateAdminApplicationPage'))
const AdminReportsPage = lazy(() => import('../features/admin/AdminReportsPage'))
<<<<<<< Updated upstream
const AdminSchemesPage = lazy(() => import('../features/admin/AdminSchemesPage'))
const AdminSettingsPage = lazy(() => import('../features/admin/AdminSettingsPage'))
const AdminProfilePage = lazy(() => import('../features/admin/AdminProfilePage'))
const AdminMastersPage = lazy(() => import('../features/admin/AdminMastersPage'))
=======
const AdminItdaMasterPage = lazy(() => import('../features/admin/AdminItdaMasterPage'))
>>>>>>> Stashed changes
const AdminUsersPage = lazy(() => import('../features/admin/AdminUsersPage'))
const AdminRegistrationPage = lazy(() => import('../features/admin/AdminRegistrationPage'))
const AdminAuditPage = lazy(() => import('../features/admin/AdminAuditPage'))
const StateItdaAdminsPage = lazy(() => import('../features/admin/StateItdaAdminsPage'))
const SuperAdminSetupPage = lazy(() => import('../features/admin/SuperAdminSetupPage'))
const SuperAdminAccountsPage = lazy(() => import('../features/admin/SuperAdminAccountsPage'))

function RoleApplicationsPage() {
  const user = useAuthStore((state) => state.user)
  return user?.role === 'state_admin' ? <StateAdminApplicationsPage /> : <AdminApplicationsPage />
}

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
  const location = useLocation()
  return (
    <ErrorBoundary resetKey={location.pathname}>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route element={<MainLayout />}>
            <Route index element={<HomePage />} />
            <Route path="opportunities" element={<OpportunityListPage />} />
            <Route path="opportunities/:id" element={<OpportunityDetailPage />} />
            <Route path="o/:id" element={<OpportunityDetailPage />} />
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
            <Route path="admin/login" element={<AuthPage />} />
            <Route path="super-admin/login" element={<AuthPage />} />
            <Route path="super-admin/register" element={<SuperAdminSetupPage />} />
            <Route path="admin/activate" element={<AuthPage />} />
            <Route path="privacy" element={<SectionPage titleKey="layout.privacy" />} />
<<<<<<< Updated upstream
            <Route element={<ProtectedRoute roles={['student', 'youth', 'itda_admin', 'state_admin', 'super_admin']} />}>
=======
            <Route path="safety" element={<SafetyTipsPage />} />
            <Route path="cv/:publicId" element={<DigitalCvPage />} />
            <Route element={<ProtectedRoute roles={['youth', 'itda_admin', 'state_admin']} />}>
>>>>>>> Stashed changes
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="notification-preferences" element={<NotificationPreferencesPage />} />
            </Route>
            <Route element={<ProtectedRoute roles={['student', 'youth']} />}>
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="student/dashboard" element={<DashboardPage />} />
              <Route path="student/settings" element={<StudentSettingsPage />} />
              <Route path="settings" element={<StudentSettingsPage />} />
              <Route path="profile" element={<ProfilePage />} />
              <Route path="applications" element={<ApplicationsPage />} />
              <Route path="applications/:id" element={<ApplicationDetailPage />} />
              <Route path="apply/:id" element={<ApplyPage />} />
              <Route path="saved" element={<SavedOpportunitiesPage />} />
              <Route path="my-cv" element={<DigitalCvPage />} />
            </Route>
            <Route path="404" element={<NotFoundPage />} />
            <Route path="*" element={<Navigate to="/404" replace />} />
          </Route>
          <Route element={<ProtectedRoute roles={['itda_admin', 'state_admin', 'super_admin']} />}>
            <Route path="admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="youth" element={<AdminYouthPage />} />
              <Route path="create" element={<AdminOpportunityFormPage />} />
              <Route path="manage" element={<AdminManagePage />} />
<<<<<<< Updated upstream
              <Route path="applications" element={<RoleApplicationsPage />} />
              <Route element={<ProtectedRoute roles={['state_admin']} />}>
                <Route path="applications/:id" element={<StateAdminApplicationPage />} />
              </Route>
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="opportunities" element={<OpportunityListPage />} />
              <Route path="itda-directory" element={<ItdaDirectoryPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
              <Route path="schemes" element={<AdminSchemesPage />} />
              <Route path="settings" element={<AdminSettingsPage />} />
              <Route path="profile" element={<AdminProfilePage />} />
              <Route element={<ProtectedRoute roles={['state_admin']} />}>
                <Route path="itda-admins" element={<StateItdaAdminsPage />} />
=======
              <Route path="applications" element={<AdminApplicationsPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="audit" element={<AdminAuditPage />} />
              <Route element={<ProtectedRoute roles={['state_admin', 'super_admin']} />}>
                <Route path="masters" element={<AdminItdaMasterPage />} />
                <Route path="itda-master" element={<Navigate to="/admin/masters" replace />} />
                <Route path="users" element={<AdminUsersPage />} />
>>>>>>> Stashed changes
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute roles={['super_admin']} />}>
            <Route path="super-admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage superAdmin />} />
              <Route path="admins" element={<SuperAdminAccountsPage />} />
              <Route path="manage-admins" element={<AdminUsersPage />} />
              <Route path="register/state-admin" element={<AdminRegistrationPage role="state_admin" />} />
              <Route path="register/itda-admin" element={<AdminRegistrationPage role="itda_admin" />} />
              <Route path="masters" element={<AdminMastersPage />} />
              <Route path="youth" element={<AdminYouthPage />} />
              <Route path="create" element={<AdminOpportunityFormPage />} />
              <Route path="manage" element={<AdminManagePage />} />
              <Route path="applications" element={<RoleApplicationsPage />} />
              <Route path="application-review" element={<StateAdminApplicationsPage />} />
              <Route path="application-review/:id" element={<StateAdminApplicationPage />} />
              <Route path="audit" element={<AdminAuditPage />} />
              <Route path="reports" element={<AdminReportsPage />} />
              <Route path="profile" element={<AdminProfilePage />} />
              <Route path="opportunities" element={<OpportunityListPage />} />
              <Route path="itda-directory" element={<ItdaDirectoryPage />} />
              <Route path="notifications" element={<NotificationsPage />} />
            </Route>
          </Route>
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
