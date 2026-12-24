import { useTranslation } from 'react-i18next'
import { Button, DatePicker, Select } from '../../components/ui'

const categoryKeys = [
  'group1',
  'group2',
  'group3',
  'group4',
  'upsc-appsc',
  'banking',
  'skill-development',
  'jobs',
  'apprenticeships',
  'job-fairs',
  'sports-leadership',
]

const qualificationKeys = ['any', 'intermediate', 'degree', 'postgraduate']
const modeKeys = ['online', 'offline', 'hybrid']
const statusKeys = ['open', 'closing', 'closed']

export default function OpportunityFilters({
  filters,
  itdas = [],
  itdaLoading,
  itdaError,
  onChange,
  onClear,
  onDone,
}) {
  const { t } = useTranslation()
  return (
    <div className="space-y-4">
      {itdaError && (
        <p role="alert" className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          {t('errors.network')}
        </p>
      )}
      <Select
        label={t('opportunities.itda')}
        value={filters.itda || ''}
        onChange={(event) => onChange('itda', event.target.value)}
        placeholder={itdaLoading ? t('styleguide.loading') : t('opportunities.itda')}
        options={itdas.map((itda) => ({ value: itda.id, label: itda.name }))}
      />
      {!itdaLoading && !itdaError && itdas.length === 0 && (
        <p className="-mt-2 text-sm text-muted">{t('itda.emptyBody')}</p>
      )}
      <Select
        label={t('opportunities.category')}
        value={filters.category || ''}
        onChange={(event) => onChange('category', event.target.value)}
        placeholder={t('opportunities.category')}
        options={categoryKeys.map((key) => ({ value: key, label: t(`categories.${key}`) }))}
      />
      <Select
        label={t('opportunities.qualification')}
        value={filters.qualification || ''}
        onChange={(event) => onChange('qualification', event.target.value)}
        placeholder={t('opportunities.qualification')}
        options={qualificationKeys.map((key) => ({
          value: key,
          label: t(`opportunities.qualifications.${key}`),
        }))}
      />
      <Select
        label={t('opportunities.mode')}
        value={filters.mode || ''}
        onChange={(event) => onChange('mode', event.target.value)}
        placeholder={t('opportunities.mode')}
        options={modeKeys.map((key) => ({ value: key, label: t(`opportunities.modes.${key}`) }))}
      />
      <DatePicker
        label={t('opportunities.lastDate')}
        value={filters.lastDate || ''}
        onChange={(event) => onChange('lastDate', event.target.value)}
      />
      <Select
        label={t('opportunities.status')}
        value={filters.status || ''}
        onChange={(event) => onChange('status', event.target.value)}
        placeholder={t('opportunities.status')}
        options={statusKeys.map((key) => ({
          value: key,
          label: t(`opportunities.statuses.${key}`),
        }))}
      />
      <Button variant="ghost" className="w-full justify-center" onClick={onClear}>
        {t('opportunities.clearFilters')}
      </Button>
      {onDone && (
        <Button className="w-full justify-center lg:hidden" onClick={onDone}>
          {t('opportunities.done')}
        </Button>
      )}
    </div>
  )
}
