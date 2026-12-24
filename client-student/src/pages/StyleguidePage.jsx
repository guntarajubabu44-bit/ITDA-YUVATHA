import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Button,
  Card,
  Checkbox,
  ConfirmDialog,
  DatePicker,
  Drawer,
  EmptyState,
  ErrorState,
  Input,
  Modal,
  MultiSelect,
  Pagination,
  PasswordInput,
  RadioGroup,
  Select,
  Skeleton,
  Tabs,
  Textarea,
  Toast,
} from '../components/ui'

export default function StyleguidePage() {
  const { t } = useTranslation()
  const [dialog, setDialog] = useState(null)
  const [toastVisible, setToastVisible] = useState(false)
  const [tab, setTab] = useState('overview')
  const [page, setPage] = useState(2)
  const [interests, setInterests] = useState(['skills'])
  const [learningMode, setLearningMode] = useState('online')
  const options = [
    { value: 'skills', label: t('home.previewCategory') },
    { value: 'jobs', label: t('nav.opportunities') },
  ]

  return (
    <div className="container-page py-6 sm:py-8">
      <header className="mb-6 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('styleguide.eyebrow')}
        </p>
        <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">
          {t('styleguide.title')}
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted">{t('styleguide.description')}</p>
      </header>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        <Card>
          <h2 className="text-base font-bold text-ink">{t('styleguide.buttons')}</h2>
          <div className="mt-4 flex flex-wrap gap-2">
            <Button>{t('styleguide.primary')}</Button>
            <Button variant="secondary">{t('styleguide.secondary')}</Button>
            <Button variant="outline">{t('styleguide.outline')}</Button>
            <Button variant="ghost">{t('styleguide.secondary')}</Button>
            <Button loading>{t('styleguide.loading')}</Button>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">{t('styleguide.inputs')}</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            <Input label={t('styleguide.name')} placeholder={t('styleguide.namePlaceholder')} />
            <PasswordInput
              label={t('styleguide.password')}
              placeholder={t('styleguide.passwordPlaceholder')}
            />
            <Select
              label={t('styleguide.choose')}
              placeholder={t('styleguide.select')}
              options={options}
            />
            <DatePicker label={t('styleguide.date')} />
            <div className="sm:col-span-2">
              <Textarea label={t('styleguide.textarea')} placeholder={t('styleguide.notes')} />
            </div>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">{t('styleguide.options')}</h2>
          <div className="mt-4 space-y-3">
            <MultiSelect
              label={t('styleguide.multiSelect')}
              options={options}
              value={interests}
              onChange={setInterests}
            />
            <Checkbox label={t('styleguide.checkLabel')} />
            <RadioGroup
              label={t('styleguide.radioLegend')}
              name="learning-mode"
              options={[
                { value: 'online', label: t('styleguide.online') },
                { value: 'offline', label: t('styleguide.offline') },
              ]}
              value={learningMode}
              onChange={setLearningMode}
            />
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">{t('styleguide.components')}</h2>
          <div className="mt-4 flex flex-wrap items-center gap-2">
            <Badge variant="success">{t('styleguide.badgeNew')}</Badge>
            <Badge variant="warning">{t('styleguide.badgeOpen')}</Badge>
            <Badge variant="danger">{t('styleguide.badgeClosed')}</Badge>
            <Badge variant="outline">{t('styleguide.outline')}</Badge>
          </div>
          <Card className="mt-4 border-forest-100 bg-forest-50/40 p-3 shadow-none">
            <h3 className="text-sm font-bold text-ink">{t('styleguide.cardTitle')}</h3>
            <p className="mt-1 text-sm leading-5 text-muted">{t('styleguide.cardBody')}</p>
          </Card>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">{t('styleguide.feedback')}</h2>
          <div className="mt-4 grid gap-3">
            <div className="grid grid-cols-3 gap-2">
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
              <Skeleton className="h-14" />
            </div>
            <EmptyState title={t('styleguide.emptyTitle')}>{t('styleguide.emptyBody')}</EmptyState>
            <ErrorState title={t('styleguide.errorTitle')} onRetry={() => setToastVisible(true)}>
              {t('styleguide.errorBody')}
            </ErrorState>
            <Button variant="outline" onClick={() => setToastVisible(true)}>
              {t('styleguide.showToast')}
            </Button>
            {toastVisible && (
              <Toast title={t('styleguide.toastTitle')} onDismiss={() => setToastVisible(false)}>
                {t('styleguide.toastBody')}
              </Toast>
            )}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">{t('styleguide.navigation')}</h2>
          <div className="mt-4 space-y-4">
            <Tabs
              tabs={[
                { value: 'overview', label: t('styleguide.tabOverview') },
                { value: 'eligibility', label: t('styleguide.tabEligibility') },
                { value: 'details', label: t('styleguide.tabDetails') },
              ]}
              value={tab}
              onChange={setTab}
            >
              <p className="text-sm leading-6 text-muted">{t('styleguide.tabContent')}</p>
            </Tabs>
            <Pagination currentPage={page} totalPages={5} onPageChange={setPage} />
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setDialog('modal')}>
                {t('styleguide.openModal')}
              </Button>
              <Button variant="outline" onClick={() => setDialog('drawer')}>
                {t('styleguide.openDrawer')}
              </Button>
              <Button variant="danger" onClick={() => setDialog('confirm')}>
                {t('styleguide.confirmAction')}
              </Button>
            </div>
          </div>
        </Card>
      </div>

      <Modal
        open={dialog === 'modal'}
        onClose={() => setDialog(null)}
        title={t('styleguide.modalTitle')}
      >
        <p>{t('styleguide.modalBody')}</p>
      </Modal>
      <Drawer
        open={dialog === 'drawer'}
        onClose={() => setDialog(null)}
        title={t('styleguide.drawerTitle')}
      >
        <p>{t('styleguide.modalBody')}</p>
      </Drawer>
      <ConfirmDialog
        open={dialog === 'confirm'}
        onClose={() => setDialog(null)}
        onConfirm={() => setDialog(null)}
        title={t('styleguide.confirmTitle')}
      >
        <p>{t('styleguide.confirmBody')}</p>
      </ConfirmDialog>
    </div>
  )
}
