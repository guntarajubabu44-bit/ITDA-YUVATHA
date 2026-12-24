export function handleItdaApplicationChanged({
  user,
  payload,
  queryClient,
  setToastNotification,
  t,
}) {
  if (user?.role !== 'itda_admin' || !payload?.applicationId) return false

  queryClient.invalidateQueries({ queryKey: ['admin', 'applications'] })
  queryClient.invalidateQueries({ queryKey: ['admin', 'recent-applications'] })
  queryClient.invalidateQueries({ queryKey: ['admin', 'overview'] })

  const status = payload.status
    ? t(`youth.statuses.${payload.status}`, { defaultValue: payload.status })
    : ''
  setToastNotification({
    id: `itda-application-${payload.applicationId}-${payload.updatedAt || Date.now()}`,
    title: t('admin.queue.liveUpdateTitle'),
    body: t('admin.queue.liveUpdateBody', {
      applicationNo: payload.applicationNo || payload.applicationId,
      status,
    }),
    type: 'application_status',
    target: { applicationId: payload.applicationId, status: payload.status },
    createdAt: payload.updatedAt || new Date().toISOString(),
    isRead: false,
  })
  return true
}
