import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, ExternalLink, FileText } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import {
  fetchItdaApplication,
  fetchItdaDocumentFile,
  forwardItdaApplication,
  releaseItdaDecisionNotification,
  verifyItdaDocument,
} from './api'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeading,
  Panel,
  inputClass,
  labelClass,
} from '../super-admin/ui'

function statusLabel(status = '') {
  return status.replaceAll('_', ' ')
}

function dateLabel(value) {
  return value ? new Date(value).toLocaleString() : '—'
}

function profileValue(value) {
  if (Array.isArray(value)) return value.length ? value.join(', ') : 'Not provided'
  if (value && typeof value === 'object') return value.name || value.title || 'Not provided'
  return value === undefined || value === null || value === '' ? 'Not provided' : value
}

export default function ItdaAdminApplicationPage() {
  const { id } = useParams()
  const queryClient = useQueryClient()
  const [selectedDocumentId, setSelectedDocumentId] = useState('')
  const [documentStatus, setDocumentStatus] = useState('verified')
  const [documentRemark, setDocumentRemark] = useState('')
  const [decision, setDecision] = useState('forward')
  const [decisionRemark, setDecisionRemark] = useState('')
  const [formError, setFormError] = useState('')
  const [success, setSuccess] = useState('')
  const applicationQuery = useQuery({
    queryKey: ['itda-admin', 'application', id],
    queryFn: () => fetchItdaApplication(id),
  })
  const refreshApplicationViews = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ['itda-admin', 'application', id] }),
      queryClient.invalidateQueries({ queryKey: ['itda-admin', 'applications'] }),
      queryClient.invalidateQueries({ queryKey: ['itda-admin', 'overview'] }),
      queryClient.invalidateQueries({ queryKey: ['itda-admin', 'beneficiaries'] }),
    ])
  }
  const verifyMutation = useMutation({
    mutationFn: ({ documentId, values }) => verifyItdaDocument(documentId, values),
    onSuccess: async (document) => {
      setSuccess(`${document.type} marked ${document.verifiedStatus}.`)
      setFormError('')
      setDocumentRemark('')
      await refreshApplicationViews()
    },
  })
  const forwardMutation = useMutation({
    mutationFn: (values) => forwardItdaApplication(id, values),
    onSuccess: async (application) => {
      setSuccess(
        `Application ${application.applicationNo} is now ${statusLabel(application.status)}.`,
      )
      setFormError('')
      setDecisionRemark('')
      await refreshApplicationViews()
    },
  })
  const releaseNotificationMutation = useMutation({
    mutationFn: () => releaseItdaDecisionNotification(id),
    onSuccess: async () => {
      setSuccess('The State decision notification was released to the student.')
      setFormError('')
      await refreshApplicationViews()
    },
  })
  const application = applicationQuery.data
  const documents = application?.documents || []
  const selectedDocument =
    documents.find((document) => String(document._id) === selectedDocumentId) || documents[0]
  const documentFileQuery = useQuery({
    queryKey: ['itda-admin', 'document-file', selectedDocument?._id],
    queryFn: () => fetchItdaDocumentFile(selectedDocument._id),
    enabled: Boolean(selectedDocument?._id),
  })
  const [previewUrl, setPreviewUrl] = useState('')
  useEffect(() => {
    if (!documentFileQuery.data) {
      setPreviewUrl('')
      return undefined
    }
    const url = URL.createObjectURL(documentFileQuery.data)
    setPreviewUrl(url)
    return () => URL.revokeObjectURL(url)
  }, [documentFileQuery.data])
  const profile = application?.studentProfile
  const student = application?.studentId
  const isImage = documentFileQuery.data?.type.startsWith('image/')
  const isPdf = documentFileQuery.data?.type === 'application/pdf'

  const submitDocumentDecision = async (event) => {
    event.preventDefault()
    setFormError('')
    setSuccess('')
    if (!selectedDocument) {
      setFormError('Choose a document to verify.')
      return
    }
    if (documentStatus === 'rejected' && !documentRemark.trim()) {
      setFormError('A remark is required when rejecting a document.')
      return
    }
    try {
      await verifyMutation.mutateAsync({
        documentId: selectedDocument._id,
        values: { status: documentStatus, remark: documentRemark.trim() },
      })
    } catch (error) {
      setFormError(error.userMessage || error.message || 'Unable to update document verification.')
    }
  }

  const submitApplicationDecision = async (event) => {
    event.preventDefault()
    setFormError('')
    setSuccess('')
    if (decision !== 'forward' && !decisionRemark.trim()) {
      setFormError('A remark is required when requesting more information or rejecting.')
      return
    }
    try {
      await forwardMutation.mutateAsync({ action: decision, remark: decisionRemark.trim() })
    } catch (error) {
      setFormError(error.userMessage || error.message || 'Unable to update the application.')
    }
  }

  const releaseDecisionNotification = async () => {
    setFormError('')
    setSuccess('')
    try {
      await releaseNotificationMutation.mutateAsync()
    } catch (error) {
      setFormError(error.userMessage || error.message || 'Unable to release the notification.')
    }
  }

  if (applicationQuery.isLoading) {
    return (
      <Panel>
        <LoadingState label="Loading application and documents…" />
      </Panel>
    )
  }

  return (
    <>
      <PageHeading
        title={application?.applicationNo || 'Document verification'}
        description="Review student details and documents, forward complete applications to the State Admin, then release the State decision to the student."
        action={
          <Link
            to="/itda-admin/applications"
            className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 text-sm font-bold text-slate-800 hover:bg-slate-50"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Applications
          </Link>
        }
      />
      <ErrorNotice error={applicationQuery.error} onRetry={() => applicationQuery.refetch()} />
      {success && (
        <p role="status" className="mb-5 rounded-xl bg-green-50 p-4 text-sm text-green-800">
          {success}
        </p>
      )}
      {formError && (
        <p role="alert" className="mb-5 rounded-xl bg-red-50 p-4 text-sm text-red-800">
          {formError}
        </p>
      )}
      {application && (
        <>
          <Panel className="mb-5">
            <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
              <p>
                <span className="block text-xs font-bold uppercase text-slate-500">Student</span>
                <span className="mt-1 block font-semibold">
                  {student?.fullName || student?.name || 'Unknown'}
                </span>
              </p>
              <p>
                <span className="block text-xs font-bold uppercase text-slate-500">Scheme</span>
                <span className="mt-1 block font-semibold">
                  {application.schemeId?.title || '—'}
                </span>
              </p>
              <p>
                <span className="block text-xs font-bold uppercase text-slate-500">
                  Mandal / village
                </span>
                <span className="mt-1 block font-semibold">
                  {profile?.mandal?.name || profile?.mandal || student?.mandal || '—'} /{' '}
                  {profile?.village?.name || profile?.village || student?.village || '—'}
                </span>
              </p>
              <p>
                <span className="block text-xs font-bold uppercase text-slate-500">Status</span>
                <span className="mt-1 block font-semibold capitalize">
                  {statusLabel(application.status)}
                </span>
              </p>
            </div>
          </Panel>

          <Panel className="mb-5" title="Student details">
            <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
              {[
                ['Name', student?.fullName || student?.name],
                ['Mobile', student?.mobile],
                ['Email', student?.email],
                [
                  'Date of birth',
                  profile?.dateOfBirth || student?.dateOfBirth
                    ? new Date(profile?.dateOfBirth || student?.dateOfBirth).toLocaleDateString()
                    : '',
                ],
                ['Age', profile?.age ?? student?.age],
                ['Gender', profile?.gender || student?.gender],
                ['Category', profile?.category],
                ['Education / qualification', profile?.education || student?.qualification],
                ['Specialization', profile?.specialization || student?.specialization],
                ['District', profile?.district || student?.district],
                ['Mandal', profile?.mandal || student?.mandal],
                ['Village', profile?.village || student?.village],
                ['Address', profile?.address],
                ['Experience', profile?.experience || student?.experience],
                ['Skills', profile?.skills || student?.skills],
                ['Interests', profile?.interests || student?.interests],
                [
                  'Profile completion',
                  profile?.profileCompletePercent === null ||
                  profile?.profileCompletePercent === undefined
                    ? ''
                    : `${profile.profileCompletePercent}%`,
                ],
              ].map(([label, value]) => (
                <div key={label}>
                  <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">
                    {label}
                  </dt>
                  <dd className="mt-1 break-words text-sm text-slate-900">
                    {profileValue(value)}
                  </dd>
                </div>
              ))}
            </dl>
          </Panel>

          {application.applicantSnapshot && (
            <Panel className="mb-5" title="Details submitted with this application">
              <dl className="grid gap-x-6 gap-y-4 sm:grid-cols-2 xl:grid-cols-3">
                {[
                  ['Applicant name', application.applicantSnapshot.personal?.fullName],
                  ['Qualification', application.applicantSnapshot.education?.qualification],
                  ['Specialization', application.applicantSnapshot.education?.specialization],
                  ['Category', application.applicantSnapshot.eligibility?.category],
                  ['Age at submission', application.applicantSnapshot.eligibility?.age],
                  ['Eligibility checked', application.applicantSnapshot.eligibility?.eligible ? 'Eligible' : 'Not eligible'],
                ].map(([label, value]) => (
                  <div key={label}>
                    <dt className="text-xs font-bold uppercase tracking-wide text-slate-500">{label}</dt>
                    <dd className="mt-1 break-words text-sm text-slate-900">{profileValue(value)}</dd>
                  </div>
                ))}
              </dl>
            </Panel>
          )}

          {['state_approved', 'state_rejected'].includes(application.status) && (
            <Panel className="mb-5" title="State decision notification">
              {application.decisionNotificationSent ? (
                <p className="text-sm text-forest-800">
                  The student has been notified of this State decision.
                  {application.decisionNotification?.releasedAt
                    ? ` Released ${dateLabel(application.decisionNotification.releasedAt)}.`
                    : ''}
                </p>
              ) : (
                <>
                  <p className="mb-4 text-sm leading-6 text-slate-700">
                    The State decision is ready. Releasing it sends an in-app notification and any
                    configured email or SMS notification to this student.
                  </p>
                  <button
                    type="button"
                    onClick={releaseDecisionNotification}
                    disabled={releaseNotificationMutation.isPending}
                    className="min-h-11 rounded-xl bg-forest-800 px-5 text-sm font-bold text-white hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {releaseNotificationMutation.isPending
                      ? 'Releasing notification…'
                      : 'Release decision to student'}
                  </button>
                </>
              )}
            </Panel>
          )}

          <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1.3fr)_minmax(340px,0.8fr)]">
            <Panel title={selectedDocument?.type || 'Document preview'}>
              {selectedDocument ? (
                <div className="space-y-4">
                  {documentFileQuery.isLoading ? (
                    <LoadingState label="Loading document preview…" />
                  ) : documentFileQuery.isError ? (
                    <p role="alert" className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
                      {documentFileQuery.error?.userMessage || 'Unable to load this document.'}
                    </p>
                  ) : null}
                  {previewUrl && isImage ? (
                    <img
                      src={previewUrl}
                      alt={`${selectedDocument.type} submitted by ${student?.fullName || 'student'}`}
                      className="mx-auto max-h-[70vh] max-w-full rounded-xl border border-slate-200 object-contain"
                    />
                  ) : previewUrl && isPdf ? (
                    <iframe
                      title={`${selectedDocument.type} document preview`}
                      src={previewUrl}
                      className="h-[65vh] min-h-96 w-full rounded-xl border border-slate-200"
                      referrerPolicy="no-referrer"
                    />
                  ) : !documentFileQuery.isLoading && !documentFileQuery.isError ? (
                    <div className="grid min-h-80 place-items-center rounded-xl border border-dashed border-slate-300 bg-slate-50 p-8 text-center">
                      <div>
                        <FileText className="mx-auto h-10 w-10 text-slate-500" aria-hidden="true" />
                        <p className="mt-3 text-sm text-slate-600">
                          Preview is not available for this file type.
                        </p>
                      </div>
                    </div>
                  ) : null}
                  {previewUrl && (
                    <a
                      href={previewUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex min-h-10 items-center gap-2 text-sm font-bold text-forest-800 underline"
                    >
                      Open document in a new tab
                      <ExternalLink className="h-4 w-4" aria-hidden="true" />
                    </a>
                  )}
                  <div className="grid gap-2 sm:grid-cols-2">
                    {documents.map((document) => (
                      <button
                        key={document._id}
                        type="button"
                        aria-pressed={String(document._id) === String(selectedDocument._id)}
                        onClick={() => setSelectedDocumentId(String(document._id))}
                        className={`min-h-12 rounded-xl border px-3 text-left text-sm ${
                          String(document._id) === String(selectedDocument._id)
                            ? 'border-forest-700 bg-forest-50 font-bold text-forest-900'
                            : 'border-slate-200 bg-white hover:bg-slate-50'
                        }`}
                      >
                        <span className="block">{document.type}</span>
                        <span className="mt-1 block text-xs capitalize text-slate-500">
                          {statusLabel(document.verifiedStatus)}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <EmptyState>No documents have been submitted for this application.</EmptyState>
              )}
            </Panel>

            <div className="space-y-5">
              <Panel title="Verify selected document">
                {selectedDocument ? (
                  <>
                    <p className="mb-4 text-sm text-slate-600">
                      Current status:{' '}
                      <span className="font-bold capitalize text-slate-900">
                        {statusLabel(selectedDocument.verifiedStatus)}
                      </span>
                    </p>
                    {selectedDocument.verifiedBy && (
                      <p className="mb-4 text-xs text-slate-500">
                        Last reviewed by{' '}
                        {selectedDocument.verifiedBy.fullName ||
                          selectedDocument.verifiedBy.name ||
                          'an administrator'}{' '}
                        {selectedDocument.updatedAt
                          ? `· ${dateLabel(selectedDocument.updatedAt)}`
                          : ''}
                      </p>
                    )}
                    <form className="space-y-4" onSubmit={submitDocumentDecision}>
                      <label className={labelClass}>
                        Verification result
                        <select
                          className={inputClass}
                          value={documentStatus}
                          onChange={(event) => setDocumentStatus(event.target.value)}
                        >
                          <option value="verified">Verify</option>
                          <option value="rejected">Reject</option>
                        </select>
                      </label>
                      <label className={labelClass}>
                        Remark {documentStatus === 'rejected' ? '(required)' : '(optional)'}
                        <textarea
                          className={`${inputClass} min-h-28 py-3`}
                          value={documentRemark}
                          onChange={(event) => setDocumentRemark(event.target.value)}
                          maxLength={2000}
                        />
                      </label>
                      <button
                        type="submit"
                        disabled={
                          verifyMutation.isPending || selectedDocument.verifiedStatus === 'verified'
                        }
                        className="min-h-11 w-full rounded-xl bg-forest-800 px-4 text-sm font-bold text-white hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        {verifyMutation.isPending ? 'Saving verification…' : 'Save verification'}
                      </button>
                    </form>
                  </>
                ) : (
                  <p className="text-sm text-slate-600">
                    Documents must be submitted before they can be verified.
                  </p>
                )}
              </Panel>

              <Panel title="Application decision">
                <form className="space-y-4" onSubmit={submitApplicationDecision}>
                  <label className={labelClass}>
                    Action
                    <select
                      className={inputClass}
                      value={decision}
                      onChange={(event) => setDecision(event.target.value)}
                    >
                      <option value="forward">Forward to State</option>
                      <option value="more_info_needed">Request more information</option>
                      <option value="itda_rejected">Reject application</option>
                    </select>
                  </label>
                  <label className={labelClass}>
                    Remark {decision === 'forward' ? '(optional)' : '(required)'}
                    <textarea
                      className={`${inputClass} min-h-28 py-3`}
                      value={decisionRemark}
                      onChange={(event) => setDecisionRemark(event.target.value)}
                      maxLength={2000}
                      required={decision !== 'forward'}
                    />
                  </label>
                  {decision === 'forward' && (
                    <p className="rounded-xl bg-blue-50 p-3 text-sm text-blue-900">
                      Every submitted document must be verified before forwarding.
                    </p>
                  )}
                  <button
                    type="submit"
                    disabled={
                      forwardMutation.isPending ||
                      !['submitted', 'under_itda_review', 'more_info_needed'].includes(
                        application.status,
                      )
                    }
                    className="min-h-11 w-full rounded-xl bg-forest-800 px-4 text-sm font-bold text-white hover:bg-forest-900 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {forwardMutation.isPending ? 'Saving application…' : 'Save application action'}
                  </button>
                </form>
              </Panel>

              <Panel title="Status timeline">
                {application.statusHistory?.length ? (
                  <ol className="space-y-3">
                    {application.statusHistory.map((entry, index) => (
                      <li
                        key={`${entry.at || 'history'}-${index}`}
                        className="border-l-2 border-forest-300 py-1 pl-4"
                      >
                        <p className="text-sm font-bold capitalize">{statusLabel(entry.status)}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {entry.by?.fullName || entry.by?.name || 'System'} · {dateLabel(entry.at)}
                        </p>
                        {entry.remark && (
                          <p className="mt-2 text-sm text-slate-700">{entry.remark}</p>
                        )}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <EmptyState>No status history is available.</EmptyState>
                )}
              </Panel>
            </div>
          </div>
        </>
      )}
    </>
  )
}
