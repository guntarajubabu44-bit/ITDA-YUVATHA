import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Copy, FileText, Pencil, Trash2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import {
  Badge,
  Button,
  Card,
  ConfirmDialog,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  Select,
  Skeleton,
  Textarea,
} from '../../components/ui'
import {
  deleteAdminOpportunity,
  duplicateAdminOpportunity,
  fetchAdminDeliveryReport,
  fetchAdminOpportunities,
  updateAdminOpportunity,
} from './api'

export default function AdminManagePage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const [type, setType] = useState('all')
  const [editing, setEditing] = useState(null)
  const [editValues, setEditValues] = useState({ title: '', description: '' })
  const [deleteTarget, setDeleteTarget] = useState(null)
  const [reportId, setReportId] = useState(null)
  const [errorMessage, setErrorMessage] = useState('')
  const query = useQuery({
    queryKey: ['admin', 'opportunities', user?.id, type],
    queryFn: () => fetchAdminOpportunities(user, { type, page: 1, limit: 50 }),
  })
  const reportQuery = useQuery({
    queryKey: ['admin', 'delivery-report', user?.id, reportId],
    queryFn: () => fetchAdminDeliveryReport(user, reportId),
    enabled: Boolean(reportId),
  })
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'opportunities'] })
    queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })
  }
  const updateMutation = useMutation({
    mutationFn: ({ id, values }) => updateAdminOpportunity(user, id, values),
    onSuccess: () => {
      setEditing(null)
      setErrorMessage('')
      invalidate()
    },
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })
  const closeMutation = useMutation({
    mutationFn: (id) => updateAdminOpportunity(user, id, { status: 'closed' }),
    onSuccess: invalidate,
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })
  const duplicateMutation = useMutation({
    mutationFn: duplicateAdminOpportunity.bind(null, user),
    onSuccess: invalidate,
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })
  const deleteMutation = useMutation({
    mutationFn: deleteAdminOpportunity.bind(null, user),
    onSuccess: () => {
      setDeleteTarget(null)
      invalidate()
    },
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })

  if (query.isLoading)
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    )
  if (query.isError)
    return (
      <ErrorState title={t('errors.genericTitle')} onRetry={() => query.refetch()}>
        {query.error?.userMessage || t('errors.network')}
      </ErrorState>
    )

  const items = query.data.items || []
  const typeOptions = ['all', 'training', 'job', 'exam', 'skill', 'notification'].map((value) => ({
    value,
    label: value === 'all' ? t('admin.allTypes') : t(`admin.create.types.${value}`),
  }))
  const openEdit = (item) => {
    setEditing(item)
    setEditValues({ title: item.title, description: item.description })
    setErrorMessage('')
  }
  const closeEdit = () => setEditing(null)

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
            {t('admin.brand')}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
            {t('admin.manage.title')}
          </h1>
          <p className="mt-2 text-muted">{t('admin.manage.description')}</p>
        </div>
        <Select
          aria-label={t('admin.manage.filterType')}
          value={type}
          onChange={(event) => setType(event.target.value)}
          options={typeOptions}
        />
      </header>
      {query.data.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}
      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {errorMessage}
        </p>
      )}

      {items.length === 0 ? (
        <EmptyState title={t('admin.manage.emptyTitle')}>{t('admin.manage.emptyBody')}</EmptyState>
      ) : (
        <div className="grid gap-3">
          {items.map((item) => (
            <Card
              key={item.id}
              className="grid gap-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center"
            >
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge>{t(`admin.create.types.${item.type}`, { defaultValue: item.type })}</Badge>
                  <Badge
                    variant={
                      item.status === 'closed'
                        ? 'outline'
                        : item.status === 'scheduled'
                          ? 'warning'
                          : 'success'
                    }
                  >
                    {t(`admin.manage.statuses.${item.status}`, { defaultValue: item.status })}
                  </Badge>
                  {item.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
                </div>
                <h2 className="mt-2 text-lg font-bold text-ink">{item.title}</h2>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{item.description}</p>
                <p className="mt-2 text-xs text-muted">
                  {t('admin.manage.recipients', { count: item.estimatedRecipients ?? 0 })}
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button size="sm" variant="outline" onClick={() => openEdit(item)}>
                  <Pencil className="h-4 w-4" aria-hidden="true" />
                  {t('admin.manage.edit')}
                </Button>
                {item.status !== 'closed' && (
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => closeMutation.mutate(item.id)}
                    loading={closeMutation.isPending}
                  >
                    {t('admin.manage.close')}
                  </Button>
                )}
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => duplicateMutation.mutate(item.id)}
                  loading={duplicateMutation.isPending}
                >
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  {t('admin.manage.duplicate')}
                </Button>
                <Button size="sm" variant="outline" onClick={() => setReportId(item.id)}>
                  <FileText className="h-4 w-4" aria-hidden="true" />
                  {t('admin.manage.deliveryReport')}
                </Button>
                <Button size="sm" variant="danger" onClick={() => setDeleteTarget(item)}>
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {t('admin.manage.delete')}
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Modal
        open={Boolean(editing)}
        onClose={closeEdit}
        title={t('admin.manage.editTitle')}
        footer={
          <>
            <Button variant="outline" onClick={closeEdit}>
              {t('styleguide.cancel')}
            </Button>
            <Button
              loading={updateMutation.isPending}
              onClick={() =>
                editing && updateMutation.mutate({ id: editing.id, values: editValues })
              }
            >
              {t('admin.manage.save')}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <Input
            label={t('admin.create.titleField')}
            value={editValues.title}
            onChange={(event) =>
              setEditValues((current) => ({ ...current, title: event.target.value }))
            }
          />
          <Textarea
            label={t('admin.create.descriptionField')}
            value={editValues.description || ''}
            onChange={(event) =>
              setEditValues((current) => ({ ...current, description: event.target.value }))
            }
          />
          {errorMessage && (
            <p role="alert" className="text-sm text-red-700">
              {errorMessage}
            </p>
          )}
        </div>
      </Modal>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={() => deleteTarget && deleteMutation.mutate(deleteTarget.id)}
        title={t('admin.manage.deleteTitle')}
        confirmLabel={t('admin.manage.delete')}
      >
        {t('admin.manage.deleteBody', { title: deleteTarget?.title || '' })}
      </ConfirmDialog>

      <Drawer
        open={Boolean(reportId)}
        onClose={() => setReportId(null)}
        title={t('admin.manage.deliveryReport')}
      >
        {reportQuery.isLoading ? (
          <Skeleton className="h-48" />
        ) : reportQuery.isError ? (
          <p role="alert" className="text-red-700">
            {reportQuery.error?.userMessage || t('errors.network')}
          </p>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-muted">
              {t('admin.manage.reportTotals', {
                sent: reportQuery.data?.sent || 0,
                delivered: reportQuery.data?.delivered || 0,
                failed: reportQuery.data?.failed || 0,
              })}
            </p>
            {(reportQuery.data?.channels || []).map((channel) => (
              <div
                key={channel.channel}
                className="flex items-center justify-between gap-3 border-b border-slate-100 pb-3 text-sm"
              >
                <span className="font-semibold text-ink">
                  {t(`notifications.channels.${channel.channel}`, {
                    defaultValue: channel.channel,
                  })}
                </span>
                <span className="text-muted">
                  {t('admin.manage.channelTotals', {
                    sent: channel.sent,
                    delivered: channel.delivered,
                    failed: channel.failed,
                  })}
                </span>
              </div>
            ))}
          </div>
        )}
      </Drawer>
    </div>
  )
}
