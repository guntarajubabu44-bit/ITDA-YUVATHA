import { useState } from 'react'
import { useTranslation } from 'react-i18next'
import {
  Badge, Button, Card, Checkbox, ConfirmDialog, DatePicker, Drawer, EmptyState, ErrorState,
  Input, Modal, MultiSelect, Pagination, PasswordInput, RadioGroup, Select, Skeleton, Tabs,
  Textarea, Toast, BottomSheet, EligibilityChip, DeadlineRing, ProgressStepper, TrustBadge,
  ChannelBadge, StatTile, SectionHeader, ListenButton, LargeTextToggle, OfflineBanner,
} from '../components/ui'
import LowBandwidthToggle from '../components/layout/LowBandwidthToggle'

export default function StyleguidePage() {
  const { t } = useTranslation()
  const [dialog, setDialog] = useState(null)
  const [toastVisible, setToastVisible] = useState(false)
  const [tab, setTab] = useState('overview')
  const [page, setPage] = useState(2)
  const [interests, setInterests] = useState(['skills'])
  const [learningMode, setLearningMode] = useState('online')
  const [sheetOpen, setSheetOpen] = useState(false)
  const [darkMode, setDarkMode] = useState(() => document.documentElement.classList.contains('dark'))
  const options = [
    { value: 'skills', label: t('home.previewCategory') },
    { value: 'jobs', label: t('nav.opportunities') },
  ]

  return (
<<<<<<< Updated upstream
    <div className="container-page py-6 sm:py-8">
      <header className="mb-6 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('styleguide.eyebrow')}</p>
        <h1 className="mt-2 text-2xl font-extrabold leading-tight tracking-tight text-ink sm:text-4xl">{t('styleguide.title')}</h1>
        <p className="mt-2 text-sm leading-6 text-muted">{t('styleguide.description')}</p>
=======
    <div className="min-h-full bg-surface text-ink py-10 sm:py-14">
      <div className="container-page">
      <header className="mb-9 max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">{t('styleguide.eyebrow')}</p>
        <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-normal text-ink sm:text-5xl">{t('styleguide.title')}</h1>
        <p className="mt-4 text-base leading-7 text-muted">{t('styleguide.description')}</p>
        <div className="mt-5 flex flex-wrap gap-3">
          <Button variant="outline" aria-pressed={darkMode} onClick={() => { const next = !darkMode; document.documentElement.classList.toggle('dark', next); setDarkMode(next) }}>{darkMode ? 'Light theme' : 'Dark theme'}</Button>
          <LowBandwidthToggle />
          <LargeTextToggle />
        </div>
        <svg className="low-bandwidth-decoration mt-8 h-5 w-full text-saffron-500" viewBox="0 0 720 20" fill="none" aria-hidden="true"><path d="M0 10h292l10-8 10 16 10-16 10 16 10-8h378" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" /></svg>
        <p className="mt-2 text-xs text-muted">Abstract geometric divider. Community-reviewed motif placeholder.</p>
>>>>>>> Stashed changes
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
            <PasswordInput label={t('styleguide.password')} placeholder={t('styleguide.passwordPlaceholder')} />
            <Select label={t('styleguide.choose')} placeholder={t('styleguide.select')} options={options} />
            <DatePicker label={t('styleguide.date')} />
            <div className="sm:col-span-2"><Textarea label={t('styleguide.textarea')} placeholder={t('styleguide.notes')} /></div>
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">{t('styleguide.options')}</h2>
          <div className="mt-4 space-y-3">
            <MultiSelect label={t('styleguide.multiSelect')} options={options} value={interests} onChange={setInterests} />
            <Checkbox label={t('styleguide.checkLabel')} />
            <RadioGroup label={t('styleguide.radioLegend')} name="learning-mode" options={[
              { value: 'online', label: t('styleguide.online') },
              { value: 'offline', label: t('styleguide.offline') },
            ]} value={learningMode} onChange={setLearningMode} />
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
            <ErrorState title={t('styleguide.errorTitle')} onRetry={() => setToastVisible(true)}>{t('styleguide.errorBody')}</ErrorState>
            <Button variant="outline" onClick={() => setToastVisible(true)}>{t('styleguide.showToast')}</Button>
            {toastVisible && <Toast title={t('styleguide.toastTitle')} onDismiss={() => setToastVisible(false)}>{t('styleguide.toastBody')}</Toast>}
          </div>
        </Card>

        <Card>
          <h2 className="text-base font-bold text-ink">{t('styleguide.navigation')}</h2>
          <div className="mt-4 space-y-4">
            <Tabs tabs={[
              { value: 'overview', label: t('styleguide.tabOverview') },
              { value: 'eligibility', label: t('styleguide.tabEligibility') },
              { value: 'details', label: t('styleguide.tabDetails') },
            ]} value={tab} onChange={setTab}>
              <p className="text-sm leading-6 text-muted">{t('styleguide.tabContent')}</p>
            </Tabs>
            <Pagination currentPage={page} totalPages={5} onPageChange={setPage} />
            <div className="flex flex-wrap gap-3">
              <Button variant="outline" onClick={() => setDialog('modal')}>{t('styleguide.openModal')}</Button>
              <Button variant="outline" onClick={() => setDialog('drawer')}>{t('styleguide.openDrawer')}</Button>
              <Button variant="danger" onClick={() => setDialog('confirm')}>{t('styleguide.confirmAction')}</Button>
            </div>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="text-lg font-bold text-ink">Design system v2 additions</h2>
          <div className="mt-5 grid gap-6">
            <SectionHeader title="Opportunity status" description="Clear eligibility, deadline, trust, and delivery details." action={<Button variant="outline">Explore roles</Button>} />
            <div className="flex flex-wrap items-center gap-3">
              <EligibilityChip variant="eligible" reasons={['Age and qualification match']} />
              <EligibilityChip variant="partial" reasons={['Check location requirement']} />
              <EligibilityChip variant="not-eligible" reasons={['Qualification does not match']} />
              <DeadlineRing daysLeft={5} totalDays={30} />
              <TrustBadge itda="Paderu ITDA" />
              <ChannelBadge channel="SMS" />
              <ListenButton text="యువత అవకాశాలు" label="Listen / వినండి" />
            </div>
            <ProgressStepper steps={['Account', 'Profile', 'Application']} currentStep={1} />
            <div className="grid gap-4 sm:grid-cols-3"><StatTile label="Open opportunities" value="36" /><StatTile label="Applications sent" value="12" /><StatTile label="Saved this month" value="4" /></div>
            <OfflineBanner forceOffline message="Offline preview / ఆఫ్‌లైన్ ప్రివ్యూ" />
            <Button variant="outline" onClick={() => setSheetOpen(true)}>Open bottom sheet</Button>
            <BottomSheet open={sheetOpen} onClose={() => setSheetOpen(false)} title="Quick details"><p className="text-muted">Touch friendly content preview.</p></BottomSheet>
          </div>
        </Card>

        <Card className="lg:col-span-2">
          <h2 className="text-lg font-bold text-ink">Accessibility notes</h2>
          <ul className="mt-4 list-disc space-y-2 pl-6 text-sm leading-relaxed text-muted">
            <li>Keyboard focus is visible; dialogs support Escape, focus trapping, and focus return.</li>
            <li>Controls have at least 48px targets; state chips include text as well as color.</li>
            <li>Reduced motion and low-bandwidth settings disable transitions and decorative elements.</li>
            <li>Telugu and English examples are covered by the language switch and visual snapshots.</li>
          </ul>
        </Card>
      </div>

      <Modal open={dialog === 'modal'} onClose={() => setDialog(null)} title={t('styleguide.modalTitle')}>
        <p>{t('styleguide.modalBody')}</p>
      </Modal>
      <Drawer open={dialog === 'drawer'} onClose={() => setDialog(null)} title={t('styleguide.drawerTitle')}>
        <p>{t('styleguide.modalBody')}</p>
      </Drawer>
      <ConfirmDialog open={dialog === 'confirm'} onClose={() => setDialog(null)} onConfirm={() => setDialog(null)} title={t('styleguide.confirmTitle')}>
        <p>{t('styleguide.confirmBody')}</p>
      </ConfirmDialog>
      </div>
    </div>
  )
}
