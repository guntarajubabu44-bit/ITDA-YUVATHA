importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js')
importScripts('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js')

const config = Object.fromEntries(new URL(self.location.href).searchParams.entries())
firebase.initializeApp(config)
const messaging = firebase.messaging()

messaging.onBackgroundMessage((payload) => {
  const title = payload.notification?.title || payload.data?.title || 'YUVATHA AP'
  const options = {
    body: payload.notification?.body || payload.data?.body || '',
    icon: '/favicon.svg',
    data: { url: payload.data?.url || (payload.data?.opportunityId ? `/opportunities/${payload.data.opportunityId}` : '/notifications') },
  }
  self.registration.showNotification(title, options)
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const targetUrl = new URL(event.notification.data?.url || '/notifications', self.location.origin).href
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clients) => {
    const existing = clients.find((client) => client.url === targetUrl)
    if (existing) return existing.focus()
    return self.clients.openWindow(targetUrl)
  }))
})
