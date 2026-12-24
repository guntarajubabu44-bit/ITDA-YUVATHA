import {
  BarChart3,
  Bell,
  ClipboardList,
  FileCheck2,
  Gauge,
  Inbox,
  KanbanSquare,
  LayoutDashboard,
  MapPinned,
  PhoneCall,
  ScrollText,
  Users,
  UsersRound,
} from 'lucide-react'

// One place that says which screens each administrator role can reach. The sidebar, the
// command palette and the sign-in redirect all read from it, so a role never sees a link to a
// screen its API scope would refuse.
export const roleWorkspaces = {
  itda_admin: {
    title: 'admin.roles.itda_admin',
    navigationLabel: 'admin.itdaNavigation',
    home: '/itda-admin/review',
    items: [
      { to: '/itda-admin/review', label: 'workspace.reviewDesk', icon: Inbox },
      {
        to: '/itda-admin/dashboard',
        label: 'admin.navigationItems.overview',
        icon: LayoutDashboard,
      },
      { to: '/itda-admin/youth', label: 'admin.navigationItems.youth', icon: UsersRound },
      {
        to: '/itda-admin/applications',
        label: 'admin.navigationItems.applications',
        icon: ClipboardList,
      },
      { to: '/itda-admin/schemes', label: 'workspace.schemes', icon: ClipboardList },
      {
        to: '/itda-admin/certificates',
        label: 'admin.navigationItems.certificates',
        icon: FileCheck2,
      },
      { to: '/itda-admin/reports', label: 'admin.navigationItems.reports', icon: BarChart3 },
      { to: '/itda-admin/notifications', label: 'nav.notifications', icon: Bell },
      { to: '/itda-admin/calls', label: 'itdaCalls.title', icon: PhoneCall },
    ],
  },
  state_admin: {
    title: 'stateAdmin.title',
    navigationLabel: 'stateAdmin.navigation',
    home: '/state-admin/board',
    items: [
      { to: '/state-admin/board', label: 'workspace.decisionBoard', icon: KanbanSquare },
      { to: '/state-admin/dashboard', label: 'stateAdmin.general', icon: LayoutDashboard },
      {
        to: '/state-admin/applications',
        label: 'admin.navigationItems.applications',
        icon: ClipboardList,
      },
      { to: '/state-admin/schemes', label: 'workspace.schemeApprovals', icon: ClipboardList },
      { to: '/state-admin/reports', label: 'admin.navigationItems.reports', icon: BarChart3 },
      {
        to: '/state-admin/itda-applications',
        label: 'stateAdmin.itdaApplications',
        icon: ClipboardList,
      },
      {
        to: '/state-admin/district-applications',
        label: 'stateAdmin.districtApplications',
        icon: MapPinned,
      },
      { to: '/state-admin/notifications', label: 'nav.notifications', icon: Bell },
    ],
  },
  super_admin: {
    title: 'admin.roles.super_admin',
    navigationLabel: 'admin.superNavigation',
    home: '/super-admin/command',
    items: [
      { to: '/super-admin/command', label: 'workspace.commandCenter', icon: Gauge },
      {
        to: '/super-admin/dashboard',
        label: 'admin.navigationItems.overview',
        icon: LayoutDashboard,
      },
      { to: '/super-admin/admins', label: 'admin.navigationItems.users', icon: Users },
      { to: '/super-admin/locations', label: 'admin.navigationItems.locations', icon: MapPinned },
      { to: '/super-admin/schemes', label: 'nav.opportunities', icon: ClipboardList },
      {
        to: '/super-admin/application-review',
        label: 'admin.navigationItems.applications',
        icon: FileCheck2,
      },
      { to: '/super-admin/reports', label: 'admin.navigationItems.reports', icon: BarChart3 },
      { to: '/super-admin/audit', label: 'admin.navigationItems.audit', icon: ScrollText },
    ],
  },
}

export function workspaceFor(role) {
  return roleWorkspaces[role] || null
}

export function homePathFor(role) {
  return roleWorkspaces[role]?.home || '/admin/dashboard'
}
