import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useTranslation } from 'react-i18next'
import { Card } from '../../components/ui'
import { useAuthStore } from '../../app/store'
import { fetchNotificationPreferences, updateNotificationPreferences } from './api'

export default function NotificationPreferencesPanel() {
  const { t } = useTranslation()
  const user = useAuthStore((state) => state.user)
  const queryClient = useQueryClient()
  const queryKey = ['notification-preferences', user?.id]
  const preferencesQuery = useQuery({
    queryKey,
    queryFn: fetchNotificationPreferences,
    enabled: Boolean(user),
  })
  const preferenceMutation = useMutation({
    mutationFn: updateNotificationPreferences,
    onSuccess: (data) => queryClient.setQueryData(queryKey, data),
  })

  return (
    <Card className="space-y-4">
      <div>
        <h2 className="text-lg font-bold text-ink">{t('notifications.channelsTitle')}</h2>
        <p className="mt-1 text-sm text-muted">{t('notifications.channelsDescription')}</p>
      </div>
      {preferencesQuery.isError && (
        <p role="alert" className="text-sm text-red-700">
          {preferencesQuery.error?.userMessage || t('errors.network')}
        </p>
      )}
      {preferenceMutation.isError && (
        <p role="alert" className="text-sm text-red-700">
          {preferenceMutation.error?.userMessage || t('errors.network')}
        </p>
      )}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {['email', 'sms', 'whatsapp', 'voice'].map((channel) => {
          const preferences = preferencesQuery.data?.preferences || {}
          const configured = preferencesQuery.data?.configuredChannels?.includes(channel)
          const hasAddress = channel === 'email' ? Boolean(user?.email) : Boolean(user?.mobile)
          return (
            <label
              key={channel}
              className="flex min-h-12 items-center justify-between gap-3 rounded-xl border border-slate-200 px-4 py-3"
            >
              <span>
                <span className="block font-semibold text-ink">
                  {t(`notifications.channels.${channel}`)}
                </span>
                {preferences[channel] && !configured && (
                  <span className="text-xs text-muted">
                    {t('notifications.channelNotConfigured')}
                  </span>
                )}
                {!hasAddress && (
                  <span className="text-xs text-muted">
                    {t('notifications.channelAddressRequired')}
                  </span>
                )}
              </span>
              <input
                type="checkbox"
                className="h-5 w-5 accent-forest-700"
                checked={preferences[channel] === true}
                disabled={preferencesQuery.isLoading || preferenceMutation.isPending || !hasAddress}
                onChange={(event) => preferenceMutation.mutate({ [channel]: event.target.checked })}
                aria-label={t(`notifications.channels.${channel}`)}
              />
            </label>
          )
        })}
      </div>
    </Card>
  )
}
