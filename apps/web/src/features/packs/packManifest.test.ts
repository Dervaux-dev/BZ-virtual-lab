import { describe, expect, it } from 'vitest'
import {
  formatBytes,
  PACK_MAX_BYTES,
  PACK_SUBJECT_ORDER,
  packTotalBytes,
  selectPackAssets,
  SUBJECT_PACKS,
} from './packManifest'

describe('Subject pack manifests', () => {
  it('defines chemistry, biology, and physics packs well under the 40 MB budget', () => {
    expect(PACK_SUBJECT_ORDER).toEqual(['chemistry', 'biology', 'physics'])
    for (const subject of PACK_SUBJECT_ORDER) {
      const manifest = SUBJECT_PACKS[subject]
      expect(manifest.assets.length).toBeGreaterThan(0)
      const urls = manifest.assets.map((a) => a.url)
      expect(new Set(urls).size).toBe(urls.length)
      for (const asset of manifest.assets) {
        expect(asset.bytes).toBeGreaterThan(0)
        expect(asset.url.startsWith('/')).toBe(true)
      }
      expect(packTotalBytes(selectPackAssets(subject, 'full3d'))).toBeLessThanOrEqual(PACK_MAX_BYTES)
      expect(packTotalBytes(selectPackAssets(subject, 'lite3d'))).toBeLessThanOrEqual(PACK_MAX_BYTES)
    }
  })

  it('excludes the heavy rigged hand GLB from Lite 3D packs', () => {
    for (const subject of PACK_SUBJECT_ORDER) {
      const lite = selectPackAssets(subject, 'lite3d')
      const full = selectPackAssets(subject, 'full3d')
      expect(lite.some((a) => a.url.includes('rigged-human-hand.glb'))).toBe(false)
      expect(full.some((a) => a.url.includes('rigged-human-hand.glb'))).toBe(true)
      expect(packTotalBytes(lite)).toBeLessThan(packTotalBytes(full))
    }
    expect(selectPackAssets('chemistry', '2d')).toEqual([])
  })

  it('formats byte sizes readably', () => {
    expect(formatBytes(0)).toBe('0 B')
    expect(formatBytes(512)).toBe('512 B')
    expect(formatBytes(25486)).toBe('24.9 KB')
    expect(formatBytes(4_760_000)).toBe('4.5 MB')
  })
})
