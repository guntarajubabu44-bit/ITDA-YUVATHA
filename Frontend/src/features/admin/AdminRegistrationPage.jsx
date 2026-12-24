import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Badge, Button, Card, Input, PasswordInput, Select } from '../../components/ui'
import {
  createAdminUser,
  fetchSuperAdminDistricts,
  fetchSuperAdminItdas,
  fetchSuperAdminStates,
} from './api'

function emptyForm() {
  return {
    name: '',
    email: '',
    mobile: '',
    password: '',
    confirmPassword: '',
    stateId: '',
    districtId: '',
    itdaId: '',
    status: 'active',
  }
}

function validMobile(value) {
  const input = value.trim()
  const digits = input.replace(/\D/g, '')
  if (/^[6-9]\d{9}$/.test(digits)) return true
  const normalized = input.replace(/[\s().-]/g, '')
  return /^\+[1-9]\d{7,14}$/.test(normalized)
}

export default function AdminRegistrationPage({ role }) {
  const { t } = useTranslation()
  const queryClient = useQueryClient()
  const [form, setForm] = useState(emptyForm)
  const [errorMessage, setErrorMessage] = useState('')
  const [createdLoginId, setCreatedLoginId] = useState('')
  const statesQuery = useQuery({ queryKey: ['super', 'states'], queryFn: fetchSuperAdminStates })
  const districtsQuery = useQuery({
    queryKey: ['super', 'districts', form.stateId],
    queryFn: () => fetchSuperAdminDistricts({ stateId: form.stateId }),
    enabled: role === 'itda_admin' && Boolean(form.stateId),
  })
  const itdasQuery = useQuery({
    queryKey: ['super', 'itdas', form.districtId],
    queryFn: () => fetchSuperAdminItdas({ districtId: form.districtId }),
    enabled: role === 'itda_admin' && Boolean(form.districtId),
  })
  const createMutation = useMutation({
    mutationFn: createAdminUser,
    onSuccess: (data) => {
      setForm(emptyForm())
      setCreatedLoginId(data.user?.loginId || '')
      setErrorMessage('')
      queryClient.invalidateQueries({ queryKey: ['super', 'admins'] })
    },
    onError: (error) => setErrorMessage(error.userMessage || error.message || t('errors.genericBody')),
  })

  const emailIsValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
  const passwordBytes = new TextEncoder().encode(form.password).length
  const passwordsMatch = form.password === form.confirmPassword
  const assignmentIsValid = role === 'state_admin'
    ? Boolean(form.stateId)
    : Boolean(form.stateId && form.districtId && form.itdaId)
  const formIsValid = Boolean(
    form.name.trim().length >= 2 &&
      emailIsValid &&
      validMobile(form.mobile) &&
      form.password.length >= 12 &&
      passwordBytes <= 72 &&
      passwordsMatch &&
      assignmentIsValid &&
      ['active', 'blocked'].includes(form.status),
  )

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
    setCreatedLoginId('')
  }

  const submit = (event) => {
    event.preventDefault()
    if (!formIsValid || createMutation.isPending) return
    setErrorMessage('')
    createMutation.mutate({
      name: form.name.trim(),
      email: form.email.trim(),
      mobile: form.mobile.trim(),
      password: form.password,
      role,
      status: form.status,
      ...(role === 'state_admin'
        ? { stateId: form.stateId }
        : { stateId: form.stateId, districtId: form.districtId, itdaId: form.itdaId }),
    })
  }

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

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('admin.brand')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t(role === 'state_admin' ? 'admin.registration.stateTitle' : 'admin.registration.itdaTitle')}
        </h1>
        <p className="mt-2 text-muted">{t('admin.registration.description')}</p>
      </header>

      {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
      {createdLoginId && (
        <p role="status" className="rounded-xl border border-forest-200 bg-forest-50 p-4 text-sm text-forest-900">
          {t('admin.registration.createdWithLoginId')} <strong className="font-mono">{createdLoginId}</strong>
        </p>
      )}
      {statesQuery.isError && <p role="alert" className="text-sm text-red-700">{statesQuery.error?.userMessage || t('errors.network')}</p>}
      {districtsQuery.isError && <p role="alert" className="text-sm text-red-700">{districtsQuery.error?.userMessage || t('errors.network')}</p>}
      {itdasQuery.isError && <p role="alert" className="text-sm text-red-700">{itdasQuery.error?.userMessage || t('errors.network')}</p>}

      <Card>
        <form className="grid gap-4 sm:grid-cols-2" onSubmit={submit}>
          <Input required label={t('auth.fullName')} autoComplete="name" value={form.name} onChange={updateField('name')} />
          <Input required label={t('admin.users.email')} type="email" autoComplete="email" value={form.email} onChange={updateField('email')} />
          <Input required label={t('auth.mobile')} type="tel" autoComplete="tel" placeholder="+91 90000 00000" value={form.mobile} onChange={updateField('mobile')} />
          <Input required label={t('admin.registration.loginId')} value={t('admin.registration.generatedLoginId')} readOnly />
          <PasswordInput required label={t('auth.password')} autoComplete="new-password" minLength={12} value={form.password} onChange={updateField('password')} hint={t('admin.users.passwordHint')} />
          <PasswordInput required label={t('auth.confirmPassword')} autoComplete="new-password" minLength={12} value={form.confirmPassword} onChange={updateField('confirmPassword')} />
          {role === 'state_admin' ? (
            <Select
              required
              label={t('admin.users.assignedState')}
              value={form.stateId}
              onChange={updateField('stateId')}
              options={states}
              placeholder={t('admin.users.chooseState')}
            />
          ) : (
            <>
              <Select
                required
                label={t('admin.users.assignedState')}
                value={form.stateId}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  stateId: event.target.value,
                  districtId: '',
                  itdaId: '',
                }))}
                options={states}
                placeholder={t('admin.users.chooseState')}
              />
              <Select
                required
                label={t('admin.registration.district')}
                value={form.districtId}
                onChange={(event) => setForm((current) => ({
                  ...current,
                  districtId: event.target.value,
                  itdaId: '',
                }))}
                options={districts}
                placeholder={t(form.stateId ? 'admin.registration.chooseDistrict' : 'admin.registration.chooseStateFirst')}
                disabled={!form.stateId || districtsQuery.isLoading}
              />
              <Select
                required
                label={t('admin.registration.itdaName')}
                value={form.itdaId}
                onChange={updateField('itdaId')}
                options={itdas}
                placeholder={t(form.districtId ? 'admin.registration.chooseItda' : 'admin.registration.chooseDistrictFirst')}
                disabled={!form.districtId || itdasQuery.isLoading}
              />
            </>
          )}
          <Select
            required
            label={t('admin.registration.status')}
            value={form.status}
            onChange={updateField('status')}
            options={[
              { value: 'active', label: t('admin.users.active') },
              { value: 'blocked', label: t('admin.users.inactive') },
            ]}
          />
          {form.password && form.confirmPassword && !passwordsMatch && (
            <p role="alert" className="text-sm text-red-700">{t('auth.passwordsDoNotMatch')}</p>
          )}
          <div className="sm:col-span-2">
            <Button type="submit" loading={createMutation.isPending} disabled={!formIsValid}>
              {t(role === 'state_admin' ? 'admin.registration.createState' : 'admin.registration.createItda')}
            </Button>
          </div>
        </form>
      </Card>
      <div className="flex items-center gap-2 text-sm text-muted">
        <Badge variant="outline">{t('admin.registration.passwordRequired')}</Badge>
        {t('admin.registration.loginIdNotice')}
      </div>
    </div>
  )
}
