import type { Subject } from '../../lib/types'
import {
  dbDelete,
  dbGetAll,
  dbPut,
  type InstalledPackRecord,
} from '../../services/localDb'
import type { QualityMode } from '../device-detection/detectDevice'
import {
  packTotalBytes,
  selectPackAssets,
  SUBJECT_PACKS,
} from './packManifest'

const PACK_CACHE_PREFIX = 'bz-pack-'

function toAbsoluteUrl(relativePath: string): string {
  if (typeof window === 'undefined') return relativePath
  return new URL(relativePath, window.location.origin).href
}

async function sendSwMessage(payload: Record<string, unknown>): Promise<boolean> {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return false
  const worker = navigator.serviceWorker.controller
  if (!worker) return false
  return new Promise<boolean>((resolve) => {
    try {
      const channel = new MessageChannel()
      const timer = window.setTimeout(() => resolve(false), 15000)
      channel.port1.onmessage = () => {
        window.clearTimeout(timer)
        resolve(true)
      }
      worker.postMessage(payload, [channel.port2])
    } catch {
      resolve(false)
    }
  })
}

export async function listInstalledPacks(): Promise<InstalledPackRecord[]> {
  return dbGetAll<InstalledPackRecord>('installedPacks')
}

export async function requestPersistentStorage(): Promise<boolean> {
  if (typeof navigator === 'undefined' || !navigator.storage?.persist) return false
  try {
    return await navigator.storage.persist()
  } catch {
    return false
  }
}

export async function installSubjectPack(
  subject: Subject,
  mode: QualityMode,
  onProgress?: (fraction: number, completed: number, total: number) => void,
): Promise<InstalledPackRecord> {
  const manifest = SUBJECT_PACKS[subject]
  // Always download at least Lite 3D models if the student taps "Download" in 2D mode
  // so upgrading later works offline too.
  const effectiveMode: QualityMode = mode === '2d' ? 'lite3d' : mode
  const assets = selectPackAssets(subject, effectiveMode)
  const urls = assets.map((asset) => toAbsoluteUrl(asset.url))
  const cacheName = `${PACK_CACHE_PREFIX}${subject}`

  const total = urls.length
  let completed = 0
  onProgress?.(0, 0, total)

  // Prefer Cache API directly so we get real per-file download progress; also notify SW if present.
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(cacheName)
    for (const url of urls) {
      const response = await fetch(url)
      if (!response.ok) {
        throw new Error(`Failed to download ${url} (HTTP ${response.status})`)
      }
      await cache.put(url, response.clone())
      completed += 1
      onProgress?.(total > 0 ? completed / total : 1, completed, total)
    }
  } else {
    const ok = await sendSwMessage({ type: 'CACHE_PACK', subject, urls })
    if (!ok) {
      throw new Error('Offline caching is not supported in this browser context.')
    }
    completed = total
    onProgress?.(1, completed, total)
  }

  const record: InstalledPackRecord = {
    subject,
    version: manifest.version,
    sizeBytes: packTotalBytes(assets),
    assetUrls: assets.map((asset) => asset.url),
    installedAt: new Date().toISOString(),
  }
  await dbPut<InstalledPackRecord>('installedPacks', record)
  void requestPersistentStorage()
  return record
}

export async function removeSubjectPack(subject: Subject): Promise<void> {
  const cacheName = `${PACK_CACHE_PREFIX}${subject}`
  if (typeof caches !== 'undefined') {
    await caches.delete(cacheName)
  } else {
    await sendSwMessage({ type: 'DELETE_PACK', subject })
  }
  await dbDelete('installedPacks', subject)
}
