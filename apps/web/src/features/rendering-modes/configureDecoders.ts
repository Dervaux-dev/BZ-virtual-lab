import { MeshoptCompression } from '@babylonjs/core/Meshes/Compression/meshoptCompression'

let configured = false

/**
 * Points Babylon.js glTF meshopt decoder to our self-hosted copy in /decoders/
 * so compressed .glb models load 100% offline with zero external CDN requests.
 */
export function configureBabylonDecoders(): void {
  if (configured || typeof window === 'undefined') return
  configured = true
  const base = import.meta.env.BASE_URL || '/'
  const normalizedBase = base.endsWith('/') ? base : `${base}/`
  MeshoptCompression.Configuration = {
    decoder: {
      url: `${normalizedBase}decoders/meshopt_decoder.js`,
    },
  }
}
