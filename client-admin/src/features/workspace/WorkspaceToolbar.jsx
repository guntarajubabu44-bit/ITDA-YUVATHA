import { useMemo } from 'react'
import { Moon, Sun } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { CommandPalette } from '@yuvatha/ui'
import { useThemeStore } from './theme'
import { workspaceFor } from './navigation'

// Commands that only make sense for one role, on top of its navigation.
function roleCommands(role, navigate, t) {
  if (role === 'itda_admin') {
    return [
      {
        id: 'review-ready',
        label: t('workspace.commands.readyToForward'),
        keywords: 'bulk forward verified',
        onSelect: () => navigate('/itda-admin/review?view=ready'),
      },
      {
        id: 'review-new',
        label: t('workspace.commands.newSubmissions'),
        keywords: 'queue submitted',
        onSelect: () => navigate('/itda-admin/review?view=new'),
      },
    ]
  }
  if (role === 'state_admin') {
    return [
      {
        id: 'board-awaiting',
        label: t('workspace.commands.awaitingDecision'),
        keywords: 'kanban approve reject',
        onSelect: () => navigate('/state-admin/board'),
      },
    ]
  }
  if (role === 'super_admin') {
    return [
      {
        id: 'new-scheme',
        label: t('workspace.commands.newScheme'),
        keywords: 'scheme builder eligibility',
        onSelect: () => navigate('/super-admin/command#scheme-builder'),
      },
      {
        id: 'audit-stream',
        label: t('workspace.commands.auditStream'),
        keywords: 'audit log activity',
        onSelect: () => navigate('/super-admin/command#audit-stream'),
      },
    ]
  }
  return []
}

export function useWorkspaceCommands(role, { onSignOut } = {}) {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggleTheme)

  return useMemo(() => {
    const workspace = workspaceFor(role)
    const navigation = (workspace?.items || []).map((item) => ({
      id: `go-${item.to}`,
      label: t('workspace.commands.goTo', { page: t(item.label) }),
      keywords: item.to,
      onSelect: () => navigate(item.to),
    }))
    return [
      ...roleCommands(role, navigate, t),
      ...navigation,
      {
        id: 'toggle-theme',
        label: t(theme === 'dark' ? 'workspace.lightMode' : 'workspace.darkMode'),
        keywords: 'theme dark light appearance',
        onSelect: toggleTheme,
      },
      ...(onSignOut
        ? [
            {
              id: 'sign-out',
              label: t('nav.signOut'),
              keywords: 'logout log out',
              onSelect: () => onSignOut(),
            },
          ]
        : []),
    ]
  }, [navigate, onSignOut, role, t, theme, toggleTheme])
}

export function ThemeToggle() {
  const { t } = useTranslation()
  const theme = useThemeStore((state) => state.theme)
  const toggleTheme = useThemeStore((state) => state.toggleTheme)
  const dark = theme === 'dark'
  return (
    <button
      type="button"
      aria-pressed={dark}
      onClick={toggleTheme}
      className="inline-flex min-h-touch items-center gap-2 rounded-xl border border-border bg-surface px-3 text-sm font-semibold text-text-primary hover:bg-surface-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
    >
      {dark ? (
        <Moon className="h-4 w-4" aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4" aria-hidden="true" />
      )}
      {t('workspace.darkMode')}
    </button>
  )
}

export function WorkspaceToolbar({ role, onSignOut }) {
  const { t } = useTranslation()
  const commands = useWorkspaceCommands(role, { onSignOut })
  return (
    <div className="mb-5 flex flex-wrap items-center justify-end gap-2">
      <CommandPalette commands={commands} label={t('workspace.commandPalette')} />
      <ThemeToggle />
    </div>
  )
}
