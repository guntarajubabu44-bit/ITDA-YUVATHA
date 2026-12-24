import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ExternalLink } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import {
  decideStateApplication,
  fetchStateApplication,
  fetchStateDocumentFile,
  overrideStateApplicationDecision,
} from './api'
import { useAuthStore } from '../../app/store'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeading,
  Panel,
  inputClass,
  labelClass,
} from '../super-admin/ui'

function displayDate(value) {
  return value ? new Date(value).toLocaleString() : '—'
}

function detailValue(value) {
  if (value && typeof value === 'object') return value.name || value.title || '—'
  return value || '—'
}

function applicationStatus(status = '') {
  return status.replaceAll('_', ' ')
}

function PrivateDocumentLink({ document }) {
  const [requested, setRequested] = useState(false)
  const fileQuery = useQuery({
    queryKey: ['state-admin', 'document-file', document._id],
    queryFn: () => fetchStateDocumentFile(document._id),
    enabled: requested,
    retry: false,
  })
  const [fileUrl, setFileUrl] = useState('')

  useEffect(() => {
    if (!fileQuery.data) {
      setFileUrl('')
      return undefined
    }
    const url = URL.createObjectURL(fileQuery.data)
    setFileUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [fileQuery.data])

  if (!requested) {
    return (
      <button
        type="button"
        className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-forest-800 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
        onClick={() => setRequested(true)}
      >
        View file <ExternalLink className="h-4 w-4" aria-hidden="true" />
      </button>
    )
  }
  if (fileQuery.isLoading) {
    return (
      <span role="status" className="text-sm text-slate-600">
        Loading file…
      </span>
    )
  }
  if (fileQuery.error) {
    return (
      <p role="alert" className="text-sm text-red-700">
        Unable to load this document.
      </p>
    )
  }
  return fileUrl ? (
    <a
      href={fileUrl}
      target="_blank"
      rel="noreferrer"
      className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-forest-800 underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
    >
      View file <ExternalLink className="h-4 w-4" aria-hidden="true" />
    </a>
  ) : null
}

export default function StateAdminApplicationPage() {
  const { id } = useParams()
  const user = useAuthStore((state) => state.user)
  const isSuperAdmin = user?.role === 'super_admin'
  const basePath = isSuperAdmin ? '/super-admin/application-review' : '/state-admin/applications'
  const queryClient = useQueryClient()
  const [decision, setDecision] = useState('')
  const [remark, setRemark] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const applicationQuery = useQuery({
    queryKey: ['state-admin', 'application', id],
    queryFn: () => fetchStateApplication(id),
  })
  const decisionMutation = useMutation({
    mutationFn: (values) =>
      isSuperAdmin
        ? overrideStateApplicationDecision(id, values)
        : decideStateApplication(id, values),
    onSuccess: async (result) => {
      setSuccess(
        isSuperAdmin
          ? `Super Admin changed application ${result.applicationNo} to ${result.status.replace('state_', '')}. ITDA must release the updated decision to the student.`
          : `Application ${result.applicationNo} was ${result.status.replace('state_', '')}. ITDA must release the decision to the student.`,
      )
      setFormError('')
      queryClient.setQueryData(['state-admin', 'application', id], (current) =>
        current
          ? {
              ...current,
              status: result.status,
              decisionAt: result.decisionAt,
              statusHistory: [
                ...(current.statusHistory || []),
                {
                  status: result.status,
                  by: { fullName: user?.name || 'State Admin', role: user?.role },
                  at: result.decisionAt,
                  remark: result.remark,
                },
              ],
            }
          : current,
      )
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['state-admin', 'application', id] }),
        queryClient.invalidateQueries({ queryKey: ['state-admin', 'applications'] }),
        queryClient.invalidateQueries({ queryKey: ['state-admin', 'review-summary'] }),
        queryClient.invalidateQueries({ queryKey: ['state-admin', 'overview'] }),
        queryClient.invalidateQueries({ queryKey: ['state-admin', 'district-report'] }),
      ])
    },
  })
  const application = applicationQuery.data
  const student = application?.studentId
  const profile = application?.studentProfile
  const isFinalDecision = ['state_approved', 'state_rejected'].includes(application?.status)
  const canDecide = !isSuperAdmin && application?.status === 'itda_verified'
  const canOverride = isSuperAdmin && isFinalDecision

  const submitDecision = async (event) => {
    event.preventDefault()
    setFormError('')
    setSuccess('')
    if (!decision) {
      setFormError('Choose approve or reject.')
      return
    }
    if ((decision === 'reject' || isSuperAdmin) && !remark.trim()) {
      setFormError(
        isSuperAdmin
          ? 'A reason is required for every Super Admin override.'
          : 'A remark is required when rejecting an application.',
      )
      return
    }
    try {
      await decisionMutation.mutateAsync({ decision, remark: remark.trim() })
    } catch (error) {
      setFormError(error.userMessage || error.message || 'Unable to save the decision.')
    }
  }

  if (applicationQuery.isLoading) {
    return (
      <Panel>
        <LoadingState label="Loading application details…" />
      </Panel>
    )
  }

  return (
    <>
      <PageHeading
        title={application?.applicationNo || 'Application details'}
        description={
          isSuperAdmin
            ? 'Monitor the student profile, verified documents, ITDA review, State decision, and audit history. Super Admin decision overrides require a reason.'
            : 'Review the student profile, eligibility, submitted documents, and ITDA verification before making a State decision.'
        }
        action={
          <Link
            to={basePath}
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Applications
          </Link>
        }
      />
      <ErrorNotice error={applicationQuery.error} onRetry={() => applicationQuery.refetch()} />
      {application && (
        <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.6fr)_minmax(300px,0.8fr)]">
          <div className="space-y-5">
            <Panel title="Application">
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                {[
                  ['Application number', application.applicationNo],
                  ['Status', applicationStatus(application.status)],
                  ['Scheme', detailValue(application.schemeId)],
                  ['District', detailValue(application.districtId)],
                  ['ITDA', detailValue(application.itdaId)],
                  ['Submitted', displayDate(application.createdAt)],
                  ['Forwarded by ITDA', displayDate(application.forwardedAt)],
                  ['State decision date', displayDate(application.decisionAt)],
                  ['Auto-forwarded', application.autoDecided ? 'Yes' : 'No'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">
                      {label}
                    </dt>
                    <dd className="mt-1 text-sm font-semibold capitalize text-slate-900">
                      {value}
                    </dd>
                  </div>
                ))}
              </dl>
            </Panel>

            <Panel title="Eligibility information">
              {application.schemeId?.eligibility ? (
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  {[
                    [
                      'Eligible age range',
                      application.schemeId.eligibility.ageRange?.min !== undefined ||
                      application.schemeId.eligibility.ageRange?.max !== undefined
                        ? `${application.schemeId.eligibility.ageRange?.min ?? '—'}–${application.schemeId.eligibility.ageRange?.max ?? '—'} years`
                        : 'Not specified',
                    ],
                    [
                      'Eligible categories',
                      application.schemeId.eligibility.categories?.length
                        ? application.schemeId.eligibility.categories.join(', ')
                        : 'All categories',
                    ],
                    [
                      'Education requirements',
                      application.schemeId.eligibility.education?.length
                        ? application.schemeId.eligibility.education.join(', ')
                        : 'Not specified',
                    ],
                    [
                      'Applicant category',
                      profile?.category || student?.category || 'Not provided',
                    ],
                    [
                      'Applicant education',
                      profile?.education || student?.qualification || 'Not provided',
                    ],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        {label}
                      </dt>
                      <dd className="mt-1 break-words text-sm text-slate-900">{value}</dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <EmptyState>Eligibility information is unavailable for this scheme.</EmptyState>
              )}
            </Panel>

            <Panel title="Student profile">
              {student ? (
                <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2">
                  {[
                    ['Name', student.fullName || student.name],
                    ['Mobile', student.mobile],
                    ['Email', student.email],
                    [
                      'Date of birth',
                      profile?.dob
                        ? new Date(profile.dob).toLocaleDateString()
                        : student.dateOfBirth
                          ? new Date(student.dateOfBirth).toLocaleDateString()
                          : '—',
                    ],
                    ['Gender', profile?.gender || student.gender],
                    ['Category', profile?.category],
                    ['Education', profile?.education || student.qualification],
                    ['District', detailValue(profile?.district || student.district)],
                    ['Mandal', detailValue(profile?.mandal || student.mandal)],
                    ['Village', detailValue(profile?.village || student.village)],
                    ['ITDA', detailValue(profile?.itdaId || student.itdaName)],
                    ['Address', profile?.address],
                  ].map(([label, value]) => (
                    <div key={label}>
                      <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">
                        {label}
                      </dt>
                      <dd className="mt-1 break-words text-sm text-slate-900">
                        {detailValue(value)}
                      </dd>
                    </div>
                  ))}
                </dl>
              ) : (
                <EmptyState>Student information is unavailable.</EmptyState>
              )}
            </Panel>

            <Panel title="Submitted documents">
              {application.documents?.length ? (
                <ul className="divide-y divide-slate-100">
                  {application.documents.map((document) => (
                    <li
                      key={document._id}
                      className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div>
                        <p className="text-sm font-bold text-slate-900">
                          {document.type || 'Document'}
                        </p>
                        <p className="mt-1 text-xs capitalize text-slate-600">
                          Verification: {applicationStatus(document.verifiedStatus)}
                          {document.remark ? ` · ${document.remark}` : ''}
                        </p>
                      </div>
                      {document.fileUrl ? (
                        <a
                          href={document.fileUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-forest-800 underline"
                        >
                          View file <ExternalLink className="h-4 w-4" aria-hidden="true" />
                        </a>
                      ) : document.hasFile ? (
                        <PrivateDocumentLink document={document} />
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <EmptyState>No documents were attached to this application.</EmptyState>
              )}
            </Panel>

            <Panel title="ITDA verification remarks">
              {application.itdaVerificationRemarks?.length ? (
                <ol className="space-y-3">
                  {application.itdaVerificationRemarks.map((entry, index) => (
                    <li
                      key={`${entry.at || 'remark'}-${index}`}
                      className="rounded-xl bg-slate-50 p-4"
                    >
                      <div className="flex flex-wrap justify-between gap-2 text-xs text-slate-500">
                        <span className="font-bold capitalize">
                          {applicationStatus(entry.status)}
                        </span>
                        <span>{displayDate(entry.at)}</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-800">{entry.remark}</p>
                      <p className="mt-2 text-xs text-slate-500">
                        {entry.by?.name || 'ITDA reviewer'}
                      </p>
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState>No ITDA verification remarks are recorded.</EmptyState>
              )}
            </Panel>

            <Panel title="Application history">
              {application.statusHistory?.length ? (
                <ol className="space-y-3">
                  {application.statusHistory.map((entry, index) => (
                    <li
                      key={`${entry.at || 'history'}-${index}`}
                      className="border-l-2 border-forest-300 py-1 pl-4"
                    >
                      <p className="text-sm font-bold capitalize text-slate-900">
                        {applicationStatus(entry.status)}
                      </p>
                      <p className="mt-1 text-xs text-slate-500">
                        {entry.by?.fullName || entry.by?.name || 'System'} · {displayDate(entry.at)}
                      </p>
                      {entry.remark && (
                        <p className="mt-2 text-sm text-slate-700">{entry.remark}</p>
                      )}
                    </li>
                  ))}
                </ol>
              ) : (
                <EmptyState>No status history is recorded.</EmptyState>
              )}
            </Panel>
          </div>

          <Panel title={isSuperAdmin ? 'Super Admin oversight' : 'State decision'}>
            <p className="mb-4 text-sm text-slate-600">
              Current status:{' '}
              <span className="font-bold capitalize text-slate-900">
                {applicationStatus(application.status)}
              </span>
            </p>
            {success && (
              <p role="status" className="mb-4 rounded-xl bg-green-50 p-3 text-sm text-green-800">
                {success}
              </p>
            )}
            {formError && (
              <p role="alert" className="mb-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">
                {formError}
              </p>
            )}
            {canDecide || canOverride ? (
              <form className="space-y-4" onSubmit={submitDecision}>
                <label className={labelClass}>
                  {canOverride ? 'Override State decision' : 'Decision'}
                  <select
                    className={inputClass}
                    value={decision}
                    onChange={(event) => setDecision(event.target.value)}
                    required
                  >
                    <option value="">Choose a decision</option>
                    <option value="approve">Approve</option>
                    <option value="reject">Reject</option>
                  </select>
                </label>
                <label className={labelClass}>
                  {canOverride
                    ? 'Reason (required)'
                    : `Remark ${decision === 'reject' ? '(required)' : '(optional)'}`}
                  <textarea
                    className={`${inputClass} min-h-32 py-3`}
                    maxLength={3000}
                    value={remark}
                    onChange={(event) => setRemark(event.target.value)}
                    placeholder={
                      canOverride
                        ? 'Explain why the State decision is being changed'
                        : 'Add a decision note'
                    }
                    required={canOverride || decision === 'reject'}
                  />
                </label>
                {canOverride && (
                  <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                    The override is recorded in the audit history. ITDA must release the changed
                    result to the student.
                  </p>
                )}
                <button
                  type="submit"
                  disabled={decisionMutation.isPending || !decision}
                  className="min-h-11 w-full rounded-xl bg-forest-800 px-4 text-sm font-bold text-white hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {decisionMutation.isPending
                    ? 'Saving decision…'
                    : canOverride
                      ? 'Save audited override'
                      : 'Submit decision'}
                </button>
              </form>
            ) : isSuperAdmin ? (
              <p className="rounded-xl bg-slate-50 p-4 text-sm text-slate-700">
                Super Admin monitoring is available for every stage. Decision overrides are enabled
                only after the State Admin has approved or rejected the application.
              </p>
            ) : isFinalDecision ? (
              <p className="rounded-xl bg-forest-50 p-4 text-sm text-forest-900">
                The State decision is recorded and has returned to ITDA for notification release to
                the student.
              </p>
            ) : (
              <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
                A State decision is available only after the ITDA verifies the application.
              </p>
            )}
          </Panel>
        </div>
      )}
    </>
  )
}
