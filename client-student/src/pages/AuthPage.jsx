import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, Leaf, ShieldCheck } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useQuery } from '@tanstack/react-query'
import api from '../services/axios'
import { useAuthStore } from '../app/store'
import { Button, Card, Input, PasswordInput, Select } from '../components/ui'
import {
  fetchItda,
  fetchItdaMandals,
  fetchItdas,
  fetchMandalPanchayats,
  fetchPanchayatVillages,
} from '../features/itda/api'
import { signInAsDemoYouth } from '../features/youth/api'
import { fetchEligibilityPolicy } from '../features/schemes/api'
import { USE_MOCK_API } from '../services/runtimeConfig'

function isValidMobile(value) {
  const digits = value.replace(/\D/g, '')
  const nationalNumber = digits.length === 12 && digits.startsWith('91') ? digits.slice(2) : digits
  return /^[6-9]\d{9}$/.test(nationalNumber)
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value.trim())
}

function isValidLoginIdentifier(value) {
  return isValidMobile(value) || isValidEmail(value)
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

// Local YYYY-MM-DD for today shifted back by whole years and days (for date input min/max).
function isoDateYearsAgo(years, extraDays = 0) {
  const date = new Date()
  date.setFullYear(date.getFullYear() - years)
  date.setDate(date.getDate() + extraDays)
  const pad = (value) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function validateSession(data, roles, message) {
  if (!data?.accessToken || !roles.includes(data.user?.role)) throw new Error(message)
  return data
}

function locationName(location, language) {
  if (typeof location?.name === 'string') {
    return language === 'te' && location.nameTe ? location.nameTe : location.name
  }
  return location?.name?.[language] || location?.name?.en || location?.nameTe || ''
}

export default function AuthPage() {
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const { pathname } = location
  const navigate = useNavigate()
  const setSession = useAuthStore((state) => state.setSession)
  const isRegister = pathname === '/register'
  const isStudentLogin = pathname === '/student/login' || pathname === '/login'
  const [youthLoading, setYouthLoading] = useState(false)
  const [youthError, setYouthError] = useState('')
  const [otpError, setOtpError] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [challenge, setChallenge] = useState(null)
  const [loginForm, setLoginForm] = useState({ identifier: '', password: '' })
  const [loginMode, setLoginMode] = useState('password')
  const [forgotPasswordOpen, setForgotPasswordOpen] = useState(false)
  const [resetCodeSent, setResetCodeSent] = useState(false)
  const [resetForm, setResetForm] = useState({ mobile: '', code: '', newPassword: '' })
  const [resetOtp, setResetOtp] = useState('')
  const [resetError, setResetError] = useState('')
  const [resetSuccess, setResetSuccess] = useState('')
  const [resetLoading, setResetLoading] = useState(false)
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
  const eligibilityPolicyQuery = useQuery({
    queryKey: ['eligibility', 'policy'],
    queryFn: fetchEligibilityPolicy,
    enabled: isRegister,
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

  const loginAsYouth = async () => {
    setYouthLoading(true)
    setYouthError('')
    try {
      const { data } = await api.post('/auth/login', {
        identifier: loginForm.identifier,
        password: loginForm.password,
      })
      if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
      const requestedPath =
        typeof location.state?.from === 'string'
          ? location.state.from
          : location.state?.from?.pathname
      const destination =
        requestedPath?.startsWith('/') && !requestedPath.startsWith('//')
          ? requestedPath
          : '/student/dashboard'
      setChallenge({ ...data, roles: ['student', 'youth'], destination })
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
      const { data } = await api.post('/auth/otp/login', {
        identifier: loginForm.identifier,
      })
      if (!data?.challengeId) throw new Error(t('auth.invalidChallenge'))
      const requestedPath =
        typeof location.state?.from === 'string'
          ? location.state.from
          : location.state?.from?.pathname
      const destination =
        requestedPath?.startsWith('/') && !requestedPath.startsWith('//')
          ? requestedPath
          : '/student/dashboard'
      setChallenge({ ...data, roles: ['student', 'youth'], destination })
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
      const { data } = await api.post('/auth/forgot-password', { mobile: resetForm.mobile })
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
      const { data } = await api.post('/auth/reset-password', {
        mobile: resetForm.mobile,
        code: resetForm.code,
        newPassword: resetForm.newPassword,
      })
      setForgotPasswordOpen(false)
      setResetCodeSent(false)
      setResetForm({ mobile: '', code: '', newPassword: '' })
      setResetOtp('')
      setLoginForm({ identifier: resetForm.mobile, password: '' })
      setResetSuccess(data?.message || t('auth.resetComplete'))
    } catch (error) {
      setResetError(error.userMessage || error.message || t('errors.network'))
    } finally {
      setResetLoading(false)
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
      })
      setSession(validateSession(data, challenge.roles, t('auth.invalidSession')))
      navigate(challenge.destination, { replace: true })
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
      <div className="container-page flex min-h-[65vh] items-center justify-center py-10">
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
            disabled={!/^\d{6}$/.test(otpCode)}
            onClick={verifyOtp}
          >
            {t('auth.verifyContinue')}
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
      </div>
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
    const minimumAge = eligibilityPolicyQuery.data?.minimumAge ?? 18
    const maximumAge = eligibilityPolicyQuery.data?.maximumAge ?? 30
    const registrationValid = Boolean(
      registerForm.fullName.trim() &&
      isValidMobile(registerForm.mobile) &&
      age >= minimumAge &&
      age <= maximumAge &&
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
    // Name the exact fields still blocking "Create account", so a valid password
    // is not mistaken for the problem when another field is empty.
    const missingRegistrationFields = [
      !registerForm.fullName.trim() && t('auth.fullName'),
      !isValidMobile(registerForm.mobile) && t('auth.mobile'),
      !(age >= minimumAge && age <= maximumAge) && t('auth.dateOfBirth'),
      !registerForm.itdaId && t('auth.itda'),
      !registerForm.mandalId && t('auth.mandal'),
      ((requiresGramPanchayatSelection && !registerForm.panchayatId) ||
        (panchayatOptions.length > 0 && !registerForm.panchayatId)) &&
        t('auth.panchayat'),
      ((requiresGramPanchayatSelection && !registerForm.villageId) ||
        (requiresCensusVillageSelection && !registerForm.village) ||
        (selectedPanchayat && villageOptions.length > 0 && !registerForm.villageId)) &&
        t('auth.village'),
      !registerForm.qualification && t('auth.qualification'),
      registerForm.password.length < 10 && t('auth.password'),
    ].filter(Boolean)
    return (
      <div className="container-page flex min-h-[65vh] items-center justify-center py-10">
        <Card className="w-full max-w-2xl p-5 sm:p-8">
          {isRegister && (
            <div className="relative mb-5 grid h-40 grid-cols-[minmax(0,1fr)_3fr_minmax(0,1fr)] overflow-hidden rounded-2xl bg-navy-900 sm:h-52">
              <div
                role="img"
                aria-label={t('auth.registrationStudentPhotoAlt')}
                className="bg-no-repeat"
                style={{
                  backgroundImage: "url('/images/student-registration-reference.png')",
                  backgroundPosition: '0% 74%',
                  backgroundSize: 'auto 125%',
                }}
              />
              <div className="flex flex-col items-center justify-center bg-gradient-to-br from-navy-900 via-forest-900 to-navy-900 px-3 text-center">
                <p className="text-xs font-extrabold uppercase tracking-[0.14em] text-saffron-300">
                  {t('app.name')}
                </p>
                <p className="mt-2 text-base font-extrabold leading-tight text-white sm:text-lg">
                  {t('app.shortTagline')}
                </p>
              </div>
              <div
                role="img"
                aria-label={t('auth.registrationProfessionalPhotoAlt')}
                className="bg-no-repeat"
                style={{
                  backgroundImage: "url('/images/student-registration-reference.png')",
                  backgroundPosition: '100% 74%',
                  backgroundSize: 'auto 125%',
                }}
              />
            </div>
          )}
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
              min={isoDateYearsAgo(maximumAge + 1, 1)}
              max={isoDateYearsAgo(minimumAge)}
              onChange={(event) =>
                setRegisterForm((current) => ({ ...current, dateOfBirth: event.target.value }))
              }
              hint={t('auth.ageBandHint', { min: minimumAge, max: maximumAge })}
            />
            <Input
              label={t('auth.calculatedAge')}
              type="number"
              value={age ?? ''}
              readOnly
              aria-readonly="true"
              hint={t('auth.calculatedAgeHint')}
              error={
                registerForm.dateOfBirth && (age === null || age < minimumAge || age > maximumAge)
                  ? t('auth.ageOutOfRange', { age: age ?? '-', min: minimumAge, max: maximumAge })
                  : undefined
              }
            />
            <Select
              label={t('auth.itda')}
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
            <Input
              label={t('auth.district')}
              value={selectedItdaOption?.district || ''}
              readOnly
              aria-readonly="true"
            />
            <Select
              key={`mandal-${registerForm.itdaId}`}
              label={t('auth.mandal')}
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
            {/* Shown only for mandals with official Gram Panchayat data; elsewhere the
                student picks the village directly after the mandal. */}
            {selectedMandalIsNormalized && (
              <Select
                key={`panchayat-${registerForm.mandalId}`}
                label={t('auth.panchayat')}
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
                  panchayatsQuery.isLoading ||
                  panchayatsQuery.isError ||
                  panchayatOptions.length === 0
                }
              />
            )}
            {panchayatHint && (
              <p className="text-xs leading-5 text-muted sm:col-span-2">{panchayatHint}</p>
            )}
            <Select
              key={`village-${registerForm.panchayatId}-${registerForm.mandalId}`}
              label={t('auth.village')}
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
              error={
                registerForm.password && registerForm.password.length < 10
                  ? t('auth.passwordTooShort', { count: registerForm.password.length })
                  : undefined
              }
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
          {!registrationValid && !locationLoading && missingRegistrationFields.length > 0 && (
            <p className="mt-2 text-sm font-semibold leading-6 text-saffron-800">
              {t('auth.stillNeeded', { fields: missingRegistrationFields.join(', ') })}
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
      </div>
    )
  }

  if (forgotPasswordOpen) {
    return (
      <div className="container-page flex min-h-[65vh] items-center justify-center py-12">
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
              label={t('auth.mobile')}
              type="tel"
              autoComplete="tel"
              value={resetForm.mobile}
              onChange={(event) =>
                setResetForm((current) => ({ ...current, mobile: event.target.value }))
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
                <Input
                  label={t('auth.newPassword')}
                  type="password"
                  autoComplete="new-password"
                  minLength={10}
                  value={resetForm.newPassword}
                  onChange={(event) =>
                    setResetForm((current) => ({ ...current, newPassword: event.target.value }))
                  }
                  hint={t('auth.passwordMinimum')}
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
                ? !/^\d{6}$/.test(resetForm.code) || resetForm.newPassword.length < 10
                : !isValidMobile(resetForm.mobile)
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
              setResetForm({ mobile: '', code: '', newPassword: '' })
            }}
          >
            {t('auth.backToSignIn')}
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="container-page flex min-h-[65vh] items-center justify-center py-12">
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
            (loginMode === 'password' && loginForm.password.length < 10)
          }
          onClick={loginMode === 'password' ? loginAsYouth : loginWithOtp}
        >
          {t(loginMode === 'otp' ? 'auth.sendLoginOtp' : 'nav.login')}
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
          <div className="flex flex-wrap gap-3">
            {loginMode === 'password' && (
              <button
                type="button"
                className="min-h-11 inline-flex items-center font-semibold text-forest-700 hover:underline"
                onClick={() => {
                  setResetForm({ mobile: '', code: '', newPassword: '' })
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
            onClick={() => setResetSuccess('')}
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
    </div>
  )
}
