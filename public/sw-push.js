/* Push handlers for the installed PWA. Loaded by the generated service worker. */
self.addEventListener('push', (event) => {
  let payload = {}
  try {
    payload = event.data ? event.data.json() : {}
  } catch {
    payload = { body: event.data ? event.data.text() : '' }
  }
  const title = payload.title || 'Cosplay Control Studio'
  const target = payload.url || self.registration.scope
  event.waitUntil(
    self.registration.showNotification(title, {
      body: payload.body || '',
      lang: 'zh-HK',
      icon: new URL('pwa-192.png', self.registration.scope).href,
      badge: new URL('pwa-192.png', self.registration.scope).href,
      data: { url: target },
    }),
  )
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const raw = event.notification.data && event.notification.data.url
  const target = new URL(raw || self.registration.scope, self.location.origin).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (clients) => {
      for (const client of clients) {
        if (!client.url.startsWith(self.registration.scope)) continue
        client.postMessage({ type: 'ccs-open', url: target })
        if ('navigate' in client) {
          try {
            await client.navigate(target)
          } catch {
            // Older browsers focus the open window without navigating.
          }
        }
        return client.focus()
      }
      if (self.clients.openWindow) return self.clients.openWindow(target)
      return undefined
    }),
  )
})
