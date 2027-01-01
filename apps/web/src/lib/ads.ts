// Google AdSense for the free (guest) tier of the web app.
//
// Configure at build time with VITE_ADSENSE_CLIENT (the ca-pub-… publisher
// id) and VITE_ADSENSE_SLOT (the numeric ad unit). Until both are set the
// AdSlot renders a neutral placeholder so the layout — and the pitch demo —
// still shows where ads go.

const CLIENT = (import.meta.env.VITE_ADSENSE_CLIENT as string | undefined)?.trim() ?? ''
const SLOT = (import.meta.env.VITE_ADSENSE_SLOT as string | undefined)?.trim() ?? ''

declare global {
  interface Window {
    adsbygoogle?: unknown[]
  }
}

export function isValidAdsenseConfig(client: string, slot: string): boolean {
  return /^ca-pub-\d{6,}$/.test(client) && /^\d{4,}$/.test(slot)
}

export function adsenseConfigured(): boolean {
  return isValidAdsenseConfig(CLIENT, SLOT)
}

export function adsenseClient(): string {
  return CLIENT
}

export function adsenseSlot(): string {
  return SLOT
}

let scriptPromise: Promise<void> | null = null

/**
 * Injects the AdSense loader exactly once, no matter how many slots mount.
 * A failed load clears both the tag and the memo so going back online can
 * retry instead of leaving a dead promise behind.
 */
export function loadAdsenseScript(): Promise<void> {
  if (typeof document === 'undefined') return Promise.resolve()
  if (scriptPromise) return scriptPromise

  scriptPromise = new Promise<void>((resolve, reject) => {
    const fail = (script: HTMLScriptElement): void => {
      script.remove()
      scriptPromise = null
      reject(new Error('AdSense script failed to load'))
    }

    const existing = document.querySelector<HTMLScriptElement>('script[data-bz-adsense]')
    if (existing) {
      if (existing.dataset.loaded === 'true') {
        resolve()
        return
      }
      existing.addEventListener('load', () => resolve())
      existing.addEventListener('error', () => fail(existing))
      return
    }

    const script = document.createElement('script')
    script.async = true
    script.crossOrigin = 'anonymous'
    script.setAttribute('data-bz-adsense', '')
    script.src = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(CLIENT)}`
    script.onload = () => {
      script.dataset.loaded = 'true'
      resolve()
    }
    script.onerror = () => fail(script)
    document.head.appendChild(script)
  })

  return scriptPromise
}
