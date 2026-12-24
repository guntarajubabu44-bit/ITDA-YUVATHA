import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '../../app/store'
import { Button, Card, ErrorState, Input, Select, Skeleton, Textarea } from '../../components/ui'
import {
  fetchEligibilityPolicy,
  fetchDistricts,
  fetchMandals,
  fetchStudentPhoto,
  fetchStudentProfile,
  fetchVillages,
  saveStudentProfile,
} from '../schemes/api'

const initialValues = {
  fullName: '',
  mobile: '',
  email: '',
  dateOfBirth: '',
  gender: '',
  category: '',
  education: '',
  districtId: '',
  mandalId: '',
  villageId: '',
  address: '',
}
const maxPhotoSize = 2 * 1024 * 1024

function isAllowedPhoto(file) {
  const extension = file.name.split('.').pop()?.toLowerCase()
  return (
    (file.type === 'image/jpeg' && ['jpg', 'jpeg'].includes(extension)) ||
    (file.type === 'image/png' && extension === 'png')
  )
}

function calculateAge(value) {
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

export default function StudentProfilePage() {
  const { t, i18n } = useTranslation()
  const navigate = useNavigate()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const [values, setValues] = useState(initialValues)
  const [step, setStep] = useState(0)
  const [photo, setPhoto] = useState(null)
  const [photoError, setPhotoError] = useState('')
  const [errors, setErrors] = useState({})
  const [saved, setSaved] = useState(false)
  const [photoPreview, setPhotoPreview] = useState('')

  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
    enabled: Boolean(user),
  })
  const eligibilityPolicyQuery = useQuery({
    queryKey: ['eligibility', 'policy'],
    queryFn: fetchEligibilityPolicy,
  })
  const districtQuery = useQuery({
    queryKey: ['student', 'locations', 'districts'],
    queryFn: fetchDistricts,
  })
  const mandalQuery = useQuery({
    queryKey: ['student', 'locations', 'mandals', values.districtId],
    queryFn: () => fetchMandals(values.districtId),
    enabled: Boolean(values.districtId),
  })
  const villageQuery = useQuery({
    queryKey: ['student', 'locations', 'villages', values.mandalId],
    queryFn: () => fetchVillages(values.mandalId),
    enabled: Boolean(values.mandalId),
  })
  const savedPhotoQuery = useQuery({
    queryKey: ['student', 'profile', 'photo', user?.id],
    queryFn: fetchStudentPhoto,
    enabled: Boolean(profileQuery.data?.photoAvailable),
    staleTime: Infinity,
  })
  const saveMutation = useMutation({
    mutationFn: () => saveStudentProfile(values, photo),
    onSuccess: (profile) => {
      queryClient.setQueryData(['student', 'profile'], profile)
      queryClient.invalidateQueries({ queryKey: ['student', 'profile', 'photo'] })
      queryClient.invalidateQueries({ queryKey: ['schemes'] })
      setPhoto(null)
      setSaved(true)
      setErrors({})
      navigate('/schemes', { replace: true })
    },
  })

  useEffect(() => {
    const profile = profileQuery.data
    if (!profile) return
    const savedValues = {
      fullName: profile.fullName || '',
      mobile: profile.mobile || '',
      email: profile.email || '',
      dateOfBirth: profile.dateOfBirth || '',
      gender: profile.gender || '',
      category: profile.category || '',
      education: profile.education || '',
      districtId: profile.districtId || '',
      mandalId: profile.mandalId || '',
      villageId: profile.villageId || '',
      address: profile.address || '',
    }
    const draftKey = `yuvatha:student-profile-draft:${user?.id || 'current'}`
    try {
      const draft = JSON.parse(window.localStorage.getItem(draftKey) || 'null')
      setValues(draft?.values ? { ...savedValues, ...draft.values } : savedValues)
      setStep(0)
    } catch {
      setValues(savedValues)
    }
  }, [profileQuery.data, user?.id])

  useEffect(() => {
    if (!photo) {
      setPhotoPreview('')
      return undefined
    }
    const url = URL.createObjectURL(photo)
    setPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [photo])

  useEffect(() => {
    if (!savedPhotoQuery.data) return undefined
    const url = URL.createObjectURL(savedPhotoQuery.data)
    setPhotoPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [savedPhotoQuery.data])

  const percent = profileQuery.data?.profileCompletePercent || 0
  const steps = useMemo(
    () => [
      { title: t('studentProfile.steps.personal'), fields: ['fullName', 'dateOfBirth', 'gender'] },
      { title: t('studentProfile.steps.education'), fields: ['category', 'education'] },
      {
        title: t('studentProfile.steps.address'),
        fields: ['districtId', 'mandalId', 'villageId', 'address'],
      },
    ],
    [t],
  )

  if (profileQuery.isLoading || districtQuery.isLoading) {
    return (
      <div
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.loading')}
      >
        <Skeleton className="h-10 w-1/2" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    )
  }
  if (profileQuery.isError || districtQuery.isError) {
    const error = profileQuery.error || districtQuery.error
    return (
      <div className="container-page py-10">
        <ErrorState
          title={t('errors.genericTitle')}
          onRetry={() => {
            profileQuery.refetch()
            districtQuery.refetch()
          }}
        >
          {error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  const updateValue = (field, value) => {
    setValues((current) => {
      const next = { ...current, [field]: value }
      try {
        window.localStorage.setItem(
          `yuvatha:student-profile-draft:${user?.id || 'current'}`,
          JSON.stringify({ values: next, step }),
        )
      } catch {
        // The profile can still be saved when browser storage is unavailable.
      }
      return next
    })
    setErrors((current) => ({ ...current, [field]: '' }))
    setSaved(false)
  }
  const validateStep = () => {
    const required = steps[step].fields
    const nextErrors = {}
    required.forEach((field) => {
      if (!String(values[field] || '').trim()) nextErrors[field] = t('studentProfile.required')
    })
    if (step === 0 && values.dateOfBirth) {
      const age = calculateAge(values.dateOfBirth)
      const minimumAge = eligibilityPolicyQuery.data?.minimumAge ?? 18
      const maximumAge = eligibilityPolicyQuery.data?.maximumAge ?? 30
      if (age === null || age < minimumAge || age > maximumAge) {
        nextErrors.dateOfBirth = `Age must be between ${minimumAge} and ${maximumAge} years.`
      }
    }
    if (step === 2) {
      if (mandalQuery.isError) nextErrors.mandalId = t('errors.network')
      if (villageQuery.isError) nextErrors.villageId = t('errors.network')
    }
    setErrors((current) => ({ ...current, ...nextErrors }))
    return Object.keys(nextErrors).length === 0
  }
  const handleNext = async (event) => {
    event.preventDefault()
    if (!validateStep()) return
    // Earlier steps only advance: the API validates the whole profile, so saving
    // before the later steps' required fields (category, address…) are filled
    // would always be rejected. Progress is kept as a local draft meanwhile.
    if (step < steps.length - 1) {
      const nextStep = step + 1
      setStep(nextStep)
      try {
        window.localStorage.setItem(
          `yuvatha:student-profile-draft:${user?.id || 'current'}`,
          JSON.stringify({ values, step: nextStep }),
        )
      } catch {
        // Continue the wizard even when the browser blocks local storage.
      }
      return
    }
    try {
      await saveMutation.mutateAsync()
      window.localStorage.removeItem(`yuvatha:student-profile-draft:${user?.id || 'current'}`)
    } catch {
      // The mutation error is shown inline and the current step stays open.
    }
  }
  const handlePhotoChange = (event) => {
    const file = event.target.files?.[0]
    setPhotoError('')
    if (!file) return
    if (!isAllowedPhoto(file)) {
      setPhotoError(t('studentProfile.invalidPhotoType'))
      event.target.value = ''
      return
    }
    if (file.size > maxPhotoSize) {
      setPhotoError(t('studentProfile.photoTooLarge'))
      event.target.value = ''
      return
    }
    setPhoto(file)
    setSaved(false)
  }
  const label = (item) => (i18n.language === 'te' && item.nameTe ? item.nameTe : item.name)

  return (
    <div className="container-page max-w-4xl space-y-6 py-8 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('studentProfile.title')}
        </h1>
        <p className="mt-2 leading-7 text-muted">{t('studentProfile.description')}</p>
      </header>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-bold text-ink">{t('studentProfile.completion')}</h2>
            <p className="mt-1 text-sm text-muted">
              {t('studentProfile.percentComplete', { percent })}
            </p>
          </div>
          <span className="text-lg font-extrabold text-forest-800">{percent}%</span>
        </div>
        <div
          className="mt-3 h-3 overflow-hidden rounded-full bg-slate-100"
          role="progressbar"
          aria-label={t('studentProfile.completion')}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent}
        >
          <div
            className="h-full rounded-full bg-forest-600 transition-all"
            style={{ width: `${percent}%` }}
          />
        </div>
      </Card>

      <ol className="grid grid-cols-3 gap-2" aria-label={t('studentProfile.stepsLabel')}>
        {steps.map((item, index) => (
          <li
            key={item.title}
            aria-current={index === step ? 'step' : undefined}
            className={`rounded-xl px-2 py-3 text-center text-xs font-bold sm:px-4 sm:text-sm ${
              index === step ? 'bg-forest-700 text-white' : 'bg-forest-50 text-forest-800'
            }`}
          >
            <span className="block text-xs opacity-75">
              {index + 1} / {steps.length}
            </span>
            {item.title}
          </li>
        ))}
      </ol>

      <Card>
        <form className="space-y-5" onSubmit={handleNext} noValidate>
          {step === 0 && (
            <section
              className="grid gap-4 sm:grid-cols-2"
              aria-labelledby="student-personal-heading"
            >
              <h2
                id="student-personal-heading"
                className="text-xl font-bold text-ink sm:col-span-2"
              >
                {steps[0].title}
              </h2>
              <Input
                label={t('studentProfile.fullName')}
                autoComplete="name"
                value={values.fullName}
                error={errors.fullName}
                onChange={(event) => updateValue('fullName', event.target.value)}
                required
              />
              <Input
                label={t('studentProfile.mobile')}
                type="tel"
                autoComplete="tel"
                value={values.mobile}
                readOnly
                hint={t('studentProfile.verifiedMobile')}
              />
              <Input
                label={t('studentProfile.email')}
                type="email"
                autoComplete="email"
                value={values.email}
                onChange={(event) => updateValue('email', event.target.value)}
              />
              <Input
                label={t('studentProfile.dateOfBirth')}
                type="date"
                value={values.dateOfBirth}
                error={errors.dateOfBirth}
                onChange={(event) => updateValue('dateOfBirth', event.target.value)}
                required
              />
              <Input
                label={t('studentProfile.calculatedAge')}
                type="number"
                value={calculateAge(values.dateOfBirth) ?? ''}
                readOnly
                aria-readonly="true"
                hint={t('studentProfile.calculatedAgeHint')}
              />
              <Select
                label={t('studentProfile.gender')}
                value={values.gender}
                error={errors.gender}
                onChange={(event) => updateValue('gender', event.target.value)}
                placeholder={t('styleguide.choose')}
                options={[
                  { value: 'female', label: t('youth.genders.female') },
                  { value: 'male', label: t('youth.genders.male') },
                  { value: 'other', label: t('studentProfile.other') },
                  { value: 'prefer_not_to_say', label: t('studentProfile.preferNotToSay') },
                ]}
                required
              />
              <div className="sm:col-span-2">
                <label
                  htmlFor="student-profile-photo"
                  className="block text-sm font-semibold text-ink"
                >
                  {t('studentProfile.photo')}
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-4">
                  {photoPreview && (
                    <img
                      src={photoPreview}
                      alt={t('studentProfile.photoPreview')}
                      className="h-20 w-20 rounded-full border border-slate-200 object-cover"
                    />
                  )}
                  <input
                    id="student-profile-photo"
                    type="file"
                    accept=".jpg,.jpeg,.png,image/jpeg,image/png"
                    onChange={handlePhotoChange}
                    className="block min-h-11 max-w-full text-sm text-muted file:mr-3 file:min-h-11 file:rounded-xl file:border-0 file:bg-forest-50 file:px-4 file:font-semibold file:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
                    aria-describedby="student-photo-hint"
                  />
                </div>
                <p id="student-photo-hint" className="mt-1 text-xs text-muted">
                  {t('studentProfile.photoHint')}
                </p>
                {savedPhotoQuery.isError && (
                  <p role="alert" className="mt-2 text-sm text-red-700">
                    {savedPhotoQuery.error?.userMessage || t('errors.network')}{' '}
                    <button
                      type="button"
                      className="font-semibold underline"
                      onClick={() => savedPhotoQuery.refetch()}
                    >
                      {t('styleguide.retry')}
                    </button>
                  </p>
                )}
                {photoError && (
                  <p role="alert" className="mt-2 text-sm text-red-700">
                    {photoError}
                  </p>
                )}
              </div>
            </section>
          )}

          {step === 1 && (
            <section
              className="grid gap-4 sm:grid-cols-2"
              aria-labelledby="student-education-heading"
            >
              <h2
                id="student-education-heading"
                className="text-xl font-bold text-ink sm:col-span-2"
              >
                {steps[1].title}
              </h2>
              <Select
                label={t('studentProfile.category')}
                value={values.category}
                error={errors.category}
                onChange={(event) => updateValue('category', event.target.value)}
                placeholder={t('styleguide.choose')}
                options={['SC', 'ST', 'BC', 'OC'].map((value) => ({
                  value,
                  label: t(`studentProfile.categories.${value}`),
                }))}
                required
              />
              <Input
                label={t('studentProfile.education')}
                value={values.education}
                error={errors.education}
                onChange={(event) => updateValue('education', event.target.value)}
                maxLength={120}
                required
              />
            </section>
          )}

          {step === 2 && (
            <section
              className="grid gap-4 sm:grid-cols-2"
              aria-labelledby="student-address-heading"
            >
              <h2 id="student-address-heading" className="text-xl font-bold text-ink sm:col-span-2">
                {steps[2].title}
              </h2>
              <Select
                label={t('studentProfile.district')}
                value={values.districtId}
                error={errors.districtId}
                onChange={(event) => {
                  updateValue('districtId', event.target.value)
                  updateValue('mandalId', '')
                  updateValue('villageId', '')
                }}
                placeholder={t('styleguide.choose')}
                options={(districtQuery.data || []).map((item) => ({
                  value: item.id,
                  label: item.name,
                }))}
                required
              />
              <Select
                label={t('studentProfile.mandal')}
                value={values.mandalId}
                error={errors.mandalId}
                onChange={(event) => {
                  updateValue('mandalId', event.target.value)
                  updateValue('villageId', '')
                }}
                placeholder={
                  mandalQuery.isLoading ? t('styleguide.loading') : t('styleguide.choose')
                }
                options={(mandalQuery.data || []).map((item) => ({
                  value: item.id,
                  label: label(item),
                }))}
                disabled={!values.districtId || mandalQuery.isLoading || mandalQuery.isError}
                required
              />
              <Select
                label={t('studentProfile.village')}
                value={values.villageId}
                error={errors.villageId}
                onChange={(event) => updateValue('villageId', event.target.value)}
                placeholder={
                  villageQuery.isLoading ? t('styleguide.loading') : t('styleguide.choose')
                }
                options={(villageQuery.data || []).map((item) => ({
                  value: item.id,
                  label: label(item),
                }))}
                disabled={!values.mandalId || villageQuery.isLoading || villageQuery.isError}
                required
              />
              <Textarea
                label={t('studentProfile.address')}
                value={values.address}
                error={errors.address}
                onChange={(event) => updateValue('address', event.target.value)}
                maxLength={500}
                required
                className="sm:col-span-2"
              />
            </section>
          )}

          {(mandalQuery.isError || villageQuery.isError) && step === 2 && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
              {(mandalQuery.error || villageQuery.error)?.userMessage || t('errors.network')}
            </p>
          )}
          {saveMutation.isError && (
            <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
              {saveMutation.error?.userMessage || t('errors.network')}
            </p>
          )}
          {saved && (
            <p role="status" className="rounded-xl bg-forest-50 p-3 text-sm text-forest-800">
              {t('studentProfile.saved')}
            </p>
          )}

          <div className="flex flex-col gap-3 border-t border-slate-100 pt-5 sm:flex-row sm:justify-between">
            {step > 0 ? (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep((current) => current - 1)}
              >
                {t('studentProfile.back')}
              </Button>
            ) : (
              <span />
            )}
            <Button type="submit" loading={saveMutation.isPending} disabled={Boolean(photoError)}>
              {step === steps.length - 1 ? t('studentProfile.save') : t('studentProfile.continue')}
            </Button>
          </div>
        </form>
      </Card>
    </div>
  )
}
