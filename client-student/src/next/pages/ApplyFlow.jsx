import { useEffect, useMemo, useRef, useState } from 'react'
import { CheckCircle2, Copy, FileCheck2 } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { answersFromProfile, evaluateSchemeEligibility } from '@yuvatha/shared/eligibility'
import { Button, Card, FileDropzone, Skeleton, Stepper } from '@yuvatha/ui'
import { useAuthStore } from '../../app/store'
import { submitSchemeApplication } from '../../features/schemes/api'
import { errorMessage, LinkButton, PageHeader, QueryError } from '../components/Bits'
import { EligibleNote, MissingList } from '../components/MatchSummary'
import { formatDate, formatTime, useNextTranslation } from '../i18n'
import { deleteDraft, draftKey, loadDraft, saveDraft } from '../lib/drafts'
import { useDebouncedEffect, useOnline } from '../lib/hooks'
import { profileIsComplete } from '../lib/progress'
import { keys, useApplications, useProfile, useScheme } from '../lib/queries'
import { DeadlineLabel } from './Landing'
import { MAX_FILE_BYTES } from './ProfileWizard'

export const APPLY_STEPS = ['personal', 'education', 'eligibility', 'documents', 'review']
export const DOCUMENT_TYPES = ['application/pdf', 'image/jpeg']

export function checkDocument(file, type, t) {
  if (!DOCUMENT_TYPES.includes(file.type)) return t('apply.documents.typeError', { type })
  if (file.size > MAX_FILE_BYTES) return t('apply.documents.sizeError', { type })
  return ''
}

export function applicationStepIsValid(step, profile, eligible, required, files, declared) {
  if (step === 'personal') {
    return Boolean(
      profile?.fullName &&
        profile?.mobile &&
        profile?.dateOfBirth &&
        profile?.gender &&
        profile?.address &&
        (profile?.districtId || profile?.districtName) &&
        (profile?.mandalId || profile?.mandalName) &&
        (profile?.villageId || profile?.villageName),
    )
  }
  if (step === 'education') return Boolean(profile?.education?.trim())
  if (step === 'eligibility') return Boolean(eligible)
  if (step === 'documents') return required.every((type) => Boolean(files[type]))
  if (step === 'review') return Boolean(declared) && required.every((type) => Boolean(files[type]))
  return false
}

function Confirmation({ application }) {
  const { t } = useNextTranslation()
  const [copied, setCopied] = useState(false)
  const headingRef = useRef(null)
  useEffect(() => headingRef.current?.focus(), [])
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(application.applicationNo)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }
  return (
    <div className="container max-w-xl py-10">
      <section className="rounded-3xl border border-forest-200 bg-forest-50 p-6 text-center dark:bg-forest-900">
        <CheckCircle2
          aria-hidden="true"
          className="mx-auto h-14 w-14 text-forest-700 dark:text-forest-200"
        />
        <h1
          className="mt-3 font-heading text-2xl font-extrabold outline-none"
          ref={headingRef}
          tabIndex={-1}
        >
          {t('apply.confirm.title')}
        </h1>
        <p className="mt-2 text-text-secondary">{t('apply.confirm.body')}</p>
        <p className="mt-5 text-sm font-semibold text-text-secondary">
          {t('apply.confirm.reference')}
        </p>
        <p
          className="mt-1 font-mono text-3xl font-bold tracking-wider text-text-primary"
          data-testid="reference-number"
        >
          {application.applicationNo}
        </p>
        <div className="mt-4 flex flex-wrap justify-center gap-3">
          <Button onClick={copy} variant="secondary">
            <span className="inline-flex items-center gap-2">
              <Copy aria-hidden="true" className="h-4 w-4" />
              {copied ? t('apply.confirm.copied') : t('apply.confirm.copy')}
            </span>
          </Button>
          <LinkButton to={`/applications/${application.id}`}>{t('apply.confirm.track')}</LinkButton>
        </div>
        <Link
          className="mt-4 inline-flex min-h-touch items-center font-semibold text-forest-800 underline dark:text-forest-200"
          to="/home"
        >
          {t('apply.confirm.home')}
        </Link>
      </section>
    </div>
  )
}

export default function ApplyFlow() {
  const { id: schemeId } = useParams()
  const { t, i18n } = useNextTranslation()
  const userId = useAuthStore((state) => state.user?.id)
  const queryClient = useQueryClient()
  const online = useOnline()
  const schemeQuery = useScheme(schemeId)
  const profileQuery = useProfile()
  const applicationsQuery = useApplications()
  const key = draftKey('apply', userId, schemeId)

  const [phase, setPhase] = useState('loading') // loading | resume | form | submitting | failed | done
  const [step, setStep] = useState(0)
  const [files, setFiles] = useState({}) // type -> { file, fromDraft }
  const [fileErrors, setFileErrors] = useState({})
  const [declared, setDeclared] = useState(false)
  const [formError, setFormError] = useState('')
  const [pendingDraft, setPendingDraft] = useState(null)
  const [dirty, setDirty] = useState(false)
  const [progress, setProgress] = useState(0)
  const [submitError, setSubmitError] = useState('')
  const [submitted, setSubmitted] = useState(null)
  const headingRef = useRef(null)

  useEffect(() => {
    let active = true
    loadDraft(key).then((draft) => {
      if (!active) return
      if (draft?.value) {
        setPendingDraft(draft)
        setPhase('resume')
      } else {
        setPhase('form')
      }
    })
    return () => {
      active = false
    }
  }, [key])

  const scheme = schemeQuery.data
  const draftValue = useMemo(
    () => ({
      schemeId,
      schemeTitle: scheme?.title || '',
      step,
      declared,
      files: Object.fromEntries(Object.entries(files).map(([type, entry]) => [type, entry.file])),
    }),
    [declared, files, scheme?.title, schemeId, step],
  )
  useDebouncedEffect(
    draftValue,
    async (value) => {
      await saveDraft(key, value)
      queryClient.invalidateQueries({ queryKey: keys.drafts(userId) })
    },
    400,
    dirty && phase === 'form',
  )

  const resume = () => {
    const value = pendingDraft.value
    setFiles(
      Object.fromEntries(
        Object.entries(value.files || {}).map(([type, file]) => [type, { file, fromDraft: true }]),
      ),
    )
    setStep(Math.min(value.step || 0, APPLY_STEPS.length - 1))
    setDeclared(Boolean(value.declared))
    setPendingDraft(null)
    setPhase('form')
  }

  const startOver = async () => {
    await deleteDraft(key)
    queryClient.invalidateQueries({ queryKey: keys.drafts(userId) })
    setPendingDraft(null)
    setFiles({})
    setStep(0)
    setDeclared(false)
    setPhase('form')
  }

  const goTo = (index) => {
    setStep(index)
    setFormError('')
    setDirty(true)
    window.requestAnimationFrame(() => headingRef.current?.focus())
  }

  const required = scheme?.requiredDocuments || []
  const profile = profileQuery.data
  const existing = (applicationsQuery.data || []).find(
    (application) => application.scheme?.id === schemeId,
  )
  const complete = profileIsComplete(profile) && Boolean(profile?.itdaId)
  const result =
    scheme && profile ? evaluateSchemeEligibility(answersFromProfile(profile), scheme) : null
  const currentStepReady =
    !existing &&
    applicationStepIsValid(
      APPLY_STEPS[step],
      profile,
      complete && result?.eligible,
      required,
      files,
      declared,
    ) &&
    !Object.values(fileErrors).some(Boolean)

  const submit = async () => {
    if (!online) {
      setSubmitError(t('apply.offline'))
      setPhase('failed')
      return
    }
    setPhase('submitting')
    setProgress(0)
    setSubmitError('')
    try {
      const application = await submitSchemeApplication(
        schemeId,
        required.map((type) => ({ type, file: files[type].file })),
        {
          declaration: true,
          onUploadProgress: (event) => {
            if (event.total) setProgress(Math.round((event.loaded / event.total) * 100))
          },
        },
      )
      await deleteDraft(key)
      setDirty(false)
      queryClient.invalidateQueries({ queryKey: keys.applications })
      queryClient.invalidateQueries({ queryKey: keys.drafts(userId) })
      setSubmitted(application)
      setPhase('done')
    } catch (error) {
      setSubmitError(errorMessage(error, t))
      setPhase('failed')
    }
  }

  const next = () => {
    const current = APPLY_STEPS[step]
    if (!applicationStepIsValid(current, profile, complete && result?.eligible, required, files, declared)) {
      setFormError(t(`apply.${current}.missingError`))
      return
    }
    if (Object.values(fileErrors).some(Boolean)) {
      setFormError(t('apply.documents.missingError'))
      return
    }
    if (current === 'review') {
      submit()
      return
    }
    goTo(step + 1)
  }

  if (phase === 'done' && submitted) return <Confirmation application={submitted} />

  const loading =
    schemeQuery.isLoading ||
    profileQuery.isLoading ||
    applicationsQuery.isLoading ||
    phase === 'loading'
  const queryError = schemeQuery.error || profileQuery.error || applicationsQuery.error

  return (
    <div className="container max-w-2xl py-6">
      {loading && <Skeleton lines={6} />}
      {!loading && queryError && (
        <QueryError
          error={queryError}
          onRetry={() => {
            schemeQuery.refetch()
            profileQuery.refetch()
            applicationsQuery.refetch()
          }}
        />
      )}
      {!loading && !queryError && scheme && (
        <>
          <PageHeader title={t('apply.title', { scheme: scheme.title })}>
            <Link
              className="min-h-touch inline-flex items-center text-sm font-semibold text-forest-800 underline dark:text-forest-200"
              to="/schemes"
            >
              {t('common.back')}
            </Link>
          </PageHeader>

          {phase === 'resume' && pendingDraft && (
            <Card className="grid gap-3" role="region" aria-labelledby="resume-title">
              <h2 className="font-semibold" id="resume-title">
                {t('apply.draft.found', { time: formatTime(pendingDraft.savedAt, i18n.language) })}
              </h2>
              <p className="text-sm text-text-secondary">{t('apply.draft.saved')}</p>
              <div className="flex flex-wrap gap-3">
                <Button onClick={resume}>{t('apply.draft.resume')}</Button>
                <Button onClick={startOver} variant="secondary">
                  {t('apply.draft.startOver')}
                </Button>
              </div>
            </Card>
          )}

          {phase !== 'resume' && (
            <>
              <div className="mb-6 overflow-x-auto pb-1">
                <Stepper
                  currentStep={step}
                  label={t('apply.stepsLabel')}
                  onStepChange={(index) => index < step && phase === 'form' && goTo(index)}
                  steps={APPLY_STEPS.map((id) => ({ id, label: t(`apply.steps.${id}`) }))}
                />
              </div>

              <form
                className="grid gap-5 rounded-3xl border border-border bg-surface p-5 sm:p-6"
                noValidate
                onSubmit={(event) => {
                  event.preventDefault()
                  next()
                }}
              >
                <h2
                  className="font-heading text-xl font-bold outline-none"
                  ref={headingRef}
                  tabIndex={-1}
                >
                  {t(`apply.steps.${APPLY_STEPS[step]}`)}
                </h2>

                {APPLY_STEPS[step] === 'personal' && (
                  <div className="grid gap-4">
                    <p className="text-text-secondary">{t('apply.personal.intro')}</p>
                    <dl className="grid gap-3 rounded-2xl bg-surface-muted p-4 text-sm sm:grid-cols-2">
                      {[
                        [t('apply.personal.name'), profile.fullName],
                        [t('apply.personal.mobile'), profile.mobile],
                        [t('apply.personal.email'), profile.email || t('apply.personal.notProvided')],
                        [t('apply.personal.dateOfBirth'), profile.dateOfBirth],
                        [t('apply.personal.gender'), profile.gender],
                        [t('apply.personal.address'), profile.address],
                        [t('apply.personal.district'), profile.districtName],
                        [t('apply.personal.mandal'), profile.mandalName],
                        [t('apply.personal.village'), profile.villageName],
                      ].map(([label, value]) => (
                        <div key={label}>
                          <dt className="font-semibold">{label}</dt>
                          <dd className="mt-1 break-words text-text-secondary">{value || t('apply.personal.notProvided')}</dd>
                        </div>
                      ))}
                    </dl>
                    {!applicationStepIsValid('personal', profile) && (
                      <p className="rounded-xl bg-turmeric-50 p-3 text-sm">{t('apply.personal.missingError')}</p>
                    )}
                    <LinkButton to="/profile" variant="secondary">{t('apply.personal.edit')}</LinkButton>
                  </div>
                )}

                {APPLY_STEPS[step] === 'education' && (
                  <div className="grid gap-4">
                    <p className="text-text-secondary">{t('apply.education.intro')}</p>
                    <dl className="grid gap-3 rounded-2xl bg-surface-muted p-4 text-sm sm:grid-cols-2">
                      <div><dt className="font-semibold">{t('apply.education.qualification')}</dt><dd className="mt-1 text-text-secondary">{profile.education || t('apply.personal.notProvided')}</dd></div>
                      <div><dt className="font-semibold">{t('apply.education.category')}</dt><dd className="mt-1 text-text-secondary">{profile.category || t('apply.personal.notProvided')}</dd></div>
                    </dl>
                    {!applicationStepIsValid('education', profile) && <p className="rounded-xl bg-turmeric-50 p-3 text-sm">{t('apply.education.missingError')}</p>}
                    <LinkButton to="/profile" variant="secondary">{t('apply.personal.edit')}</LinkButton>
                  </div>
                )}

                {APPLY_STEPS[step] === 'eligibility' && (
                  <div className="grid gap-4">
                    <p className="text-text-secondary">{scheme.description}</p>
                    <dl className="grid gap-2 text-sm">
                      {scheme.benefits && (
                        <div>
                          <dt className="font-semibold">{t('schemes.benefits')}</dt>
                          <dd className="text-text-secondary">{scheme.benefits}</dd>
                        </div>
                      )}
                      <div>
                        <dt className="font-semibold">{t('apply.check.department')}</dt>
                        <dd className="text-text-secondary">{scheme.department}</dd>
                      </div>
                      <div>
                        <dt className="font-semibold">{t('schemes.documents')}</dt>
                        <dd className="text-text-secondary">{required.join(', ')}</dd>
                      </div>
                      <div>
                        <dt className="sr-only">{t('apply.check.closes')}</dt>
                        <dd className="font-semibold text-terracotta-800 dark:text-terracotta-200">
                          <DeadlineLabel endDate={scheme.endDate} /> ·{' '}
                          {formatDate(scheme.endDate, i18n.language)}
                        </dd>
                      </div>
                    </dl>
                    {existing ? (
                      <div className="grid justify-items-start gap-2 rounded-2xl bg-surface-muted p-4">
                        <p className="font-semibold">{t('apply.check.already')}</p>
                        <LinkButton to={`/applications/${existing.id}`} variant="secondary">
                          {t('apply.check.viewApplication')}
                        </LinkButton>
                      </div>
                    ) : !complete ? (
                      <div className="grid justify-items-start gap-2 rounded-2xl bg-turmeric-50 p-4 text-ink">
                        <p className="font-semibold">{t('apply.check.incompleteProfile')}</p>
                        <LinkButton to="/profile">{t('apply.check.fixProfile')}</LinkButton>
                      </div>
                    ) : result?.eligible ? (
                      <EligibleNote>{t('apply.check.eligible')}</EligibleNote>
                    ) : (
                      <div className="grid gap-3 rounded-2xl bg-terracotta-50 p-4 text-ink dark:bg-terracotta-900/30 dark:text-text-primary">
                        <p className="font-semibold">{t('apply.check.notEligible')}</p>
                        <MissingList missing={result?.missing} />
                        <LinkButton
                          className="justify-self-start"
                          to="/profile"
                          variant="secondary"
                        >
                          {t('apply.check.fixProfile')}
                        </LinkButton>
                      </div>
                    )}
                  </div>
                )}

                {APPLY_STEPS[step] === 'documents' && (
                  <div className="grid gap-5">
                    <p className="text-text-secondary">{t('apply.documents.intro')}</p>
                    {required.map((type) => {
                      const entry = files[type]
                      return (
                        <div className="grid gap-2 rounded-2xl border border-border p-4" key={type}>
                          <p className="flex items-center gap-2 font-semibold">
                            <FileCheck2
                              aria-hidden="true"
                              className={`h-5 w-5 ${entry && !fileErrors[type] ? 'text-forest-700' : 'text-text-secondary'}`}
                            />
                            {type}
                          </p>
                          <FileDropzone
                            accept="application/pdf,image/jpeg"
                            error={fileErrors[type]}
                            hint={t('apply.documents.hint')}
                            label={t('apply.documents.choose', { type })}
                            onFilesSelected={([file]) => {
                              setDirty(true)
                              setFormError('')
                              setFiles((current) => ({
                                ...current,
                                [type]: { file, fromDraft: false },
                              }))
                              setFileErrors((current) => ({
                                ...current,
                                [type]: checkDocument(file, type, t),
                              }))
                            }}
                          />
                          <p className="text-sm text-text-secondary" aria-live="polite">
                            {entry?.fromDraft
                              ? t('apply.documents.ready', { name: entry.file.name })
                              : !entry && t('apply.documents.notAdded')}
                          </p>
                        </div>
                      )
                    })}
                  </div>
                )}

                {APPLY_STEPS[step] === 'review' && (
                  <div className="grid gap-4">
                    <section aria-labelledby="review-profile">
                      <h3 className="font-semibold" id="review-profile">
                        {t('apply.review.profile')}
                      </h3>
                      <p className="mt-1 text-text-secondary">
                        {[
                          profile.fullName,
                          profile.category,
                          profile.education,
                          profile.villageName,
                          profile.districtName,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                      <Link
                        className="min-h-touch inline-flex items-center text-sm font-semibold text-forest-800 underline dark:text-forest-200"
                        to="/profile"
                      >
                        {t('common.edit')}
                      </Link>
                    </section>
                    <section aria-labelledby="review-documents">
                      <h3 className="font-semibold" id="review-documents">
                        {t('apply.review.documents')}
                      </h3>
                      <ul className="mt-1 grid gap-1">
                        {required.map((type) => (
                          <li className="flex items-center gap-2 text-text-secondary" key={type}>
                            <CheckCircle2 aria-hidden="true" className="h-4 w-4 text-forest-700" />
                            {type}: {files[type]?.file.name}
                          </li>
                        ))}
                      </ul>
                    </section>
                    <label className="flex min-h-touch items-start gap-3 rounded-2xl bg-surface-muted p-4">
                      <input
                        checked={declared}
                        className="mt-1 h-5 w-5 accent-forest-700"
                        disabled={phase === 'submitting'}
                        onChange={(event) => {
                          setDirty(true)
                          setFormError('')
                          setDeclared(event.target.checked)
                        }}
                        type="checkbox"
                      />
                      <span>{t('apply.review.declaration')}</span>
                    </label>
                  </div>
                )}

                {formError && (
                  <p className="font-semibold text-danger" role="alert">
                    {formError}
                  </p>
                )}

                {phase === 'submitting' && (
                  <div aria-live="polite" className="grid gap-1">
                    <p className="text-sm font-semibold">{t('apply.uploading')}</p>
                    <div
                      aria-label={t('apply.progress', { percent: progress })}
                      aria-valuemax={100}
                      aria-valuemin={0}
                      aria-valuenow={progress}
                      className="h-3 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
                      role="progressbar"
                    >
                      <div
                        className="h-full bg-forest-600 transition-all"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                    <p className="text-sm text-text-secondary">
                      {t('apply.progress', { percent: progress })}
                    </p>
                  </div>
                )}

                {phase === 'failed' && (
                  <div
                    className="grid justify-items-start gap-2 rounded-2xl border border-danger/40 bg-danger/5 p-4"
                    role="alert"
                  >
                    <p className="font-semibold">{t('apply.failed')}</p>
                    <p>{submitError}</p>
                    <p className="text-sm text-text-secondary">{t('apply.draft.saved')}</p>
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  {step > 0 && phase !== 'submitting' && (
                    <Button
                      onClick={() => {
                        setPhase('form')
                        goTo(step - 1)
                      }}
                      variant="secondary"
                    >
                      {t('common.back')}
                    </Button>
                  )}
                  {APPLY_STEPS[step] === 'review' ? (
                    <Button disabled={phase === 'submitting'} type="submit">
                      {phase === 'failed' ? t('common.retry') : t('apply.submit')}
                    </Button>
                  ) : (
                    <Button disabled={!currentStepReady} type="submit">
                      {t('common.next')}
                    </Button>
                  )}
                </div>
              </form>
            </>
          )}
        </>
      )}
    </div>
  )
}
