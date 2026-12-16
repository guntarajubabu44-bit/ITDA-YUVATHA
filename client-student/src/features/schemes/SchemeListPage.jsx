import { useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useAuthStore } from '../../app/store'
import { Badge, Card, EmptyState, ErrorState, Input, Select, Skeleton } from '../../components/ui'
import { fetchStudentProfile, fetchSchemes } from './api'
import SchemeCard from './SchemeCard'

const categories = ['SC', 'ST', 'BC', 'OC']

export default function SchemeListPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const [search, setSearch] = useState('')
  const [department, setDepartment] = useState('')
  const [category, setCategory] = useState('')
  const schemesQuery = useQuery({ queryKey: ['schemes', 'active'], queryFn: () => fetchSchemes() })
  const profileQuery = useQuery({
    queryKey: ['student', 'profile'],
    queryFn: fetchStudentProfile,
    enabled: Boolean(user),
  })
  const schemes = useMemo(() => schemesQuery.data || [], [schemesQuery.data])
  const departments = [...new Set(schemes.map((scheme) => scheme.department))].sort()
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
      if (!query) return true
      return [scheme.title, scheme.description, scheme.department]
        .join(' ')
        .toLocaleLowerCase()
        .includes(query)
    })
  }, [category, department, schemes, search])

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

      <Card className="grid gap-4 sm:grid-cols-3">
        <Input
          label={t('schemes.search')}
          type="search"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder={t('schemes.searchPlaceholder')}
        />
        <Select
          label={t('schemes.department')}
          value={department}
          onChange={(event) => setDepartment(event.target.value)}
          placeholder={t('schemes.allDepartments')}
          options={departments.map((value) => ({ value, label: value }))}
        />
        <Select
          label={t('schemes.category')}
          value={category}
          onChange={(event) => setCategory(event.target.value)}
          placeholder={t('schemes.allCategories')}
          options={categories.map((value) => ({
            value,
            label: t(`youth.categories.${value}`, { defaultValue: value }),
          }))}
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
          aria-label={t('schemes.activeSchemes')}
          aria-busy={profileQuery.isLoading}
        >
          {filtered.map((scheme) => (
            <SchemeCard key={scheme.id} scheme={scheme} profile={profileQuery.data} />
          ))}
        </section>
      ) : (
        <EmptyState title={t('schemes.emptyTitle')}>{t('schemes.emptyBody')}</EmptyState>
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
    </div>
  )
}
