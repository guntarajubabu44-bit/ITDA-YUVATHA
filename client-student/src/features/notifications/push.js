import i18n from '../../i18n'

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET,
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
}

function pushError(key) {
  const error = new Error(key)
  error.userMessage = i18n.t(key)
  return error
}

export function hasPushConfiguration() {
  return Boolean(
    import.meta.env.VITE_FIREBASE_VAPID_KEY && Object.values(firebaseConfig).every(Boolean),
  )
}

async function getMessagingClient() {
  if (!hasPushConfiguration()) throw pushError('notifications.pushErrors.notConfigured')
  const messagingModule = await import('@firebase/messaging')
  if (!(await messagingModule.isSupported()))
    throw pushError('notifications.pushErrors.notSupported')
  const appModule = await import('@firebase/app')
  const app = appModule.getApps().length
    ? appModule.getApp()
    : appModule.initializeApp(firebaseConfig)
  return { messagingModule, messaging: messagingModule.getMessaging(app) }
}

function getServiceWorkerRegistration() {
  const config = new URLSearchParams(firebaseConfig)
  return navigator.serviceWorker.register(`/firebase-messaging-sw.js?${config.toString()}`)
}

export async function requestPushToken() {
  if (!('Notification' in window) || !('serviceWorker' in navigator)) {
    throw pushError('notifications.pushErrors.notSupported')
  }
  if (!hasPushConfiguration()) throw pushError('notifications.pushErrors.notConfigured')

  const permission = await window.Notification.requestPermission()
  if (permission !== 'granted') throw pushError('notifications.pushErrors.permissionDenied')
  const { messagingModule, messaging } = await getMessagingClient()
  const serviceWorkerRegistration = await getServiceWorkerRegistration()
  const token = await messagingModule.getToken(messaging, {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration,
  })
  if (!token) throw pushError('notifications.pushErrors.noToken')
  return token
}

export async function getCurrentPushToken() {
  if (
    !hasPushConfiguration() ||
    !('Notification' in window) ||
    window.Notification.permission !== 'granted'
  )
    return null
  const { messagingModule, messaging } = await getMessagingClient()
  const serviceWorkerRegistration = await getServiceWorkerRegistration()
  return messagingModule.getToken(messaging, {
    vapidKey: import.meta.env.VITE_FIREBASE_VAPID_KEY,
    serviceWorkerRegistration,
  })
}

export async function listenForForegroundPush(handler) {
  if (
    !hasPushConfiguration() ||
    !('Notification' in window) ||
    window.Notification.permission !== 'granted'
  ) {
    return () => {}
  }
  const { messagingModule, messaging } = await getMessagingClient()
  return messagingModule.onMessage(messaging, handler)
}
