import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import { adsenseClient, adsenseConfigured, adsenseSlot, loadAdsenseScript } from '../lib/ads'
import { useSession } from '../store/session'

/**
 * AdSense slot for the free tier: guests see it, paying and school accounts
 * never do. Offline it hides itself — ads need the network and the lab must
 * keep working without it.
 */
export function AdSlot({ className = '' }: { className?: string }) {
  const { t } = useTranslation()
  const isGuest = useSession((state) => state.isGuest)
  const [online, setOnline] = useState(() => typeof navigator === 'undefined' || navigator.onLine !== false)
  const pushedRef = useRef(false)

  useEffect(() => {
    const handleOnline = () => setOnline(true)
    const handleOffline = () => setOnline(false)
    window.addEventListener('online', handleOnline)
    window.addEventListener('offline', handleOffline)
    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offline', handleOffline)
    }
  }, [])

  const configured = adsenseConfigured()
  const active = isGuest && online

  useEffect(() => {
    if (!active || !configured) return
    let cancelled = false
    void loadAdsenseScript()
      .then(() => {
        if (cancelled || pushedRef.current) return
        pushedRef.current = true
        const queue = (window.adsbygoogle ??= [])
        queue.push({})
      })
      .catch(() => {
        // Blocked or unreachable: leave the slot empty rather than break the page.
      })
    return () => {
      cancelled = true
    }
  }, [active, configured])

  if (!active) return null

  if (!configured) {
    return (
      <div
        className={`grid min-h-[90px] place-items-center rounded-lg border border-dashed border-slate-300 bg-white/60 ${className}`}
      >
        <span className="text-[10px] font-bold uppercase tracking-[0.2em] text-slate-400">{t('ads.label')}</span>
      </div>
    )
  }

  return (
    <div className={`overflow-hidden rounded-lg ${className}`}>
      <ins
        className="adsbygoogle block"
        data-ad-client={adsenseClient()}
        data-ad-slot={adsenseSlot()}
        data-ad-format="auto"
        data-full-width-responsive="true"
      />
    </div>
  )
}
