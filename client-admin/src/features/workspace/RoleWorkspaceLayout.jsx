import { useCallback } from 'react'
import { Outlet } from 'react-router-dom'
import { refreshAdminSession } from '../../services/axios'
import RoleAdminSidebar from '../admin/RoleAdminSidebar'
import { workspaceFor } from './navigation'
import { SessionTimeoutWarning } from './SessionTimeoutWarning'
import { useAdminSignOut } from './useAdminSignOut'
import { WorkspaceToolbar } from './WorkspaceToolbar'

// The frame every administrator workspace shares: role-aware sidebar, command palette (Ctrl+K),
// dark mode and the inactivity warning. Each role layout is this with its role filled in.
export default function RoleWorkspaceLayout({ role }) {
  const workspace = workspaceFor(role)
  const { signOut, error } = useAdminSignOut(role)
  const manualSignOut = useCallback(() => signOut(), [signOut])
  const expire = useCallback(() => signOut({ reason: 'timeout' }), [signOut])

  return (
    <div className="min-h-screen bg-cream-50 text-ink lg:flex dark:bg-surface dark:text-text-primary">
      <RoleAdminSidebar
        title={workspace.title}
        navigationLabel={workspace.navigationLabel}
        items={workspace.items}
        onSignOut={manualSignOut}
      />
      <main className="min-h-screen min-w-0 flex-1 p-4 pt-20 sm:p-6 sm:pt-20 lg:p-8">
        <WorkspaceToolbar role={role} onSignOut={manualSignOut} />
        {error && (
          <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
            {error}
          </p>
        )}
        <Outlet />
      </main>
      <SessionTimeoutWarning onStay={refreshAdminSession} onExpire={expire} />
    </div>
  )
}
