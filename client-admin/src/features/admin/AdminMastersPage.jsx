import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Button, Card, ErrorState, Input, Select, Skeleton } from '../../components/ui'
import {
  createAdminItda,
  createAdminMandal,
  fetchAdminItdas,
  fetchAdminMandals,
  updateAdminItda,
} from './api'

export default function AdminMastersPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const [itdaForm, setItdaForm] = useState({ name: '', slug: '' })
  const [mandalForm, setMandalForm] = useState({ itdaId: '', name: '' })
  const [errorMessage, setErrorMessage] = useState('')
  const itdasQuery = useQuery({
    queryKey: ['admin', 'master-itdas'],
    queryFn: () => fetchAdminItdas(user),
  })
  const mandalsQuery = useQuery({
    queryKey: ['admin', 'master-mandals', mandalForm.itdaId],
    queryFn: () => fetchAdminMandals(user, mandalForm.itdaId ? { itdaId: mandalForm.itdaId } : {}),
  })
  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin', 'master-itdas'] })
    queryClient.invalidateQueries({ queryKey: ['admin', 'master-mandals'] })
  }
  const createItdaMutation = useMutation({
    mutationFn: createAdminItda,
    onSuccess: () => {
      setItdaForm({ name: '', slug: '' })
      setErrorMessage('')
      invalidate()
    },
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })
  const createMandalMutation = useMutation({
    mutationFn: createAdminMandal,
    onSuccess: () => {
      setMandalForm((current) => ({ ...current, name: '' }))
      setErrorMessage('')
      invalidate()
    },
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })
  const toggleItdaMutation = useMutation({
    mutationFn: ({ id, active }) => updateAdminItda(id, { active }),
    onSuccess: invalidate,
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })

  if (itdasQuery.isLoading || mandalsQuery.isLoading)
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-64 rounded-3xl" />
        <Skeleton className="h-64 rounded-3xl" />
      </div>
    )
  if (itdasQuery.isError || mandalsQuery.isError) {
    const error = itdasQuery.error || mandalsQuery.error
    return (
      <ErrorState
        title={t('errors.genericTitle')}
        onRetry={() => {
          itdasQuery.refetch()
          mandalsQuery.refetch()
        }}
      >
        {error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }

  const itdas = itdasQuery.data.items || []
  const mandals = mandalsQuery.data.items || []
  const itdaOptions = itdas.map((item) => ({ value: item.id, label: item.name }))
  return (
    <div className="space-y-6">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('admin.brand')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('admin.masters.title')}
        </h1>
        <p className="mt-2 text-muted">{t('admin.masters.description')}</p>
      </header>
      {itdasQuery.data.isDemo && (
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

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="space-y-4">
          <h2 className="text-lg font-bold text-ink">{t('admin.masters.addItda')}</h2>
          <Input
            label={t('admin.masters.itdaName')}
            value={itdaForm.name}
            onChange={(event) =>
              setItdaForm((current) => ({ ...current, name: event.target.value }))
            }
          />
          <Input
            label={t('admin.masters.slug')}
            value={itdaForm.slug}
            onChange={(event) =>
              setItdaForm((current) => ({
                ...current,
                slug: event.target.value.toLowerCase().replace(/[^a-z0-9-]/g, '-'),
              }))
            }
          />
          <Button
            loading={createItdaMutation.isPending}
            disabled={!itdaForm.name.trim() || !itdaForm.slug.trim()}
            onClick={() => createItdaMutation.mutate(itdaForm)}
          >
            {t('admin.masters.createItda')}
          </Button>
        </Card>
        <Card className="space-y-4">
          <h2 className="text-lg font-bold text-ink">{t('admin.masters.addMandal')}</h2>
          <Select
            label={t('admin.youth.itda')}
            value={mandalForm.itdaId}
            onChange={(event) =>
              setMandalForm((current) => ({ ...current, itdaId: event.target.value }))
            }
            options={itdaOptions}
            placeholder={t('admin.masters.chooseItda')}
          />
          <Input
            label={t('admin.masters.mandalName')}
            value={mandalForm.name}
            onChange={(event) =>
              setMandalForm((current) => ({ ...current, name: event.target.value }))
            }
          />
          <Button
            loading={createMandalMutation.isPending}
            disabled={!mandalForm.itdaId || !mandalForm.name.trim()}
            onClick={() => createMandalMutation.mutate(mandalForm)}
          >
            {t('admin.masters.createMandal')}
          </Button>
        </Card>
      </div>

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                {['itdaName', 'slug', 'status', 'actions'].map((key) => (
                  <th key={key} scope="col" className="px-4 py-3">
                    {t(`admin.masters.${key}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {itdas.map((itda) => (
                <tr key={itda.id}>
                  <td className="px-4 py-3 font-semibold text-ink">{itda.name}</td>
                  <td className="px-4 py-3">{itda.slug}</td>
                  <td className="px-4 py-3">
                    <Badge variant={itda.active === false ? 'outline' : 'success'}>
                      {t(itda.active === false ? 'admin.users.inactive' : 'admin.users.active')}
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() =>
                        toggleItdaMutation.mutate({ id: itda.id, active: itda.active === false })
                      }
                      loading={toggleItdaMutation.isPending}
                    >
                      {t(itda.active === false ? 'admin.users.activate' : 'admin.users.deactivate')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="p-0">
        <div className="border-b border-slate-100 p-5">
          <h2 className="font-bold text-ink">{t('admin.masters.mandals')}</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[480px] border-collapse text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wide text-slate-700">
              <tr>
                <th scope="col" className="px-4 py-3">
                  {t('admin.youth.itda')}
                </th>
                <th scope="col" className="px-4 py-3">
                  {t('admin.masters.mandalName')}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {mandals.map((mandal) => (
                <tr key={mandal.id}>
                  <td className="px-4 py-3">{mandal.itdaName}</td>
                  <td className="px-4 py-3 font-semibold text-ink">{mandal.name}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
