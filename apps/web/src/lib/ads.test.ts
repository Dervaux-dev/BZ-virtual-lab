import { describe, expect, it } from 'vitest'
import { adsenseConfigured, isValidAdsenseConfig, loadAdsenseScript } from './ads'

describe('ad config', () => {
  it('requires a real publisher id and a numeric slot', () => {
    expect(isValidAdsenseConfig('', '')).toBe(false)
    expect(isValidAdsenseConfig('ca-pub-1234567890123456', '')).toBe(false)
    expect(isValidAdsenseConfig('ca-pub-1234567890123456', '12')).toBe(false)
    expect(isValidAdsenseConfig('not-a-publisher', '1234567890')).toBe(false)
    expect(isValidAdsenseConfig('ca-pub-1234567890123456', '1234567890')).toBe(true)
  })

  it('stays unconfigured until build-time env provides ids', () => {
    // No .env files ship with the repo, so the demo build shows the
    // placeholder slot instead of requesting ads from a fake publisher.
    expect(adsenseConfigured()).toBe(false)
  })
})

describe('script loader', () => {
  it('resolves without a DOM (node test environment)', async () => {
    await expect(loadAdsenseScript()).resolves.toBeUndefined()
  })
})
