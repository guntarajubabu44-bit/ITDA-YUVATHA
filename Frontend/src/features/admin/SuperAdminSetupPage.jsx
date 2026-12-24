import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { ShieldCheck } from 'lucide-react'
import { Button, Card, Input, PasswordInput } from '../../components/ui'
import { USE_MOCK_API } from '../../services/runtimeConfig'
import { fetchSuperAdminSetupStatus, registerInitialSuperAdmin } from './api'

function isValidMobile(value) {
  const digits = value.replace(/\D/g, '')
  const nationalNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  const normalized = value.trim().replace(/[\s().-]/g, '')
  return /^[6-9]\d{9}$/.test(nationalNumber) || /^\+[1-9]\d{7,14}$/.test(normalized)
}

export default function SuperAdminSetupPage() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const setupStatus = useQuery({
    queryKey: ['super-admin', 'setup-status'],
    queryFn: fetchSuperAdminSetupStatus,
    retry: false,
  })
  const [form, setForm] = useState({
    name: '',
    mobile: '',
    email: '',
    password: '',
    confirmPassword: '',
    setupToken: '',
  })
  const [errorMessage, setErrorMessage] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const validEmail = !form.email.trim() || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())
  const validPassword = form.password.length >= 12 && new TextEncoder().encode(form.password).length <= 72
  const formIsValid = Boolean(
    form.name.trim().length >= 2 &&
    isValidMobile(form.mobile) &&
    validEmail &&
    validPassword &&
    form.password === form.confirmPassword &&
    form.setupToken.trim(),
  )

  const updateField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }))
  }

  const submit = async (event) => {
    event.preventDefault()
    if (!formIsValid || isSubmitting) return
    setErrorMessage('')
    setIsSubmitting(true)
    try {
      const { user } = await registerInitialSuperAdmin({
        name: form.name.trim(),
        mobile: form.mobile.trim(),
        email: form.email.trim(),
        password: form.password,
        setupToken: form.setupToken,
      })
      navigate('/super-admin/login', {
        replace: true,
        state: { superAdminRegistered: true, loginId: user?.loginId },
      })
    } catch (error) {
      setErrorMessage(error.userMessage || error.message || t('errors.network'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <main className="container-page flex min-h-[65vh] items-center justify-center py-10">
      <Card className="w-full max-w-xl p-5 sm:p-8">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
          <ShieldCheck className="h-6 w-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-2xl font-extrabold text-ink">{t('auth.superAdminSetupTitle')}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{t('auth.superAdminSetupDescription')}</p>
        {USE_MOCK_API && (
          <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm text-saffron-800">
            {t('auth.superAdminSetupDemoToken')}
          </p>
        )}

        {setupStatus.isLoading && <p role="status" className="mt-5 text-sm text-muted">{t('auth.superAdminSetupChecking')}</p>}
        {setupStatus.isError && <p role="alert" className="mt-5 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{setupStatus.error?.userMessage || t('errors.network')}</p>}
        {setupStatus.data?.available === false && (
          <div className="mt-5 rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-slate-700">
            <p>{t('auth.superAdminSetupClosed')}</p>
            <Link to="/super-admin/login" className="mt-3 inline-flex min-h-11 items-center font-semibold text-forest-700 hover:underline">
              {t('auth.superAdminLoginLink')}
            </Link>
          </div>
        )}

        {setupStatus.data?.available && (
          <form className="mt-5 space-y-4" onSubmit={submit}>
            <Input required label={t('auth.fullName')} autoComplete="name" value={form.name} onChange={updateField('name')} />
            <Input required label={t('auth.mobile')} type="tel" autoComplete="tel" placeholder="+91 90000 00000" value={form.mobile} onChange={updateField('mobile')} />
            <Input label={t('auth.email')} type="email" autoComplete="email" value={form.email} onChange={updateField('email')} />
            <PasswordInput required label={t('auth.password')} autoComplete="new-password" minLength={12} hint={t('auth.superAdminPasswordMinimum')} value={form.password} onChange={updateField('password')} />
            <PasswordInput required label={t('auth.confirmPassword')} autoComplete="new-password" minLength={12} value={form.confirmPassword} onChange={updateField('confirmPassword')} />
            <PasswordInput required label={t('auth.superAdminSetupToken')} autoComplete="off" hint={t('auth.superAdminSetupTokenHint')} value={form.setupToken} onChange={updateField('setupToken')} />
            {form.password && form.confirmPassword && form.password !== form.confirmPassword && (
              <p role="alert" className="text-sm text-red-700">{t('auth.passwordsDoNotMatch')}</p>
            )}
            {errorMessage && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{errorMessage}</p>}
            <Button className="w-full" type="submit" loading={isSubmitting} disabled={!formIsValid}>
              {t('auth.createSuperAdmin')}
            </Button>
          </form>
        )}

        <p className="mt-5 text-center text-sm text-muted">
          <Link to="/super-admin/login" className="font-semibold text-forest-700 hover:underline">
            {t('auth.superAdminLoginLink')}
          </Link>
        </p>
      </Card>
    </main>
  )
}
