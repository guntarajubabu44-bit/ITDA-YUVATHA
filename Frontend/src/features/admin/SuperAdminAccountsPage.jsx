import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Input, PasswordInput, Skeleton } from '../../components/ui'
import { createSuperAdmin, fetchSuperAdmins } from './api'

export default function SuperAdminAccountsPage() {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    password: '',
    confirmPassword: '',
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [createdLoginId, setCreatedLoginId] = useState('')
  const adminsQuery = useQuery({
    queryKey: ['super-admin', 'accounts'],
    queryFn: fetchSuperAdmins,
  })
  const createMutation = useMutation({
    mutationFn: createSuperAdmin,
    onSuccess: (data) => {
      setForm({ name: '', mobile: '', email: '', password: '', confirmPassword: '' })
      setCreatedLoginId(data.user?.loginId || '')
      setErrorMessage('')
      queryClient.invalidateQueries({ queryKey: ['super-admin', 'accounts'] })
      queryClient.invalidateQueries({ queryKey: ['super', 'admins'] })
    },
    onError: (error) => setErrorMessage(error.userMessage || error.message || t('errors.network')),
  })
  const passwordsMatch = form.password === form.confirmPassword
  const validPassword = form.password.length >= 12 && new TextEncoder().encode(form.password).length <= 72
  const formIsValid = Boolean(
    form.name.trim().length >= 2 &&
    form.mobile.trim() &&
    (!form.email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) &&
    validPassword &&
    passwordsMatch,
  )

  if (adminsQuery.isLoading) {
    return <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}><Skeleton className="h-12 w-1/2" /><Skeleton className="h-64 rounded-3xl" /></div>
  }
  if (adminsQuery.isError) {
    return <main className="container-page py-10"><p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">{adminsQuery.error?.userMessage || t('errors.network')}</p></main>
  }

  const submit = (event) => {
    event.preventDefault()
    if (!formIsValid || createMutation.isPending) return
    setErrorMessage('')
    createMutation.mutate({
      name: form.name.trim(),
      mobile: form.mobile.trim(),
      email: form.email.trim(),
      password: form.password,
    })
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">{t('auth.superAdminAccountsTitle')}</h1>
        <p className="mt-2 text-muted">{t('auth.superAdminAccountsDescription')}</p>
      </header>
      <p className="rounded-xl border border-forest-100 bg-white p-4 text-sm leading-6 text-muted">{t('auth.superAdminMfaNotice')}</p>
      {adminsQuery.data.isDemo && <p className="rounded-xl border border-saffron-200 bg-saffron-50 p-4 text-sm text-saffron-800">{t('data.sampleNotice')}</p>}
      {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
      {createMutation.isSuccess && <p role="status" className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-800">{t('auth.superAdminCreated')}</p>}
      {createdLoginId && <p role="status" className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-900">Generated Login ID: <strong className="font-mono">{createdLoginId}</strong></p>}

      <Card>
        <h2 className="text-lg font-bold text-ink">{t('auth.createSuperAdmin')}</h2>
        <form className="mt-4 grid gap-4 sm:grid-cols-2" onSubmit={submit}>
          <Input required label={t('auth.fullName')} autoComplete="name" value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} />
          <Input required label={t('auth.mobile')} type="tel" autoComplete="tel" value={form.mobile} onChange={(event) => setForm((current) => ({ ...current, mobile: event.target.value }))} />
          <Input label={t('auth.email')} type="email" autoComplete="email" value={form.email} onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))} />
          <PasswordInput required label={t('auth.password')} autoComplete="new-password" minLength={12} value={form.password} onChange={(event) => setForm((current) => ({ ...current, password: event.target.value }))} />
          <PasswordInput required label={t('auth.confirmPassword')} autoComplete="new-password" minLength={12} value={form.confirmPassword} onChange={(event) => setForm((current) => ({ ...current, confirmPassword: event.target.value }))} />
          {form.password && form.confirmPassword && !passwordsMatch && <p role="alert" className="text-sm text-red-700">{t('auth.passwordsDoNotMatch')}</p>}
          <div className="sm:col-span-2">
            <Button type="submit" loading={createMutation.isPending} disabled={!formIsValid}>{t('auth.createSuperAdmin')}</Button>
          </div>
        </form>
      </Card>

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                <th scope="col" className="px-4 py-3">{t('auth.fullName')}</th>
                <th scope="col" className="px-4 py-3">Login ID</th>
                <th scope="col" className="px-4 py-3">{t('auth.mobile')}</th>
                <th scope="col" className="px-4 py-3">{t('auth.email')}</th>
                <th scope="col" className="px-4 py-3">{t('admin.users.status')}</th>
                <th scope="col" className="px-4 py-3">{t('auth.twoFactor')}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(adminsQuery.data.items || []).map((admin) => (
                <tr key={admin.id}>
                  <td className="px-4 py-3 font-semibold text-ink">{admin.name}</td>
                  <td className="px-4 py-3 font-mono text-xs">{admin.loginId || '—'}</td>
                  <td className="px-4 py-3">{admin.mobile}</td>
                  <td className="px-4 py-3">{admin.email || '—'}</td>
                  <td className="px-4 py-3"><Badge variant={admin.active ? 'success' : 'outline'}>{t(admin.active ? 'admin.users.active' : 'admin.users.inactive')}</Badge></td>
                  <td className="px-4 py-3"><Badge variant={admin.twoFactorEnabled ? 'success' : 'outline'}>{t(admin.twoFactorEnabled ? 'auth.enabled' : 'auth.setupOnLogin')}</Badge></td>
                </tr>
              ))}
              {adminsQuery.data.items?.length === 0 && <tr><td colSpan="6" className="px-4 py-10 text-center text-muted">{t('auth.noSuperAdmins')}</td></tr>}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
