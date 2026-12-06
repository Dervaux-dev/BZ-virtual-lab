import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

/**
 * Small non-blocking status pill shown when the browser reports no connection.
 * The app shell and simulations keep working from the service-worker cache.
 */
export function OfflineNotice() {
  const { t } = useTranslation()
  const [offline, setOffline] = useState(
    () => typeof navigator !== 'undefined' && navigator.onLine === false,
  )

  useEffect(() => {
    const goOnline = (): void => setOffline(false)
    const goOffline = (): void => setOffline(true)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  if (!offline) return null

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed bottom-3 left-1/2 z-50 -translate-x-1/2 rounded-full border border-amber-300 bg-amber-50/95 px-3 py-1.5 text-xs font-semibold text-amber-800 shadow-lg backdrop-blur"
    >
      {t('offline.notice')}
    </div>
  )
}
