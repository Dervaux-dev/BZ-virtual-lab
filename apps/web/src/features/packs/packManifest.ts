import type { Subject } from '../../lib/types'
import type { QualityMode } from '../device-detection/detectDevice'

export const PACK_MAX_BYTES = 40 * 1024 * 1024 // 40 MB performance budget per subject pack

export interface PackAsset {
  url: string
  bytes: number
  /** Excluded from Lite 3D downloads to keep packs tiny on 2 GB RAM devices. */
  fullOnly?: boolean
}

export interface SubjectPackManifest {
  subject: Subject
  version: string
  title: string
  description: string
  assets: PackAsset[]
}

const DECODER_ASSET: PackAsset = {
  url: '/decoders/meshopt_decoder.js',
  bytes: 25486,
}

const FULL_HANDS_ASSET: PackAsset = {
  url: '/models/rigged-human-hand.glb',
  bytes: 9039528,
  fullOnly: true,
}

/**
 * Exact byte sizes audited from apps/web/public/models/ and /decoders/.
 * Keeps each subject pack self-contained and well under the 40 MB budget.
 */
export const SUBJECT_PACKS: Record<Subject, SubjectPackManifest> = {
  chemistry: {
    subject: 'chemistry',
    version: '1.0.0',
    title: 'Chemistry Pack',
    description: 'Beaker, conical & round-bottom flasks, graduated cylinder, test tube rack, and decoder.',
    assets: [
      DECODER_ASSET,
      { url: '/models/beaker-250-ml.glb', bytes: 108584 },
      { url: '/models/conical-flask-250-ml.glb', bytes: 13360 },
      { url: '/models/round-bottom-flask.glb', bytes: 194372 },
      { url: '/models/graduated-cylinder.glb', bytes: 121980 },
      { url: '/models/test-tube-rack.glb', bytes: 214868 },
      FULL_HANDS_ASSET,
    ],
  },
  biology: {
    subject: 'biology',
    version: '1.0.0',
    title: 'Biology Pack',
    description: 'Laboratory & compound microscopes, glass petri dish, micropipette, and decoder.',
    assets: [
      DECODER_ASSET,
      { url: '/models/laboratory-microscope.glb', bytes: 1662612 },
      { url: '/models/compound-microscope.glb', bytes: 375168 },
      { url: '/models/glass-petri-dish.glb', bytes: 1372544 },
      { url: '/models/laboratory-pipette.glb', bytes: 1326612 },
      FULL_HANDS_ASSET,
    ],
  },
  physics: {
    subject: 'physics',
    version: '1.0.0',
    title: 'Physics Pack',
    description: 'Procedural circuit & optics scenes (tiny Lite pack) plus optional Full 3D hand rig.',
    assets: [
      DECODER_ASSET,
      FULL_HANDS_ASSET,
    ],
  },
}

export const PACK_SUBJECT_ORDER: Subject[] = ['chemistry', 'biology', 'physics']

export function selectPackAssets(subject: Subject, mode: QualityMode): PackAsset[] {
  const manifest = SUBJECT_PACKS[subject]
  if (mode === '2d') {
    // 2D Interactive needs zero 3D models.
    return []
  }
  return manifest.assets.filter((asset) => (mode === 'lite3d' ? !asset.fullOnly : true))
}

export function packTotalBytes(assets: PackAsset[]): number {
  return assets.reduce((sum, asset) => sum + asset.bytes, 0)
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  if (bytes < 1024) return `${Math.round(bytes)} B`
  const kb = bytes / 1024
  if (kb < 1024) return `${kb.toFixed(kb < 100 ? 1 : 0)} KB`
  const mb = kb / 1024
  return `${mb.toFixed(mb < 10 ? 1 : 1)} MB`
}
