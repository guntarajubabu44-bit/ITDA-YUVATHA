import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import {
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  DatePicker,
  ErrorState,
  Input,
  MultiSelect,
  Select,
  Textarea,
} from '../../components/ui'
import { createAdminOpportunity, estimateAdminRecipients } from './api'
import {
  fetchItdaMandals,
  fetchItdas,
  fetchMandalPanchayats,
  fetchPanchayatVillages,
} from '../itda/api'
import { adminItdaLabel, adminItdaScope } from './utils'

const CHANNELS = ['dashboard', 'sms', 'whatsapp', 'email', 'push']
const QUALIFICATIONS = ['10th', 'intermediate', 'diploma', 'degree', 'postgraduate']
const INTERESTS = [
  'group1',
  'group2',
  'group3',
  'group4',
  'upsc-appsc',
  'banking',
  'skill-development',
  'jobs',
  'apprenticeships',
  'job-fairs',
  'sports-leadership',
]
const TYPES = ['training', 'job', 'exam', 'skill', 'notification']

export default function AdminOpportunityFormPage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const isStateAdmin = user?.role === 'state_admin'
  const scopeId = adminItdaScope(user)
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [step, setStep] = useState(0)
  const [confirmOpen, setConfirmOpen] = useState(false)
  const [errorMessage, setErrorMessage] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [debouncedTarget, setDebouncedTarget] = useState(null)
  const [form, setForm] = useState({
    title: '',
    type: 'training',
    description: '',
    startDate: '',
    endDate: '',
    deadline: '',
    seats: '',
    document: null,
    targeting: {
      itdaIds: scopeId ? [scopeId] : [],
      mandalIds: [],
      panchayatIds: [],
      gramPanchayatIds: [],
      villageIds: [],
      ageMin: 18,
      ageMax: 30,
      qualifications: [],
      interests: [],
      gender: '',
    },
    channels: ['dashboard'],
    schedule: 'now',
    scheduledAt: '',
  })

  const itdasQuery = useQuery({
    queryKey: ['admin', 'itda-options'],
    queryFn: () => fetchItdas({ page: 1, limit: 50 }),
    enabled: isStateAdmin,
  })
  const selectedItdaIds = isStateAdmin ? form.targeting.itdaIds : scopeId ? [scopeId] : []
  const mandalsQuery = useQuery({
    queryKey: ['admin', 'create-mandals', user?.id, selectedItdaIds],
    queryFn: async () => {
      const responses = await Promise.all(selectedItdaIds.map((id) => fetchItdaMandals(id)))
      return { items: responses.flatMap((response) => response.items || []) }
    },
    enabled: Boolean(selectedItdaIds.length || isStateAdmin),
  })
  const selectedMandalIds = form.targeting.mandalIds
  const panchayatsQuery = useQuery({
    queryKey: ['admin', 'create-panchayats', selectedMandalIds],
    queryFn: async () => {
      const responses = await Promise.all(selectedMandalIds.map((id) => fetchMandalPanchayats(id)))
      return responses.flatMap((response) => response.items || [])
    },
    enabled: selectedMandalIds.length > 0,
  })
  const selectedPanchayatIds = [...form.targeting.panchayatIds, ...form.targeting.gramPanchayatIds]
  const villagesQuery = useQuery({
    queryKey: ['admin', 'create-villages', selectedPanchayatIds],
    queryFn: async () => {
      const responses = await Promise.all(
        selectedPanchayatIds.map((id) => fetchPanchayatVillages(id)),
      )
      return responses.flatMap((response) => response.items || [])
    },
    enabled: selectedPanchayatIds.length > 0,
  })
  const historicalVillageOptions = (mandalsQuery.data?.items || [])
    .filter((mandal) => selectedMandalIds.includes(mandal.id))
    .flatMap((mandal) =>
      (mandal.villages || []).map((village) => ({
        ...village,
        name: `${village.name} — ${mandal.name}`,
      })),
    )

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedTarget(form.targeting), 300)
    return () => window.clearTimeout(timer)
  }, [form.targeting])

  const recipientQuery = useQuery({
    queryKey: ['admin', 'recipient-estimate', user?.id, debouncedTarget],
    queryFn: () => estimateAdminRecipients(user, debouncedTarget),
    enabled: Boolean(debouncedTarget && (!isStateAdmin || debouncedTarget.itdaIds.length)),
    staleTime: 10_000,
  })

  const createMutation = useMutation({
    mutationFn: () =>
      createAdminOpportunity(user, {
        ...form,
        seats: form.seats ? Number(form.seats) : null,
        targeting: { ...form.targeting, itdaIds: selectedItdaIds },
        scheduledAt: form.schedule === 'later' ? form.scheduledAt : null,
      }),
    onSuccess: (response) => {
      queryClient.invalidateQueries({ queryKey: ['admin', 'opportunities'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'trainings'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
      setConfirmOpen(false)
      if (form.type === 'training' || form.type === 'notification') {
        setSuccessMessage(
          t('admin.create.targetedDeliveryComplete', {
            count: response.notificationCount ?? response.recipientCount ?? 0,
          }),
        )
      } else {
        navigate('/admin/manage')
      }
    },
    onError: (error) => {
      setConfirmOpen(false)
      setErrorMessage(error.userMessage || t('errors.genericBody'))
    },
  })

  const itdaOptions = useMemo(
    () => (itdasQuery.data?.items || []).map((item) => ({ value: item.id, label: item.name })),
    [itdasQuery.data],
  )
  const mandalOptions = useMemo(
    () => (mandalsQuery.data?.items || []).map((item) => ({ value: item.id, label: item.name })),
    [mandalsQuery.data],
  )
  const panchayatOptions = useMemo(
    () =>
      (panchayatsQuery.data || []).map((item) => ({
        value: item.id,
        label: item.name,
        type: item.type,
      })),
    [panchayatsQuery.data],
  )
  const villageOptions = useMemo(() => {
    const items = selectedPanchayatIds.length ? villagesQuery.data || [] : historicalVillageOptions
    return items.map((item) => ({ value: item.id, label: item.name }))
  }, [historicalVillageOptions, selectedPanchayatIds.length, villagesQuery.data])
  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }))
  const updateTarget = (key, value) =>
    setForm((current) => ({
      ...current,
      targeting: {
        ...current.targeting,
        [key]: value,
        ...(key === 'itdaIds'
          ? { mandalIds: [], panchayatIds: [], gramPanchayatIds: [], villageIds: [] }
          : {}),
        ...(key === 'mandalIds' ? { panchayatIds: [], gramPanchayatIds: [], villageIds: [] } : {}),
        ...(['panchayatIds', 'gramPanchayatIds'].includes(key) ? { villageIds: [] } : {}),
      },
    }))
  const updateAge = (key, value) => {
    const age = Number(value)
    setForm((current) => {
      const targeting = { ...current.targeting, [key]: age }
      if (key === 'ageMin' && age > targeting.ageMax) targeting.ageMax = age
      if (key === 'ageMax' && age < targeting.ageMin) targeting.ageMin = age
      return { ...current, targeting }
    })
  }
  const toggleChannel = (channel, enabled) =>
    updateForm(
      'channels',
      enabled
        ? [...new Set([...form.channels, channel])]
        : form.channels.filter((item) => item !== channel),
    )
  const handleFile = (file) => {
    if (file && file.type !== 'application/pdf') {
      setErrorMessage(t('admin.create.pdfOnly'))
      updateForm('document', null)
      return
    }
    setErrorMessage('')
    updateForm('document', file)
  }
  const nextStep = () => {
    if (step === 0 && (!form.title.trim() || !form.description.trim())) {
      setErrorMessage(t('admin.create.requiredDetails'))
      return
    }
    if (step === 1 && isStateAdmin && form.targeting.itdaIds.length === 0) {
      setErrorMessage(t('admin.create.chooseItda'))
      return
    }
    setErrorMessage('')
    setStep((current) => Math.min(2, current + 1))
  }
  const submit = () => {
    if (!form.channels.length) {
      setErrorMessage(t('admin.create.chooseDeliveryChannel'))
      return
    }
    if (
      (form.type === 'training' || form.type === 'notification') &&
      (form.schedule !== 'now' || form.channels.some((channel) => channel !== 'dashboard'))
    ) {
      setErrorMessage(t('admin.create.targetedDeliveryDashboardOnly'))
      return
    }
    if (form.schedule === 'later' && !form.scheduledAt) {
      setErrorMessage(t('admin.create.scheduleRequired'))
      return
    }
    setErrorMessage('')
    setConfirmOpen(true)
  }

  if (
    (isStateAdmin && itdasQuery.isError) ||
    mandalsQuery.isError ||
    panchayatsQuery.isError ||
    villagesQuery.isError
  ) {
    const error =
      itdasQuery.error || mandalsQuery.error || panchayatsQuery.error || villagesQuery.error
    return (
      <ErrorState
        title={t('errors.genericTitle')}
        onRetry={() => {
          itdasQuery.refetch()
          mandalsQuery.refetch()
          panchayatsQuery.refetch()
          villagesQuery.refetch()
        }}
      >
        {error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }

  const opportunityTypeOptions = TYPES.map((value) => ({
    value,
    label: t(`admin.create.types.${value}`),
  }))
  const qualificationOptions = QUALIFICATIONS.map((value) => ({
    value,
    label: t(`opportunities.qualifications.${value}`, { defaultValue: value }),
  }))
  const interestOptions = INTERESTS.map((value) => ({ value, label: t(`categories.${value}`) }))
  const channelOptions = CHANNELS.map((value) => ({
    value,
    label: t(`notifications.channels.${value}`),
  }))

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('admin.brand')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('admin.create.title')}
        </h1>
        <p className="mt-2 text-muted">{t('admin.create.description')}</p>
      </header>
      <div className="flex flex-wrap gap-2" aria-label={t('admin.create.steps')}>
        {['details', 'targeting', 'delivery'].map((key, index) => (
          <span
            key={key}
            className={`rounded-full px-3 py-1.5 text-sm font-semibold ${step === index ? 'bg-forest-700 text-white' : 'bg-forest-100 text-forest-900'}`}
          >
            {index + 1}. {t(`admin.create.step.${key}`)}
          </span>
        ))}
      </div>
      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {errorMessage}
        </p>
      )}
      {successMessage && (
        <p
          role="status"
          className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-950"
        >
          {successMessage}
        </p>
      )}

      {step === 0 && (
        <Card className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={t('admin.create.titleField')}
              required
              value={form.title}
              onChange={(event) => updateForm('title', event.target.value)}
            />
            <Select
              label={t('admin.create.type')}
              value={form.type}
              options={opportunityTypeOptions}
              onChange={(event) => updateForm('type', event.target.value)}
            />
          </div>
          <Textarea
            label={t('admin.create.descriptionField')}
            required
            value={form.description}
            onChange={(event) => updateForm('description', event.target.value)}
          />
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <DatePicker
              label={t('admin.create.startDate')}
              value={form.startDate}
              onChange={(event) => updateForm('startDate', event.target.value)}
            />
            <DatePicker
              label={t('admin.create.endDate')}
              value={form.endDate}
              onChange={(event) => updateForm('endDate', event.target.value)}
            />
            <DatePicker
              label={t('admin.create.deadline')}
              value={form.deadline}
              onChange={(event) => updateForm('deadline', event.target.value)}
            />
            <Input
              type="number"
              label={t('admin.create.seats')}
              min="1"
              value={form.seats}
              onChange={(event) => updateForm('seats', event.target.value)}
            />
            <div className="space-y-2">
              <label htmlFor="admin-pdf" className="block text-sm font-semibold text-ink">
                {t('admin.create.pdf')}
              </label>
              <input
                id="admin-pdf"
                type="file"
                accept="application/pdf,.pdf"
                onChange={(event) => handleFile(event.target.files?.[0] || null)}
                className="min-h-12 w-full rounded-xl border border-slate-300 bg-white p-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
              />
              {form.document && <p className="text-xs text-muted">{form.document.name}</p>}
            </div>
          </div>
        </Card>
      )}

      {step === 1 && (
        <div className="space-y-4">
          <Card className="space-y-4">
            <h2 className="text-lg font-bold text-ink">{t('admin.create.targetingTitle')}</h2>
            <p className="text-sm leading-6 text-muted">{t('admin.create.targetingDescription')}</p>
            {isStateAdmin ? (
              <MultiSelect
                label={t('admin.create.targetItdas')}
                options={itdaOptions}
                value={form.targeting.itdaIds}
                onChange={(value) => updateTarget('itdaIds', value)}
              />
            ) : (
              <p className="rounded-xl bg-forest-50 p-3 text-sm font-semibold text-forest-900">
                {t('admin.create.scopedItda', {
                  name: adminItdaLabel(user, i18n.language) || scopeId,
                })}
              </p>
            )}
            {selectedItdaIds.length > 0 && (
              <MultiSelect
                label={t('admin.create.targetMandals')}
                options={mandalOptions}
                value={form.targeting.mandalIds}
                onChange={(value) => updateTarget('mandalIds', value)}
              />
            )}
            {selectedMandalIds.length > 0 && panchayatOptions.length > 0 && (
              <MultiSelect
                label={t('admin.create.targetPanchayats')}
                options={panchayatOptions}
                value={selectedPanchayatIds}
                onChange={(value) => {
                  const gramPanchayatIds = new Set(
                    panchayatOptions
                      .filter((option) => option.type === 'gram_panchayat')
                      .map((option) => option.value),
                  )
                  updateTarget(
                    'panchayatIds',
                    value.filter((id) => !gramPanchayatIds.has(id)),
                  )
                  updateTarget(
                    'gramPanchayatIds',
                    value.filter((id) => gramPanchayatIds.has(id)),
                  )
                }}
              />
            )}
            {(selectedPanchayatIds.length > 0 || historicalVillageOptions.length > 0) &&
              villageOptions.length > 0 && (
                <MultiSelect
                  label={t('admin.create.targetVillages')}
                  options={villageOptions}
                  value={form.targeting.villageIds}
                  onChange={(value) => updateTarget('villageIds', value)}
                />
              )}
            {selectedMandalIds.length > 0 &&
              panchayatsQuery.data &&
              panchayatOptions.length === 0 &&
              historicalVillageOptions.length === 0 && (
                <p className="text-sm text-muted">{t('admin.create.locationDataPending')}</p>
              )}
            <div>
              <p className="text-sm font-semibold text-ink">
                {t('admin.create.ageRange', {
                  min: form.targeting.ageMin,
                  max: form.targeting.ageMax,
                })}
              </p>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="space-y-1 text-xs text-muted">
                  {t('admin.create.minimumAge')}
                  <input
                    type="range"
                    min="18"
                    max="30"
                    value={form.targeting.ageMin}
                    onChange={(event) => updateAge('ageMin', event.target.value)}
                    className="block min-h-11 w-full accent-forest-700"
                  />
                </label>
                <label className="space-y-1 text-xs text-muted">
                  {t('admin.create.maximumAge')}
                  <input
                    type="range"
                    min="18"
                    max="30"
                    value={form.targeting.ageMax}
                    onChange={(event) => updateAge('ageMax', event.target.value)}
                    className="block min-h-11 w-full accent-forest-700"
                  />
                </label>
              </div>
            </div>
            <MultiSelect
              label={t('admin.create.qualifications')}
              options={qualificationOptions}
              value={form.targeting.qualifications}
              onChange={(value) => updateTarget('qualifications', value)}
            />
            <MultiSelect
              label={t('admin.create.interests')}
              options={interestOptions}
              value={form.targeting.interests}
              onChange={(value) => updateTarget('interests', value)}
            />
            <Select
              label={t('admin.create.gender')}
              value={form.targeting.gender}
              onChange={(event) => updateTarget('gender', event.target.value)}
              options={['female', 'male', 'preferNotToSay'].map((value) => ({
                value,
                label: t(`youth.genders.${value}`),
              }))}
              placeholder={t('admin.create.anyGender')}
            />
          </Card>
          <Card className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm font-semibold text-ink">
                {t('admin.create.estimatedRecipients')}
              </p>
              <p className="mt-1 text-2xl font-extrabold text-forest-800">
                {isStateAdmin && !selectedItdaIds.length
                  ? t('admin.create.chooseItda')
                  : recipientQuery.isLoading
                    ? t('admin.create.estimating')
                    : recipientQuery.isError
                      ? t('admin.create.estimateUnavailable')
                      : Number(recipientQuery.data?.count || 0).toLocaleString()}
              </p>
            </div>
            {recipientQuery.isError && (
              <p role="alert" className="text-sm text-red-700">
                {recipientQuery.error?.userMessage || t('errors.network')}
              </p>
            )}
          </Card>
        </div>
      )}

      {step === 2 && (
        <div className="grid gap-4 xl:grid-cols-2">
          <Card className="space-y-4">
            <h2 className="text-lg font-bold text-ink">{t('admin.create.deliveryTitle')}</h2>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold text-ink">
                {t('admin.create.channels')}
              </legend>
              {channelOptions.map((channel) => (
                <Checkbox
                  key={channel.value}
                  label={channel.label}
                  checked={form.channels.includes(channel.value)}
                  onChange={(event) => toggleChannel(channel.value, event.target.checked)}
                />
              ))}
            </fieldset>
            <Select
              label={t('admin.create.schedule')}
              value={form.schedule}
              onChange={(event) => updateForm('schedule', event.target.value)}
              options={['now', 'later'].map((value) => ({
                value,
                label: t(`admin.create.scheduleOptions.${value}`),
              }))}
            />
            {form.schedule === 'later' && (
              <Input
                type="datetime-local"
                label={t('admin.create.scheduledAt')}
                value={form.scheduledAt}
                onChange={(event) => updateForm('scheduledAt', event.target.value)}
              />
            )}
          </Card>
          <Card className="space-y-3">
            <h2 className="text-lg font-bold text-ink">{t('admin.create.preview')}</h2>
            <p className="text-xs font-bold uppercase tracking-wide text-forest-700">
              {t(`admin.create.types.${form.type}`)}
            </p>
            <h3 className="text-xl font-bold text-ink">
              {form.title || t('admin.create.titlePreview')}
            </h3>
            <p className="text-sm leading-6 text-muted">
              {form.description || t('admin.create.descriptionPreview')}
            </p>
            <p className="text-sm text-muted">
              {t('admin.create.previewAudience', { count: recipientQuery.data?.count ?? 0 })}
            </p>
            <div className="flex flex-wrap gap-2">
              {form.channels.map((channel) => (
                <span
                  key={channel}
                  className="rounded-full bg-forest-50 px-3 py-1 text-xs font-semibold text-forest-900"
                >
                  {t(`notifications.channels.${channel}`)}
                </span>
              ))}
            </div>
          </Card>
        </div>
      )}

      <div className="flex flex-wrap justify-between gap-3">
        <Button
          variant="outline"
          disabled={step === 0}
          onClick={() => {
            setErrorMessage('')
            setStep((current) => Math.max(0, current - 1))
          }}
        >
          {t('admin.create.previous')}
        </Button>
        {step < 2 ? (
          <Button onClick={nextStep}>{t('admin.create.next')}</Button>
        ) : (
          <Button onClick={submit} loading={createMutation.isPending}>
            {t('admin.create.confirmSend')}
          </Button>
        )}
      </div>

      <ConfirmDialog
        open={confirmOpen}
        onClose={() => setConfirmOpen(false)}
        onConfirm={() => createMutation.mutate()}
        title={t('admin.create.confirmTitle')}
        confirmLabel={t('admin.create.confirmSend')}
      >
        {t('admin.create.confirmBody', { count: recipientQuery.data?.count ?? 0 })}
      </ConfirmDialog>
    </div>
  )
}
