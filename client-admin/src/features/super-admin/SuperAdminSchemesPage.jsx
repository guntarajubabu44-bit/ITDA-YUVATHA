import { useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Plus } from 'lucide-react'
import { Button } from '../../components/ui'
import {
  createSuperScheme,
  deleteSuperScheme,
  fetchSuperDistricts,
  fetchSuperItdas,
  fetchSuperSchemes,
  publishSuperScheme,
  updateSuperScheme,
} from './api'
import {
  EmptyState,
  ErrorNotice,
  FormField,
  inputClass,
  LoadingState,
  Modal,
  PageHeading,
  Panel,
  Table,
  TableCell,
} from './ui'

function splitList(value) {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
}

function schemeValues(scheme) {
  const eligibility = scheme?.eligibility || {}
  const toDateInput = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '')
  return {
    title: scheme?.title || '',
    description: scheme?.description || '',
    department: scheme?.department || '',
    benefits: scheme?.benefits || '',
    ageMin: eligibility.ageRange?.min ?? '',
    ageMax: eligibility.ageRange?.max ?? '',
    categories: eligibility.categories || [],
    education: eligibility.education?.join(', ') || '',
    districts: (eligibility.districts || []).map((item) =>
      typeof item === 'string' ? item : item._id,
    ),
    itdas: (eligibility.itdas || []).map((item) => (typeof item === 'string' ? item : item._id)),
    requiredDocuments: (scheme?.requiredDocuments || []).join('\n'),
    startDate: toDateInput(scheme?.startDate),
    endDate: toDateInput(scheme?.endDate),
    status: scheme?.status || 'draft',
  }
}

function SchemeForm({ scheme, districts, itdas, pending, error, onCancel, onSave }) {
  const [values, setValues] = useState(() => schemeValues(scheme))
  const [step, setStep] = useState(1)
  const [validation, setValidation] = useState('')
  const change = (field) => (event) =>
    setValues((current) => ({ ...current, [field]: event.target.value }))
  const toggle = (field, id) => {
    setValues((current) => ({
      ...current,
      [field]: current[field].includes(id)
        ? current[field].filter((value) => value !== id)
        : [...current[field], id],
    }))
  }

  const advance = () => {
    setValidation('')
    if (
      step === 1 &&
      (!values.title.trim() ||
        !values.description.trim() ||
        !values.department.trim() ||
        !values.benefits.trim())
    ) {
      setValidation('Complete the scheme details and benefits before continuing.')
      return
    }
    if (step === 2) {
      const min = values.ageMin === '' ? null : Number(values.ageMin)
      const max = values.ageMax === '' ? null : Number(values.ageMax)
      if (
        (min !== null && (!Number.isInteger(min) || min < 0 || min > 120)) ||
        (max !== null && (!Number.isInteger(max) || max < 0 || max > 120)) ||
        (min !== null && max !== null && max < min)
      ) {
        setValidation('Enter a valid age range between 0 and 120.')
        return
      }
    }
    if (step < 3) setStep((current) => current + 1)
    else {
      if (!values.startDate || !values.endDate || values.endDate < values.startDate) {
        setValidation('Choose valid start and end dates; the end date cannot be earlier.')
        return
      }
      onSave({
        title: values.title.trim(),
        description: values.description.trim(),
        department: values.department.trim(),
        benefits: values.benefits.trim(),
        eligibility: {
          ageRange: {
            ...(values.ageMin !== '' ? { min: Number(values.ageMin) } : {}),
            ...(values.ageMax !== '' ? { max: Number(values.ageMax) } : {}),
          },
          categories: values.categories,
          education: splitList(values.education),
          districts: values.districts,
          itdas: values.itdas,
        },
        requiredDocuments: splitList(values.requiredDocuments.replace(/\n/g, ',')),
        startDate: values.startDate,
        endDate: values.endDate,
        status: values.status,
      })
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-3 gap-2" aria-label="Scheme form steps">
        {['Details', 'Eligibility', 'Dates & publish'].map((label, index) => (
          <div
            key={label}
            className={`rounded-lg px-2 py-2 text-center text-xs font-bold sm:text-sm ${step === index + 1 ? 'bg-forest-100 text-forest-900' : 'bg-slate-100 text-slate-500'}`}
          >
            {index + 1}. {label}
          </div>
        ))}
      </div>
      {step === 1 && (
        <div className="space-y-4">
          <FormField label="Scheme title">
            <input
              className={inputClass}
              value={values.title}
              maxLength={200}
              required
              onChange={change('title')}
            />
          </FormField>
          <FormField label="Description">
            <textarea
              className={`${inputClass} min-h-28 py-3`}
              value={values.description}
              maxLength={10000}
              required
              onChange={change('description')}
            />
          </FormField>
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Department">
              <input
                className={inputClass}
                value={values.department}
                maxLength={160}
                required
                onChange={change('department')}
              />
            </FormField>
            <FormField label="Benefits">
              <textarea
                className={`${inputClass} min-h-24 py-3`}
                value={values.benefits}
                maxLength={3000}
                required
                onChange={change('benefits')}
              />
            </FormField>
          </div>
        </div>
      )}
      {step === 2 && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Minimum age (optional)">
              <input
                className={inputClass}
                type="number"
                min="0"
                max="120"
                value={values.ageMin}
                onChange={change('ageMin')}
              />
            </FormField>
            <FormField label="Maximum age (optional)">
              <input
                className={inputClass}
                type="number"
                min="0"
                max="120"
                value={values.ageMax}
                onChange={change('ageMax')}
              />
            </FormField>
          </div>
          <fieldset>
            <legend className="mb-2 text-sm font-semibold">Eligible categories</legend>
            <div className="flex flex-wrap gap-3">
              {['SC', 'ST', 'BC', 'OC'].map((category) => (
                <label
                  key={category}
                  className="flex min-h-10 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={values.categories.includes(category)}
                    onChange={() => toggle('categories', category)}
                  />
                  {category}
                </label>
              ))}
            </div>
          </fieldset>
          <FormField label="Eligible education (comma-separated)">
            <input
              className={inputClass}
              value={values.education}
              placeholder="Intermediate, Degree"
              onChange={change('education')}
            />
          </FormField>
          <div className="grid gap-4 md:grid-cols-2">
            <fieldset className="max-h-48 space-y-2 overflow-auto rounded-xl border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold">Eligible districts (optional)</legend>
              {(districts || []).map((district) => (
                <label key={district._id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={values.districts.includes(district._id)}
                    onChange={() => toggle('districts', district._id)}
                  />
                  {district.name}
                </label>
              ))}
              {!districts?.length && (
                <p className="text-sm text-slate-500">No districts configured.</p>
              )}
            </fieldset>
            <fieldset className="max-h-48 space-y-2 overflow-auto rounded-xl border border-slate-200 p-3">
              <legend className="px-1 text-sm font-semibold">Eligible ITDAs (optional)</legend>
              {(itdas || []).map((itda) => (
                <label key={itda._id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={values.itdas.includes(itda._id)}
                    onChange={() => toggle('itdas', itda._id)}
                  />
                  {itda.name}
                </label>
              ))}
              {!itdas?.length && (
                <p className="text-sm text-slate-500">No ITDA areas configured.</p>
              )}
            </fieldset>
          </div>
        </div>
      )}
      {step === 3 && (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <FormField label="Start date">
              <input
                className={inputClass}
                type="date"
                required
                value={values.startDate}
                onChange={change('startDate')}
              />
            </FormField>
            <FormField label="End date">
              <input
                className={inputClass}
                type="date"
                required
                value={values.endDate}
                onChange={change('endDate')}
              />
            </FormField>
          </div>
          <FormField label="Required documents (one per line)">
            <textarea
              className={`${inputClass} min-h-28 py-3`}
              value={values.requiredDocuments}
              placeholder={'Aadhaar (last four digits)\nEducation certificate'}
              onChange={change('requiredDocuments')}
            />
          </FormField>
          <FormField label="Scheme status">
            <select className={inputClass} value={values.status} onChange={change('status')}>
              <option value="draft">Draft</option>
              <option value="active">Publish now</option>
              <option value="closed">Closed</option>
            </select>
          </FormField>
          {values.status === 'active' && (
            <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">
              Publishing sends a notification to verified students.
            </p>
          )}
        </div>
      )}
      {(validation || error) && (
        <p role="alert" className="text-sm text-red-700">
          {validation || error}
        </p>
      )}
      <div className="flex justify-between gap-3 border-t border-slate-200 pt-4">
        <Button
          type="button"
          variant="outline"
          disabled={step === 1}
          onClick={() => setStep((current) => current - 1)}
        >
          Back
        </Button>
        <div className="flex gap-3">
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="button" loading={pending} onClick={advance}>
            {step === 3 ? 'Save scheme' : 'Continue'}
          </Button>
        </div>
      </div>
    </div>
  )
}

export default function SuperAdminSchemesPage() {
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('')
  const [modal, setModal] = useState(undefined)
  const [mutationError, setMutationError] = useState('')
  const [feedback, setFeedback] = useState('')
  const queryClient = useQueryClient()
  const params = useMemo(() => ({ limit: 100, search, status }), [search, status])
  const schemesQuery = useQuery({
    queryKey: ['super-admin', 'schemes', params],
    queryFn: () => fetchSuperSchemes(params),
  })
  const districtQuery = useQuery({
    queryKey: ['super-admin', 'districts'],
    queryFn: () => fetchSuperDistricts({ limit: 100 }),
  })
  const itdaQuery = useQuery({
    queryKey: ['super-admin', 'itdas', 'all'],
    queryFn: () => fetchSuperItdas({ limit: 100 }),
  })
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['super-admin', 'schemes'] })
  const saveMutation = useMutation({
    mutationFn: ({ id, values }) =>
      id ? updateSuperScheme(id, values) : createSuperScheme(values),
    onSuccess: (_result, variables) => {
      setModal(undefined)
      setMutationError('')
      setFeedback(variables.values.status === 'active' ? 'Scheme published.' : 'Scheme saved.')
      refresh()
    },
    onError: (error) => setMutationError(error.userMessage || error.message),
  })
  const statusMutation = useMutation({
    mutationFn: ({ id, nextStatus, scheme }) =>
      nextStatus === 'active'
        ? publishSuperScheme(id)
        : updateSuperScheme(id, {
            ...schemeValues(scheme),
            status: nextStatus,
            eligibility: scheme.eligibility,
          }),
    onSuccess: (result, variables) => {
      setFeedback(
        variables.nextStatus === 'active'
          ? `Scheme published; ${result.notificationsCreated} student notifications created.`
          : 'Scheme closed.',
      )
      refresh()
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteSuperScheme,
    onSuccess: () => {
      setFeedback('Draft scheme deleted.')
      refresh()
    },
    onError: (error) => setFeedback(error.userMessage || error.message),
  })

  return (
    <div>
      <PageHeading
        title="Schemes manager"
        description="Draft, publish, and close youth schemes. Publishing notifies verified students."
        action={
          <Button
            onClick={() => {
              setMutationError('')
              setModal(null)
            }}
          >
            <Plus className="h-4 w-4" /> New scheme
          </Button>
        }
      />
      {feedback && (
        <p role="status" className="mb-4 rounded-xl bg-forest-50 p-3 text-sm text-forest-900">
          {feedback}
        </p>
      )}
      <ErrorNotice error={schemesQuery.error} onRetry={schemesQuery.refetch} />
      <Panel>
        <div className="mb-4 grid gap-3 sm:grid-cols-[minmax(220px,1fr)_200px]">
          <input
            className={inputClass}
            aria-label="Search schemes"
            placeholder="Search title or department"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
          <select
            className={inputClass}
            aria-label="Filter schemes by status"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
          >
            <option value="">All statuses</option>
            <option value="draft">Draft</option>
            <option value="active">Active</option>
            <option value="closed">Closed</option>
          </select>
        </div>
        {schemesQuery.isLoading ? (
          <LoadingState />
        ) : !schemesQuery.data?.items?.length ? (
          <EmptyState>No schemes found. Create a draft to get started.</EmptyState>
        ) : (
          <Table headers={['Scheme', 'Department', 'Applications', 'Dates', 'Status', 'Actions']}>
            {schemesQuery.data.items.map((scheme) => (
              <tr key={scheme._id}>
                <TableCell>
                  <p className="font-bold">{scheme.title}</p>
                  <p className="max-w-sm truncate text-xs text-slate-500">{scheme.description}</p>
                </TableCell>
                <TableCell>{scheme.department}</TableCell>
                <TableCell>
                  {(scheme.eligibility?.categories || []).join(', ') || 'All eligible'}
                </TableCell>
                <TableCell>
                  {new Date(scheme.startDate).toLocaleDateString()} –{' '}
                  {new Date(scheme.endDate).toLocaleDateString()}
                </TableCell>
                <TableCell>
                  <span className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-bold capitalize">
                    {scheme.status}
                  </span>
                </TableCell>
                <TableCell>
                  <div className="flex flex-wrap gap-3">
                    <button
                      className="font-semibold text-forest-800 underline"
                      type="button"
                      onClick={() => {
                        setMutationError('')
                        setModal(scheme)
                      }}
                    >
                      Edit
                    </button>
                    {scheme.status !== 'active' && (
                      <button
                        className="font-semibold text-forest-800 underline"
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({ id: scheme._id, nextStatus: 'active', scheme })
                        }
                      >
                        Publish
                      </button>
                    )}
                    {scheme.status === 'active' && (
                      <button
                        className="font-semibold text-forest-800 underline"
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({
                            id: scheme._id,
                            nextStatus: 'active',
                            scheme,
                          })
                        }
                      >
                        Notify students
                      </button>
                    )}
                    {scheme.status === 'active' && (
                      <button
                        className="font-semibold text-forest-800 underline"
                        type="button"
                        disabled={statusMutation.isPending}
                        onClick={() =>
                          statusMutation.mutate({ id: scheme._id, nextStatus: 'closed', scheme })
                        }
                      >
                        Close
                      </button>
                    )}
                    {scheme.status === 'draft' && (
                      <button
                        className="font-semibold text-red-700 underline"
                        type="button"
                        disabled={deleteMutation.isPending}
                        onClick={() => {
                          if (window.confirm(`Delete draft "${scheme.title}"?`))
                            deleteMutation.mutate(scheme._id)
                        }}
                      >
                        Delete
                      </button>
                    )}
                  </div>
                </TableCell>
              </tr>
            ))}
          </Table>
        )}
      </Panel>
      {modal !== undefined && (
        <Modal
          wide
          title={modal ? `Edit · ${modal.title}` : 'Create scheme'}
          description="Complete the three steps, then save as draft or publish."
          onClose={() => setModal(undefined)}
        >
          {(districtQuery.error || itdaQuery.error) && (
            <ErrorNotice error={districtQuery.error || itdaQuery.error} />
          )}
          <SchemeForm
            scheme={modal}
            districts={districtQuery.data?.items}
            itdas={itdaQuery.data?.items}
            pending={saveMutation.isPending}
            error={mutationError}
            onCancel={() => setModal(undefined)}
            onSave={(values) => saveMutation.mutate({ id: modal?._id, values })}
          />
        </Modal>
      )}
    </div>
  )
}
