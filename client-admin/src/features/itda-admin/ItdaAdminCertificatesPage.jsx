import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { fetchItdaCertificateFile, fetchItdaCertificates, reviewItdaCertificate } from './api'
import {
  EmptyState,
  ErrorNotice,
  LoadingState,
  PageHeading,
  Panel,
  Table,
  TableCell,
  inputClass,
  labelClass,
} from '../super-admin/ui'

const statuses = ['pending', 'approved', 'rejected']

function displayDate(value, language) {
  if (!value) return '—'
  const date = new Date(value)
  return Number.isNaN(date.getTime())
    ? '—'
    : new Intl.DateTimeFormat(language === 'te' ? 'te-IN' : 'en-IN').format(date)
}

export default function ItdaAdminCertificatesPage() {
  const { t, i18n } = useTranslation()
  const queryClient = useQueryClient()
  const [search, setSearch] = useState('')
  const [status, setStatus] = useState('pending')
  const [page, setPage] = useState(1)
  const [rejectingId, setRejectingId] = useState('')
  const [rejectionReason, setRejectionReason] = useState('')
  const params = {
    page,
    limit: 20,
    ...(search.trim() ? { q: search.trim() } : {}),
    ...(status ? { status } : {}),
  }
  const certificates = useQuery({
    queryKey: ['itda-admin', 'certificates', params],
    queryFn: () => fetchItdaCertificates(params),
  })
  const reviewMutation = useMutation({
    mutationFn: ({ id, values }) => reviewItdaCertificate(id, values),
    onSuccess: () => {
      setRejectingId('')
      setRejectionReason('')
      queryClient.invalidateQueries({ queryKey: ['itda-admin', 'certificates'] })
    },
  })

  const openFile = async (id) => {
    const tab = window.open('about:blank', '_blank', 'noopener,noreferrer')
    try {
      const file = await fetchItdaCertificateFile(id)
      if (tab) tab.location.href = file.url
      else window.location.assign(file.url)
    } catch {
      tab?.close()
    }
  }

  const items = certificates.data?.items || []
  const pagination = certificates.data?.pagination

  return (
    <>
      <PageHeading
        eyebrow={t('itdaCertificates.eyebrow')}
        title={t('itdaCertificates.title')}
        description={t('itdaCertificates.description')}
        action={
          <Link
            to="/itda-admin/dashboard"
            className="inline-flex min-h-11 items-center rounded-xl border border-forest-200 px-4 text-sm font-bold text-forest-800 hover:bg-forest-50"
          >
            {t('itdaCertificates.back')}
          </Link>
        }
      />
      <ErrorNotice
        error={certificates.error || reviewMutation.error}
        onRetry={() => certificates.refetch()}
      />
      <Panel title={t('itdaCertificates.find')}>
        <div className="grid gap-4 sm:grid-cols-2">
          <label className={labelClass}>
            {t('itdaCertificates.search')}
            <input
              className={inputClass}
              value={search}
              maxLength={100}
              onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }}
            />
          </label>
          <label className={labelClass}>
            {t('itdaCertificates.verificationStatus')}
            <select
              className={inputClass}
              value={status}
              onChange={(event) => {
                setStatus(event.target.value)
                setPage(1)
              }}
            >
              <option value="">{t('itdaCertificates.allStatuses')}</option>
              {statuses.map((value) => (
                <option key={value} value={value}>
                  {t(`itdaCertificates.statuses.${value}`)}
                </option>
              ))}
            </select>
          </label>
        </div>
      </Panel>

      <Panel className="mt-5" title={t('itdaCertificates.submitted')}>
        {certificates.isLoading ? (
          <LoadingState label={t('itdaCertificates.loading')} />
        ) : items.length ? (
          <>
            <Table
              headers={['certificate', 'student', 'dates', 'status', 'document', 'review'].map(
                (key) => t(`itdaCertificates.${key}`),
              )}
            >
              {items.map((certificate) => (
                <tr key={certificate.id} className="align-top hover:bg-slate-50">
                  <TableCell>
                    <span className="font-bold">{certificate.name}</span>
                    <span className="block text-xs text-slate-500">
                      {t('itdaCertificates.type', { type: certificate.type.replace('type_', '') })}{' '}
                      · {certificate.certificateNumber}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="font-semibold">{certificate.student.name}</span>
                    <span className="block text-xs text-slate-500">
                      {certificate.student.mobile}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {t('itdaCertificates.dob', {
                        date: displayDate(certificate.student.dateOfBirth, i18n.language),
                        age: certificate.student.age ?? '—',
                      })}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span className="block text-xs">
                      {t('itdaCertificates.issued', {
                        date: displayDate(certificate.issuedAt, i18n.language),
                      })}
                    </span>
                    <span className="block text-xs text-slate-500">
                      {certificate.expiresAt
                        ? t('itdaCertificates.expires', {
                            date: displayDate(certificate.expiresAt, i18n.language),
                          })
                        : t('itdaCertificates.noExpiry')}
                    </span>
                  </TableCell>
                  <TableCell>
                    <span
                      className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${certificate.verificationStatus === 'approved' ? 'bg-emerald-100 text-emerald-800' : certificate.verificationStatus === 'rejected' ? 'bg-red-100 text-red-800' : 'bg-amber-100 text-amber-800'}`}
                    >
                      {t(`itdaCertificates.statuses.${certificate.verificationStatus}`)}
                    </span>
                    {certificate.rejectionReason && (
                      <span className="mt-2 block max-w-48 text-xs text-red-700">
                        {certificate.rejectionReason}
                      </span>
                    )}
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => openFile(certificate.id)}
                      className="font-bold text-forest-800 underline"
                    >
                      {t('itdaCertificates.viewFile')}
                    </button>
                    <span className="block text-xs text-slate-500">
                      {t('itdaCertificates.fileSize', {
                        size: Math.max(1, Math.ceil(certificate.bytes / 1024)),
                        format: certificate.mimeType.split('/')[1]?.toUpperCase(),
                      })}
                    </span>
                  </TableCell>
                  <TableCell>
                    {certificate.verificationStatus === 'pending' ? (
                      <div className="min-w-44 space-y-2">
                        <button
                          type="button"
                          className="w-full rounded-lg bg-forest-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
                          disabled={reviewMutation.isPending}
                          onClick={() =>
                            reviewMutation.mutate({
                              id: certificate.id,
                              values: { status: 'approved' },
                            })
                          }
                        >
                          {t('itdaCertificates.approve')}
                        </button>
                        {rejectingId === certificate.id ? (
                          <div className="space-y-2">
                            <textarea
                              className={inputClass}
                              rows={3}
                              maxLength={2000}
                              value={rejectionReason}
                              onChange={(event) => setRejectionReason(event.target.value)}
                              placeholder={t('itdaCertificates.reasonRequired')}
                            />
                            <button
                              type="button"
                              className="w-full rounded-lg bg-red-700 px-3 py-2 text-sm font-bold text-white disabled:opacity-50"
                              disabled={!rejectionReason.trim() || reviewMutation.isPending}
                              onClick={() =>
                                reviewMutation.mutate({
                                  id: certificate.id,
                                  values: { status: 'rejected', rejectionReason },
                                })
                              }
                            >
                              {t('itdaCertificates.confirmRejection')}
                            </button>
                            <button
                              type="button"
                              className="w-full text-xs font-semibold text-slate-600 underline"
                              onClick={() => {
                                setRejectingId('')
                                setRejectionReason('')
                              }}
                            >
                              {t('itdaCertificates.cancel')}
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            className="w-full rounded-lg border border-red-200 px-3 py-2 text-sm font-semibold text-red-800"
                            onClick={() => setRejectingId(certificate.id)}
                          >
                            {t('itdaCertificates.reject')}
                          </button>
                        )}
                      </div>
                    ) : (
                      <span className="text-xs text-slate-500">
                        {t('itdaCertificates.reviewed', {
                          date: displayDate(certificate.reviewedAt, i18n.language),
                        })}
                      </span>
                    )}
                  </TableCell>
                </tr>
              ))}
            </Table>
            {pagination && (
              <div className="mt-4 flex items-center justify-between gap-3 border-t border-slate-100 pt-4 text-sm">
                <p className="text-slate-600">
                  {t('itdaCertificates.pagination', {
                    count: pagination.total,
                    page: pagination.page,
                    pages: Math.max(1, pagination.totalPages),
                  })}
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50"
                    disabled={page <= 1 || certificates.isFetching}
                    onClick={() => setPage((current) => Math.max(1, current - 1))}
                  >
                    {t('itdaCertificates.previous')}
                  </button>
                  <button
                    type="button"
                    className="min-h-10 rounded-lg border border-slate-300 px-3 font-semibold disabled:opacity-50"
                    disabled={page >= pagination.totalPages || certificates.isFetching}
                    onClick={() => setPage((current) => current + 1)}
                  >
                    {t('itdaCertificates.next')}
                  </button>
                </div>
              </div>
            )}
          </>
        ) : (
          <EmptyState>{t('itdaCertificates.empty')}</EmptyState>
        )}
      </Panel>
    </>
  )
}
