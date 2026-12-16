import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Button, Card, ErrorState, Input, Select, Skeleton } from '../../components/ui'
import { fetchAdminItdas, fetchAdminUsers, createAdminUser, updateAdminUser } from './api'

export default function AdminUsersPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const [form, setForm] = useState({ name: '', email: '', mobile: '', itdaId: '' })
  const [invitation, setInvitation] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const usersQuery = useQuery({
    queryKey: ['admin', 'users'],
    queryFn: () => fetchAdminUsers(user),
  })
  const itdasQuery = useQuery({
    queryKey: ['admin', 'master-itdas'],
    queryFn: () => fetchAdminItdas(user),
  })
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
  const createMutation = useMutation({
    mutationFn: createAdminUser,
    onSuccess: (data) => {
      setForm({ name: '', email: '', mobile: '', itdaId: '' })
      setInvitation(data.activation || null)
      setErrorMessage('')
      invalidate()
    },
    onMutate: () => setInvitation(null),
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })
  const updateMutation = useMutation({
    mutationFn: ({ id, active }) => updateAdminUser(id, { active }),
    onSuccess: invalidate,
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })

  if (usersQuery.isLoading || itdasQuery.isLoading)
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64 rounded-3xl" />
        <Skeleton className="h-72 rounded-3xl" />
      </div>
    )
  if (usersQuery.isError || itdasQuery.isError) {
    const error = usersQuery.error || itdasQuery.error
    return (
      <ErrorState
        title={t('errors.genericTitle')}
        onRetry={() => {
          usersQuery.refetch()
          itdasQuery.refetch()
        }}
      >
        {error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }
  const users = usersQuery.data.items || []
  const itdaOptions = (itdasQuery.data.items || []).map((item) => ({
    value: item.id,
    label: item.name,
  }))
  const activationUrl = invitation?.challengeId
    ? `${window.location.origin}/admin/activate?challengeId=${encodeURIComponent(invitation.challengeId)}`
    : ''

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('admin.brand')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('admin.users.title')}
        </h1>
        <p className="mt-2 text-muted">{t('admin.users.description')}</p>
      </header>
      {usersQuery.data.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}
      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {errorMessage}
        </p>
      )}
      {activationUrl && (
        <aside
          aria-live="polite"
          className="rounded-2xl border border-forest-200 bg-forest-50 p-4 text-sm leading-6 text-forest-950"
        >
          <p className="font-bold">{t('admin.users.invitationReady')}</p>
          <p className="mt-1">
            {t('admin.users.invitationLink')}:{' '}
            <a className="break-all font-semibold underline" href={activationUrl}>
              {activationUrl}
            </a>
          </p>
          {invitation.testOtp && (
            <p className="mt-1 font-semibold">
              {t('admin.users.invitationTestCode', { code: invitation.testOtp })}
            </p>
          )}
        </aside>
      )}
      <Card className="grid gap-4 sm:grid-cols-2 xl:grid-cols-[1fr_1fr_1fr_1fr_auto] xl:items-end">
        <Input
          label={t('admin.users.name')}
          value={form.name}
          onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
        />
        <Input
          label={t('admin.users.email')}
          type="email"
          value={form.email}
          onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
        />
        <Input
          label={t('admin.users.mobile')}
          type="tel"
          value={form.mobile}
          onChange={(event) => setForm((current) => ({ ...current, mobile: event.target.value }))}
          autoComplete="tel"
        />
        <Select
          label={t('admin.users.assignedItda')}
          value={form.itdaId}
          onChange={(event) => setForm((current) => ({ ...current, itdaId: event.target.value }))}
          options={itdaOptions}
          placeholder={t('admin.masters.chooseItda')}
        />
        <Button
          loading={createMutation.isPending}
          disabled={!form.name.trim() || !form.email.trim() || !form.mobile.trim() || !form.itdaId}
          onClick={() => createMutation.mutate({ ...form, role: 'itda_admin' })}
        >
          {t('admin.users.create')}
        </Button>
      </Card>
      <p className="text-sm leading-6 text-muted">{t('admin.users.invitationNotice')}</p>

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                {['name', 'email', 'assignedItda', 'status', 'actions'].map((key) => (
                  <th key={key} scope="col" className="px-4 py-3">
                    {t(`admin.users.${key}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.map((admin) => (
                <tr key={admin.id}>
                  <td className="px-4 py-3 font-semibold text-ink">{admin.name}</td>
                  <td className="px-4 py-3">{admin.email}</td>
                  <td className="px-4 py-3">{admin.itdaName}</td>
                  <td className="px-4 py-3">
                    <Badge variant={admin.active ? 'success' : 'outline'}>
                      {t(admin.active ? 'admin.users.active' : 'admin.users.inactive')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => updateMutation.mutate({ id: admin.id, active: !admin.active })}
                      loading={updateMutation.isPending}
                    >
                      {t(admin.active ? 'admin.users.deactivate' : 'admin.users.activate')}
                    </Button>
                  </td>
                </tr>
              ))}
              {users.length === 0 && (
                <tr>
                  <td colSpan="5" className="px-4 py-10 text-center text-muted">
                    {t('admin.users.empty')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
