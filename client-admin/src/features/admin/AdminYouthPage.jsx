import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Download, Eye } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import {
  fetchItdaMandals,
  fetchMandalPanchayats,
  fetchPanchayatVillages,
  fetchItdas,
} from '../itda/api'
import { useAuthStore } from '../../app/store'
import {
  Badge,
  Button,
  Card,
  Drawer,
  ErrorState,
  Input,
  Pagination,
  Select,
  Skeleton,
} from '../../components/ui'
import { fetchAdminYouth, fetchAdminYouthMember } from './api'
import { adminItdaLabel, adminItdaScope, downloadCsv } from './utils'

const PAGE_SIZE = 12

export default function AdminYouthPage() {
  const { t, i18n } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const isStateAdmin = user?.role === 'state_admin'
  const scopeId = adminItdaScope(user)
  const [filters, setFilters] = useState({
    q: '',
    itdaId: scopeId,
    mandalId: '',
    panchayatId: '',
    gramPanchayatId: '',
    villageId: '',
    ageMin: '',
    ageMax: '',
    qualification: '',
    gender: '',
  })
  const [page, setPage] = useState(1)
  const [selectedId, setSelectedId] = useState(null)
  const [exportError, setExportError] = useState('')
  const itdasQuery = useQuery({
    queryKey: ['admin', 'itda-options'],
    queryFn: () => fetchItdas({ page: 1, limit: 50 }),
    enabled: isStateAdmin,
  })
  const selectedItdaId = isStateAdmin ? filters.itdaId : scopeId
  const mandalsQuery = useQuery({
    queryKey: ['admin', 'mandal-options', user?.id, selectedItdaId],
    queryFn: () => fetchItdaMandals(selectedItdaId),
    enabled: Boolean(selectedItdaId),
  })
  const panchayatsQuery = useQuery({
    queryKey: ['admin', 'panchayat-options', filters.mandalId],
    queryFn: () => fetchMandalPanchayats(filters.mandalId),
    enabled: Boolean(filters.mandalId),
  })
  const selectedPanchayatId = filters.gramPanchayatId || filters.panchayatId
  const villagesQuery = useQuery({
    queryKey: ['admin', 'village-options', selectedPanchayatId],
    queryFn: () => fetchPanchayatVillages(selectedPanchayatId),
    enabled: Boolean(selectedPanchayatId),
  })
  const query = useQuery({
    queryKey: ['admin', 'youth', user?.id, filters, page],
    queryFn: () => fetchAdminYouth(user, { ...filters, page, limit: PAGE_SIZE }),
  })
  const detailQuery = useQuery({
    queryKey: ['admin', 'youth-detail', user?.id, selectedId],
    queryFn: () => fetchAdminYouthMember(user, selectedId),
    enabled: Boolean(selectedId),
  })

  const updateFilter = (key, value) => {
    setPage(1)
    setFilters((current) => ({
      ...current,
      [key]: value,
      ...(key === 'itdaId'
        ? { mandalId: '', panchayatId: '', gramPanchayatId: '', villageId: '' }
        : {}),
      ...(key === 'mandalId' ? { panchayatId: '', gramPanchayatId: '', villageId: '' } : {}),
      ...(['panchayatId', 'gramPanchayatId'].includes(key) ? { villageId: '' } : {}),
    }))
  }
  const itdaOptions = useMemo(
    () =>
      isStateAdmin
        ? (itdasQuery.data?.items || []).map((item) => ({ value: item.id, label: item.name }))
        : scopeId
          ? [{ value: scopeId, label: adminItdaLabel(user, i18n.language) }]
          : [],
    [i18n.language, isStateAdmin, itdasQuery.data, scopeId, user],
  )

  if (query.isLoading || (isStateAdmin && itdasQuery.isLoading)) {
    return (
      <div className="space-y-4" role="status" aria-label={t('styleguide.skeleton')}>
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-20 rounded-3xl" />
        <Skeleton className="h-96 rounded-3xl" />
      </div>
    )
  }
  if (
    query.isError ||
    (isStateAdmin && itdasQuery.isError) ||
    mandalsQuery.isError ||
    panchayatsQuery.isError ||
    villagesQuery.isError
  ) {
    const error =
      query.error ||
      itdasQuery.error ||
      mandalsQuery.error ||
      panchayatsQuery.error ||
      villagesQuery.error
    return (
      <ErrorState
        title={t('errors.genericTitle')}
        onRetry={() => {
          query.refetch()
          itdasQuery.refetch()
          mandalsQuery.refetch()
          panchayatsQuery.refetch()
          villagesQuery.refetch()
        }}
      >
        {error?.userMessage || t('errors.network')}
      </ErrorState>
    )
  }

  const result = query.data
  const rows = result.items || []
  const mandalOptions = (mandalsQuery.data?.items || []).map((mandal) => ({
    value: mandal.id,
    label: mandal.name,
  }))
  const panchayats = panchayatsQuery.data?.items || []
  const panchayatOptions = panchayats.map((item) => ({ value: item.id, label: item.name }))
  const villageFromMandal =
    (mandalsQuery.data?.items || []).find((item) => item.id === filters.mandalId)?.villages || []
  const villageRecords = selectedPanchayatId ? villagesQuery.data?.items || [] : villageFromMandal
  const villageOptions = villageRecords.map((item) => ({ value: item.id, label: item.name }))
  const qualificationValues = ['intermediate', 'diploma', 'degree', 'postgraduate']
  const genderValues = ['female', 'male', 'nonBinary', 'preferNotToSay']

  const exportRows = async () => {
    setExportError('')
    try {
      const allRows = await fetchAdminYouth(user, { ...filters, page: 1, limit: 1000 })
      downloadCsv('yuvatha-youth.csv', [
        [
          t('admin.youth.name'),
          t('admin.youth.itda'),
          t('admin.youth.mandal'),
          t('admin.youth.age'),
          t('admin.youth.gender'),
          t('admin.youth.qualification'),
          t('admin.youth.email'),
        ],
        ...(allRows.items || []).map((item) => [
          item.fullName,
          item.itdaName,
          item.mandalName,
          item.age,
          t(`youth.genders.${item.gender}`, { defaultValue: item.gender }),
          t(`opportunities.qualifications.${item.qualification}`, {
            defaultValue: item.qualification,
          }),
          item.email,
        ]),
      ])
    } catch (error) {
      setExportError(error.userMessage || t('errors.genericBody'))
    }
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
            {t('admin.brand')}
          </p>
          <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
            {t('admin.youth.title')}
          </h1>
          <p className="mt-2 text-muted">{t('admin.youth.description')}</p>
        </div>
        <Button variant="outline" onClick={exportRows}>
          <Download className="h-4 w-4" aria-hidden="true" />
          {t('admin.exportCsv')}
        </Button>
      </header>
      {result.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}
      {exportError && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
          {exportError}
        </p>
      )}

      <Card>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Input
            label={t('admin.youth.search')}
            value={filters.q}
            onChange={(event) => updateFilter('q', event.target.value)}
            placeholder={t('admin.youth.searchPlaceholder')}
          />
          {isStateAdmin && (
            <Select
              label={t('admin.youth.itda')}
              value={filters.itdaId}
              onChange={(event) => updateFilter('itdaId', event.target.value)}
              options={itdaOptions}
              placeholder={t('admin.allItdas')}
            />
          )}
          <Select
            label={t('admin.youth.mandal')}
            value={filters.mandalId}
            onChange={(event) => updateFilter('mandalId', event.target.value)}
            options={mandalOptions}
            placeholder={t('admin.allMandals')}
          />
          {panchayatOptions.length > 0 && (
            <Select
              label={t('admin.youth.gramPanchayat')}
              value={selectedPanchayatId}
              onChange={(event) => {
                const option = panchayats.find((item) => item.id === event.target.value)
                setFilters((current) => ({
                  ...current,
                  panchayatId: option?.type === 'panchayat' ? event.target.value : '',
                  gramPanchayatId: option?.type === 'gram_panchayat' ? event.target.value : '',
                  villageId: '',
                }))
                setPage(1)
              }}
              options={panchayatOptions}
              placeholder={t('admin.allGramPanchayats')}
              disabled={!filters.mandalId || panchayatsQuery.isLoading}
            />
          )}
          {villageOptions.length > 0 && (
            <Select
              label={t('admin.youth.village')}
              value={filters.villageId}
              onChange={(event) => updateFilter('villageId', event.target.value)}
              options={villageOptions}
              placeholder={t('admin.allVillages')}
              disabled={Boolean(selectedPanchayatId) && villagesQuery.isLoading}
            />
          )}
          <Select
            label={t('admin.youth.qualification')}
            value={filters.qualification}
            onChange={(event) => updateFilter('qualification', event.target.value)}
            options={qualificationValues.map((value) => ({
              value,
              label: t(`opportunities.qualifications.${value}`),
            }))}
            placeholder={t('admin.anyQualification')}
          />
          <Select
            label={t('admin.youth.gender')}
            value={filters.gender}
            onChange={(event) => updateFilter('gender', event.target.value)}
            options={genderValues.map((value) => ({ value, label: t(`youth.genders.${value}`) }))}
            placeholder={t('admin.anyGender')}
          />
          <Input
            type="number"
            label={t('admin.youth.minAge')}
            min="18"
            max="30"
            value={filters.ageMin}
            onChange={(event) => updateFilter('ageMin', event.target.value)}
          />
          <Input
            type="number"
            label={t('admin.youth.maxAge')}
            min="18"
            max="30"
            value={filters.ageMax}
            onChange={(event) => updateFilter('ageMax', event.target.value)}
          />
        </div>
      </Card>

      <Card className="p-0">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead className="bg-forest-50 text-xs uppercase tracking-wide text-forest-900">
              <tr>
                {['name', 'itda', 'mandal', 'age', 'qualification', 'gender', 'profile'].map(
                  (column) => (
                    <th key={column} scope="col" className="px-4 py-3">
                      {t(`admin.youth.${column}`)}
                    </th>
                  ),
                )}
                <th className="px-4 py-3">
                  <span className="sr-only">{t('admin.youth.view')}</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((member) => (
                <tr key={member.id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 font-semibold text-ink">
                    {member.fullName}
                    <span className="block text-xs font-normal text-muted">{member.email}</span>
                  </td>
                  <td className="px-4 py-3">{member.itdaName}</td>
                  <td className="px-4 py-3">{member.mandalName}</td>
                  <td className="px-4 py-3">{member.age}</td>
                  <td className="px-4 py-3">
                    {t(`opportunities.qualifications.${member.qualification}`, {
                      defaultValue: member.qualification,
                    })}
                  </td>
                  <td className="px-4 py-3">
                    {t(`youth.genders.${member.gender}`, { defaultValue: member.gender })}
                  </td>
                  <td className="px-4 py-3">
                    <Badge variant={member.profileCompleteness >= 80 ? 'success' : 'warning'}>
                      {member.profileCompleteness}%
                    </Badge>
                  </td>
                  <td className="px-4 py-3">
                    <Button size="sm" variant="outline" onClick={() => setSelectedId(member.id)}>
                      <Eye className="h-4 w-4" aria-hidden="true" />
                      {t('admin.youth.view')}
                    </Button>
                  </td>
                </tr>
              ))}
              {rows.length === 0 && (
                <tr>
                  <td colSpan="8" className="px-4 py-12 text-center text-muted">
                    {t('admin.youth.noResults')}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <Pagination
        currentPage={result.pagination?.page || page}
        totalPages={result.pagination?.totalPages || 1}
        onPageChange={setPage}
      />

      <Drawer
        open={Boolean(selectedId)}
        onClose={() => setSelectedId(null)}
        title={t('admin.youth.profileTitle')}
      >
        {detailQuery.isLoading ? (
          <Skeleton className="h-64" />
        ) : detailQuery.isError ? (
          <p role="alert" className="text-red-700">
            {detailQuery.error?.userMessage || t('errors.network')}
          </p>
        ) : (
          detailQuery.data && (
            <div className="space-y-4">
              {detailQuery.data.isDemo && <Badge variant="warning">{t('data.sample')}</Badge>}
              <h3 className="text-xl font-bold text-ink">{detailQuery.data.fullName}</h3>
              {[
                ['age', detailQuery.data.age],
                [
                  'gender',
                  t(`youth.genders.${detailQuery.data.gender}`, {
                    defaultValue: detailQuery.data.gender,
                  }),
                ],
                [
                  'qualification',
                  t(`opportunities.qualifications.${detailQuery.data.qualification}`, {
                    defaultValue: detailQuery.data.qualification,
                  }),
                ],
                ['itda', detailQuery.data.itdaName],
                ['mandal', detailQuery.data.mandalName],
                ['email', detailQuery.data.email],
                ['profile', `${detailQuery.data.profileCompleteness}%`],
              ].map(([key, value]) => (
                <p key={key} className="border-b border-slate-100 pb-2 text-sm">
                  <span className="font-semibold text-ink">{t(`admin.youth.${key}`)}: </span>
                  {value}
                </p>
              ))}
              <div>
                <p className="mb-2 font-semibold text-ink">{t('admin.youth.interests')}</p>
                <div className="flex flex-wrap gap-2">
                  {(detailQuery.data.interests || []).map((interest) => (
                    <Badge key={interest}>
                      {t(`categories.${interest}`, { defaultValue: interest })}
                    </Badge>
                  ))}
                </div>
              </div>
              <p className="text-xs text-muted">
                {new Intl.DateTimeFormat(i18n.language === 'te' ? 'te-IN' : 'en-IN', {
                  dateStyle: 'medium',
                }).format(new Date(detailQuery.data.createdAt))}
              </p>
            </div>
          )
        )}
      </Drawer>
    </div>
  )
}
