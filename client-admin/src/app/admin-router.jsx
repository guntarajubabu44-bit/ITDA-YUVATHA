import { lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import ErrorBoundary from './ErrorBoundary'
import ProtectedRoute from './ProtectedRoute'
import { Skeleton } from '../components/ui'

const AuthPage = lazy(() => import('../pages/AuthPage'))
const AdminLayout = lazy(() => import('../features/admin/AdminLayout'))
const SuperAdminLayout = lazy(() => import('../features/super-admin/SuperAdminLayout'))
const SuperAdminOverviewPage = lazy(() => import('../features/super-admin/SuperAdminOverviewPage'))
const SuperAdminAdminsPage = lazy(() => import('../features/super-admin/SuperAdminAdminsPage'))
const SuperAdminLocationsPage = lazy(
  () => import('../features/super-admin/SuperAdminLocationsPage'),
)
const SuperAdminSchemesPage = lazy(() => import('../features/super-admin/SuperAdminSchemesPage'))
const SuperAdminAuditPage = lazy(() => import('../features/super-admin/SuperAdminAuditPage'))
const StateAdminLayout = lazy(() => import('../features/state-admin/StateAdminLayout'))
const StateAdminOverviewPage = lazy(() => import('../features/state-admin/StateAdminOverviewPage'))
const StateAdminApplicationsPage = lazy(
  () => import('../features/state-admin/StateAdminApplicationsPage'),
)
const StateAdminSchemesPage = lazy(() => import('../features/state-admin/StateAdminSchemesPage'))
const StateAdminApplicationPage = lazy(
  () => import('../features/state-admin/StateAdminApplicationPage'),
)
const StateAdminNotificationsPage = lazy(
  () => import('../features/state-admin/StateAdminNotificationsPage'),
)
const StateAdminReportPage = lazy(() => import('../features/state-admin/StateAdminReportPage'))
const StateAdminItdaReportPage = lazy(
  () => import('../features/state-admin/StateAdminItdaReportPage'),
)
const ItdaAdminLayout = lazy(() => import('../features/itda-admin/ItdaAdminLayout'))
const ItdaAdminOverviewPage = lazy(() => import('../features/itda-admin/ItdaAdminOverviewPage'))
const ItdaAdminYouthPage = lazy(() => import('../features/itda-admin/ItdaAdminYouthPage'))
const ItdaAdminApplicationsPage = lazy(
  () => import('../features/itda-admin/ItdaAdminApplicationsPage'),
)
const ItdaAdminSchemesPage = lazy(() => import('../features/itda-admin/ItdaAdminSchemesPage'))
const ItdaAdminCertificatesPage = lazy(
  () => import('../features/itda-admin/ItdaAdminCertificatesPage'),
)
const ItdaAdminApplicationPage = lazy(
  () => import('../features/itda-admin/ItdaAdminApplicationPage'),
)
const ItdaAdminBeneficiariesPage = lazy(
  () => import('../features/itda-admin/ItdaAdminBeneficiariesPage'),
)
const ItdaAdminNotificationsPage = lazy(
  () => import('../features/itda-admin/ItdaAdminNotificationsPage'),
)
const ItdaAdminCallsPage = lazy(() => import('../features/itda-admin/ItdaAdminCallsPage'))
const ReportPage = lazy(() => import('../features/reports/ReportPage'))
const AdminDashboardPage = lazy(() => import('../features/admin/AdminDashboardPage'))
const AdminYouthPage = lazy(() => import('../features/admin/AdminYouthPage'))
const AdminOpportunityFormPage = lazy(() => import('../features/admin/AdminOpportunityFormPage'))
const AdminManagePage = lazy(() => import('../features/admin/AdminManagePage'))
const AdminApplicationsPage = lazy(() => import('../features/admin/AdminApplicationsPage'))
const AdminMastersPage = lazy(() => import('../features/admin/AdminMastersPage'))
const AdminUsersPage = lazy(() => import('../features/admin/AdminUsersPage'))
const AdminAuditPage = lazy(() => import('../features/admin/AdminAuditPage'))
const AdminLocationsPage = lazy(() => import('../features/admin/AdminLocationsPage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))
const ReviewDeskPage = lazy(() => import('../features/itda-admin/review-desk/ReviewDeskPage'))
const DecisionBoardPage = lazy(
  () => import('../features/state-admin/decision-board/DecisionBoardPage'),
)
const CommandCenterPage = lazy(
  () => import('../features/super-admin/command-center/CommandCenterPage'),
)

function RouteFallback() {
  return (
    <main className="container-page space-y-5 py-12" role="status" aria-label="Loading">
      <Skeleton className="h-10 w-2/3 max-w-lg" />
      <Skeleton className="h-5 w-full max-w-2xl" />
      <Skeleton className="h-56 w-full rounded-3xl" />
    </main>
  )
}

export default function AdminRouter() {
  return (
    <ErrorBoundary>
      <Suspense fallback={<RouteFallback />}>
        <Routes>
          <Route path="/" element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="/admin/login" element={<AuthPage />} />
          <Route path="/super-admin/login" element={<AuthPage />} />
          <Route path="/admin/activate" element={<AuthPage />} />
          <Route element={<ProtectedRoute roles={['state_admin']} />}>
            <Route path="/state-admin" element={<StateAdminLayout />}>
              <Route index element={<Navigate to="board" replace />} />
              <Route path="board" element={<DecisionBoardPage />} />
              <Route path="dashboard" element={<StateAdminOverviewPage />} />
              <Route path="applications" element={<StateAdminApplicationsPage />} />
              <Route path="schemes" element={<StateAdminSchemesPage />} />
              <Route path="applications/:id" element={<StateAdminApplicationPage />} />
              <Route path="reports" element={<StateAdminReportPage />} />
              <Route path="district-applications" element={<StateAdminReportPage />} />
              <Route path="itda-applications" element={<StateAdminItdaReportPage />} />
              <Route path="notifications" element={<StateAdminNotificationsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute roles={['itda_admin']} />}>
            <Route path="/itda-admin" element={<ItdaAdminLayout />}>
              <Route index element={<Navigate to="review" replace />} />
              <Route path="review" element={<ReviewDeskPage />} />
              <Route path="dashboard" element={<ItdaAdminOverviewPage />} />
              <Route path="youth" element={<ItdaAdminYouthPage />} />
              <Route path="applications" element={<ItdaAdminApplicationsPage />} />
              <Route path="schemes" element={<ItdaAdminSchemesPage />} />
              <Route path="applications/:id" element={<ItdaAdminApplicationPage />} />
              <Route path="certificates" element={<ItdaAdminCertificatesPage />} />
              <Route path="beneficiaries" element={<ItdaAdminBeneficiariesPage />} />
              <Route path="reports" element={<ReportPage />} />
              <Route path="notifications" element={<ItdaAdminNotificationsPage />} />
              <Route path="calls" element={<ItdaAdminCallsPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute roles={['itda_admin', 'state_admin']} />}>
            <Route path="/admin" element={<AdminLayout />}>
              <Route index element={<Navigate to="dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardPage />} />
              <Route path="youth" element={<AdminYouthPage />} />
              <Route path="create" element={<AdminOpportunityFormPage />} />
              <Route path="manage" element={<AdminManagePage />} />
              <Route path="applications" element={<AdminApplicationsPage />} />
              <Route path="reports" element={<ReportPage />} />
              <Route path="audit" element={<AdminAuditPage />} />
              <Route path="locations" element={<AdminLocationsPage />} />
              <Route element={<ProtectedRoute roles={['state_admin']} />}>
                <Route path="masters" element={<AdminMastersPage />} />
                <Route path="users" element={<AdminUsersPage />} />
              </Route>
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
          <Route element={<ProtectedRoute roles={['super_admin']} />}>
            <Route path="/super-admin" element={<SuperAdminLayout />}>
              <Route index element={<Navigate to="command" replace />} />
              <Route path="command" element={<CommandCenterPage />} />
              <Route path="dashboard" element={<SuperAdminOverviewPage />} />
              <Route path="admins" element={<SuperAdminAdminsPage />} />
              <Route path="locations" element={<SuperAdminLocationsPage />} />
              <Route path="schemes" element={<SuperAdminSchemesPage />} />
              <Route path="reports" element={<ReportPage />} />
              <Route path="audit" element={<SuperAdminAuditPage />} />
              <Route path="application-review" element={<StateAdminApplicationsPage />} />
              <Route path="application-review/:id" element={<StateAdminApplicationPage />} />
              <Route path="*" element={<NotFoundPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/admin/login" replace />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  )
}
