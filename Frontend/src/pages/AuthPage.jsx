import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Leaf, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import api from '../services/axios'
import { useAuthStore } from '../app/store'
import { Button, Card, Input, PasswordInput, RadioGroup } from '../components/ui'
import { USE_MOCK_API } from '../services/runtimeConfig'

function isValidMobile(value) {
  const digits = value.replace(/\D/g, '')
  const nationalNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  return /^[6-9]\d{9}$/.test(nationalNumber)
}

function isValidLoginIdentifier(value) {
  const identifier = value.trim()
  return isValidMobile(identifier) || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)
}

function isValidAdminIdentifier(value) {
  const identifier = value.trim()
  const internationalMobile = identifier.replace(/[\s().-]/g, '')
  return (
    isValidLoginIdentifier(identifier) ||
    /^\+[1-9]\d{7,14}$/.test(internationalMobile) ||
    /^[a-z0-9][a-z0-9-]{2,31}$/i.test(identifier)
  )
}

function validateSession(data, roles, message) {
  if (!data?.accessToken || !roles.includes(data.user?.role)) throw new Error(message)
  return data
}

export default function AuthPage() {
  const { t } = useTranslation()
  const location = useLocation()
  const { pathname, search } = location
  const navigate = useNavigate()
  const setSession = useAuthStore((state) => state.setSession)
  const isRegister = pathname === '/register'
  const isStudentLogin = pathname === '/student/login' || pathname === '/login'
  const isAdminLogin = pathname === '/admin/login'
  const isSuperAdminLogin = pathname === '/super-admin/login'
  const isAdminActivation = pathname === '/admin/activate'
  const [adminRole, setAdminRole] = useState(() =>
    isSuperAdminLogin ? 'super_admin' : 'state_admin',
  )
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminForm, setAdminForm] = useState({ identifier: '', password: '', rememberMe: false })
  const [adminMfa, setAdminMfa] = useState(null)
  const [adminMfaCode, setAdminMfaCode] = useState('')
  const [youthLoading, setYouthLoading] = useState(false)
  const [youthError, setYouthError] = useState('')
  const [otpError, setOtpError] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [challenge, setChallenge] = useState(() => {
    const challengeId = new URLSearchParams(search).get('challengeId')
    return isAdminActivation && challengeId
      ? {
          challengeId,
          roles: ['state_admin', 'itda_admin'],
          destination: '/admin/dashboard',
          activation: true,
        }
      : null
  })
  const [activationPassword, setActivationPassword] = useState('')
  const [loginForm, setLoginForm] = useState({ identifier: '', password: '' })
  const [loginMode, setLoginMode] = useState('password')
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false)
  const [resetCodeSent, setResetCodeSent] = useState(false)
  const [resetForm, setResetForm] = useState({ identifier: '', code: '', newPassword: '' })
  const [resetOtp, setResetOtp] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetSuccess, setResetSuccess] = useState('')
  const [resetLoading, setResetLoading] = useState(false)
  const [registerForm, setRegisterForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    password: '',
  })

  useEffect(() => {
    setAdminRole(isSuperAdminLogin ? 'super_admin' : 'state_admin')
  }, [isSuperAdminLogin])

  const loginAsAdmin = async () => {
    setAdminLoading(true)
    setAdminError('')
    try {
      const roles = [adminRole]
      const destination =
        adminRole === 'super_admin' ? '/super-admin/dashboard' : '/admin/dashboard'
      if (USE_MOCK_API) {
        const { data } = await api.post('/auth/demo-admin', {
          role: adminRole,
        })
        if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
        setChallenge({ ...data, roles, destination })
        setOtpCode('')
        setOtpError('')
        return
      }

      const { data } = await api.post('/admin-auth/login', {
        identifier: adminForm.identifier,
        password: adminForm.password,
        role: adminRole,
        rememberMe: adminForm.rememberMe,
      })
      if (data?.requiresTwoFactor && data.challengeToken) {
        const nextChallenge = {
          challengeToken: data.challengeToken,
          setupRequired: Boolean(data.setupRequired),
        }
        if (nextChallenge.setupRequired) {
          const setup = await api.post('/admin-auth/2fa/setup', {
            challengeToken: data.challengeToken,
          })
          nextChallenge.secret = setup.data.secret
          nextChallenge.authenticatorUri = setup.data.authenticatorUri
        }
        setAdminMfa(nextChallenge)
        setAdminMfaCode('')
        return
      }

      setSession(validateSession(data, roles, t('auth.invalidSession')))
      navigate(destination, { replace: true })
    } catch (error) {
      setAdminError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setAdminLoading(false)
    }
  }

  const verifyAdminMfa = async () => {
    if (!adminMfa) return
    setAdminLoading(true)
    setAdminError('')
    try {
      const endpoint = adminMfa.setupRequired ? '/admin-auth/2fa/enable' : '/admin-auth/2fa/verify'
      const { data } = await api.post(endpoint, {
        challengeToken: adminMfa.challengeToken,
        code: adminMfaCode,
      })
      const roles = [adminRole]
      const destination =
        adminRole === 'super_admin' ? '/super-admin/dashboard' : '/admin/dashboard'
      setSession(validateSession(data, roles, t('auth.invalidSession')))
      navigate(destination, { replace: true })
    } catch (error) {
      setAdminError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setAdminLoading(false)
    }
  }

  const loginAsYouth = async () => {
    setYouthLoading(true)
    setYouthError('')
    try {
      const { data } = await api.post('/auth/login', {
        identifier: loginForm.identifier,
        password: loginForm.password,
      })
      if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
      const from =
        typeof location.state?.from === 'string'
          ? location.state.from
          : location.state?.from?.pathname
      const destination =
        from?.startsWith('/') && !from.startsWith('//') ? from : '/student/dashboard'
      setChallenge({ ...data, purpose: 'login', roles: ['student', 'youth'], destination })
      setOtpCode('')
      setOtpError('')
      setLoginForm((current) => ({ ...current, password: '' }))
    } catch (error) {
      setYouthError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setYouthLoading(false)
    }
  }

  const loginWithOtp = async () => {
    setYouthLoading(true)
    setYouthError('')
    try {
      const { data } = await api.post('/auth/otp/login', { identifier: loginForm.identifier })
      if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
      const from =
        typeof location.state?.from === 'string'
          ? location.state.from
          : location.state?.from?.pathname
      const destination =
        from?.startsWith('/') && !from.startsWith('//') ? from : '/student/dashboard'
      setChallenge({ ...data, purpose: 'login', roles: ['student', 'youth'], destination })
      setOtpCode('')
      setOtpError('')
    } catch (error) {
      setYouthError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setYouthLoading(false)
    }
  }

  const requestPasswordReset = async () => {
    setResetLoading(true)
    setResetError('')
    setResetSuccess('')
    setResetForm((current) => ({ ...current, code: '' }))
    try {
      const isAdminReset = isAdminLogin || isSuperAdminLogin
      const { data } = isAdminReset
        ? await api.post('/admin-auth/forgot-password', { identifier: resetForm.identifier })
        : await api.post('/auth/forgot-password', { mobile: resetForm.identifier })
      setResetOtp(data?.testOtp || '')
      setResetCodeSent(true)
      setResetSuccess(data?.message || t('auth.resetCodeSent'))
    } catch (error) {
      setResetError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setResetLoading(false)
    }
  }

  const resetPassword = async () => {
    setResetLoading(true)
    setResetError('')
    try {
      const isAdminReset = isAdminLogin || isSuperAdminLogin
      const { data } = isAdminReset
        ? await api.post('/admin-auth/reset-password', {
            identifier: resetForm.identifier,
            code: resetForm.code,
            newPassword: resetForm.newPassword,
          })
        : await api.post('/auth/reset-password', {
            mobile: resetForm.identifier,
            code: resetForm.code,
            newPassword: resetForm.newPassword,
          })
      setForgotPasswordOpen(false)
      setResetCodeSent(false)
      setResetForm({ identifier: '', code: '', newPassword: '' })
      setResetOtp('')
      if (isAdminReset) {
        setAdminForm({ identifier: resetForm.identifier, password: '', rememberMe: false })
      } else {
        setLoginForm({ identifier: resetForm.identifier, password: '' })
      }
      setResetSuccess(data?.message || t('auth.resetComplete'))
    } catch (error) {
      setResetError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setResetLoading(false)
    }
  }
  const registerYouth = async () => {
    setYouthLoading(true)
    setYouthError('')
    try {
      const { data } = await api.post('/auth/register', registerForm)
      if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
      setChallenge({
        ...data,
        purpose: 'register',
        roles: ['student', 'youth'],
        destination: '/login',
      })
      setOtpCode('')
      setOtpError('')
    } catch (error) {
      setYouthError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setYouthLoading(false)
    }
  }

  const verifyOtp = async () => {
    if (!challenge || !/^\d{6}$/.test(otpCode)) return
    setYouthLoading(true)
    setOtpError('')
    try {
      const { data } = await api.post('/auth/otp/verify', {
        challengeId: challenge.challengeId,
        code: otpCode,
        ...(challenge.activation ? { password: activationPassword } : {}),
      })
      if (challenge.purpose === 'register') {
        if (!data?.registered) throw new Error(t('auth.invalidChallenge'))
        setChallenge(null)
        setOtpCode('')
        setRegisterForm({ fullName: '', mobile: '', email: '', password: '' })
        navigate('/login', { replace: true, state: { registered: true } })
        return
      }
      setSession(validateSession(data, challenge.roles, t('auth.invalidSession')))
      const needsProfile = data.user?.profileComplete === false
      navigate(needsProfile ? '/profile' : challenge.destination, {
        replace: true,
        ...(needsProfile ? { state: { completeProfile: true } } : {}),
      })
    } catch (error) {
      setOtpError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setYouthLoading(false)
    }
  }

  const resendOtp = async () => {
    if (!challenge) return
    setYouthLoading(true)
    setOtpError('')
    try {
      const { data } = await api.post('/auth/otp/retry', { challengeId: challenge.challengeId })
      setChallenge((current) => ({ ...current, ...data }))
      setOtpCode('')
    } catch (error) {
      setOtpError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setYouthLoading(false)
    }
  }

  if (forgotPasswordOpen) {
    return (
      <main className="container-page flex min-h-[65vh] items-center justify-center py-12">
        <Card className="w-full max-w-lg p-7 sm:p-10">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-ink">
            {t(resetCodeSent ? 'auth.resetPasswordTitle' : 'auth.forgotPasswordTitle')}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">{t('auth.forgotPasswordDescription')}</p>
          {resetSuccess && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-800"
            >
              {resetSuccess}
            </p>
          )}
          {resetOtp && (
            <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm text-saffron-800">
              {t('auth.testOtp', { code: resetOtp })}
            </p>
          )}
          <div className="mt-5 space-y-4">
            <Input
              label={
                isAdminLogin || isSuperAdminLogin ? t('auth.adminIdentifier') : t('auth.mobile')
              }
              type="text"
              autoComplete="username"
              value={resetForm.identifier}
              onChange={(event) =>
                setResetForm((current) => ({ ...current, identifier: event.target.value }))
              }
              disabled={resetCodeSent}
            />
            {resetCodeSent && (
              <>
                <Input
                  label={t('auth.resetOtp')}
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={resetForm.code}
                  onChange={(event) =>
                    setResetForm((current) => ({
                      ...current,
                      code: event.target.value.replace(/\D/g, '').slice(0, 6),
                    }))
                  }
                />
                <PasswordInput
                  label={t('auth.newPassword')}
                  autoComplete="new-password"
                  minLength={isAdminLogin || isSuperAdminLogin ? 12 : 10}
                  value={resetForm.newPassword}
                  onChange={(event) =>
                    setResetForm((current) => ({ ...current, newPassword: event.target.value }))
                  }
                  hint={t(
                    isAdminLogin || isSuperAdminLogin
                      ? 'auth.adminPasswordMinimum'
                      : 'auth.passwordMinimum',
                  )}
                />
              </>
            )}
          </div>
          {resetError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {resetError}
            </p>
          )}
          <Button
            className="mt-5 w-full"
            loading={resetLoading}
            disabled={
              resetCodeSent
                ? !/^\d{6}$/.test(resetForm.code) ||
                  resetForm.newPassword.length < (isAdminLogin || isSuperAdminLogin ? 12 : 10)
                : isAdminLogin || isSuperAdminLogin
                  ? !isValidAdminIdentifier(resetForm.identifier)
                  : !isValidMobile(resetForm.identifier)
            }
            onClick={resetCodeSent ? resetPassword : requestPasswordReset}
          >
            {t(resetCodeSent ? 'auth.resetPassword' : 'auth.sendResetCode')}
          </Button>
          {resetCodeSent && (
            <Button
              variant="ghost"
              className="mt-2 w-full"
              loading={resetLoading}
              onClick={requestPasswordReset}
            >
              {t('auth.resendResetCode')}
            </Button>
          )}
          <Button
            variant="ghost"
            className="mt-2 w-full"
            onClick={() => {
              setForgotPasswordOpen(false)
              setResetCodeSent(false)
              setResetError('')
              setResetSuccess('')
              setResetOtp('')
              setResetForm({ identifier: '', code: '', newPassword: '' })
            }}
          >
            {t('auth.backToSignIn')}
          </Button>
        </Card>
      </main>
    )
  }

  if (challenge) {
    return (
      <main className="container-page flex min-h-[65vh] items-center justify-center py-10">
        <Card className="w-full max-w-lg p-6 sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-ink">{t('auth.verifyTitle')}</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{t('auth.verifyDescription')}</p>
          {challenge.testOtp && (
            <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm text-saffron-800">
              {t('auth.testOtp', { code: challenge.testOtp })}
            </p>
          )}
          <div className="mt-5">
            <Input
              label={t('auth.otp')}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={otpCode}
              onChange={(event) => setOtpCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
            />
          </div>
          {challenge.activation && (
            <div className="mt-4">
              <Input
                label={t('auth.password')}
                type="password"
                autoComplete="new-password"
                minLength={10}
                value={activationPassword}
                onChange={(event) => setActivationPassword(event.target.value)}
              />
            </div>
          )}
          {otpError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {otpError}
            </p>
          )}
          <Button
            className="mt-5 w-full"
            loading={youthLoading}
            disabled={
              !/^\d{6}$/.test(otpCode) || (challenge.activation && activationPassword.length < 10)
            }
            onClick={verifyOtp}
          >
            {t(challenge.activation ? 'auth.activateAccount' : 'auth.verifyContinue')}
          </Button>
          <Button
            variant="ghost"
            className="mt-2 w-full"
            loading={youthLoading}
            onClick={resendOtp}
          >
            {t('auth.resendOtp')}
          </Button>
          <Button
            variant="ghost"
            className="mt-2 w-full"
            onClick={() => {
              setChallenge(null)
              setOtpCode('')
              setOtpError('')
            }}
          >
            {t('auth.backToSignIn')}
          </Button>
        </Card>
      </main>
    )
  }

  if (isAdminActivation) {
    return (
      <main className="container-page flex min-h-[65vh] items-center justify-center py-10">
        <Card className="w-full max-w-lg p-6 sm:p-8">
          <h1 className="text-2xl font-extrabold text-ink">{t('auth.activateTitle')}</h1>
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {t('auth.invalidChallenge')}
          </p>
          <Link
            to="/admin/login"
            className="mt-4 inline-flex min-h-11 items-center font-semibold text-forest-800"
          >
            {t('auth.backToSignIn')}
          </Link>
        </Card>
      </main>
    )
  }

  if (isAdminLogin || isSuperAdminLogin) {
    return (
      <main className="container-page flex min-h-[65vh] items-center justify-center py-10">
        <Card className="w-full max-w-lg p-6 sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-ink">{t('auth.adminTitle')}</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{t('auth.adminDescription')}</p>
          {location.state?.superAdminRegistered && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-800"
            >
              {t('auth.superAdminRegistrationSuccess')}
              {location.state.loginId && (
                <>
                  {' '}
                  Login ID: <strong>{location.state.loginId}</strong>.
                </>
              )}
            </p>
          )}
          {resetSuccess && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-800"
            >
              {resetSuccess}
            </p>
          )}
          {USE_MOCK_API ? (
            <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm leading-6 text-saffron-800">
              {t('auth.demoNotice')}
            </p>
          ) : adminMfa ? (
            <div className="mt-5 space-y-4">
              <p className="text-sm leading-6 text-muted">
                {adminMfa.setupRequired
                  ? 'Reveal the setup key only to add it to an authenticator app, then enter its current six-digit code. It is not sent by SMS or email.'
                  : 'Enter the current six-digit code from your authenticator app.'}
              </p>
              {adminMfa.secret && (
                <div className="space-y-2 rounded-xl border border-forest-200 bg-forest-50 p-4">
                  <details>
                    <summary className="cursor-pointer text-sm font-semibold text-forest-800">
                      Show authenticator setup key
                    </summary>
                    <code className="mt-2 block break-all font-mono text-sm">
                      {adminMfa.secret}
                    </code>
                  </details>
                  {adminMfa.authenticatorUri && (
                    <details>
                      <summary className="cursor-pointer text-sm font-semibold text-forest-800">
                        Show setup URI
                      </summary>
                      <p className="mt-2 break-all text-xs text-muted">
                        {adminMfa.authenticatorUri}
                      </p>
                    </details>
                  )}
                </div>
              )}
              <Input
                label="Authenticator code"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                value={adminMfaCode}
                onChange={(event) =>
                  setAdminMfaCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                }
              />
            </div>
          ) : (
            <div className="mt-5 space-y-4">
              <Input
                label={t('auth.adminIdentifier')}
                type="text"
                value={adminForm.identifier}
                onChange={(event) =>
                  setAdminForm((current) => ({ ...current, identifier: event.target.value }))
                }
                autoComplete="username"
              />
              <Input
                label={t('auth.password')}
                type="password"
                value={adminForm.password}
                onChange={(event) =>
                  setAdminForm((current) => ({ ...current, password: event.target.value }))
                }
                autoComplete="current-password"
              />
            </div>
          )}
          {!adminMfa && (
            <div className="mt-5">
              <RadioGroup
                label={t('auth.adminRole')}
                name="admin-role"
                value={adminRole}
                onChange={setAdminRole}
                options={[
                  { value: 'super_admin', label: t('admin.roles.super_admin') },
                  { value: 'state_admin', label: t('admin.roles.state_admin') },
                  { value: 'itda_admin', label: t('admin.roles.itda_admin') },
                ]}
              />
            </div>
          )}
          {!adminMfa && (
            <label className="mt-4 flex min-h-11 items-center gap-2 text-sm font-medium text-slate-700">
              <input
                type="checkbox"
                checked={adminForm.rememberMe}
                onChange={(event) =>
                  setAdminForm((current) => ({ ...current, rememberMe: event.target.checked }))
                }
                className="h-4 w-4 rounded border-slate-300 text-forest-700 focus:ring-forest-600"
              />
              {t('auth.rememberMe')}
            </label>
          )}
          {adminError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {adminError}
            </p>
          )}
          <Button
            className="mt-5 w-full"
            loading={adminLoading}
            disabled={
              !USE_MOCK_API &&
              (adminMfa
                ? !/^\d{6}$/.test(adminMfaCode)
                : !isValidAdminIdentifier(adminForm.identifier) || adminForm.password.length < 10)
            }
            onClick={adminMfa ? verifyAdminMfa : loginAsAdmin}
          >
            {adminMfa
              ? adminMfa.setupRequired
                ? 'Enable two-factor authentication'
                : 'Verify code'
              : t('auth.adminContinue')}
          </Button>
          {!adminMfa && (
            <button
              type="button"
              className="mt-2 min-h-11 w-full font-semibold text-forest-700 hover:underline"
              onClick={() => {
                setResetForm({ identifier: adminForm.identifier, code: '', newPassword: '' })
                setResetCodeSent(false)
                setResetError('')
                setResetSuccess('')
                setResetOtp('')
                setForgotPasswordOpen(true)
              }}
            >
              {t('auth.forgotPasswordTitle')}
            </button>
          )}
          {adminMfa && (
            <Button
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => {
                setAdminMfa(null)
                setAdminMfaCode('')
                setAdminError('')
              }}
            >
              {t('auth.backToSignIn')}
            </Button>
          )}
          {adminRole === 'super_admin' && (
            <Link
              to="/super-admin/register"
              className="mt-2 inline-flex min-h-11 items-center font-semibold text-forest-700"
            >
              {t('auth.superAdminRegisterLink')}
            </Link>
          )}
          <Link
            to="/"
            className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            {t('auth.backHome')}
          </Link>
        </Card>
      </main>
    )
  }

  if (isRegister) {
    const registrationValid = Boolean(
      registerForm.fullName.trim().length >= 2 &&
      isValidMobile(registerForm.mobile) &&
      (!registerForm.email.trim() ||
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(registerForm.email.trim())) &&
      registerForm.password.length >= 10,
    )
    return (
      <main className="container-page flex min-h-[65vh] items-center justify-center py-10">
        <Card className="w-full max-w-lg p-5 sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
            <Leaf className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-4 text-2xl font-extrabold text-ink">{t('auth.registerTitle')}</h1>
          <p className="mt-2 text-sm leading-6 text-muted">{t('auth.registerDescription')}</p>
          {USE_MOCK_API && (
            <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm leading-6 text-saffron-800">
              {t('auth.demoNotice')}
            </p>
          )}
          <div className="mt-5 space-y-4">
            <Input
              required
              label={t('auth.fullName')}
              value={registerForm.fullName}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, fullName: event.target.value }))
              }
              autoComplete="name"
            />
            <Input
              required
              label={t('auth.mobile')}
              type="tel"
              value={registerForm.mobile}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, mobile: event.target.value }))
              }
              autoComplete="tel"
              placeholder="+91 90000 00000"
            />
            <Input
              label={t('auth.email')}
              type="email"
              value={registerForm.email}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, email: event.target.value }))
              }
              autoComplete="email"
            />
            <PasswordInput
              required
              label={t('auth.password')}
              autoComplete="new-password"
              minLength={10}
              hint={t('auth.passwordMinimum')}
              value={registerForm.password}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, password: event.target.value }))
              }
            />
          </div>
          {!registrationValid && (
            <p className="mt-3 text-xs leading-5 text-muted">
              {t('auth.registrationRequirements')}
            </p>
          )}
          {youthError && (
            <p
              role="alert"
              className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
            >
              {youthError}
            </p>
          )}
          <Button
            className="mt-5 w-full"
            loading={youthLoading}
            disabled={!registrationValid}
            onClick={registerYouth}
          >
            {t('auth.createAccount')}
          </Button>
          <p className="mt-4 text-center text-sm text-muted">
            {t('auth.haveAccount')}{' '}
            <Link to="/login" className="font-bold text-forest-700">
              {t('nav.login')}
            </Link>
          </p>
        </Card>
      </main>
    )
  }

  return (
    <main className="container-page flex min-h-[65vh] items-center justify-center py-12">
      <Card className="w-full max-w-lg p-7 sm:p-10">
        <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
          <Leaf className="h-6 w-6" aria-hidden="true" />
        </span>
        {isStudentLogin && (
          <p className="mt-5 text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
            {t('auth.studentPortal')}
          </p>
        )}
        <h1 className={`${isStudentLogin ? 'mt-2' : 'mt-5'} text-2xl font-extrabold text-ink`}>
          {t(isStudentLogin ? 'auth.studentLoginTitle' : 'auth.loginTitle')}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">
          {t(
            loginMode === 'otp'
              ? 'auth.otpLoginDescription'
              : isStudentLogin
                ? 'auth.studentLoginDescription'
                : 'auth.loginDescription',
          )}
        </p>
        {location.state?.registered && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-800"
          >
            {t('auth.registrationSuccess')}
          </p>
        )}
        {USE_MOCK_API && (
          <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm leading-6 text-saffron-800">
            {t('auth.demoNotice')}
          </p>
        )}
        <div className="mt-5 space-y-4">
          <Input
            label={t('auth.mobileOrEmail')}
            type="text"
            value={loginForm.identifier}
            onChange={(event) =>
              setLoginForm((current) => ({ ...current, identifier: event.target.value }))
            }
            autoComplete="username"
            placeholder={t('auth.mobileOrEmailPlaceholder')}
          />
          {loginMode === 'password' && (
            <PasswordInput
              label={t('auth.password')}
              value={loginForm.password}
              onChange={(event) =>
                setLoginForm((current) => ({ ...current, password: event.target.value }))
              }
              autoComplete="current-password"
              hint={USE_MOCK_API ? undefined : t('auth.passwordMinimum')}
            />
          )}
        </div>
        {youthError && (
          <p
            role="alert"
            className="mt-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
          >
            {youthError}
          </p>
        )}
        {resetSuccess && (
          <p
            role="status"
            className="mt-4 rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-800"
          >
            {resetSuccess}
          </p>
        )}
        <Button
          className="mt-5 w-full"
          loading={youthLoading}
          disabled={
            !isValidLoginIdentifier(loginForm.identifier) ||
            (loginMode === 'password' &&
              (USE_MOCK_API ? !loginForm.password.trim() : loginForm.password.length < 10))
          }
          onClick={loginMode === 'password' ? loginAsYouth : loginWithOtp}
        >
          {t(loginMode === 'otp' ? 'auth.sendLoginOtp' : 'nav.login')}
        </Button>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
          <div className="flex flex-wrap gap-3">
            {loginMode === 'password' && (
              <button
                type="button"
                className="min-h-11 inline-flex items-center font-semibold text-forest-700 hover:underline"
                onClick={() => {
                  setResetForm({ identifier: '', code: '', newPassword: '' })
                  setResetCodeSent(false)
                  setResetError('')
                  setResetSuccess('')
                  setForgotPasswordOpen(true)
                }}
              >
                {t('auth.forgotPasswordTitle')}
              </button>
            )}
            <button
              type="button"
              className="min-h-11 inline-flex items-center font-semibold text-forest-700 hover:underline"
              onClick={() => {
                setLoginMode((current) => (current === 'password' ? 'otp' : 'password'))
                setLoginForm((current) => ({ ...current, password: '' }))
                setYouthError('')
              }}
            >
              {t(loginMode === 'password' ? 'auth.useOtpLogin' : 'auth.usePasswordLogin')}
            </button>
          </div>
          <Link
            to="/register"
            className="min-h-11 inline-flex items-center font-bold text-forest-700"
          >
            {t('auth.createAccount')}
          </Link>
        </div>
        <Link
          to="/"
          className="mt-6 inline-flex min-h-11 items-center gap-2 rounded-xl px-2 text-sm font-semibold text-forest-800 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        >
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          {t('auth.backHome')}
        </Link>
      </Card>
    </main>
  )
}
