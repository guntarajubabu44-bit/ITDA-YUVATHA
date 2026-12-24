import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { rankSchemes } from '@yuvatha/shared/eligibility'
import { Button, Skeleton } from '@yuvatha/ui'
import { fetchDistricts, fetchSchemes } from '../../features/schemes/api'
import { useNextTranslation } from '../i18n'
import { MatchMeter, MissingList } from './MatchSummary'

export const FINDER_QUESTIONS = ['age', 'category', 'education', 'district', 'itda']
export const EDUCATION_LEVELS = [
  '10th class',
  'Intermediate',
  'ITI',
  'Diploma',
  'Degree',
  'Postgraduate',
]
const STORAGE_KEY = 'yuvatha-scheme-finder'
const empty = { age: '', category: '', education: '', districtId: '', itdaId: '' }

function readSaved() {
  try {
    return { ...empty, ...JSON.parse(window.sessionStorage.getItem(STORAGE_KEY) || '{}') }
  } catch {
    return empty
  }
}

// Education options: common levels plus any level a scheme names, without case duplicates.
export function educationOptions(schemes = []) {
  const seen = new Map(EDUCATION_LEVELS.map((level) => [level.toLocaleLowerCase(), level]))
  for (const scheme of schemes) {
    for (const level of scheme.eligibility?.education || []) {
      const key = level.trim().toLocaleLowerCase()
      if (key && !seen.has(key)) seen.set(key, level.trim())
    }
  }
  return [...seen.values()]
}

// ITDA options come from the schemes themselves, so their ids match the scheme rules exactly.
export function itdaOptions(schemes = []) {
  const seen = new Map()
  for (const scheme of schemes) {
    for (const itda of scheme.eligibility?.itdas || []) {
      if (itda?.id && !seen.has(itda.id)) seen.set(itda.id, itda.name || itda.code || itda.id)
    }
  }
  return [...seen].map(([value, label]) => ({ value, label }))
}

function RadioGroup({ name, options, value, onChange }) {
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      {options.map((option) => (
        <label
          className={`flex min-h-touch cursor-pointer items-center gap-3 rounded-xl border px-4 py-3 font-medium focus-within:ring-2 focus-within:ring-focus ${value === option.value ? 'border-forest-600 bg-forest-50 dark:bg-forest-900' : 'border-border bg-surface'}`}
          key={option.value || 'not-sure'}
        >
          <input
            checked={value === option.value}
            className="h-5 w-5 accent-forest-700"
            name={name}
            onChange={() => onChange(option.value)}
            type="radio"
            value={option.value}
          />
          {option.label}
        </label>
      ))}
    </div>
  )
}

export default function SchemeFinder() {
  const { t } = useNextTranslation()
  const [answers, setAnswers] = useState(readSaved)
  const [step, setStep] = useState(0)
  const [ageError, setAgeError] = useState('')
  const headingRef = useRef(null)
  const firstRender = useRef(true)
  const schemesQuery = useQuery({ queryKey: ['schemes', 'public'], queryFn: () => fetchSchemes() })
  const districtsQuery = useQuery({
    queryKey: ['student-locations', 'districts'],
    queryFn: fetchDistricts,
  })
  const schemes = useMemo(() => schemesQuery.data || [], [schemesQuery.data])
  const total = FINDER_QUESTIONS.length
  const showResults = step >= total

  useEffect(() => {
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(answers))
    } catch {
      // Storage can be unavailable; the answers still work for this visit.
    }
  }, [answers])

  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false
      return
    }
    headingRef.current?.focus()
  }, [step])

  const ranked = useMemo(
    () =>
      showResults
        ? rankSchemes({ ...answers, age: answers.age === '' ? null : Number(answers.age) }, schemes)
        : [],
    [answers, schemes, showResults],
  )
  const eligibleCount = ranked.filter(({ result }) => result.eligible).length
  const notSure = { value: '', label: t('landing.finder.notSure') }
  const set = (field) => (value) => setAnswers((current) => ({ ...current, [field]: value }))

  const goNext = () => {
    if (FINDER_QUESTIONS[step] === 'age' && answers.age !== '') {
      const age = Number(answers.age)
      if (!Number.isInteger(age) || age < 10 || age > 99) {
        setAgeError(t('landing.finder.errors.age'))
        return
      }
    }
    setAgeError('')
    setStep((current) => Math.min(current + 1, total))
  }

  const question = FINDER_QUESTIONS[step]
  const questionId = `finder-${question}`

  return (
    <section
      aria-labelledby="finder-title"
      className="rounded-3xl border border-border bg-surface p-5 shadow-card sm:p-8"
      id="finder"
    >
      <h2 className="font-heading text-2xl font-extrabold text-text-primary" id="finder-title">
        {t('landing.finder.title')}
      </h2>
      <p className="mt-1 text-text-secondary">{t('landing.finder.intro')}</p>

      {!showResults && (
        <form
          className="mt-6 grid gap-5"
          noValidate
          onSubmit={(event) => {
            event.preventDefault()
            goNext()
          }}
        >
          <p className="text-sm font-semibold text-text-secondary">
            {t('landing.finder.progress', { current: step + 1, total })}
          </p>
          <div
            aria-hidden="true"
            className="-mt-3 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700"
          >
            <div
              className="h-full bg-forest-600"
              style={{ width: `${((step + 1) / total) * 100}%` }}
            />
          </div>
          <fieldset aria-describedby={`${questionId}-hint`} className="grid gap-3">
            <legend className="mb-1">
              <span
                className="block font-heading text-xl font-bold text-text-primary outline-none"
                ref={headingRef}
                tabIndex={-1}
              >
                {t(`landing.finder.questions.${question}.label`)}
              </span>
            </legend>
            <p className="text-sm text-text-secondary" id={`${questionId}-hint`}>
              {t(`landing.finder.questions.${question}.hint`)}
            </p>
            {question === 'age' && (
              <div className="grid gap-1">
                <label className="sr-only" htmlFor={questionId}>
                  {t('landing.finder.questions.age.label')}
                </label>
                <input
                  aria-describedby={ageError ? `${questionId}-error` : undefined}
                  aria-invalid={ageError ? true : undefined}
                  className="min-h-touch w-32 rounded-xl border border-border bg-surface px-3 py-2 text-lg text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  id={questionId}
                  inputMode="numeric"
                  maxLength={2}
                  onChange={(event) => set('age')(event.target.value.replace(/\D/g, ''))}
                  value={answers.age}
                />
                {ageError && (
                  <p
                    className="text-sm font-medium text-danger"
                    id={`${questionId}-error`}
                    role="alert"
                  >
                    {ageError}
                  </p>
                )}
              </div>
            )}
            {question === 'category' && (
              <RadioGroup
                name="category"
                onChange={set('category')}
                options={[
                  ...['ST', 'SC', 'BC', 'OC'].map((value) => ({
                    value,
                    label: t(`categories.${value}`),
                  })),
                  notSure,
                ]}
                value={answers.category}
              />
            )}
            {question === 'education' && (
              <RadioGroup
                name="education"
                onChange={set('education')}
                options={[
                  ...educationOptions(schemes).map((value) => ({
                    value,
                    label: t(`profile.education.${value}`, { defaultValue: value }),
                  })),
                  notSure,
                ]}
                value={answers.education}
              />
            )}
            {question === 'district' && (
              <div>
                <label className="sr-only" htmlFor={questionId}>
                  {t('landing.finder.questions.district.label')}
                </label>
                <select
                  className="min-h-touch w-full max-w-md rounded-xl border border-border bg-surface px-3 py-2 text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
                  id={questionId}
                  onChange={(event) => set('districtId')(event.target.value)}
                  value={answers.districtId}
                >
                  <option value="">{t('landing.finder.notSure')}</option>
                  {(districtsQuery.data || []).map((district) => (
                    <option key={district.id} value={district.id}>
                      {district.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {question === 'itda' && (
              <RadioGroup
                name="itda"
                onChange={set('itdaId')}
                options={[...itdaOptions(schemes), notSure]}
                value={answers.itdaId}
              />
            )}
          </fieldset>
          <div className="flex flex-wrap gap-3">
            {step > 0 && (
              <Button onClick={() => setStep((current) => current - 1)} variant="secondary">
                {t('common.back')}
              </Button>
            )}
            <Button type="submit">
              {step === total - 1 ? t('landing.finder.seeResults') : t('common.next')}
            </Button>
          </div>
        </form>
      )}

      {showResults && (
        <div className="mt-6 grid gap-4">
          <h3
            className="font-heading text-xl font-bold text-text-primary outline-none"
            ref={headingRef}
            tabIndex={-1}
          >
            {t('landing.finder.results.title')}
          </h3>
          {schemesQuery.isLoading && <Skeleton lines={4} />}
          {schemesQuery.isError && (
            <div className="grid justify-items-start gap-3" role="alert">
              <p className="text-danger">{t('landing.finder.loadError')}</p>
              <Button onClick={() => schemesQuery.refetch()} variant="secondary">
                {t('common.retry')}
              </Button>
            </div>
          )}
          {schemesQuery.isSuccess && (
            <>
              <p aria-live="polite" className="font-semibold text-text-primary">
                {schemes.length === 0
                  ? t('landing.finder.results.empty')
                  : eligibleCount === 0
                    ? t('landing.finder.results.summary_zero')
                    : t('landing.finder.results.summary', { count: eligibleCount })}
              </p>
              <ul className="grid gap-3">
                {ranked.map(({ scheme, result }) => (
                  <li
                    className="grid gap-3 rounded-2xl border border-border bg-surface-muted p-4"
                    key={scheme.id}
                  >
                    <div>
                      <h4 className="font-semibold text-text-primary">{scheme.title}</h4>
                      {scheme.benefits && (
                        <p className="text-sm text-text-secondary">{scheme.benefits}</p>
                      )}
                    </div>
                    <MatchMeter eligible={result.eligible} percent={result.matchPercent} />
                    <MissingList missing={result.missing} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="flex flex-wrap gap-3">
            <Link
              className="inline-flex min-h-touch items-center rounded-xl bg-forest-700 px-4 py-2 font-semibold text-white hover:bg-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus focus-visible:ring-offset-2"
              to="/register"
            >
              {t('landing.finder.results.apply')}
            </Link>
            <Button
              onClick={() => {
                setAnswers(empty)
                setStep(0)
              }}
              variant="secondary"
            >
              {t('landing.finder.restart')}
            </Button>
          </div>
        </div>
      )}
    </section>
  )
}
