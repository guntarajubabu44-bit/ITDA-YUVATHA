import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Button, Input, Select, Skeleton, Stepper } from '@yuvatha/ui'
import { useAuthStore } from '../../app/store'
import {
  fetchDistricts,
  fetchEligibilityPolicy,
  fetchMandals,
  fetchVillages,
  saveStudentProfile,
} from '../../features/schemes/api'
import { errorMessage, LinkButton, PageHeader, QueryError } from '../components/Bits'
import { EDUCATION_LEVELS } from '../components/SchemeFinder'
import { formatDate, formatTime, useNextTranslation } from '../i18n'
import { deleteDraft, draftKey, loadDraft, saveDraft } from '../lib/drafts'
import { useDebouncedEffect, useOnline } from '../lib/hooks'
import { keys, useProfile } from '../lib/queries'
import { ageOn } from '@yuvatha/shared/eligibility'

export const PROFILE_STEPS = ['personal', 'background', 'location', 'photo', 'review']
const GENDERS = ['female', 'male', 'other', 'prefer_not_to_say']
const CATEGORIES = ['ST', 'SC', 'BC', 'OC']
const PHOTO_TYPES = ['image/jpeg', 'image/png']
export const MAX_FILE_BYTES = 2 * 1024 * 1024
const blank = {
  fullName: '',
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

function valuesFromProfile(profile) {
  if (!profile) return blank
  return Object.fromEntries(Object.keys(blank).map((field) => [field, profile[field] || '']))
}

// Validation mirrors PATCH /api/student/profile so problems show before the request is sent.
export function validateStep(step, values, photo, policy, t) {
  const errors = {}
  const label = (field) => t(`profile.fields.${field}`).toLocaleLowerCase()
  const need = (field, kind = 'required') => {
    if (!String(values[field] || '').trim())
      errors[field] = t(`profile.errors.${kind}`, { field: label(field) })
  }
  if (step === 'personal') {
    need('fullName')
    if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email.trim())) {
      errors.email = t('profile.errors.email')
    }
    need('dateOfBirth')
    if (values.dateOfBirth) {
      const age = ageOn(values.dateOfBirth)
      if (age === null || age < policy.min || age > policy.max) {
        errors.dateOfBirth = t('profile.errors.age', policy)
      }
    }
    need('gender', 'choose')
  }
  if (step === 'background') {
    need('category', 'choose')
    need('education', 'choose')
  }
  if (step === 'location') {
    need('districtId', 'choose')
    need('mandalId', 'choose')
    need('villageId', 'choose')
    need('address')
  }
  if (step === 'photo' && photo) {
    if (!PHOTO_TYPES.includes(photo.type)) errors.photo = t('profile.errors.photoType')
    else if (photo.size > MAX_FILE_BYTES) errors.photo = t('profile.errors.photoSize')
  }
  return errors
}

function ErrorSummary({ errors, summaryRef }) {
  const { t } = useNextTranslation()
  const entries = Object.entries(errors)
  if (!entries.length) return null
  return (
    <div
      aria-labelledby="error-summary-title"
      className="mb-6 rounded-2xl border-2 border-danger bg-danger/5 p-4 outline-none"
      ref={summaryRef}
      role="alert"
      tabIndex={-1}
    >
      <h2 className="font-bold text-text-primary" id="error-summary-title">
        {t('profile.errorSummary')}
      </h2>
      <ul className="mt-2 grid gap-1">
        {entries.map(([field, message]) => (
          <li key={field}>
            <a className="font-medium text-danger underline" href={`#field-${field}`}>
              {message}
            </a>
          </li>
        ))}
      </ul>
    </div>
  )
}

function placeName(place, language) {
  return language === 'te' && place.nameTe ? place.nameTe : place.name
}

export default function ProfileWizard() {
  const { t, i18n } = useNextTranslation()
  const userId = useAuthStore((state) => state.user?.id)
  const queryClient = useQueryClient()
  const online = useOnline()
  const profileQuery = useProfile()
  const policyQuery = useQuery({
    queryKey: ['eligibility', 'policy'],
    queryFn: fetchEligibilityPolicy,
  })
  const policy = {
    min: policyQuery.data?.minimumAge ?? 18,
    max: policyQuery.data?.maximumAge ?? 30,
  }
  const key = draftKey('profile', userId)
  const [values, setValues] = useState(blank)
  const [photo, setPhoto] = useState(null)
  const [step, setStep] = useState(0)
  const [errors, setErrors] = useState({})
  const [ready, setReady] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [restoredAt, setRestoredAt] = useState('')
  const [savedDraftAt, setSavedDraftAt] = useState('')
  const [saveState, setSaveState] = useState({ status: 'idle', message: '' })
  const summaryRef = useRef(null)
  const headingRef = useRef(null)
  const stepName = PROFILE_STEPS[step]

  // Start from the server profile, then apply any unsaved draft from this device.
  useEffect(() => {
    if (!profileQuery.isSuccess || ready) return
    let active = true
    loadDraft(key).then((draft) => {
      if (!active) return
      const base = valuesFromProfile(profileQuery.data)
      if (draft?.value) {
        setValues({ ...base, ...draft.value.values })
        setPhoto(draft.value.photo || null)
        setStep(Math.min(draft.value.step || 0, PROFILE_STEPS.length - 1))
        setRestoredAt(draft.savedAt)
        setDirty(true)
      } else {
        setValues(base)
      }
      setReady(true)
    })
    return () => {
      active = false
    }
  }, [key, profileQuery.data, profileQuery.isSuccess, ready])

  const draftValue = useMemo(() => ({ values, photo, step }), [values, photo, step])
  useDebouncedEffect(
    draftValue,
    async (value) => {
      const record = await saveDraft(key, value)
      setSavedDraftAt(record.savedAt)
    },
    500,
    ready && dirty,
  )

  useEffect(() => {
    if (Object.keys(errors).length) summaryRef.current?.focus()
  }, [errors])

  const districtsQuery = useQuery({
    queryKey: ['student-locations', 'districts'],
    queryFn: fetchDistricts,
  })
  const mandalsQuery = useQuery({
    queryKey: ['student-locations', 'mandals', values.districtId],
    queryFn: () => fetchMandals(values.districtId),
    enabled: Boolean(values.districtId),
  })
  const villagesQuery = useQuery({
    queryKey: ['student-locations', 'villages', values.mandalId],
    queryFn: () => fetchVillages(values.mandalId),
    enabled: Boolean(values.mandalId),
  })

  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : ''), [photo])
  useEffect(() => () => photoUrl && URL.revokeObjectURL(photoUrl), [photoUrl])

  const update = (field, value) => {
    setDirty(true)
    setSaveState({ status: 'idle', message: '' })
    setValues((current) => {
      const next = { ...current, [field]: value }
      // Cascading selects: a new district clears mandal and village; a new mandal clears village.
      if (field === 'districtId') Object.assign(next, { mandalId: '', villageId: '' })
      if (field === 'mandalId') next.villageId = ''
      return next
    })
    if (errors[field]) setErrors(({ [field]: _removed, ...rest }) => rest)
  }

  const goTo = (index) => {
    setStep(index)
    setErrors({})
    setDirty(true)
    window.requestAnimationFrame(() => headingRef.current?.focus())
  }

  const next = () => {
    const found = validateStep(stepName, values, photo, policy, t)
    setErrors(found)
    if (!Object.keys(found).length) goTo(step + 1)
  }

  const save = async () => {
    for (const name of PROFILE_STEPS) {
      const found = validateStep(name, values, photo, policy, t)
      if (Object.keys(found).length) {
        setStep(PROFILE_STEPS.indexOf(name))
        setErrors(found)
        return
      }
    }
    if (!online) {
      setSaveState({ status: 'error', message: t('profile.offlineSave') })
      return
    }
    setSaveState({ status: 'saving', message: '' })
    try {
      const saved = await saveStudentProfile(
        {
          ...values,
          fullName: values.fullName.trim(),
          email: values.email.trim(),
          address: values.address.trim(),
        },
        photo,
      )
      queryClient.setQueryData(keys.profile, saved)
      await deleteDraft(key)
      setDirty(false)
      setPhoto(null)
      setRestoredAt('')
      setSavedDraftAt('')
      setSaveState({ status: 'saved', message: t('profile.saved') })
    } catch (error) {
      setSaveState({ status: 'error', message: errorMessage(error, t) })
    }
  }

  const discardDraft = async () => {
    await deleteDraft(key)
    setValues(valuesFromProfile(profileQuery.data))
    setPhoto(null)
    setStep(0)
    setDirty(false)
    setRestoredAt('')
    setSavedDraftAt('')
  }

  if (profileQuery.isLoading || (profileQuery.isSuccess && !ready)) {
    return (
      <div className="container py-6">
        <Skeleton lines={6} />
      </div>
    )
  }
  if (profileQuery.isError) {
    return (
      <div className="container py-6">
        <QueryError error={profileQuery.error} onRetry={() => profileQuery.refetch()} />
      </div>
    )
  }

  const educationChoices =
    EDUCATION_LEVELS.includes(values.education) || !values.education
      ? EDUCATION_LEVELS
      : [values.education, ...EDUCATION_LEVELS]
  const village = (villagesQuery.data || []).find((item) => item.id === values.villageId)
  const lookup = (items, id) => {
    const found = (items || []).find((item) => item.id === id)
    return found ? placeName(found, i18n.language) : ''
  }
  const reviewRows = [
    ['personal', 'fullName', values.fullName],
    ['personal', 'email', values.email || '—'],
    [
      'personal',
      'dateOfBirth',
      values.dateOfBirth ? formatDate(values.dateOfBirth, i18n.language) : '',
    ],
    ['personal', 'gender', values.gender ? t(`profile.gender.${values.gender}`) : ''],
    ['background', 'category', values.category],
    [
      'background',
      'education',
      values.education
        ? t(`profile.education.${values.education}`, { defaultValue: values.education })
        : '',
    ],
    [
      'location',
      'district',
      lookup(districtsQuery.data, values.districtId) || profileQuery.data?.districtName,
    ],
    [
      'location',
      'mandal',
      lookup(mandalsQuery.data, values.mandalId) || profileQuery.data?.mandalName,
    ],
    [
      'location',
      'village',
      lookup(villagesQuery.data, values.villageId) || profileQuery.data?.villageName,
    ],
    ['location', 'address', values.address],
  ]

  return (
    <div className="container max-w-2xl py-6">
      <PageHeader intro={t('profile.intro')} title={t('profile.title')} />

      {restoredAt && (
        <div
          className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-turmeric-50 p-4 text-ink"
          role="status"
        >
          <p>{t('profile.draftRestored', { time: formatTime(restoredAt, i18n.language) })}</p>
          <Button onClick={discardDraft} variant="secondary">
            {t('profile.discardDraft')}
          </Button>
        </div>
      )}

      <div className="mb-6 overflow-x-auto pb-1">
        <Stepper
          currentStep={step}
          label={t('profile.stepsLabel')}
          onStepChange={(index) => index < step && goTo(index)}
          steps={PROFILE_STEPS.map((id) => ({ id, label: t(`profile.steps.${id}`) }))}
        />
      </div>

      <ErrorSummary errors={errors} summaryRef={summaryRef} />

      <form
        className="grid gap-5 rounded-3xl border border-border bg-surface p-5 sm:p-6"
        noValidate
        onSubmit={(event) => {
          event.preventDefault()
          if (stepName === 'review') save()
          else next()
        }}
      >
        <h2 className="font-heading text-xl font-bold outline-none" ref={headingRef} tabIndex={-1}>
          <span className="block text-sm font-semibold text-text-secondary">
            {t('profile.stepOf', { current: step + 1, total: PROFILE_STEPS.length })}
          </span>
          {t(`profile.steps.${stepName}`)}
        </h2>

        {stepName === 'personal' && (
          <>
            <Input
              autoComplete="name"
              error={errors.fullName}
              id="field-fullName"
              label={t('profile.fields.fullName')}
              onChange={(event) => update('fullName', event.target.value)}
              value={values.fullName}
            />
            <Input
              autoComplete="email"
              error={errors.email}
              hint={t('profile.fields.emailHint')}
              id="field-email"
              inputMode="email"
              label={t('profile.fields.email')}
              onChange={(event) => update('email', event.target.value)}
              type="email"
              value={values.email}
            />
            <Input
              error={errors.dateOfBirth}
              hint={t('profile.fields.dateOfBirthHint', policy)}
              id="field-dateOfBirth"
              label={t('profile.fields.dateOfBirth')}
              max={new Date().toISOString().slice(0, 10)}
              onChange={(event) => update('dateOfBirth', event.target.value)}
              type="date"
              value={values.dateOfBirth}
            />
            <Select
              error={errors.gender}
              id="field-gender"
              label={t('profile.fields.gender')}
              onChange={(event) => update('gender', event.target.value)}
              value={values.gender}
            >
              <option value="">{t('profile.choose')}</option>
              {GENDERS.map((value) => (
                <option key={value} value={value}>
                  {t(`profile.gender.${value}`)}
                </option>
              ))}
            </Select>
          </>
        )}

        {stepName === 'background' && (
          <>
            <Select
              error={errors.category}
              id="field-category"
              label={t('profile.fields.category')}
              onChange={(event) => update('category', event.target.value)}
              value={values.category}
            >
              <option value="">{t('profile.choose')}</option>
              {CATEGORIES.map((value) => (
                <option key={value} value={value}>
                  {t(`categories.${value}`)}
                </option>
              ))}
            </Select>
            <Select
              error={errors.education}
              id="field-education"
              label={t('profile.fields.education')}
              onChange={(event) => update('education', event.target.value)}
              value={values.education}
            >
              <option value="">{t('profile.choose')}</option>
              {educationChoices.map((value) => (
                <option key={value} value={value}>
                  {t(`profile.education.${value}`, { defaultValue: value })}
                </option>
              ))}
            </Select>
          </>
        )}

        {stepName === 'location' && (
          <>
            <Select
              error={errors.districtId}
              id="field-districtId"
              label={t('profile.fields.district')}
              onChange={(event) => update('districtId', event.target.value)}
              value={values.districtId}
            >
              <option value="">
                {districtsQuery.isLoading ? t('common.loading') : t('profile.choose')}
              </option>
              {(districtsQuery.data || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {placeName(item, i18n.language)}
                </option>
              ))}
            </Select>
            <Select
              disabled={!values.districtId}
              error={errors.mandalId}
              id="field-mandalId"
              label={t('profile.fields.mandal')}
              onChange={(event) => update('mandalId', event.target.value)}
              value={values.mandalId}
            >
              <option value="">
                {!values.districtId
                  ? t('profile.chooseDistrictFirst')
                  : mandalsQuery.isLoading
                    ? t('common.loading')
                    : t('profile.choose')}
              </option>
              {(mandalsQuery.data || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {placeName(item, i18n.language)}
                </option>
              ))}
            </Select>
            <Select
              disabled={!values.mandalId}
              error={errors.villageId}
              id="field-villageId"
              label={t('profile.fields.village')}
              onChange={(event) => update('villageId', event.target.value)}
              value={values.villageId}
            >
              <option value="">
                {!values.mandalId
                  ? t('profile.chooseMandalFirst')
                  : villagesQuery.isLoading
                    ? t('common.loading')
                    : t('profile.choose')}
              </option>
              {(villagesQuery.data || []).map((item) => (
                <option key={item.id} value={item.id}>
                  {placeName(item, i18n.language)}
                </option>
              ))}
            </Select>
            {(mandalsQuery.isError || villagesQuery.isError || districtsQuery.isError) && (
              <QueryError
                error={mandalsQuery.error || villagesQuery.error || districtsQuery.error}
                onRetry={() => {
                  districtsQuery.refetch()
                  if (values.districtId) mandalsQuery.refetch()
                  if (values.mandalId) villagesQuery.refetch()
                }}
              />
            )}
            <div className="grid gap-1.5">
              <label className="text-sm font-semibold text-text-primary" htmlFor="field-address">
                {t('profile.fields.address')}
              </label>
              <p className="text-sm text-text-secondary" id="field-address-hint">
                {t('profile.fields.addressHint')}
              </p>
              <textarea
                aria-describedby={`field-address-hint${errors.address ? ' field-address-error' : ''}`}
                aria-invalid={errors.address ? true : undefined}
                autoComplete="street-address"
                className="min-h-24 w-full rounded-xl border border-border bg-surface px-3 py-2 text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                id="field-address"
                maxLength={500}
                onChange={(event) => update('address', event.target.value)}
                value={values.address}
              />
              {errors.address && (
                <p className="text-sm font-medium text-danger" id="field-address-error">
                  {errors.address}
                </p>
              )}
            </div>
            {village &&
              profileQuery.data?.villageId === village.id &&
              profileQuery.data?.itdaName && (
                <p className="text-sm text-text-secondary">
                  {t('profile.itdaAssigned', { name: profileQuery.data.itdaName })}
                </p>
              )}
          </>
        )}

        {stepName === 'photo' && (
          <div className="grid gap-3">
            {profileQuery.data?.photoAvailable && !photo && (
              <p className="text-text-secondary">{t('profile.photo.current')}</p>
            )}
            <div className="grid gap-1.5">
              <label className="text-sm font-semibold text-text-primary" htmlFor="field-photo">
                {t('profile.photo.label')}
              </label>
              <p className="text-sm text-text-secondary" id="field-photo-hint">
                {t('profile.photo.hint')}
              </p>
              <input
                accept="image/jpeg,image/png"
                aria-describedby="field-photo-hint"
                className="min-h-touch text-sm file:mr-3 file:min-h-touch file:rounded-xl file:border-0 file:bg-forest-100 file:px-4 file:font-semibold file:text-forest-900"
                id="field-photo"
                onChange={(event) => {
                  const file = event.target.files?.[0] || null
                  setDirty(true)
                  setPhoto(file)
                  setErrors(file ? validateStep('photo', values, file, policy, t) : {})
                  event.target.value = ''
                }}
                type="file"
              />
              {errors.photo && <p className="text-sm font-medium text-danger">{errors.photo}</p>}
            </div>
            {photoUrl && (
              <div className="flex items-center gap-4">
                <img
                  alt={t('profile.photo.preview')}
                  className="h-24 w-24 rounded-2xl object-cover"
                  src={photoUrl}
                />
                <Button
                  onClick={() => {
                    setPhoto(null)
                    setErrors({})
                  }}
                  variant="secondary"
                >
                  {t('profile.photo.remove')}
                </Button>
              </div>
            )}
          </div>
        )}

        {stepName === 'review' && (
          <div className="grid gap-4">
            <dl className="divide-y divide-border rounded-2xl border border-border">
              {reviewRows.map(([group, field, value]) => (
                <div
                  className="grid grid-cols-[1fr_auto] gap-x-3 gap-y-0.5 p-3 sm:grid-cols-[10rem_1fr_auto]"
                  key={field}
                >
                  <dt className="text-sm font-semibold text-text-secondary">
                    {t(`profile.fields.${field}`)}
                  </dt>
                  <dd className="col-start-1 text-text-primary sm:col-start-2">{value || '—'}</dd>
                  <dd className="col-start-2 row-span-2 row-start-1 self-center sm:col-start-3 sm:row-span-1">
                    <button
                      className="min-h-touch rounded-lg px-2 text-sm font-semibold text-forest-800 underline dark:text-forest-200"
                      onClick={() => goTo(PROFILE_STEPS.indexOf(group))}
                      type="button"
                    >
                      {t('common.edit')}
                      <span className="sr-only"> {t(`profile.fields.${field}`)}</span>
                    </button>
                  </dd>
                </div>
              ))}
              <div className="grid grid-cols-[1fr_auto] gap-x-3 p-3 sm:grid-cols-[10rem_1fr_auto]">
                <dt className="text-sm font-semibold text-text-secondary">
                  {t('profile.steps.photo')}
                </dt>
                <dd className="col-start-1 text-text-primary sm:col-start-2">
                  {photo
                    ? t('profile.review.photoNew')
                    : profileQuery.data?.photoAvailable
                      ? t('profile.photo.current')
                      : t('profile.review.photoNone')}
                </dd>
              </div>
            </dl>
          </div>
        )}

        <div aria-live="polite" className="min-h-6 text-sm">
          {saveState.status === 'saved' && (
            <p className="font-semibold text-forest-800 dark:text-forest-200">
              {saveState.message}
            </p>
          )}
          {saveState.status === 'error' && (
            <p className="font-semibold text-danger" role="alert">
              {saveState.message}
            </p>
          )}
          {saveState.status !== 'saved' && savedDraftAt && (
            <p className="text-text-secondary">
              {t('profile.draftSaved', { time: formatTime(savedDraftAt, i18n.language) })}
            </p>
          )}
        </div>

        <div className="flex flex-wrap gap-3">
          {step > 0 && (
            <Button onClick={() => goTo(step - 1)} variant="secondary">
              {t('common.back')}
            </Button>
          )}
          {stepName === 'review' ? (
            saveState.status === 'saved' ? (
              <LinkButton to="/home">{t('common.goHome')}</LinkButton>
            ) : (
              <Button disabled={saveState.status === 'saving'} type="submit">
                {saveState.status === 'saving' ? t('profile.saving') : t('profile.save')}
              </Button>
            )
          ) : (
            <Button type="submit">{t('common.next')}</Button>
          )}
        </div>
      </form>
    </div>
  )
}
