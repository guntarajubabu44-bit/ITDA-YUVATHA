import { useEffect, useMemo, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BellRing, CheckCircle2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import { Button, Card, Checkbox, ErrorState, Toast } from '../../components/ui'
import { useAuthStore } from '../../app/store'
import {
  fetchNotificationPreferences,
  registerPushToken,
  unregisterPushToken,
  updateNotificationPreferences,
} from './api'
import { getCurrentPushToken, hasPushConfiguration, requestPushToken } from './push'

const CHANNELS = ['dashboard', 'sms', 'whatsapp', 'email', 'push']
const INTERESTS = [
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
const DEFAULT_PREFERENCES = {
  channels: { dashboard: true, sms: false, whatsapp: false, email: true, push: false },
  categories: INTERESTS,
}

export default function NotificationPreferencesPage() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const [preferences, setPreferences] = useState(DEFAULT_PREFERENCES)
  const [message, setMessage] = useState('')
  const [errorMessage, setErrorMessage] = useState('')
  const [pushState, setPushState] = useState('idle')
  const preferencesQuery = useQuery({
    queryKey: ['notification-preferences'],
    queryFn: fetchNotificationPreferences,
    enabled: Boolean(user),
  })

  useEffect(() => {
    if (preferencesQuery.data) {
      setPreferences({
        channels: { ...DEFAULT_PREFERENCES.channels, ...preferencesQuery.data.channels },
        categories: preferencesQuery.data.categories || DEFAULT_PREFERENCES.categories,
      })
    }
  }, [preferencesQuery.data])

  const saveMutation = useMutation({
    mutationFn: updateNotificationPreferences,
    onSuccess: (saved) => {
      setPreferences({
        channels: { ...DEFAULT_PREFERENCES.channels, ...saved.channels },
        categories: saved.categories || DEFAULT_PREFERENCES.categories,
      })
      setMessage(t('notifications.preferencesSaved'))
      setErrorMessage('')
      queryClient.invalidateQueries({ queryKey: ['notification-preferences'] })
    },
    onError: (error) => setErrorMessage(error.userMessage || t('errors.genericBody')),
  })
  const pushEnabled = Boolean(preferences.channels.push)
  const pushAvailable = useMemo(() => hasPushConfiguration(), [])

  const toggleChannel = (channel, enabled) => {
    setPreferences((current) => ({
      ...current,
      channels: { ...current.channels, [channel]: enabled },
    }))
  }
  const toggleInterest = (interest, enabled) => {
    setPreferences((current) => ({
      ...current,
      categories: enabled
        ? [...new Set([...current.categories, interest])]
        : current.categories.filter((item) => item !== interest),
    }))
  }

  const enablePush = async () => {
    setPushState('requesting')
    setErrorMessage('')
    try {
      const token = await requestPushToken()
      await registerPushToken(token)
      toggleChannel('push', true)
      await updateNotificationPreferences({
        ...preferences,
        channels: { ...preferences.channels, push: true },
      })
      setPushState('enabled')
      setMessage(t('notifications.pushEnabled'))
      await queryClient.invalidateQueries({ queryKey: ['notification-preferences'] })
      window.dispatchEvent(new Event('yuvatha:push-enabled'))
    } catch (error) {
      setPushState('error')
      setErrorMessage(error.userMessage || t('notifications.pushErrors.setupFailed'))
    }
  }

  const disablePush = async () => {
    setPushState('requesting')
    setErrorMessage('')
    try {
      const token = await getCurrentPushToken()
      if (token) await unregisterPushToken(token)
      const saved = await updateNotificationPreferences({
        ...preferences,
        channels: { ...preferences.channels, push: false },
      })
      setPreferences({
        channels: { ...DEFAULT_PREFERENCES.channels, ...saved.channels },
        categories: saved.categories || preferences.categories,
      })
      setPushState('idle')
      setMessage(t('notifications.pushDisabled'))
      await queryClient.invalidateQueries({ queryKey: ['notification-preferences'] })
      window.dispatchEvent(new Event('yuvatha:push-disabled'))
    } catch (error) {
      setPushState('error')
      setErrorMessage(error.userMessage || t('errors.genericBody'))
    }
  }

  if (preferencesQuery.isLoading) {
    return (
      <div
        className="container-page space-y-4 py-10"
        role="status"
        aria-label={t('styleguide.skeleton')}
      >
        <div className="h-10 w-1/2 animate-pulse rounded bg-slate-200" />
        <div className="h-72 animate-pulse rounded-3xl bg-slate-200" />
      </div>
    )
  }
  if (preferencesQuery.isError) {
    return (
      <div className="container-page py-10">
        <ErrorState title={t('errors.genericTitle')} onRetry={() => preferencesQuery.refetch()}>
          {preferencesQuery.error?.userMessage || t('errors.network')}
        </ErrorState>
      </div>
    )
  }

  return (
    <div className="container-page space-y-6 py-8 pb-28 sm:py-12">
      <header>
        <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest-600">
          {t('app.name')}
        </p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight text-ink">
          {t('notifications.preferencesTitle')}
        </h1>
        <p className="mt-2 max-w-3xl leading-7 text-muted">
          {t('notifications.preferencesDescription')}
        </p>
      </header>

      {preferencesQuery.data?.isDemo && (
        <p className="rounded-2xl border border-saffron-200 bg-saffron-50 p-4 text-sm leading-6 text-saffron-800">
          {t('data.sampleNotice')}
        </p>
      )}
      {message && (
        <Toast title={t('notifications.preferencesSavedTitle')} onDismiss={() => setMessage('')}>
          {message}
        </Toast>
      )}
      {errorMessage && (
        <p
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800"
        >
          {errorMessage}
        </p>
      )}

      <Card>
        <fieldset className="space-y-3">
          <legend className="text-lg font-bold text-ink">{t('notifications.channelsTitle')}</legend>
          <p className="text-sm leading-6 text-muted">{t('notifications.channelsDescription')}</p>
          {CHANNELS.map((channel) => (
            <Checkbox
              key={channel}
              label={t(`notifications.channels.${channel}`)}
              checked={Boolean(preferences.channels[channel])}
              disabled={channel === 'push'}
              onChange={(event) => toggleChannel(channel, event.target.checked)}
            />
          ))}
        </fieldset>
      </Card>

      <Card>
        <fieldset className="space-y-3">
          <legend className="text-lg font-bold text-ink">
            {t('notifications.categoriesTitle')}
          </legend>
          <p className="text-sm leading-6 text-muted">{t('notifications.categoriesDescription')}</p>
          <div className="grid gap-x-6 sm:grid-cols-2">
            {INTERESTS.map((interest) => (
              <Checkbox
                key={interest}
                label={t(`categories.${interest}`)}
                checked={preferences.categories.includes(interest)}
                onChange={(event) => toggleInterest(interest, event.target.checked)}
              />
            ))}
          </div>
        </fieldset>
      </Card>

      <Card className="space-y-3">
        <div className="flex items-start gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-forest-50 text-forest-700">
            <BellRing className="h-5 w-5" aria-hidden="true" />
          </span>
          <div>
            <h2 className="text-lg font-bold text-ink">{t('notifications.pushTitle')}</h2>
            <p className="mt-1 text-sm leading-6 text-muted">{t('notifications.pushBenefit')}</p>
          </div>
        </div>
        {!pushAvailable && (
          <p className="text-sm text-muted">{t('notifications.pushNotConfigured')}</p>
        )}
        {pushAvailable && pushEnabled && (
          <p className="flex items-center gap-2 text-sm font-semibold text-forest-700">
            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            {t('notifications.pushCurrentlyEnabled')}
          </p>
        )}
        {pushAvailable && (
          <Button
            variant={pushEnabled ? 'outline' : 'primary'}
            onClick={pushEnabled ? disablePush : enablePush}
            loading={pushState === 'requesting'}
          >
            {pushEnabled ? t('notifications.disablePush') : t('notifications.enablePush')}
          </Button>
        )}
      </Card>

      <div className="flex justify-end">
        <Button onClick={() => saveMutation.mutate(preferences)} loading={saveMutation.isPending}>
          {t('notifications.savePreferences')}
        </Button>
      </div>
    </div>
  )
}
