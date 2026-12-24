import { useState } from 'react'
import { useMutation, useQuery } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Button, Card, ErrorState, Select, Skeleton } from '../../components/ui'
import { fetchAdminItdas, uploadAdminLocations } from './api'
import { adminItdaScope } from './utils'
import { USE_MOCK_API } from '../../services/runtimeConfig'

const LOCATION_TYPES = ['mandals', 'panchayats', 'villages']

export default function AdminLocationsPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const isStateAdmin = user?.role === 'state_admin'
  const scopeId = adminItdaScope(user)
  const [itdaId, setItdaId] = useState(scopeId)
  const [type, setType] = useState('mandals')
  const [file, setFile] = useState(null)
  const [fileInputKey, setFileInputKey] = useState(0)
  const [result, setResult] = useState(null)
  const itdasQuery = useQuery({
    queryKey: ['admin', 'location-import-itdas'],
    queryFn: () => fetchAdminItdas(user),
    enabled: isStateAdmin,
  })
  const importMutation = useMutation({
    mutationFn: async () => {
      const response = await uploadAdminLocations(user, file, type, itdaId)
      if (
        !Number.isInteger(response.total) ||
        !Number.isInteger(response.created) ||
        !Number.isInteger(response.updated)
      ) {
        throw new Error('The location import service returned an invalid result.')
      }
      return response
    },
    onSuccess: (response) => {
      setResult(response)
      setFile(null)
      setFileInputKey((current) => current + 1)
    },
  })
  const itdaOptions = (itdasQuery.data?.items || []).map((item) => ({
    value: item.id,
    label: item.name,
  }))
  const entityOptions = LOCATION_TYPES.map((value) => ({
    value,
    label: t(`admin.locations.entities.${value}`),
  }))
  const error = importMutation.error || itdasQuery.error

  if (isStateAdmin && itdasQuery.isLoading) {
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    )
  }
  if (isStateAdmin && itdasQuery.isError) {
    return (
      <ErrorState title={t('errors.genericTitle')} onRetry={() => itdasQuery.refetch()}>
        {itdasQuery.error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }

  const canSubmit = Boolean(itdaId && file && file.name.toLocaleLowerCase().endsWith('.csv'))

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('admin.brand')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('admin.locations.title')}
        </h1>
        <p className="mt-2 text-muted">{t('admin.locations.description')}</p>
      </header>

      <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
        {t('admin.locations.sampleNotice')}
      </p>
      {USE_MOCK_API && (
        <p className="rounded-2xl border border-slate-200 bg-slate-50 p-4 text-sm leading-6 text-muted">
          {t('admin.locations.demoUnavailable')}
        </p>
      )}
      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {error.userMessage || error.message || t('errors.network')}
        </p>
      )}

      {result && (
        <p
          role="status"
          className="rounded-xl border border-forest-200 bg-forest-50 p-3 text-sm text-forest-950"
        >
          {t('admin.locations.importResult', {
            count: result.total,
            created: result.created,
            updated: result.updated,
            entity: t(`admin.locations.entities.${result.type}`),
          })}
        </p>
      )}

      <Card className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2">
          {isStateAdmin ? (
            <Select
              label={t('admin.locations.itda')}
              value={itdaId}
              onChange={(event) => {
                setItdaId(event.target.value)
                setResult(null)
              }}
              options={itdaOptions}
              placeholder={t('admin.masters.chooseItda')}
            />
          ) : (
            <div className="space-y-2">
              <p className="text-sm font-semibold text-ink">{t('admin.locations.itda')}</p>
              <p className="flex min-h-12 items-center rounded-xl bg-forest-50 px-4 text-sm font-semibold text-forest-900">
                {user?.itdaName || scopeId}
              </p>
            </div>
          )}
          <Select
            label={t('admin.locations.entity')}
            value={type}
            onChange={(event) => {
              setType(event.target.value)
              setResult(null)
            }}
            options={entityOptions}
          />
        </div>

        <div className="space-y-2">
          <label
            htmlFor={`location-csv-${fileInputKey}`}
            className="block text-sm font-semibold text-ink"
          >
            {t('admin.locations.csvFile')}
          </label>
          <input
            key={fileInputKey}
            id={`location-csv-${fileInputKey}`}
            type="file"
            accept=".csv,text/csv"
            onChange={(event) => {
              setFile(event.target.files?.[0] || null)
              setResult(null)
            }}
            className="min-h-12 w-full rounded-xl border border-slate-300 bg-white p-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-600"
          />
          {file && <p className="break-all text-xs text-muted">{file.name}</p>}
        </div>

        <div className="rounded-xl bg-slate-50 p-4">
          <h2 className="text-sm font-bold text-ink">{t('admin.locations.headersTitle')}</h2>
          <code className="mt-2 block break-all text-xs leading-6 text-muted">
            {t(`admin.locations.headers.${type}`)}
          </code>
        </div>

        <Button
          className="w-full sm:w-auto"
          loading={importMutation.isPending}
          disabled={!canSubmit || USE_MOCK_API || importMutation.isPending}
          onClick={() => {
            setResult(null)
            importMutation.mutate()
          }}
        >
          {importMutation.isPending ? t('admin.locations.uploading') : t('admin.locations.upload')}
        </Button>
      </Card>
    </div>
  )
}
