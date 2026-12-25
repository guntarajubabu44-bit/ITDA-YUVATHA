import { useEffect, useMemo, useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { useLocation, useNavigate } from 'react-router-dom'
import { zodResolver } from '@hookform/resolvers/zod'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { z } from 'zod'
import { useTranslation } from 'react-i18next'
import { Button, Card, ConfirmDialog, ErrorState, Input, Select, Toast } from '../../components/ui'
import LanguageToggle from '../../components/layout/LanguageToggle'
<<<<<<< Updated upstream
import SearchableLocationSelect from '../itda/SearchableLocationSelect'
import {
  fetchItda,
  fetchItdaMandals,
  fetchItdas,
  fetchMandalPanchayats,
  fetchPanchayatVillages,
} from '../itda/api'
import {
  fetchYouthDocumentDownload,
  fetchYouthDocuments,
  fetchYouthProfile,
  requestAccountDeletion,
  updateYouthProfile,
  uploadYouthDocument,
} from './api'
=======
import { fetchItda, fetchItdas } from '../itda/api'
import { fetchYouthProfile, getDigiLockerStatus, beginDigiLockerImport, requestAccountDeletion, updateYouthProfile } from './api'
>>>>>>> Stashed changes

const interestValues = ['group1', 'group2', 'group3', 'group4', 'upsc-appsc', 'banking', 'skill-development', 'jobs', 'apprenticeships', 'job-fairs', 'sports-leadership']
const preferenceChannels = ['dashboard', 'sms', 'whatsapp', 'email', 'push']
const documentTypeValues = ['aadhaar', 'identity', 'caste', 'education', 'other']
const acceptedDocumentTypes = ['application/pdf', 'image/jpeg', 'image/png']
const maximumDocumentSize = 5 * 1024 * 1024

// Document errors from the server (wrong type, too large, limit reached) are written for students, so show them.
function documentErrorMessage(error, fallback) {
  const status = error?.response?.status
  const serverMessage = error?.response?.data?.message
  if (status >= 400 && status < 500 && typeof serverMessage === 'string' && serverMessage.trim()) return serverMessage
  return error?.userMessage || fallback
}

function locationLabel(location, language) {
  return language === 'te' && location?.nameTe ? location.nameTe : location?.name || ''
}

function calculateAge(dateOfBirth) {
  const birth = new Date(`${dateOfBirth}T00:00:00`)
  if (Number.isNaN(birth.getTime())) return undefined
  const today = new Date()
  let age = today.getFullYear() - birth.getFullYear()
  if (today.getMonth() < birth.getMonth() || (today.getMonth() === birth.getMonth() && today.getDate() < birth.getDate())) age -= 1
  return age
}

export default function ProfilePage() {
  const { t, i18n } = useTranslation()
  const location = useLocation()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [deleteRequested, setDeleteRequested] = useState(false)
<<<<<<< Updated upstream
  const [activeDocumentTab, setActiveDocumentTab] = useState('upload')
  const [documentType, setDocumentType] = useState('identity')
  const [documentError, setDocumentError] = useState('')
=======
  const [documentImportMessage, setDocumentImportMessage] = useState('')
  const [digiLockerConsent, setDigiLockerConsent] = useState(false)
  const digiLockerEnabled = import.meta.env.VITE_FF_DIGILOCKER === 'true'
  const digiLockerQuery = useQuery({ queryKey: ['integrations', 'digilocker'], queryFn: getDigiLockerStatus, enabled: digiLockerEnabled })
>>>>>>> Stashed changes
  const profileQuery = useQuery({ queryKey: ['youth', 'profile'], queryFn: fetchYouthProfile })
  const documentsQuery = useQuery({ queryKey: ['youth', 'documents'], queryFn: fetchYouthDocuments })
  const itdasQuery = useQuery({ queryKey: ['itdas', 'profile-options'], queryFn: () => fetchItdas({ page: 1, limit: 50 }) })

  const schema = useMemo(() => z.object({
    fullName: z.string().trim().min(2, t('youth.validation.name')),
    dateOfBirth: z.string().min(1, t('youth.validation.dateOfBirth')),
    gender: z.string().min(1, t('youth.validation.gender')),
    mobile: z.string().trim().min(7, t('youth.validation.mobile')),
    email: z.string().trim().email(t('youth.validation.email')).or(z.literal('')),
    district: z.string().trim().min(2, t('youth.validation.district')),
    category: z.string().min(1, t('youth.validation.category')),
    itdaSlug: z.string().min(1, t('youth.validation.itda')),
    mandalId: z.string().min(1, t('youth.validation.mandal')),
    gramPanchayatId: z.string().optional(),
    panchayatId: z.string().optional(),
    villageId: z.string().optional(),
    village: z.string().trim().min(2, t('youth.validation.village')),
    address: z.string().trim().min(2, t('youth.validation.address')),
    qualification: z.string().min(1, t('youth.validation.qualification')),
    specialization: z.string().trim(),
    experience: z.string().trim(),
    skillsInput: z.string(),
    interests: z.array(z.string()).min(1, t('youth.validation.interests')),
    notificationPreferences: z.object(Object.fromEntries(preferenceChannels.map((channel) => [channel, z.boolean()]))),
  }), [t])

  const { register, control, handleSubmit, reset, setValue, setError, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      fullName: '',
      dateOfBirth: '',
      gender: '',
      mobile: '',
      email: '',
      district: '',
      category: '',
      itdaSlug: '',
      mandalId: '',
      gramPanchayatId: '',
      panchayatId: '',
      villageId: '',
      village: '',
      address: '',
      qualification: '',
      specialization: '',
      experience: '',
      skillsInput: '',
      interests: [],
      notificationPreferences: Object.fromEntries(preferenceChannels.map((channel) => [channel, false])),
    },
  })

  const selectedItdaSlug = watch('itdaSlug')
  const selectedItdaOption = itdasQuery.data?.items?.find((itda) => itda.slug === selectedItdaSlug)
  const selectedItdaMandalLookupId = [2011, 2025].includes(selectedItdaOption?.dataYear)
    ? selectedItdaSlug
    : selectedItdaOption?.locationId || selectedItdaSlug
  const itdaDetailQuery = useQuery({
    queryKey: ['itda', 'profile-mandals', selectedItdaSlug],
    queryFn: () => fetchItda(selectedItdaSlug),
    enabled: Boolean(selectedItdaSlug),
  })
  const mandalsQuery = useQuery({
    queryKey: ['location', 'profile-mandals', selectedItdaMandalLookupId],
    queryFn: () => fetchItdaMandals(selectedItdaMandalLookupId),
    enabled: Boolean(selectedItdaSlug),
  })
  const normalizedMandals = mandalsQuery.data?.items || []
  const legacyMandals = itdaDetailQuery.data?.mandals || []
  const mandals = normalizedMandals.length
    ? normalizedMandals.map((mandal) => ({
      ...legacyMandals.find((legacyMandal) => legacyMandal.id === mandal.id),
      ...mandal,
    }))
    : legacyMandals
  const selectedMandalId = watch('mandalId')
  const selectedMandal = mandals.find((mandal) => mandal.id === selectedMandalId)
  const requiresGramPanchayatHierarchy = Boolean(selectedMandal?.hasGramPanchayatHierarchy || selectedMandal?.lgdCode)
  const selectedPanchayatId = watch('gramPanchayatId') || watch('panchayatId')
  const panchayatsQuery = useQuery({
    queryKey: ['location', 'profile-panchayats', selectedMandalId],
    queryFn: () => fetchMandalPanchayats(selectedMandalId),
    enabled: Boolean(selectedMandalId && requiresGramPanchayatHierarchy),
  })
  const panchayats = panchayatsQuery.data?.items || []
  const selectedPanchayat = panchayats.find((panchayat) => panchayat.id === selectedPanchayatId)
  const villagesQuery = useQuery({
    queryKey: ['location', 'profile-villages', selectedPanchayatId],
    queryFn: () => fetchPanchayatVillages(selectedPanchayatId),
    enabled: Boolean(selectedPanchayat),
  })
  const normalizedVillages = villagesQuery.data?.items || []
  const legacyVillageOptions = selectedMandal?.villages || []
  const villages = selectedPanchayat ? normalizedVillages : legacyVillageOptions
  const hasCensusVillageList = [2011, 2025].includes(itdaDetailQuery.data?.villageData?.year)
    && Boolean(legacyVillageOptions.length)

  useEffect(() => {
    if (!profileQuery.data) return
    const profile = profileQuery.data
    reset({
      ...profile,
      itdaSlug: profile.itdaSlug || profile.itdaId,
      mandalId: profile.mandalId || profile.location?.mandalId || profile.censusLocation?.mandalCode || '',
      gramPanchayatId: profile.gramPanchayatId || profile.location?.gramPanchayatId || '',
      panchayatId: profile.location?.panchayatId || '',
      villageId: profile.censusLocation?.villageRecordId || profile.villageId || profile.location?.villageId || '',
      skillsInput: (profile.skills || []).join(', '),
      interests: profile.interests || [],
      notificationPreferences: profile.notificationPreferences || {},
    })
  }, [profileQuery.data, reset])

  const updateMutation = useMutation({
    mutationFn: updateYouthProfile,
    onSuccess: (profile) => {
      reset({
        ...profile,
        itdaSlug: profile.itdaSlug || profile.itdaId,
        mandalId: profile.mandalId || profile.location?.mandalId || profile.censusLocation?.mandalCode || '',
        gramPanchayatId: profile.gramPanchayatId || profile.location?.gramPanchayatId || '',
        panchayatId: profile.location?.panchayatId || '',
        villageId: profile.censusLocation?.villageRecordId || profile.villageId || profile.location?.villageId || '',
        skillsInput: (profile.skills || []).join(', '),
        interests: profile.interests || [],
        notificationPreferences: profile.notificationPreferences || {},
      })
      queryClient.invalidateQueries({ queryKey: ['youth', 'dashboard'] })
      if (profile.profileComplete && (location.state?.completeProfile || !profileQuery.data?.profileComplete)) {
        navigate('/student/dashboard', { replace: true })
      }
    },
  })

  const uploadMutation = useMutation({
    mutationFn: uploadYouthDocument,
    onSuccess: () => {
      setDocumentError('')
      queryClient.invalidateQueries({ queryKey: ['youth', 'documents'] })
    },
  })

  const deleteMutation = useMutation({
    mutationFn: requestAccountDeletion,
    onSuccess: () => {
      setConfirmDelete(false)
      setDeleteRequested(true)
    },
  })

  const submit = (values) => {
    if (requiresGramPanchayatHierarchy && (!selectedPanchayat || !values.villageId)) {
      setError('village', { type: 'manual', message: t('youth.validation.village') })
      return
    }
    if (hasCensusVillageList && !values.villageId) {
      setError('village', { type: 'manual', message: t('youth.validation.village') })
      return
    }
    const chosenItda = selectedItdaOption
    const chosenMandal = mandals.find((mandal) => mandal.id === values.mandalId)
    const chosenVillage = selectedPanchayat
      ? normalizedVillages.find((village) => village.id === values.villageId)
      : hasCensusVillageList
        ? legacyVillageOptions.find((village) => village.id === values.villageId)
        : legacyVillageOptions.find((village) => village.id === values.village)
    const { skillsInput, ...profile } = values
    delete profile.censusLocation
    updateMutation.mutate({
      ...profile,
      age: calculateAge(profile.dateOfBirth),
      itdaId: chosenItda?.id || values.itdaSlug,
      itdaSlug: values.itdaSlug,
      itdaName: chosenItda?.name,
      mandal: chosenMandal?.name,
      village: locationLabel(chosenVillage, i18n.language) || profile.village,
      ...(hasCensusVillageList && chosenMandal && chosenVillage ? {
        censusLocation: {
          year: itdaDetailQuery.data.villageData.year,
          mandalCode: chosenMandal.id,
          villageRecordId: chosenVillage.id,
        },
      } : {}),
      ...(selectedItdaOption?.locationId && requiresGramPanchayatHierarchy ? {
        location: {
          itdaId: selectedItdaOption.locationId,
          mandalId: values.mandalId,
          ...(selectedPanchayat?.type === 'gram_panchayat'
            ? { gramPanchayatId: selectedPanchayatId }
            : { panchayatId: selectedPanchayatId }),
          villageId: values.villageId,
        },
      } : {}),
      skills: skillsInput.split(',').map((skill) => skill.trim()).filter(Boolean),
    })
  }

  const uploadSelectedDocument = (event) => {
    const file = event.currentTarget.files?.[0]
    event.currentTarget.value = ''
    if (!file) return
    if (!acceptedDocumentTypes.includes(file.type)) {
      setDocumentError(t('youth.documentUploadFormatError'))
      return
    }
    if (file.size > maximumDocumentSize) {
      setDocumentError(t('youth.documentUploadSizeError'))
      return
    }
    setDocumentError('')
    uploadMutation.mutate({ file, documentType })
  }

  const downloadDocument = async (documentItem) => {
    setDocumentError('')
    try {
      const { url } = await fetchYouthDocumentDownload(documentItem.id)
      window.location.assign(url)
    } catch (error) {
      setDocumentError(documentErrorMessage(error, t('errors.network')))
    }
  }

  if (profileQuery.isLoading || itdasQuery.isLoading) {
    return <div className="container-page space-y-4 py-10" role="status" aria-label={t('styleguide.skeleton')}><div className="h-10 w-1/2 animate-pulse rounded bg-slate-200" /><div className="h-[34rem] animate-pulse rounded-3xl bg-slate-200" /></div>
  }
  if (profileQuery.isError || itdasQuery.isError || mandalsQuery.isError || itdaDetailQuery.isError) {
    const error = profileQuery.error || itdasQuery.error || mandalsQuery.error || itdaDetailQuery.error
    return <div className="container-page py-10"><ErrorState title={t('errors.genericTitle')} onRetry={() => { profileQuery.refetch(); itdasQuery.refetch(); mandalsQuery.refetch(); itdaDetailQuery.refetch() }}>{error?.userMessage || t('errors.network')}</ErrorState></div>
  }

  const profile = profileQuery.data
  const genderOptions = ['female', 'male', 'nonBinary', 'preferNotToSay'].map((value) => ({ value, label: t(`youth.genders.${value}`) }))
  const categoryOptions = ['SC', 'ST', 'BC', 'OC'].map((value) => ({ value, label: t(`youth.categories.${value}`) }))
  const qualificationOptions = ['10th', 'intermediate', 'diploma', 'degree', 'postgraduate'].map((value) => ({ value, label: t(`opportunities.qualifications.${value}`) }))
  const itdaOptions = itdasQuery.data.items.map((itda) => ({ value: itda.slug, label: itda.name }))
  const mandalOptions = mandals.map((mandal) => ({ value: mandal.id, label: locationLabel(mandal, i18n.language) }))
  const panchayatOptions = panchayats.map((panchayat) => ({ value: panchayat.id, label: locationLabel(panchayat, i18n.language) }))
  const villageOptions = villages.map((village) => ({ value: village.id, label: locationLabel(village, i18n.language) }))
  const itdaField = register('itdaSlug')

  return (
    <div className="container-page space-y-6 py-8 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('app.name')}</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-normal text-ink">{t('youth.profileTitle')}</h1>
        <p className="mt-3 max-w-3xl leading-7 text-muted">{t('youth.profileDescription')}</p>
      </header>

      {profile.isDemo && <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">{t('data.sampleNotice')}</p>}

      <Card>
        <form className="space-y-7" onSubmit={handleSubmit(submit)} noValidate>
          <section>
            <h2 className="text-xl font-bold text-ink">{t('youth.basicInformation')}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Input label={t('youth.fields.fullName')} error={errors.fullName?.message} autoComplete="name" {...register('fullName')} />
              <Input id="dateOfBirth" type="date" label={t('youth.fields.dateOfBirth')} error={errors.dateOfBirth?.message} {...register('dateOfBirth')} />
              <Select label={t('youth.fields.gender')} options={genderOptions} placeholder={t('styleguide.choose')} error={errors.gender?.message} {...register('gender')} />
              <Input label={t('youth.fields.mobile')} type="tel" autoComplete="tel" error={errors.mobile?.message} readOnly {...register('mobile')} />
              <Input label={t('youth.fields.email')} type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
              <Input label={t('youth.fields.district')} error={errors.district?.message} {...register('district')} />
              <Select label={t('youth.fields.category')} options={categoryOptions} placeholder={t('styleguide.choose')} error={errors.category?.message} {...register('category')} />
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t('youth.locationAndEducation')}</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Select id="itda" label={t('youth.fields.itda')} options={itdaOptions} placeholder={t('styleguide.choose')} error={errors.itdaSlug?.message} {...itdaField} onChange={(event) => {
                itdaField.onChange(event)
                setValue('mandalId', '')
                setValue('gramPanchayatId', '')
                setValue('panchayatId', '')
                setValue('villageId', '')
                setValue('village', '')
              }} />
<<<<<<< Updated upstream
              {(itdaDetailQuery.isError || mandalsQuery.isError) && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{(itdaDetailQuery.error || mandalsQuery.error)?.userMessage || t('errors.network')}</p>}
              <SearchableLocationSelect
                label={t('youth.fields.mandal')}
                searchLabel={t('auth.searchMandal')}
                searchPlaceholder={t('auth.searchLocationPlaceholder')}
                value={selectedMandalId}
                options={mandalOptions}
                placeholder={t(mandalsQuery.isLoading ? 'styleguide.loading' : 'youth.chooseMandal')}
                onChange={(event) => {
                  setValue('mandalId', event.target.value, { shouldValidate: true })
                  setValue('gramPanchayatId', '')
                  setValue('panchayatId', '')
                  setValue('villageId', '')
                  setValue('village', '')
                }}
                disabled={!selectedItdaSlug || mandalsQuery.isLoading || mandalsQuery.isError}
              />
              {requiresGramPanchayatHierarchy && (
                <>
                  <SearchableLocationSelect
                    label={t('youth.fields.gramPanchayat')}
                    searchLabel={t('auth.searchPanchayat')}
                    searchPlaceholder={t('auth.searchLocationPlaceholder')}
                    value={selectedPanchayatId}
                    options={panchayatOptions}
                    placeholder={t(panchayatsQuery.isLoading ? 'styleguide.loading' : 'auth.choosePanchayat')}
                    onChange={(event) => {
                      const chosen = panchayats.find((entry) => entry.id === event.target.value)
                      setValue('gramPanchayatId', chosen?.type === 'gram_panchayat' ? event.target.value : '')
                      setValue('panchayatId', chosen?.type === 'gram_panchayat' ? '' : event.target.value)
                      setValue('villageId', '')
                      setValue('village', '')
                    }}
                    disabled={panchayatsQuery.isLoading || panchayatsQuery.isError || panchayatOptions.length === 0}
                  />
                  <SearchableLocationSelect
                    label={t('youth.fields.village')}
                    searchLabel={t('auth.searchVillage')}
                    searchPlaceholder={t('auth.searchLocationPlaceholder')}
                    value={watch('villageId')}
                    options={villageOptions}
                    placeholder={t(villagesQuery.isLoading ? 'styleguide.loading' : 'auth.chooseVillage')}
                    onChange={(event) => {
                      setValue('villageId', event.target.value, { shouldValidate: true })
                      const village = villages.find((entry) => entry.id === event.target.value)
                      setValue('village', locationLabel(village, i18n.language), { shouldValidate: true })
                    }}
                    disabled={!selectedPanchayat || villagesQuery.isLoading || villagesQuery.isError || villageOptions.length === 0}
                  />
                  <input type="hidden" {...register('village')} />
                  {panchayatsQuery.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{panchayatsQuery.error?.userMessage || t('errors.network')}</p>}
                  {villagesQuery.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{villagesQuery.error?.userMessage || t('errors.network')}</p>}
                  {selectedMandal && panchayatsQuery.data && panchayatOptions.length === 0 && <p className="text-xs leading-5 text-muted sm:col-span-2">{t('auth.locationDataPending')}</p>}
                </>
              )}
              {hasCensusVillageList && !requiresGramPanchayatHierarchy && (
                <SearchableLocationSelect
                  label={t('youth.fields.gramPanchayat')}
                  searchLabel={t('auth.searchPanchayat')}
                  searchPlaceholder={t('auth.searchLocationPlaceholder')}
                  value=""
                  options={[]}
                  placeholder={t('auth.panchayatUnavailable2011')}
                  disabled
                />
              )}
              {hasCensusVillageList && !requiresGramPanchayatHierarchy && (
                <>
                  <SearchableLocationSelect
                    label={t('youth.fields.village')}
                    searchLabel={t('auth.searchVillage')}
                    searchPlaceholder={t('auth.searchLocationPlaceholder')}
                    value={watch('villageId')}
                    options={villageOptions}
                    placeholder={t('auth.chooseVillage')}
                    onChange={(event) => {
                      const village = legacyVillageOptions.find((entry) => entry.id === event.target.value)
                      setValue('villageId', event.target.value, { shouldValidate: true })
                      setValue('village', locationLabel(village, i18n.language), { shouldValidate: true })
                    }}
                    disabled={!selectedMandal || villageOptions.length === 0}
                  />
                  <input type="hidden" {...register('village')} />
                  <p className="text-xs leading-5 text-muted sm:col-span-2">{t(itdaDetailQuery.data.villageData.year === 2025 ? 'auth.villageData2025' : 'auth.villageData2011')}</p>
                  <p className="text-xs leading-5 text-muted sm:col-span-2">{t(itdaDetailQuery.data.villageData.year === 2025 ? 'auth.villageData2025NoPanchayatMapping' : 'auth.villageData2011NoPanchayatMapping')}</p>
                </>
              )}
              {!requiresGramPanchayatHierarchy && !hasCensusVillageList && <Input label={t('youth.fields.village')} error={errors.village?.message} {...register('village')} />}
              <Select label={t('youth.fields.qualification')} options={qualificationOptions} placeholder={t('styleguide.choose')} error={errors.qualification?.message} {...register('qualification')} />
              <Input label={t('youth.fields.address')} error={errors.address?.message} {...register('address')} />
=======
              {itdaDetailQuery.isError && <p role="alert" className="text-sm text-red-700 sm:col-span-2">{itdaDetailQuery.error?.userMessage || t('errors.network')}</p>}
              <Select label={t('youth.fields.mandal')} options={mandalOptions} placeholder={t(itdaDetailQuery.isLoading ? 'youth.loadingMandals' : 'youth.chooseMandal')} disabled={!selectedItdaSlug || itdaDetailQuery.isLoading || itdaDetailQuery.isError} error={errors.mandalId?.message} {...register('mandalId')} />
              <Input label={t('youth.fields.village')} error={errors.village?.message} {...register('village')} />
              <Select id="qualification" label={t('youth.fields.qualification')} options={qualificationOptions} placeholder={t('styleguide.choose')} error={errors.qualification?.message} {...register('qualification')} />
>>>>>>> Stashed changes
              <Input label={t('youth.fields.specialization')} error={errors.specialization?.message} {...register('specialization')} />
              <Input label={t('youth.fields.experience')} error={errors.experience?.message} {...register('experience')} />
              <Input label={t('youth.fields.skills')} hint={t('youth.skillsHint')} error={errors.skillsInput?.message} {...register('skillsInput')} />
            </div>
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t('youth.interests')}</h2>
            <p className="mt-1 text-sm text-muted">{t('youth.interestsHint')}</p>
            <Controller
              name="interests"
              control={control}
              render={({ field }) => (
                <fieldset id="interests" className="mt-4">
                  <legend className="sr-only">{t('youth.interests')}</legend>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {interestValues.map((value) => (
                      <label key={value} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-ink hover:border-forest-400">
                        <input type="checkbox" value={value} checked={field.value.includes(value)} onChange={(event) => {
                          const next = event.target.checked ? [...field.value, value] : field.value.filter((item) => item !== value)
                          field.onChange(next)
                        }} className="h-5 w-5 rounded border-slate-400 text-forest-600 focus:ring-forest-600" />
                        {t(`categories.${value}`)}
                      </label>
                    ))}
                  </div>
                  {errors.interests?.message && <p className="mt-2 text-sm text-red-700">{errors.interests.message}</p>}
                </fieldset>
              )}
            />
          </section>

          <section>
            <h2 className="text-xl font-bold text-ink">{t('youth.notificationPreferences')}</h2>
            <p className="mt-1 text-sm text-muted">{t('youth.notificationPreferencesHint')}</p>
            <div className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {preferenceChannels.map((channel) => (
                <label key={channel} className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-slate-200 px-3 py-2 text-sm font-medium text-ink">
                  <input type="checkbox" className="h-5 w-5 rounded border-slate-400 text-forest-600 focus:ring-forest-600" {...register(`notificationPreferences.${channel}`)} />
                  {t(`youth.channels.${channel}`)}
                </label>
              ))}
            </div>
            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-slate-50 p-4">
              <span className="text-sm font-semibold text-ink">{t('youth.languagePreference')}</span>
              <LanguageToggle />
            </div>
          </section>

          <section className="rounded-2xl border border-forest-100 bg-forest-50/60 p-4 sm:p-5">
            <div className="mb-4 flex flex-wrap gap-2" role="tablist" aria-label={t('youth.privateDocuments')}>
              <button
                type="button"
                role="tab"
                id="document-upload-tab"
                aria-selected={activeDocumentTab === 'upload'}
                aria-controls="document-upload-panel"
                onClick={() => setActiveDocumentTab('upload')}
                className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${activeDocumentTab === 'upload' ? 'bg-forest-700 text-white' : 'bg-white text-forest-800 hover:bg-forest-50'}`}
              >
                {t('youth.documentTabUpload')}
              </button>
              <button
                type="button"
                role="tab"
                id="document-list-tab"
                aria-selected={activeDocumentTab === 'list'}
                aria-controls="document-list-panel"
                onClick={() => setActiveDocumentTab('list')}
                className={`min-h-11 rounded-xl px-4 text-sm font-semibold ${activeDocumentTab === 'list' ? 'bg-forest-700 text-white' : 'bg-white text-forest-800 hover:bg-forest-50'}`}
              >
                {t('youth.documentTabMy')}
              </button>
            </div>
            {activeDocumentTab === 'upload' ? (
              <div id="document-upload-panel" role="tabpanel" aria-labelledby="document-upload-tab">
                <h2 className="font-bold text-ink">{t('youth.documentTabUpload')}</h2>
                <p className="mt-2 text-sm leading-6 text-muted">{t('youth.documentUploadHint')}</p>
                <p className="mt-2 text-sm leading-6 text-muted">{t('youth.documentPrivacyHint')}</p>
                <div className="mt-4 grid gap-4 sm:grid-cols-2">
                  <Select
                    label={t('youth.documentType')}
                    options={documentTypeValues.map((value) => ({ value, label: t(`youth.documentTypes.${value}`) }))}
                    value={documentType}
                    onChange={(event) => setDocumentType(event.target.value)}
                  />
                  <div className="space-y-1.5">
                    <label htmlFor="youth-document-file" className="block text-sm font-semibold text-ink">{t('youth.chooseDocument')}</label>
                    <input
                      id="youth-document-file"
                      type="file"
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={uploadSelectedDocument}
                      disabled={uploadMutation.isPending || (documentsQuery.data?.items?.length || 0) >= 20}
                      className="min-h-12 w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-ink file:mr-3 file:min-h-8 file:rounded-lg file:border-0 file:bg-forest-50 file:px-3 file:font-semibold file:text-forest-800 disabled:bg-slate-100"
                    />
                  </div>
                </div>
                {uploadMutation.isPending && <p role="status" className="mt-3 text-sm text-forest-800">{t('youth.documentUploading')}</p>}
                {uploadMutation.isSuccess && <p role="status" className="mt-3 text-sm text-forest-800">{t('youth.documentUploadSuccess')}</p>}
                {documentError && <p role="alert" className="mt-3 text-sm text-red-700">{documentError}</p>}
                {uploadMutation.isError && <p role="alert" className="mt-3 text-sm text-red-700">{documentErrorMessage(uploadMutation.error, t('errors.network'))}</p>}
              </div>
            ) : (
              <div id="document-list-panel" role="tabpanel" aria-labelledby="document-list-tab">
                <h2 className="font-bold text-ink">{t('youth.documentTabMy')}</h2>
                {profile.maskedIdentity && (
                  <>
                    <p className="mt-2 text-sm leading-6 text-muted">{t('youth.privateDocumentsNote')}</p>
                    <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">{t('youth.fields.aadhaar')}</dt><dd className="mt-1 font-mono text-ink">{profile.maskedIdentity.aadhaar}</dd></div>
                      <div><dt className="text-xs font-semibold uppercase tracking-wide text-muted">{t('youth.fields.certificate')}</dt><dd className="mt-1 text-ink">{profile.maskedIdentity.certificate}</dd></div>
                    </dl>
                  </>
                )}
                {documentsQuery.isLoading ? (
                  <p role="status" className="mt-3 text-sm text-muted">{t('youth.documentsLoading')}</p>
                ) : documentsQuery.isError ? (
                  <p role="alert" className="mt-3 text-sm text-red-700">{documentsQuery.error?.userMessage || t('errors.network')}</p>
                ) : documentsQuery.data.items.length === 0 ? (
                  <p className="mt-3 text-sm text-muted">{t('youth.documentsEmpty')}</p>
                ) : (
                  <ul className="mt-4 divide-y divide-forest-100 rounded-xl border border-forest-100 bg-white">
                    {documentsQuery.data.items.map((documentItem) => (
                      <li key={documentItem.id} className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between">
                        <div className="min-w-0">
                          <p className="truncate font-semibold text-ink">{documentItem.originalName}</p>
                          <p className="mt-1 text-sm text-muted">
                            {t(`youth.documentTypes.${documentItem.documentType}`)} · {new Date(documentItem.uploadedAt).toLocaleDateString(i18n.language)}
                          </p>
                        </div>
                        <Button type="button" variant="outline" onClick={() => downloadDocument(documentItem)}>{t('youth.downloadDocument')}</Button>
                      </li>
                    ))}
                  </ul>
                )}
                {documentError && <p role="alert" className="mt-3 text-sm text-red-700">{documentError}</p>}
              </div>
            )}
          </section>

          {updateMutation.isError && <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">{updateMutation.error?.userMessage || t('errors.network')}</p>}
          {updateMutation.isSuccess && <Toast title={t('youth.profileSavedTitle')}>{t('youth.profileSavedBody')}</Toast>}
          <div id="delete-account" className="flex flex-col gap-3 sm:flex-row">
            <Button type="submit" loading={updateMutation.isPending}>{t('youth.saveProfile')}</Button>
            <Button type="button" variant="outline" onClick={() => setConfirmDelete(true)}>{t('youth.requestDeletion')}</Button>
            <Button type="button" variant="ghost" onClick={() => {
              const values = { ...profile }
              delete values.maskedIdentity
              delete values.isDemo
              delete values.skills
              reset({ ...values, itdaSlug: profile.itdaSlug || profile.itdaId, skillsInput: (profile.skills || []).join(', ') })
            }}>{t('youth.resetChanges')}</Button>
          </div>
        </form>
      </Card>

      {digiLockerEnabled && digiLockerQuery.data?.enabled && <Card><h2 className="text-lg font-bold text-ink">{t('youth.importVerifiedDocuments', { defaultValue: 'Import verified documents' })}</h2><p className="mt-2 text-sm text-muted">{t('youth.digilockerConsent', { defaultValue: 'Choose only the document types needed. You will be asked to authorize access with DigiLocker.' })}</p><label className="mt-3 flex items-start gap-3 text-sm"><input type="checkbox" checked={digiLockerConsent} onChange={(event) => setDigiLockerConsent(event.target.checked)} /><span>{t('youth.digilockerConsentCheck', { defaultValue: 'I agree to start a DigiLocker document import.' })}</span></label><Button className="mt-3" type="button" disabled={!digiLockerConsent} onClick={async () => { const result = await beginDigiLockerImport([]); setDocumentImportMessage(result.reason || 'Import could not be started.') }}>{t('youth.connectDigiLocker', { defaultValue: 'Continue to DigiLocker' })}</Button>{documentImportMessage && <p role="status" className="mt-3 text-sm text-muted">{documentImportMessage}</p>}</Card>}

      {deleteRequested && <Toast title={t('youth.deletionRequestedTitle')} onDismiss={() => setDeleteRequested(false)}>{t('youth.deletionRequestedBody')}</Toast>}
      {deleteMutation.isError && <p role="alert" className="text-sm text-red-700">{deleteMutation.error?.userMessage || t('errors.network')}</p>}
      <ConfirmDialog
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        onConfirm={() => deleteMutation.mutate()}
        title={t('youth.deleteAccountTitle')}
        confirmLabel={t('youth.requestDeletion')}
      >
        {t('youth.deleteAccountBody')}
      </ConfirmDialog>
    </div>
  )
}
