import { useEffect, useState } from 'react'
import { NativeModules, StyleSheet, TurboModuleRegistry, View } from 'react-native'
import Constants from 'expo-constants'
import { useSession } from '../store/session'

// The ads library registers its native modules with getEnforcing, so merely
// importing it throws wherever the native side is missing (Expo Go, or a
// build made before the config plugin was added). Metro's dev loader reports
// that throw as a fatal error *before* a caller-level try/catch can swallow
// it, so we must probe the native registry first and never require the JS
// package when the native module is absent.
const isExpoGo = Constants.executionEnvironment === 'storeClient'
const ADS_NATIVE_MODULE = 'RNGoogleMobileAdsModule'

type AdsModule = typeof import('react-native-google-mobile-ads')

let cachedModule: AdsModule | null | undefined

function hasNativeAdsModule(): boolean {
  try {
    // `get` (unlike `getEnforcing`) returns null instead of throwing.
    if (TurboModuleRegistry.get(ADS_NATIVE_MODULE) != null) return true
    return NativeModules[ADS_NATIVE_MODULE] != null
  } catch {
    return false
  }
}

function loadAdsModule(): AdsModule | null {
  if (isExpoGo || !hasNativeAdsModule()) return null
  if (cachedModule !== undefined) return cachedModule
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    cachedModule = require('react-native-google-mobile-ads') as AdsModule
  } catch {
    cachedModule = null
  }
  return cachedModule
}

// Real AdMob banner unit (registered under the Android app id in app.json).
// Override with EXPO_PUBLIC_ADMOB_BANNER_ID when, for example, testing with
// Google's demo unit instead.
const configuredUnitId = (
  process.env.EXPO_PUBLIC_ADMOB_BANNER_ID || 'ca-app-pub-6522672787856425/9771936740'
).trim()

/**
 * AdMob banner for the free tier: guests only. Stays hidden for paying
 * accounts, in Expo Go, and whenever the SDK or the ad fails to load.
 */
export function AdBanner() {
  const isGuest = useSession((state) => state.isGuest)
  // Loaded once at mount: the subjects screen only renders after session
  // hydration, so the guest flag is already stable by then.
  const [ads] = useState<AdsModule | null>(() => (isGuest && !isExpoGo ? loadAdsModule() : null))
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    if (!ads) return
    let cancelled = false
    try {
      void ads
        .default()
        .initialize()
        .then(() => {
          if (!cancelled) setReady(true)
        })
        .catch(() => undefined) // native side missing: keep the banner hidden
    } catch {
      // Same failure, thrown synchronously.
    }
    return () => {
      cancelled = true
    }
  }, [ads])

  if (!isGuest || !ads || !ready || failed) return null

  const { BannerAd, BannerAdSize } = ads
  const unitId = configuredUnitId

  return (
    <View style={styles.wrap}>
      <BannerAd
        unitId={unitId}
        size={BannerAdSize.LARGE_ANCHORED_ADAPTIVE_BANNER}
        onAdFailedToLoad={() => setFailed(true)}
      />
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: {
    marginTop: 20,
    alignItems: 'center',
  },
})
