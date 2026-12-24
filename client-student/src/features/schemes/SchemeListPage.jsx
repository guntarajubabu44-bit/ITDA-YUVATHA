import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import {
  Badge,
  Button,
  Card,
  EmptyState,
  ErrorState,
  Input,
  Select,
  Skeleton,
} from '../../components/ui'
import { fetchStudentProfile, fetchSchemes } from './api'
import SchemeCard from './SchemeCard'

const categories = ['SC', 'ST', 'BC', 'OC']
const PAGE_SIZE = 9

function optionId(item) {
  return String(item?.id || item?._id || '')
}

export default function SchemeListPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [category, setCategory] = useState('')
  const [qualification, setQualification] = useState('')
  const [itda, setItda] = useState('')
  const [district, setDistrict] = useState('')
  const [age, setAge] = useState('')
  const [schemeType, setSchemeType] = useState('')
  const [status, setStatus] = useState('active')
  const [page, setPage] = useState(1)
  const schemesQuery = useQuery({
    queryKey: ['schemes', 'catalog', status],
    queryFn: () => fetchSchemes({ status }),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  })
  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
    enabled: Boolean(user),
  })
  const schemes = useMemo(() => schemesQuery.data || [], [schemesQuery.data])
  const departments = [...new Set(schemes.map((scheme) => scheme.department))].sort()
  const qualifications = [
    ...new Set(schemes.flatMap((scheme) => scheme.eligibility.education || [])),
  ].sort()
  const itdaOptions = useMemo(
    () =>
      [
        ...new Map(
          schemes
            .flatMap((scheme) => [
              ...(scheme.eligibility.itdas || []),
              ...(scheme.targetItda ? [scheme.targetItda] : []),
            ])
            .map((item) => [optionId(item), { value: optionId(item), label: item.name }]),
        ).values(),
      ].filter((item) => item.value && item.label),
    [schemes],
  )
  const districtOptions = useMemo(
    () =>
      [
        ...new Map(
          schemes
            .flatMap((scheme) => scheme.eligibility.districts || [])
            .map((item) => [optionId(item), { value: optionId(item), label: item.name }]),
        ).values(),
      ].filter((item) => item.value && item.label),
    [schemes],
  )
  const schemeTypes = [
    ...new Set(schemes.map((scheme) => scheme.schemeType).filter(Boolean)),
  ].sort()
  const filtered = useMemo(() => {
    const query = search.trim().toLocaleLowerCase()
    return schemes.filter((scheme) => {
      if (department && scheme.department !== department) return false
      if (
        category &&
        scheme.eligibility.categories.length &&
        !scheme.eligibility.categories.includes(category)
      ) {
        return false
      }
      const eligibility = scheme.eligibility || {}
      if (
        qualification &&
        eligibility.education?.length &&
        !eligibility.education.includes(qualification)
      ) {
        return false
      }
      const itdaIds = [
        ...(eligibility.itdas || []).map(optionId),
        optionId(scheme.targetItda),
      ].filter(Boolean)
      if (itda && itdaIds.length && !itdaIds.includes(itda)) return false
      const districtIds = (eligibility.districts || []).map(optionId)
      if (district && districtIds.length && !districtIds.includes(district)) return false
      if (schemeType && scheme.schemeType !== schemeType) return false
      const ageValue = Number(age)
      const ageRange = eligibility.ageRange || {}
      if (
        age &&
        Number.isFinite(ageValue) &&
        ((ageRange.min != null && ageValue < ageRange.min) ||
          (ageRange.max != null && ageValue > ageRange.max))
      ) {
        return false
      }
      if (!query) return true
      return [scheme.title, scheme.description, scheme.department]
        .join(' ')
        .toLocaleLowerCase()
        .includes(query)
    })
  }, [age, category, department, district, itda, qualification, schemes, search, schemeType])
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const currentPage = Math.min(page, totalPages)
  const pageItems = filtered.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE)

  return (
    <div className="container-page space-y-6 py-8 sm:py-12">
      <header className="max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          {t('schemes.title')}
        </h1>
        <p className="mt-3 leading-7 text-muted">{t('schemes.description')}</p>
      </header>

      {user && profileQuery.data && profileQuery.data.profileCompletePercent < 100 && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-900">
          {t('schemes.completeProfilePrompt')}{' '}
          <Link className="font-bold underline" to="/profile">
            {t('schemes.completeProfileLink')}
          </Link>
        </p>
      )}

      <Card className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Select
          label={t('schemes.status')}
          value={status}
          onChange={(event) => {
            setStatus(event.target.value)
            setPage(1)
          }}
          options={['active', 'closed'].map((value) => ({
            value,
            label: t(`schemes.statuses.${value}`),
          }))}
        />
        <Input
          label={t('schemes.search')}
          type="search"
          value={search}
          onChange={(event) => {
            setSearch(event.target.value)
            setPage(1)
          }}
          placeholder={t('schemes.searchPlaceholder')}
        />
        <Select
          label={t('schemes.department')}
          value={department}
          onChange={(event) => {
            setDepartment(event.target.value)
            setPage(1)
          }}
          placeholder={t('schemes.allDepartments')}
          options={departments.map((value) => ({ value, label: value }))}
        />
        <Select
          label={t('schemes.category')}
          value={category}
          onChange={(event) => {
            setCategory(event.target.value)
            setPage(1)
          }}
          placeholder={t('schemes.allCategories')}
          options={categories.map((value) => ({
            value,
            label: t(`youth.categories.${value}`, { defaultValue: value }),
          }))}
        />
        <Select
          label={t('schemes.qualification')}
          value={qualification}
          onChange={(event) => {
            setQualification(event.target.value)
            setPage(1)
          }}
          placeholder={t('schemes.allQualifications')}
          options={qualifications.map((value) => ({ value, label: value }))}
        />
        <Select
          label={t('schemes.itda')}
          value={itda}
          onChange={(event) => {
            setItda(event.target.value)
            setPage(1)
          }}
          placeholder={t('schemes.allItdas')}
          options={itdaOptions}
        />
        <Select
          label={t('schemes.district')}
          value={district}
          onChange={(event) => {
            setDistrict(event.target.value)
            setPage(1)
          }}
          placeholder={t('schemes.allDistricts')}
          options={districtOptions}
        />
        <Select
          label={t('schemes.schemeType')}
          value={schemeType}
          onChange={(event) => {
            setSchemeType(event.target.value)
            setPage(1)
          }}
          placeholder={t('schemes.allTypes')}
          options={schemeTypes.map((value) => ({ value, label: value.replaceAll('_', ' ') }))}
        />
        <Input
          label={t('schemes.age')}
          type="number"
          min="15"
          max="100"
          value={age}
          onChange={(event) => {
            setAge(event.target.value)
            setPage(1)
          }}
        />
      </Card>

      {schemesQuery.isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          {[0, 1, 2, 3].map((item) => (
            <Skeleton key={item} className="h-64 rounded-3xl" />
          ))}
        </div>
      ) : schemesQuery.isError ? (
        <ErrorState title={t('errors.genericTitle')} onRetry={() => schemesQuery.refetch()}>
          {schemesQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      ) : filtered.length ? (
        <section
          className="grid gap-4 md:grid-cols-2"
          aria-label={t(`schemes.statuses.${status}`)}
          aria-busy={profileQuery.isLoading}
        >
          {pageItems.map((scheme) => (
            <SchemeCard key={scheme.id} scheme={scheme} profile={profileQuery.data} />
          ))}
        </section>
      ) : (
        <EmptyState
          title={t(status === 'closed' ? 'schemes.emptyClosedTitle' : 'schemes.emptyTitle')}
        >
          {t(status === 'closed' ? 'schemes.emptyClosedBody' : 'schemes.emptyBody')}
        </EmptyState>
      )}

      {profileQuery.isError && user && (
        <p role="status" className="text-sm text-red-700">
          {profileQuery.error?.userMessage || t('errors.network')}
        </p>
      )}
      {!user && (
        <p className="text-sm text-muted">
          <Badge variant="outline">{t('schemes.notEligible')}</Badge>{' '}
          {t('schemes.signInEligibility')}
        </p>
      )}
      {filtered.length > PAGE_SIZE && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            disabled={currentPage === 1}
            onClick={() => setPage(currentPage - 1)}
          >
            {t('styleguide.previous')}
          </Button>
          <span className="text-sm font-medium text-muted">
            {t('styleguide.page')} {currentPage} {t('styleguide.of')} {totalPages}
          </span>
          <Button
            variant="outline"
            disabled={currentPage === totalPages}
            onClick={() => setPage(currentPage + 1)}
          >
            {t('styleguide.next')}
          </Button>
        </div>
      )}
    </div>
  )
}
