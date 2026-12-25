import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Input, PasswordInput, Select } from '../../components/ui'
import {
  deleteAdminUser,
  fetchAdminUsers,
  fetchSuperAdminDistricts,
  fetchSuperAdminItdas,
  fetchSuperAdminStates,
  resetAdminUserPassword,
  updateAdminUser,
  updateAdminUserStatus,
} from './api'

const pageSize = 20

function emptyPasswordForm() {
  return { password: '', confirmPassword: '' }
}

export default function AdminUsersPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
<<<<<<< Updated upstream
  const [filters, setFilters] = useState({ search: '', role: '', status: '', page: 1 })
  const [editing, setEditing] = useState(null)
  const [resetTarget, setResetTarget] = useState(null)
  const [passwordForm, setPasswordForm] = useState(emptyPasswordForm)
  const [errorMessage, setErrorMessage] = useState('')
  const usersQuery = useQuery({
    queryKey: ['super', 'admins', filters],
    queryFn: () => fetchAdminUsers({ ...filters, limit: pageSize }),
    placeholderData: (previousData) => previousData,
=======
  const [form, setForm] = useState({ name: '', email: '', mobile: '', password: '', itdaId: '' })
  const [errorMessage, setErrorMessage] = useState('')
  const usersQuery = useQuery({ queryKey: ['admin', 'users'], queryFn: () => fetchAdminUsers(user) })
  const itdasQuery = useQuery({ queryKey: ['admin', 'master-itdas'], queryFn: () => fetchAdminItdas(user) })
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] })
  const createMutation = useMutation({
    mutationFn: createAdminUser,
    onSuccess: () => { setForm({ name: '', email: '', mobile: '', password: '', itdaId: '' }); setErrorMessage(''); invalidate() },
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
>>>>>>> Stashed changes
  })
  const statesQuery = useQuery({ queryKey: ['super', 'states'], queryFn: fetchSuperAdminStates })
  const districtsQuery = useQuery({
    queryKey: ['super', 'districts', editing?.stateId],
    queryFn: () => fetchSuperAdminDistricts({ stateId: editing.stateId }),
    enabled: Boolean(editing?.role === 'itda_admin' && editing.stateId),
  })
  const itdasQuery = useQuery({
    queryKey: ['super', 'itdas', editing?.districtId],
    queryFn: () => fetchSuperAdminItdas({ districtId: editing.districtId }),
    enabled: Boolean(editing?.role === 'itda_admin' && editing.districtId),
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['super', 'admins'] })
  const editMutation = useMutation({
    mutationFn: ({ id, values }) => updateAdminUser(id, values),
    onSuccess: () => {
      setEditing(null)
      setErrorMessage('')
      refresh()
    },
    onError: (error) => setErrorMessage(error.userMessage || error.message || t('errors.genericBody')),
  })
  const statusMutation = useMutation({
    mutationFn: ({ id, status }) => updateAdminUserStatus(id, status),
    onSuccess: refresh,
    onError: (error) => setErrorMessage(error.userMessage || error.message || t('errors.genericBody')),
  })
  const resetMutation = useMutation({
    mutationFn: ({ id, password }) => resetAdminUserPassword(id, password),
    onSuccess: () => {
      setResetTarget(null)
      setPasswordForm(emptyPasswordForm())
      setErrorMessage('')
      refresh()
    },
    onError: (error) => setErrorMessage(error.userMessage || error.message || t('errors.genericBody')),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteAdminUser,
    onSuccess: refresh,
    onError: (error) => setErrorMessage(error.userMessage || error.message || t('errors.genericBody')),
  })

  const states = (statesQuery.data?.items || []).map((item) => ({
    value: String(item._id || item.id),
    label: item.name,
  }))
  const districts = (districtsQuery.data?.items || []).map((item) => ({
    value: String(item._id || item.id),
    label: item.name,
  }))
  const itdas = (itdasQuery.data?.items || []).map((item) => ({
    value: String(item._id || item.id),
    label: item.name,
  }))
  const items = usersQuery.data?.items || []
  const pagination = usersQuery.data?.pagination || { page: 1, totalPages: 1, total: items.length }
  const editIsValid = Boolean(
    editing &&
      editing.name.trim().length >= 2 &&
      /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(editing.email.trim()) &&
      editing.mobile.trim() &&
      (editing.role === 'super_admin'
        ? true
        : editing.role === 'state_admin'
        ? editing.stateId
        : editing.stateId && editing.districtId && editing.itdaId),
  )
  const passwordBytes = new TextEncoder().encode(passwordForm.password).length
  const resetIsValid = passwordForm.password.length >= 12 &&
    passwordBytes <= 72 &&
    passwordForm.password === passwordForm.confirmPassword

  const openEdit = (admin) => {
    setErrorMessage('')
    setEditing({
      id: admin.id,
      name: admin.name,
      email: admin.email || '',
      mobile: admin.mobile || '',
      role: admin.role,
      stateId: admin.assignedState || '',
      districtId: admin.assignedDistrict || '',
      itdaId: admin.assignedItda || '',
    })
  }

  const saveEdit = (event) => {
    event.preventDefault()
    if (!editIsValid || !editing) return
    editMutation.mutate({
      id: editing.id,
      values: {
        name: editing.name.trim(),
        email: editing.email.trim(),
        mobile: editing.mobile.trim(),
        ...(editing.role === 'super_admin'
          ? {}
          : {
              role: editing.role,
              ...(editing.role === 'state_admin'
                ? { stateId: editing.stateId }
                : {
                    stateId: editing.stateId,
                    districtId: editing.districtId,
                    itdaId: editing.itdaId,
                  }),
            }),
      },
    })
  }

  if (usersQuery.isLoading) {
    return <p role="status" className="text-sm text-muted">{t('styleguide.skeleton')}</p>
  }
  if (usersQuery.isError) {
    return <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{usersQuery.error?.userMessage || t('errors.network')}</p>
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
<<<<<<< Updated upstream
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">{t('admin.management.title')}</h1>
        <p className="mt-2 text-muted">{t('admin.management.description')}</p>
=======
        <h1 className="mt-2 text-3xl font-extrabold tracking-normal text-ink">{t('admin.users.title')}</h1>
        <p className="mt-2 text-muted">{t('admin.users.description')}</p>
>>>>>>> Stashed changes
      </header>

      {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
<<<<<<< Updated upstream

      {editing && (
        <Card>
          <h2 className="text-lg font-bold text-ink">{t('admin.management.editTitle')}</h2>
          <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={saveEdit}>
            <Input required label={t('admin.users.name')} value={editing.name} onChange={(event) => setEditing((current) => ({ ...current, name: event.target.value }))} />
            <Input required label={t('admin.users.email')} type="email" value={editing.email} onChange={(event) => setEditing((current) => ({ ...current, email: event.target.value }))} />
            <Input required label={t('admin.users.mobile')} type="tel" value={editing.mobile} onChange={(event) => setEditing((current) => ({ ...current, mobile: event.target.value }))} />
            <Select
              label={t('admin.users.role')}
              value={editing.role}
              disabled={editing.role === 'super_admin'}
              onChange={(event) => setEditing((current) => ({
                ...current,
                role: event.target.value,
                districtId: '',
                itdaId: '',
              }))}
              options={[
                ...(editing.role === 'super_admin'
                  ? [{ value: 'super_admin', label: t('admin.roles.super_admin') }]
                  : []),
                { value: 'state_admin', label: t('admin.roles.state_admin') },
                { value: 'itda_admin', label: t('admin.roles.itda_admin') },
              ]}
            />
            {editing.role !== 'super_admin' && <Select
              required
              label={t('admin.users.assignedState')}
              value={editing.stateId}
              onChange={(event) => setEditing((current) => ({
                ...current,
                stateId: event.target.value,
                districtId: '',
                itdaId: '',
              }))}
              options={states}
              placeholder={t('admin.users.chooseState')}
            />}
            {editing.role === 'itda_admin' && (
              <>
                <Select
                  required
                  label={t('admin.registration.district')}
                  value={editing.districtId}
                  onChange={(event) => setEditing((current) => ({
                    ...current,
                    districtId: event.target.value,
                    itdaId: '',
                  }))}
                  options={districts}
                  placeholder={t(editing.stateId ? 'admin.registration.chooseDistrict' : 'admin.registration.chooseStateFirst')}
                  disabled={!editing.stateId || districtsQuery.isLoading}
                />
                <Select
                  required
                  label={t('admin.registration.itdaName')}
                  value={editing.itdaId}
                  onChange={(event) => setEditing((current) => ({ ...current, itdaId: event.target.value }))}
                  options={itdas}
                  placeholder={t(editing.districtId ? 'admin.registration.chooseItda' : 'admin.registration.chooseDistrictFirst')}
                  disabled={!editing.districtId || itdasQuery.isLoading}
                />
              </>
            )}
            <div className="flex items-center gap-2 sm:col-span-2">
              <Button type="submit" loading={editMutation.isPending} disabled={!editIsValid}>{t('admin.management.save')}</Button>
              <Button type="button" variant="outline" onClick={() => setEditing(null)}>{t('admin.management.cancel')}</Button>
            </div>
          </form>
        </Card>
      )}

      {resetTarget && (
        <Card>
          <h2 className="text-lg font-bold text-ink">{t('admin.management.resetTitle', { name: resetTarget.name })}</h2>
          <form
            className="mt-4 grid gap-4 sm:grid-cols-2"
            onSubmit={(event) => {
              event.preventDefault()
              if (!resetIsValid) return
              resetMutation.mutate({ id: resetTarget.id, password: passwordForm.password })
            }}
          >
            <PasswordInput required label={t('auth.newPassword')} autoComplete="new-password" minLength={12} value={passwordForm.password} onChange={(event) => setPasswordForm((current) => ({ ...current, password: event.target.value }))} />
            <PasswordInput required label={t('auth.confirmPassword')} autoComplete="new-password" minLength={12} value={passwordForm.confirmPassword} onChange={(event) => setPasswordForm((current) => ({ ...current, confirmPassword: event.target.value }))} />
            <div className="flex items-center gap-2 sm:col-span-2">
              <Button type="submit" loading={resetMutation.isPending} disabled={!resetIsValid}>{t('admin.management.resetPassword')}</Button>
              <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>{t('admin.management.cancel')}</Button>
            </div>
          </form>
        </Card>
      )}

      <Card className="grid gap-4 sm:grid-cols-3">
        <Input
          label={t('admin.management.search')}
          type="search"
          placeholder={t('admin.management.searchPlaceholder')}
          value={filters.search}
          onChange={(event) => setFilters((current) => ({ ...current, search: event.target.value, page: 1 }))}
        />
        <Select
          label={t('admin.users.role')}
          value={filters.role}
          onChange={(event) => setFilters((current) => ({ ...current, role: event.target.value, page: 1 }))}
          options={[
            { value: '', label: t('admin.management.allRoles') },
            { value: 'super_admin', label: t('admin.roles.super_admin') },
            { value: 'state_admin', label: t('admin.roles.state_admin') },
            { value: 'itda_admin', label: t('admin.roles.itda_admin') },
          ]}
        />
        <Select
          label={t('admin.users.status')}
          value={filters.status}
          onChange={(event) => setFilters((current) => ({ ...current, status: event.target.value, page: 1 }))}
          options={[
            { value: '', label: t('admin.management.allStatuses') },
            { value: 'active', label: t('admin.users.active') },
            { value: 'blocked', label: t('admin.users.inactive') },
          ]}
        />
=======
      <Card className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 xl:items-end">
        <Input label={t('admin.users.name')} value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
        <Input label={t('admin.users.email')} type="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} />
        <Input label={t('admin.users.mobile')} type="tel" inputMode="numeric" maxLength={10} value={form.mobile} onChange={(event) => setForm((current) => ({ ...current, mobile: event.target.value }))} />
        <Input label={t('admin.users.initialPassword')} type="password" minLength={8} autoComplete="new-password" value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} />
        <Select label={t('admin.users.assignedItda')} value={form.itdaId} onChange={(event) => setForm((current) => ({ ...current, itdaId: event.target.value }))} options={itdaOptions} placeholder={t('admin.masters.chooseItda')} />
        <Button loading={createMutation.isPending} disabled={!form.name.trim() || !form.email.trim() || !/^[6-9]\d{9}$/.test(form.mobile) || form.password.length < 8 || !form.itdaId} onClick={() => createMutation.mutate({ ...form, role: 'itda_admin' })}>{t('admin.users.create')}</Button>
>>>>>>> Stashed changes
      </Card>

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                {['name', 'role', 'email', 'assignedLocation', 'status', 'actions'].map((key) => (
                  <th key={key} scope="col" className="px-4 py-3">{t(`admin.users.${key}`)}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((admin) => {
                const active = admin.status === 'active'
                const location = admin.role === 'state_admin' ? admin.assignedStateName : admin.assignedItdaName
                return (
                  <tr key={admin.id}>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-ink">{admin.name}</p>
                      <p className="mt-1 font-mono text-xs text-muted">{admin.loginId || t('admin.management.loginIdPending')}</p>
                    </td>
                    <td className="px-4 py-3">{t(`admin.roles.${admin.role}`)}</td>
                    <td className="px-4 py-3">{admin.email}</td>
                    <td className="px-4 py-3">{location}</td>
                    <td className="px-4 py-3"><Badge variant={active ? 'success' : 'outline'}>{t(active ? 'admin.users.active' : 'admin.users.inactive')}</Badge></td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button size="sm" variant="outline" onClick={() => openEdit(admin)}>{t('admin.management.edit')}</Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            const nextStatus = active ? 'blocked' : 'active'
                            const confirmation = t(active
                              ? 'admin.management.confirmDeactivate'
                              : 'admin.management.confirmActivate', { name: admin.name })
                            if (window.confirm(confirmation)) {
                              statusMutation.mutate({ id: admin.id, status: nextStatus })
                            }
                          }}
                          loading={statusMutation.isPending}
                        >
                          {active ? t('admin.users.deactivate') : t('admin.users.activate')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            setErrorMessage('')
                            setPasswordForm(emptyPasswordForm())
                            setResetTarget(admin)
                          }}
                        >
                          {t('admin.management.resetPassword')}
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (window.confirm(t('admin.management.confirmDelete', { name: admin.name }))) {
                              deleteMutation.mutate(admin.id)
                            }
                          }}
                          loading={deleteMutation.isPending}
                        >
                          {t('admin.management.delete')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })}
              {items.length === 0 && <tr><td colSpan="6" className="px-4 py-10 text-center text-muted">{t('admin.management.noAccounts')}</td></tr>}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between gap-3 border-t border-slate-100 px-4 py-3 text-sm">
          <span className="text-muted">{pagination.total || 0} {t('admin.management.accounts')}</span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={filters.page <= 1}
              onClick={() => setFilters((current) => ({ ...current, page: current.page - 1 }))}
            >
              {t('admin.management.previous')}
            </Button>
            <span className="self-center text-muted">{t('admin.management.page')} {pagination.page || filters.page} of {Math.max(1, pagination.totalPages || 1)}</span>
            <Button
              size="sm"
              variant="outline"
              disabled={filters.page >= (pagination.totalPages || 1)}
              onClick={() => setFilters((current) => ({ ...current, page: current.page + 1 }))}
            >
              {t('admin.management.next')}
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
