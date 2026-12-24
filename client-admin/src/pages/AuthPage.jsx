import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Leaf, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import api from '../services/axios'
import { useAuthStore } from '../app/store'
import { Button, Card, Input, RadioGroup, Select } from '../components/ui'
import LanguageToggle from '../components/layout/LanguageToggle'
import {
  fetchItda,
  fetchItdaMandals,
  fetchItdas,
  fetchMandalPanchayats,
  fetchPanchayatVillages,
} from '../features/itda/api'
import SearchableLocationSelect from '../features/itda/SearchableLocationSelect'
import { signInAsDemoYouth } from '../features/youth/api'
import { USE_MOCK_API } from '../services/runtimeConfig'

function isValidAdminIdentifier(value) {
  const identifier = value.trim()
  if (!identifier) return false
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(identifier)) return true
  if (/^[A-Za-z0-9][A-Za-z0-9-]{2,31}$/.test(identifier)) return true
  const digits = identifier.replace(/\D/g, '')
  const nationalNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  return /^[6-9]\d{9}$/.test(nationalNumber)
}

function ageAtDate(value) {
  if (!value) return null
  const birthDate = new Date(`${value}T00:00:00`)
  if (Number.isNaN(birthDate.getTime()) || birthDate > new Date()) return null
  const today = new Date()
  return (
    today.getFullYear() -
    birthDate.getFullYear() -
    (today < new Date(today.getFullYear(), birthDate.getMonth(), birthDate.getDate()) ? 1 : 0)
  )
}

function validateSession(data, roles, message) {
  if (!data?.accessToken || !roles.includes(data.user?.role)) throw new Error(message)
  return data
}

function adminDashboardPath(role) {
  if (role === 'state_admin') return '/state-admin/dashboard'
  if (role === 'itda_admin') return '/itda-admin/dashboard'
  return '/admin/dashboard'
}

function locationName(location, language) {
  if (typeof location?.name === 'string') {
    return language === 'te' && location.nameTe ? location.nameTe : location.name
  }
  return location?.name?.[language] || location?.name?.en || location?.nameTe || ''
}

export default function AuthPage() {
  const { t, i18n } = useTranslation()
  const { pathname, search, state: locationState } = useLocation()
  const navigate = useNavigate()
  const setSession = useAuthStore((state) => state.setSession)
  const isRegister = pathname === '/register'
  const isStudentLogin = pathname === '/student/login' || pathname === '/login'
  const isAdminLogin = pathname === '/admin/login'
  const isSuperAdminLogin = pathname === '/super-admin/login'
  const isAdminActivation = pathname === '/admin/activate'
  const [adminRole, setAdminRole] = useState('state_admin')
  const [adminLoading, setAdminLoading] = useState(false)
  const [adminError, setAdminError] = useState('')
  const [adminForm, setAdminForm] = useState({ mobile: '', password: '' })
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
  const [loginForm, setLoginForm] = useState({ mobile: '', password: '' })
  const [registerForm, setRegisterForm] = useState({
    fullName: '',
    mobile: '',
    email: '',
    dateOfBirth: '',
    itdaId: '',
    mandalId: '',
    panchayatId: '',
    villageId: '',
    village: '',
    qualification: '',
    password: '',
  })
  const itdasQuery = useQuery({
    queryKey: ['auth', 'itdas'],
    queryFn: () => fetchItdas({ page: 1, limit: 50 }),
    enabled: isRegister,
  })
  const selectedItdaOption = (itdasQuery.data?.items || []).find(
    (itda) => (itda.locationId || itda.id) === registerForm.itdaId,
  )
  const selectedItdaSlug = selectedItdaOption?.slug || selectedItdaOption?.id || ''
  const legacyItdaQuery = useQuery({
    queryKey: ['auth', 'legacy-itda', selectedItdaSlug],
    queryFn: () => fetchItda(selectedItdaSlug),
    enabled: isRegister && Boolean(selectedItdaSlug),
  })
  const mandalsQuery = useQuery({
    queryKey: ['auth', 'location-mandals', registerForm.itdaId],
    queryFn: () => fetchItdaMandals(registerForm.itdaId),
    enabled: isRegister && Boolean(registerForm.itdaId),
  })
  const normalizedMandals = mandalsQuery.data?.items || []
  const legacyMandals = legacyItdaQuery.data?.mandals || []
  const mandals = normalizedMandals.length
    ? normalizedMandals.map((mandal) => ({
        ...legacyMandals.find((legacyMandal) => legacyMandal.id === mandal.id),
        ...mandal,
      }))
    : legacyMandals
  const selectedMandal = mandals.find((mandal) => mandal.id === registerForm.mandalId)
  const villageDirectoryYear = legacyItdaQuery.data?.villageData?.year
  const hasStaticVillageDirectory = [2011, 2025].includes(villageDirectoryYear)
  const selectedMandalIsNormalized = normalizedMandals.some(
    (mandal) =>
      mandal.id === registerForm.mandalId &&
      (Boolean(mandal.lgdCode) || mandal.hasGramPanchayatHierarchy),
  )
  const panchayatsQuery = useQuery({
    queryKey: ['auth', 'location-panchayats', registerForm.mandalId],
    queryFn: () => fetchMandalPanchayats(registerForm.mandalId),
    enabled: isRegister && selectedMandalIsNormalized && Boolean(registerForm.mandalId),
  })
  const panchayats = panchayatsQuery.data?.items || []
  const selectedPanchayat = panchayats.find(
    (panchayat) => panchayat.id === registerForm.panchayatId,
  )
  const villagesQuery = useQuery({
    queryKey: ['auth', 'location-villages', registerForm.panchayatId],
    queryFn: () => fetchPanchayatVillages(registerForm.panchayatId),
    enabled: isRegister && Boolean(selectedPanchayat),
  })
  const normalizedVillages = villagesQuery.data?.items || []
  const legacyVillageOptions = selectedMandal?.villages || []
  const villages = selectedPanchayat ? normalizedVillages : legacyVillageOptions
  const locationLoading =
    itdasQuery.isLoading ||
    mandalsQuery.isLoading ||
    (normalizedMandals.length === 0 && legacyItdaQuery.isLoading) ||
    (normalizedMandals.length > 0 && panchayatsQuery.isLoading) ||
    (Boolean(selectedPanchayat) && villagesQuery.isLoading)

  const loginAsAdmin = async () => {
    setAdminLoading(true)
    setAdminError('')
    try {
      if (USE_MOCK_API) {
        const { data } = await api.post('/auth/demo-admin', {
          role: isSuperAdminLogin ? 'super_admin' : adminRole,
        })
        if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
        setChallenge({
          ...data,
          roles: isSuperAdminLogin ? ['super_admin'] : ['state_admin', 'itda_admin'],
          destination: isSuperAdminLogin ? '/super-admin/dashboard' : adminDashboardPath(adminRole),
        })
        return
      }

      const { data } = await api.post('/admin-auth/login', {
        identifier: adminForm.mobile.trim(),
        password: adminForm.password,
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
      const roles = isSuperAdminLogin ? ['super_admin'] : [adminRole]
      setSession(validateSession(data, roles, t('auth.invalidSession')))
      navigate(isSuperAdminLogin ? '/super-admin/dashboard' : adminDashboardPath(data.user.role), {
        replace: true,
      })
    } catch (error) {
      setAdminError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setAdminLoading(false)
    }
  }

  const verifyAdminMfa = async () => {
    setAdminLoading(true)
    setAdminError('')
    try {
      const endpoint = adminMfa.setupRequired ? '/admin-auth/2fa/enable' : '/admin-auth/2fa/verify'
      const { data } = await api.post(endpoint, {
        challengeToken: adminMfa.challengeToken,
        code: adminMfaCode,
      })
      const roles = isSuperAdminLogin ? ['super_admin'] : [adminRole]
      setSession(validateSession(data, roles, t('auth.invalidSession')))
      navigate(isSuperAdminLogin ? '/super-admin/dashboard' : adminDashboardPath(data.user.role), {
        replace: true,
      })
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
      const { data } = await api.post('/auth/login', loginForm)
      if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
      setChallenge({ ...data, roles: ['student', 'youth'], destination: '/student/dashboard' })
      setOtpCode('')
      setOtpError('')
    } catch (error) {
      setYouthError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setYouthLoading(false)
    }
  }

  const loginAsDemoYouth = async () => {
    setYouthLoading(true)
    setYouthError('')
    try {
      const data = await signInAsDemoYouth()
      setSession(validateSession(data, ['student', 'youth'], t('auth.invalidSession')))
      navigate('/student/dashboard', { replace: true })
    } catch (error) {
      setYouthError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setYouthLoading(false)
    }
  }

  const registerYouth = async () => {
    setYouthLoading(true)
    setYouthError('')
    try {
      const selectedVillage = selectedPanchayat
        ? normalizedVillages.find((village) => village.id === registerForm.villageId)
        : legacyVillageOptions.find((village) => village.id === registerForm.village)
      const { data } = await api.post('/auth/register', {
        ...registerForm,
        itdaId: selectedItdaOption?.id || registerForm.itdaId,
        itdaCode: selectedItdaOption?.code || registerForm.itdaId,
        mandalName: locationName(selectedMandal, i18n.language),
        panchayatName: locationName(selectedPanchayat, i18n.language),
        village: locationName(selectedVillage, i18n.language),
        ...(hasStaticVillageDirectory && selectedMandal
          ? {
              censusLocation: {
                year: legacyItdaQuery.data.villageData.year,
                mandalCode: selectedMandal.id,
                villageRecordId: selectedVillage?.id || '',
              },
            }
          : {}),
        ...(selectedItdaOption?.locationId && selectedMandalIsNormalized
          ? {
              location: {
                itdaId: selectedItdaOption.locationId,
                mandalId: registerForm.mandalId,
                ...(selectedPanchayat?.type === 'gram_panchayat'
                  ? { gramPanchayatId: registerForm.panchayatId }
                  : { panchayatId: registerForm.panchayatId }),
                villageId: registerForm.villageId,
              },
            }
          : {}),
      })
      if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
      setChallenge({ ...data, roles: ['student', 'youth'], destination: '/student/dashboard' })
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
      setSession(validateSession(data, challenge.roles, t('auth.invalidSession')))
      navigate(challenge.activation ? adminDashboardPath(data.user.role) : challenge.destination, {
        replace: true,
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

  if (challenge) {
    return (
      <main className="container-page relative flex min-h-[65vh] items-center justify-center py-10">
        <div className="absolute right-4 top-4 z-10">
          <LanguageToggle />
        </div>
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
      <main className="container-page relative flex min-h-[65vh] items-center justify-center py-10">
        <div className="absolute right-4 top-4 z-10">
          <LanguageToggle />
        </div>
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
      <main className="container-page relative flex min-h-[65vh] items-center justify-center py-10">
        <div className="absolute right-4 top-4 z-10">
          <LanguageToggle />
        </div>
        <Card className="w-full max-w-lg p-6 sm:p-8">
          <span className="grid h-12 w-12 place-items-center rounded-2xl bg-forest-100 text-forest-700">
            <ShieldCheck className="h-6 w-6" aria-hidden="true" />
          </span>
          <h1 className="mt-5 text-2xl font-extrabold text-ink">
            {isSuperAdminLogin ? 'Super Admin Sign in' : t('auth.adminTitle')}
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted">
            {isSuperAdminLogin
              ? 'Sign in to the Yuvatha super admin dashboard.'
              : t('auth.adminDescription')}
          </p>
          {locationState?.reason === 'timeout' && (
            <p
              role="status"
              className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm leading-6 text-saffron-800"
            >
              {t('workspace.timedOut')}
            </p>
          )}
          {USE_MOCK_API ? (
            <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm leading-6 text-saffron-800">
              {t('auth.demoNotice')}
            </p>
          ) : adminMfa ? (
            <div className="mt-5 space-y-4">
              <p className="text-sm leading-6 text-muted">
                {t(
                  adminMfa.setupRequired
                    ? 'auth.twoFactorSetupDescription'
                    : 'auth.twoFactorDescription',
                )}
              </p>
              {adminMfa.secret && (
                <div className="space-y-2 rounded-xl border border-forest-200 bg-forest-50 p-4">
                  <p className="text-sm font-semibold text-ink">{t('auth.twoFactorSecret')}</p>
                  <code className="block break-all font-mono text-sm">{adminMfa.secret}</code>
                  <details>
                    <summary className="cursor-pointer text-sm font-semibold text-forest-800">
                      {t('auth.twoFactorUri')}
                    </summary>
                    <p className="mt-2 break-all text-xs text-muted">{adminMfa.authenticatorUri}</p>
                  </details>
                </div>
              )}
              <Input
                label={t('auth.authenticatorCode')}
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
                label="Mobile, email, or Login ID"
                type="text"
                value={adminForm.mobile}
                onChange={(event) =>
                  setAdminForm((current) => ({ ...current, mobile: event.target.value }))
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
          {!isSuperAdminLogin && !adminMfa && (
            <div className="mt-5">
              <RadioGroup
                label={t('auth.adminRole')}
                name="admin-role"
                value={adminRole}
                onChange={setAdminRole}
                options={[
                  { value: 'state_admin', label: t('admin.roles.state_admin') },
                  { value: 'itda_admin', label: t('admin.roles.itda_admin') },
                ]}
              />
            </div>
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
                : !isValidAdminIdentifier(adminForm.mobile) || adminForm.password.length < 12)
            }
            onClick={adminMfa ? verifyAdminMfa : loginAsAdmin}
          >
            {adminMfa
              ? t(adminMfa.setupRequired ? 'auth.twoFactorEnable' : 'auth.twoFactorVerify')
              : t('auth.adminContinue')}
          </Button>
          {adminMfa && (
            <Button
              variant="ghost"
              className="mt-2 w-full"
              onClick={() => {
                setAdminMfa(null)
                setAdminMfaCode('')
              }}
            >
              {t('auth.backToSignIn')}
            </Button>
          )}
          {isSuperAdminLogin && (
            <Link
              to="/admin/login"
              className="mt-3 inline-flex min-h-11 items-center font-semibold text-forest-700"
            >
              Administrator sign in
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
    const itdaOptions = (itdasQuery.data?.items || []).map((itda) => ({
      value: itda.locationId || itda.id,
      label: locationName(itda, i18n.language),
    }))
    const mandalOptions = mandals.map((mandal) => ({
      value: mandal.id,
      label: locationName(mandal, i18n.language),
    }))
    const panchayatOptions = panchayats.map((panchayat) => ({
      value: panchayat.id,
      label: locationName(panchayat, i18n.language),
    }))
    const panchayatPlaceholder = hasStaticVillageDirectory
      ? t('auth.panchayatUnavailableDirectory')
      : !selectedMandalIsNormalized
        ? t('auth.locationDataUnavailable')
        : panchayatsQuery.isLoading
          ? t('styleguide.loading')
          : panchayatOptions.length
            ? t('auth.choosePanchayat')
            : t('auth.locationDataUnavailable')
    const villageOptions = villages.map((village) => ({
      value: village.id,
      label: locationName(village, i18n.language),
    }))
    const villageHint = hasStaticVillageDirectory
      ? villageDirectoryYear === 2025
        ? t('auth.villageData2025')
        : registerForm.mandalId === 'chintur-yetapaka'
          ? t('auth.villageData2011Yetapaka')
          : t('auth.villageData2011')
      : undefined
    const panchayatHint = hasStaticVillageDirectory
      ? villageDirectoryYear === 2025
        ? t('auth.villageData2025NoPanchayatMapping')
        : t('auth.villageData2011NoPanchayatMapping')
      : undefined
    const villagePlaceholder = !registerForm.mandalId
      ? t('auth.chooseMandalFirst')
      : locationLoading
        ? t('styleguide.loading')
        : villageOptions.length > 0
          ? t('auth.chooseVillage')
          : selectedMandalIsNormalized
            ? t('auth.locationDataUnavailable')
            : t('auth.villageListUnavailable')
    const locationError =
      itdasQuery.error ||
      mandalsQuery.error ||
      (normalizedMandals.length === 0 ? legacyItdaQuery.error : null) ||
      panchayatsQuery.error ||
      villagesQuery.error
    const locationDataUnavailable =
      Boolean(selectedMandal) &&
      !selectedMandalIsNormalized &&
      panchayats.length === 0 &&
      legacyVillageOptions.length === 0 &&
      !panchayatsQuery.isError
    const normalizedLocationDataUnavailable =
      selectedMandalIsNormalized &&
      !panchayatsQuery.isLoading &&
      !panchayatsQuery.isError &&
      panchayats.length === 0
    const requiresGramPanchayatSelection = Boolean(selectedMandal?.hasGramPanchayatHierarchy)
    const requiresCensusVillageSelection =
      hasStaticVillageDirectory && Boolean(selectedMandal?.villages?.length)
    const qualificationOptions = ['intermediate', 'diploma', 'degree', 'postgraduate'].map(
      (value) => ({
        value,
        label: t(`opportunities.qualifications.${value}`),
      }),
    )
    const age = ageAtDate(registerForm.dateOfBirth)
    const registrationValid = Boolean(
      registerForm.fullName.trim() &&
      isValidMobile(registerForm.mobile) &&
      age >= 18 &&
      age <= 30 &&
      registerForm.itdaId &&
      registerForm.mandalId &&
      (!requiresGramPanchayatSelection || (registerForm.panchayatId && registerForm.villageId)) &&
      (!requiresCensusVillageSelection || registerForm.village) &&
      (!panchayatOptions.length || registerForm.panchayatId) &&
      (!selectedPanchayat || !villageOptions.length || registerForm.villageId) &&
      registerForm.qualification &&
      registerForm.password.length >= 10 &&
      !locationLoading,
    )
    return (
      <main className="container-page relative flex min-h-[65vh] items-center justify-center py-10">
        <div className="absolute right-4 top-4 z-10">
          <LanguageToggle />
        </div>
        <Card className="w-full max-w-2xl p-5 sm:p-8">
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
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Input
              label={t('auth.fullName')}
              value={registerForm.fullName}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, fullName: event.target.value }))
              }
              autoComplete="name"
            />
            <Input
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
            <Input
              label={t('auth.dateOfBirth')}
              type="date"
              value={registerForm.dateOfBirth}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, dateOfBirth: event.target.value }))
              }
            />
            <SearchableLocationSelect
              label={t('auth.itda')}
              searchLabel={t('auth.searchItda')}
              searchPlaceholder={t('auth.searchLocationPlaceholder')}
              value={registerForm.itdaId}
              options={itdaOptions}
              placeholder={itdasQuery.isLoading ? t('styleguide.loading') : t('auth.chooseItda')}
              onChange={(event) =>
                setRegisterForm((current) => ({
                  ...current,
                  itdaId: event.target.value,
                  mandalId: '',
                  panchayatId: '',
                  villageId: '',
                  village: '',
                }))
              }
              disabled={itdasQuery.isLoading || itdasQuery.isError}
            />
            <SearchableLocationSelect
              key={`mandal-${registerForm.itdaId}`}
              label={t('auth.mandal')}
              searchLabel={t('auth.searchMandal')}
              searchPlaceholder={t('auth.searchLocationPlaceholder')}
              value={registerForm.mandalId}
              options={mandalOptions}
              placeholder={locationLoading ? t('styleguide.loading') : t('auth.chooseMandal')}
              onChange={(event) =>
                setRegisterForm((current) => ({
                  ...current,
                  mandalId: event.target.value,
                  panchayatId: '',
                  villageId: '',
                  village: '',
                }))
              }
              disabled={!registerForm.itdaId || locationLoading || Boolean(locationError)}
            />
            <SearchableLocationSelect
              key={`panchayat-${registerForm.mandalId}`}
              label={t('auth.panchayat')}
              searchLabel={t('auth.searchPanchayat')}
              searchPlaceholder={t('auth.searchLocationPlaceholder')}
              value={registerForm.panchayatId}
              options={panchayatOptions}
              placeholder={panchayatPlaceholder}
              onChange={(event) =>
                setRegisterForm((current) => ({
                  ...current,
                  panchayatId: event.target.value,
                  villageId: '',
                  village: '',
                }))
              }
              disabled={
                !selectedMandalIsNormalized ||
                panchayatsQuery.isLoading ||
                panchayatsQuery.isError ||
                panchayatOptions.length === 0
              }
            />
            {panchayatHint && (
              <p className="text-xs leading-5 text-muted sm:col-span-2">{panchayatHint}</p>
            )}
            <SearchableLocationSelect
              key={`village-${registerForm.panchayatId}-${registerForm.mandalId}`}
              label={t('auth.village')}
              searchLabel={t('auth.searchVillage')}
              searchPlaceholder={t('auth.searchLocationPlaceholder')}
              value={selectedPanchayat ? registerForm.villageId : registerForm.village}
              options={villageOptions}
              placeholder={villagePlaceholder}
              onChange={(event) =>
                setRegisterForm((current) =>
                  selectedPanchayat
                    ? { ...current, villageId: event.target.value, village: '' }
                    : { ...current, village: event.target.value, villageId: '' },
                )
              }
              disabled={
                (!selectedPanchayat && !registerForm.mandalId) ||
                locationLoading ||
                villageOptions.length === 0
              }
            />
            {villageHint && (
              <p className="text-xs leading-5 text-muted sm:col-span-2">{villageHint}</p>
            )}
            <Select
              label={t('auth.qualification')}
              value={registerForm.qualification}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, qualification: event.target.value }))
              }
              options={qualificationOptions}
              placeholder={t('auth.chooseQualification')}
            />
            <Input
              label={t('auth.password')}
              type="password"
              autoComplete="new-password"
              minLength={10}
              hint={t('auth.passwordMinimum')}
              value={registerForm.password}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, password: event.target.value }))
              }
            />
          </div>
          {itdasQuery.isError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {itdasQuery.error?.userMessage || t('errors.network')}
            </p>
          )}
          {mandalsQuery.isError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {mandalsQuery.error?.userMessage || t('errors.network')}
            </p>
          )}
          {normalizedMandals.length === 0 && legacyItdaQuery.isError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {legacyItdaQuery.error?.userMessage || t('errors.network')}
            </p>
          )}
          {panchayatsQuery.isError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {panchayatsQuery.error?.userMessage || t('errors.network')}
            </p>
          )}
          {villagesQuery.isError && (
            <p role="alert" className="mt-3 text-sm text-red-700">
              {villagesQuery.error?.userMessage || t('errors.network')}
            </p>
          )}
          {(locationDataUnavailable || normalizedLocationDataUnavailable) && (
            <p className="mt-3 text-xs leading-5 text-muted">{t('auth.locationDataPending')}</p>
          )}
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
            disabled={!registrationValid || Boolean(locationError)}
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
    <main className="container-page relative flex min-h-[65vh] items-center justify-center py-12">
      <div className="absolute right-4 top-4 z-10">
        <LanguageToggle />
      </div>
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
          {t(isStudentLogin ? 'auth.studentLoginDescription' : 'auth.loginDescription')}
        </p>
        {USE_MOCK_API && (
          <p className="mt-4 rounded-xl border border-saffron-200 bg-saffron-50 p-3 text-sm leading-6 text-saffron-800">
            {t('auth.demoNotice')}
          </p>
        )}
        <div className="mt-5 space-y-4">
          <Input
            label={t('auth.mobile')}
            type="tel"
            value={loginForm.mobile}
            onChange={(event) =>
              setLoginForm((current) => ({ ...current, mobile: event.target.value }))
            }
            autoComplete="tel"
            placeholder="+91 90000 00000"
          />
          <Input
            label={t('auth.password')}
            type="password"
            value={loginForm.password}
            onChange={(event) =>
              setLoginForm((current) => ({ ...current, password: event.target.value }))
            }
            autoComplete="current-password"
          />
        </div>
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
          disabled={!isValidMobile(loginForm.mobile) || loginForm.password.length < 10}
          onClick={loginAsYouth}
        >
          {t('nav.login')}
        </Button>
        {USE_MOCK_API && (
          <Button
            variant="ghost"
            className="mt-2 w-full"
            loading={youthLoading}
            onClick={loginAsDemoYouth}
          >
            {t('auth.demoStudentDashboard')}
          </Button>
        )}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 text-sm">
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
