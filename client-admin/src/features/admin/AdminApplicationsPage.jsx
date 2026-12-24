import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ErrorState,
  Input,
  Select,
  Skeleton,
} from '../../components/ui'
import { fetchAdminApplications, fetchAdminOpportunities, updateAdminApplications } from './api'

const STATUSES = ['shortlisted', 'selected', 'rejected']

export default function AdminApplicationsPage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const [opportunityId, setOpportunityId] = useState('')
  const [selectedIds, setSelectedIds] = useState([])
  const [status, setStatus] = useState('shortlisted')
  const [remarks, setRemarks] = useState('')
  const [notify, setNotify] = useState(true)
  const [errorMessage, setErrorMessage] = useState('')
  const opportunitiesQuery = useQuery({
    queryKey: ['admin', 'opportunities', user?.id, 'application-filter'],
    queryFn: () => fetchAdminOpportunities(user, { page: 1, limit: 50 }),
  })
  const query = useQuery({
    queryKey: ['admin', 'applications', user?.id, opportunityId],
    queryFn: () =>
      fetchAdminApplications(user, {
        opportunityId: opportunityId || undefined,
        page: 1,
        limit: 100,
      }),
  })
  const updateMutation = useMutation({
    mutationFn: () =>
      updateAdminApplications(user, {
        applicationIds: selectedIds,
        status,
        remarks,
        notifyApplicants: notify,
      }),
    onSuccess: () => {
      setSelectedIds([])
      setRemarks('')
      setErrorMessage('')
      queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] })
      queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
    },
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })

  if (query.isLoading || opportunitiesQuery.isLoading)
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-80 rounded-3xl" />
      </div>
    )
  if (query.isError || opportunitiesQuery.isError) {
    const error = query.error || opportunitiesQuery.error
    return (
      <ErrorState
        title={t('errors.genericTitle')}
        onRetry={() => {
          query.refetch()
          opportunitiesQuery.refetch()
        }}
      >
        {error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }

  const items = query.data.items || []
  const options = (opportunitiesQuery.data.items || []).map((item) => ({
    value: item.id,
    label: item.title,
  }))
  const allVisibleSelected =
    items.length > 0 && items.every((item) => selectedIds.includes(item.id))
  const toggleOne = (id, checked) =>
    setSelectedIds((current) =>
      checked ? [...new Set([...current, id])] : current.filter((value) => value !== id),
    )
  const toggleVisible = (checked) =>
    setSelectedIds((current) =>
      checked
        ? [...new Set([...current, ...items.map((item) => item.id)])]
        : current.filter((id) => !items.some((item) => item.id === id)),
    )

  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('admin.brand')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('admin.applications.title')}
        </h1>
        <p className="mt-2 text-muted">{t('admin.applications.description')}</p>
      </header>
      {query.data.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}

      <Card className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)] sm:items-end">
        <Select
          label={t('admin.applications.filterOpportunity')}
          value={opportunityId}
          onChange={(event) => {
            setOpportunityId(event.target.value)
            setSelectedIds([])
          }}
          options={options}
          placeholder={t('admin.applications.allOpportunities')}
        />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Select
            label={t('admin.applications.newStatus')}
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            options={STATUSES.map((value) => ({ value, label: t(`youth.statuses.${value}`) }))}
          />
          <Input
            label={t('admin.applications.remarks')}
            value={remarks}
            onChange={(event) => setRemarks(event.target.value)}
            placeholder={t('admin.applications.remarksPlaceholder')}
          />
          <Checkbox
            label={t('admin.applications.notifyApplicants')}
            checked={notify}
            onChange={(event) => setNotify(event.target.checked)}
          />
          <Button
            onClick={() => updateMutation.mutate()}
            disabled={!selectedIds.length}
            loading={updateMutation.isPending}
          >
            {t('admin.applications.applyBulk', { count: selectedIds.length })}
          </Button>
        </div>
      </Card>
      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {errorMessage}
        </p>
      )}

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                <th scope="col" className="px-4 py-3">
                  <Checkbox
                    aria-label={t('admin.applications.selectVisible')}
                    checked={allVisibleSelected}
                    onChange={(event) => toggleVisible(event.target.checked)}
                  />
                </th>
                {['applicant', 'opportunity', 'itda', 'submitted', 'status'].map((column) => (
                  <th key={column} scope="col" className="px-4 py-3">
                    {t(`admin.applications.${column}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {items.map((application) => (
                <tr key={application.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3">
                    <Checkbox
                      aria-label={t('admin.applications.selectApplicant', {
                        name: application.youthName,
                      })}
                      checked={selectedIds.includes(application.id)}
                      onChange={(event) => toggleOne(application.id, event.target.checked)}
                    />
                  </td>
                  <td className="px-4 py-3 font-semibold text-ink">
                    {application.youthName}
                    <span className="block text-xs font-normal text-muted">{application.id}</span>
                  </td>
                  <td className="px-4 py-3">{application.opportunityTitle}</td>
                  <td className="px-4 py-3">{application.itdaName}</td>
                  <td className="px-4 py-3">
                    {new Intl.DateTimeFormat(i18n.language === 'te' ? 'te-IN' : 'en-IN', {
                      dateStyle: 'medium',
                    }).format(new Date(application.submittedAt))}
                  </td>
                  <td className="px-4 py-3">
                    <Badge
                      variant={
                        application.status === 'selected' || application.status === 'shortlisted'
                          ? 'success'
                          : application.status === 'rejected'
                            ? 'danger'
                            : 'warning'
                      }
                    >
                      {t(`youth.statuses.${application.status}`, {
                        defaultValue: application.status,
                      })}
                    </Badge>
                  </td>
                </tr>
              ))}
              {items.length === 0 && (
                <tr>
                  <td colSpan="6" className="px-4 py-12 text-center text-muted">
                    {t('admin.applications.noResults')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
