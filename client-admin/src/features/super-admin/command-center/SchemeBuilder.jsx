import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Badge, Button, DatePicker, Input, Select } from '@yuvatha/ui'
import { createSuperScheme, fetchSuperDistricts, fetchSuperItdas } from '../api'
import { Panel, errorText } from './panels'
import {
  categoryOptions,
  emptyScheme,
  previewEligibility,
  ruleSummary,
  schemePayload,
  schemeProblems,
} from './schemeRules'

const emptyApplicant = { age: '', category: '', education: '', districtId: '', itdaId: '' }
const criterionLabels = {
  age: 'Age',
  category: 'Category',
  education: 'Education',
  district: 'District',
  itda: 'ITDA',
}

function Textarea({ id, label, value, onChange, hint, rows = 3 }) {
  return (
    <div className="grid gap-1.5">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      <textarea
        id={id}
        rows={rows}
        value={value}
        onChange={onChange}
        aria-describedby={hint ? `${id}-hint` : undefined}
        className="rounded-control border border-border-strong bg-surface px-3 py-2 text-sm text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-focus"
      />
      {hint && (
        <p id={`${id}-hint`} className="text-xs text-text-secondary">
          {hint}
        </p>
      )}
    </div>
  )
}

function CheckboxGroup({ legend, options, values, onChange }) {
  return (
    <fieldset className="grid gap-1.5">
      <legend className="mb-1 text-sm font-semibold">{legend}</legend>
      {options.length ? (
        <div className="flex max-h-40 flex-wrap gap-x-4 gap-y-1 overflow-y-auto">
          {options.map((option) => (
            <label key={option.value} className="flex min-h-9 items-center gap-2 text-sm">
              <input
                type="checkbox"
                className="h-4 w-4 accent-forest-700"
                checked={values.includes(option.value)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...values, option.value]
                      : values.filter((value) => value !== option.value),
                  )
                }
              />
              {option.label}
            </label>
          ))}
        </div>
      ) : (
        <p className="text-sm text-text-secondary">None available.</p>
      )}
      <p className="text-xs text-text-secondary">Leave all unticked to allow any.</p>
    </fieldset>
  )
}

export function SchemeBuilder() {
  const queryClient = useQueryClient()
  const [values, setValues] = useState(emptyScheme)
  const [applicant, setApplicant] = useState(emptyApplicant)
  const [submitted, setSubmitted] = useState(false)
  const [created, setCreated] = useState(null)
  const districts = useQuery({
    queryKey: ['super-admin', 'districts', 'builder'],
    queryFn: () => fetchSuperDistricts({ limit: 100 }),
  })
  const itdas = useQuery({
    queryKey: ['super-admin', 'itdas', 'builder'],
    queryFn: () => fetchSuperItdas({ limit: 100 }),
  })
  const districtOptions = (districts.data?.items || []).map((item) => ({
    value: String(item._id),
    label: item.name,
  }))
  const itdaOptions = (itdas.data?.items || []).map((item) => ({
    value: String(item._id),
    label: item.name,
  }))
  const names = useMemo(
    () => ({
      districts: Object.fromEntries(districtOptions.map((option) => [option.value, option.label])),
      itdas: Object.fromEntries(itdaOptions.map((option) => [option.value, option.label])),
    }),
    // Options are rebuilt every render; their source data is what matters.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [districts.data, itdas.data],
  )

  const problems = schemeProblems(values)
  const summary = ruleSummary(values, names)
  const preview = previewEligibility(values, applicant)
  const create = useMutation({
    mutationFn: () => createSuperScheme(schemePayload(values)),
    onSuccess: async (data) => {
      setCreated(data.scheme)
      setValues(emptyScheme)
      setSubmitted(false)
      await queryClient.invalidateQueries({ queryKey: ['super-admin', 'schemes'] })
    },
  })

  const set = (key) => (event) =>
    setValues((current) => ({ ...current, [key]: event.target.value }))
  const setApplicantField = (key) => (event) =>
    setApplicant((current) => ({ ...current, [key]: event.target.value }))

  function submit(event) {
    event.preventDefault()
    setSubmitted(true)
    setCreated(null)
    if (!problems.length) create.mutate()
  }

  return (
    <Panel
      id="scheme-builder"
      title="Scheme builder"
      description="Draft a scheme and see who its rules let in before saving. Drafts are not visible to students until published."
      actions={
        <Link to="/super-admin/schemes" className="text-sm font-semibold text-accent underline">
          All schemes
        </Link>
      }
    >
      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
        <form className="grid gap-4" onSubmit={submit} noValidate>
          <div className="grid gap-3 sm:grid-cols-2">
            <Input label="Title" value={values.title} maxLength={200} onChange={set('title')} />
            <Input
              label="Department"
              value={values.department}
              maxLength={160}
              onChange={set('department')}
            />
          </div>
          <Textarea
            id="scheme-description"
            label="Description"
            value={values.description}
            onChange={set('description')}
          />
          <Textarea
            id="scheme-benefits"
            label="Benefits"
            value={values.benefits}
            onChange={set('benefits')}
            rows={2}
          />
          <div className="grid gap-3 sm:grid-cols-2">
            <DatePicker label="Opens on" value={values.startDate} onChange={set('startDate')} />
            <DatePicker
              label="Closes on"
              value={values.endDate}
              min={values.startDate || undefined}
              onChange={set('endDate')}
            />
          </div>
          <Textarea
            id="scheme-documents"
            label="Required documents"
            hint="One per line. Students must upload each of these."
            value={values.requiredDocuments}
            onChange={set('requiredDocuments')}
          />
          <fieldset className="grid gap-4 rounded-control border border-border p-4">
            <legend className="px-1 font-bold">Eligibility rules</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <Input
                label="Minimum age"
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                value={values.ageMin}
                onChange={set('ageMin')}
              />
              <Input
                label="Maximum age"
                type="number"
                inputMode="numeric"
                min={0}
                max={120}
                value={values.ageMax}
                onChange={set('ageMax')}
              />
            </div>
            <CheckboxGroup
              legend="Categories"
              options={categoryOptions.map((value) => ({ value, label: value }))}
              values={values.categories}
              onChange={(categories) => setValues((current) => ({ ...current, categories }))}
            />
            <Input
              label="Education"
              hint="Comma-separated, e.g. Intermediate, Degree. Leave empty to allow any."
              value={values.education}
              onChange={set('education')}
            />
            <CheckboxGroup
              legend="Districts"
              options={districtOptions}
              values={values.districts}
              onChange={(selected) => setValues((current) => ({ ...current, districts: selected }))}
            />
            <CheckboxGroup
              legend="ITDAs"
              options={itdaOptions}
              values={values.itdas}
              onChange={(selected) => setValues((current) => ({ ...current, itdas: selected }))}
            />
          </fieldset>
          {submitted && problems.length > 0 && (
            <div role="alert" className="rounded-control bg-danger/10 p-3 text-sm text-danger">
              <p className="font-semibold">Fix these before saving:</p>
              <ul className="ml-5 list-disc">
                {problems.map((problem) => (
                  <li key={problem}>{problem}</li>
                ))}
              </ul>
            </div>
          )}
          {create.isError && (
            <p role="alert" className="rounded-control bg-danger/10 p-3 text-sm text-danger">
              {errorText(create.error, 'The scheme could not be saved.')}
            </p>
          )}
          {created && (
            <p role="status" className="rounded-control bg-success/10 p-3 text-sm text-success">
              Draft “{created.title}” saved. Publish it from{' '}
              <Link to="/super-admin/schemes" className="font-semibold underline">
                All schemes
              </Link>{' '}
              when it is ready.
            </p>
          )}
          <div>
            <Button type="submit" disabled={create.isPending}>
              {create.isPending ? 'Saving draft…' : 'Save as draft'}
            </Button>
          </div>
        </form>

        <aside
          aria-labelledby="rule-preview-heading"
          className="grid content-start gap-4 rounded-control border border-border bg-surface p-4"
        >
          <h3 id="rule-preview-heading" className="font-bold">
            Rule preview
          </h3>
          <div>
            <p className="text-sm font-semibold">Who qualifies</p>
            {summary.length ? (
              <ul className="ml-5 mt-1 list-disc text-sm" aria-label="Eligibility rules">
                {summary.map((line) => (
                  <li key={line}>{line}</li>
                ))}
              </ul>
            ) : (
              <p className="mt-1 text-sm text-text-secondary">
                No rules yet: every registered student would qualify.
              </p>
            )}
          </div>
          <fieldset className="grid gap-3 border-t border-border pt-3">
            <legend className="text-sm font-semibold">Try an applicant</legend>
            <Input
              label="Age"
              type="number"
              inputMode="numeric"
              min={0}
              max={120}
              value={applicant.age}
              onChange={setApplicantField('age')}
            />
            <Select
              label="Category"
              value={applicant.category}
              onChange={setApplicantField('category')}
              options={[
                { value: '', label: 'Not known' },
                ...categoryOptions.map((value) => ({ value, label: value })),
              ]}
            />
            <Input
              label="Education"
              value={applicant.education}
              onChange={setApplicantField('education')}
            />
            <Select
              label="District"
              value={applicant.districtId}
              onChange={setApplicantField('districtId')}
              options={[{ value: '', label: 'Not known' }, ...districtOptions]}
            />
            <Select
              label="ITDA"
              value={applicant.itdaId}
              onChange={setApplicantField('itdaId')}
              options={[{ value: '', label: 'Not known' }, ...itdaOptions]}
            />
          </fieldset>
          <div aria-live="polite" data-testid="rule-preview-result">
            <p className="flex items-center gap-2 text-sm font-semibold">
              Result:
              <Badge
                variant={
                  preview.eligible
                    ? 'success'
                    : preview.missing.some((rule) => rule.met === false)
                      ? 'danger'
                      : 'warning'
                }
              >
                {preview.eligible
                  ? 'Eligible'
                  : preview.missing.some((rule) => rule.met === false)
                    ? 'Not eligible'
                    : 'Needs more details'}
              </Badge>
            </p>
            {preview.criteria.length > 0 && (
              <ul className="mt-2 grid gap-1 text-sm">
                {preview.criteria.map((rule) => (
                  <li key={rule.key} className="flex justify-between gap-2">
                    <span>{criterionLabels[rule.key]}</span>
                    <span
                      className={
                        rule.met === true
                          ? 'text-success'
                          : rule.met === false
                            ? 'text-danger'
                            : 'text-text-secondary'
                      }
                    >
                      {rule.met === true
                        ? 'Meets'
                        : rule.met === false
                          ? 'Does not meet'
                          : 'Unknown'}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </aside>
      </div>
    </Panel>
  )
}
