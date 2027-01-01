/**
 * Adaptive device capability detection for BZ Virtual Lab.
 * Evaluates WebGL2 support, software renderers, memory/core hints, touch input,
 * save-data preference, and a lightweight offscreen rendering micro-benchmark.
 */

export type QualityMode = 'full3d' | 'lite3d' | '2d'
export type RenderPreference = 'auto' | QualityMode

export interface DeviceCapabilities {
  webgl2: boolean
  webgl1: boolean
  softwareRenderer: boolean
  rendererName: string | null
  maxTextureSize: number
  deviceMemoryGb: number | null
  hardwareConcurrency: number | null
  saveData: boolean
  coarsePointer: boolean
  smallScreen: boolean
  medianFrameMs: number | null
  supportedModes: QualityMode[]
  recommendedMode: QualityMode
  reason: string
  detectedAt: string
}

interface NavigatorWithHints extends Navigator {
  deviceMemory?: number
  connection?: { saveData?: boolean }
}

const SOFTWARE_RENDERER_RE = /swiftshader|llvmpipe|software|mesa offscreen|subzero/i

export function chooseModeFromSignals(signals: {
  webgl2: boolean
  softwareRenderer: boolean
  deviceMemoryGb: number | null
  hardwareConcurrency: number | null
  saveData: boolean
  coarsePointer: boolean
  smallScreen: boolean
  medianFrameMs: number | null
}): { supportedModes: QualityMode[]; recommendedMode: QualityMode; reason: string } {
  if (!signals.webgl2 || signals.softwareRenderer) {
    return {
      supportedModes: ['2d'],
      recommendedMode: '2d',
      reason: !signals.webgl2
        ? 'WebGL 2 is not available on this device; using 2D Interactive mode.'
        : 'Software renderer detected; using 2D Interactive mode for smooth performance.',
    }
  }

  const supportedModes: QualityMode[] = ['full3d', 'lite3d', '2d']

  if (signals.medianFrameMs !== null) {
    if (signals.medianFrameMs > 50) {
      return {
        supportedModes,
        recommendedMode: '2d',
        reason: `Slow frame timing (${signals.medianFrameMs.toFixed(0)} ms); recommending 2D Interactive mode.`,
      }
    }
    if (signals.medianFrameMs > 22) {
      return {
        supportedModes,
        recommendedMode: 'lite3d',
        reason: `Moderate GPU timing (${signals.medianFrameMs.toFixed(0)} ms); recommending Lite 3D mode.`,
      }
    }
  }

  const lowMemory = signals.deviceMemoryGb !== null && signals.deviceMemoryGb <= 3
  const fewCores = signals.hardwareConcurrency !== null && signals.hardwareConcurrency <= 4
  if (signals.saveData || lowMemory || (signals.coarsePointer && signals.smallScreen) || (signals.coarsePointer && fewCores)) {
    return {
      supportedModes,
      recommendedMode: 'lite3d',
      reason: signals.saveData
        ? 'Data-saver mode enabled; recommending Lite 3D mode.'
        : lowMemory
          ? `Limited memory (${signals.deviceMemoryGb} GB); recommending Lite 3D mode.`
          : 'Mobile or entry-level hardware detected; recommending Lite 3D mode.',
    }
  }

  return {
    supportedModes,
    recommendedMode: 'full3d',
    reason: 'WebGL 2 hardware acceleration ready; recommending Full 3D mode.',
  }
}

function runMicroBenchmark(gl: WebGL2RenderingContext): number | null {
  try {
    const vertexSrc = `#version 300 es
      in vec2 aPos;
      uniform float uAngle;
      void main() {
        float c = cos(uAngle);
        float s = sin(uAngle);
        gl_Position = vec4(aPos.x * c - aPos.y * s, aPos.x * s + aPos.y * c, 0.0, 1.0);
      }`
    const fragSrc = `#version 300 es
      precision mediump float;
      uniform float uTint;
      out vec4 fragColor;
      void main() {
        fragColor = vec4(uTint, 0.45, 0.85, 1.0);
      }`

    const compile = (type: number, source: string): WebGLShader | null => {
      const shader = gl.createShader(type)
      if (!shader) return null
      gl.shaderSource(shader, source)
      gl.compileShader(shader)
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        gl.deleteShader(shader)
        return null
      }
      return shader
    }

    const vs = compile(gl.VERTEX_SHADER, vertexSrc)
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc)
    if (!vs || !fs) return null

    const program = gl.createProgram()
    if (!program) {
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      return null
    }
    gl.attachShader(program, vs)
    gl.attachShader(program, fs)
    gl.linkProgram(program)
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      gl.deleteProgram(program)
      gl.deleteShader(vs)
      gl.deleteShader(fs)
      return null
    }

    // ~1,200 triangles drawn per frame to estimate shader/fill cost quickly.
    const triCount = 1200
    const vertices = new Float32Array(triCount * 6)
    for (let i = 0; i < triCount; i += 1) {
      const base = i * 6
      const ox = ((i % 40) / 20 - 1) * 0.9
      const oy = (Math.floor(i / 40) / 15 - 1) * 0.9
      vertices[base] = ox
      vertices[base + 1] = oy
      vertices[base + 2] = ox + 0.05
      vertices[base + 3] = oy
      vertices[base + 4] = ox
      vertices[base + 5] = oy + 0.05
    }

    const buffer = gl.createBuffer()
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.STATIC_DRAW)

    gl.useProgram(program)
    const aPos = gl.getAttribLocation(program, 'aPos')
    gl.enableVertexAttribArray(aPos)
    gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0)
    const uAngle = gl.getUniformLocation(program, 'uAngle')
    const uTint = gl.getUniformLocation(program, 'uTint')

    gl.viewport(0, 0, gl.drawingBufferWidth, gl.drawingBufferHeight)

    const samples: number[] = []
    for (let frame = 0; frame < 6; frame += 1) {
      const start = performance.now()
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(uAngle, frame * 0.25)
      gl.uniform1f(uTint, (frame % 3) * 0.3 + 0.2)
      gl.drawArrays(gl.TRIANGLES, 0, triCount * 3)
      gl.finish()
      const elapsed = performance.now() - start
      if (frame > 0) samples.push(elapsed) // skip warm-up frame
    }

    gl.deleteBuffer(buffer)
    gl.deleteProgram(program)
    gl.deleteShader(vs)
    gl.deleteShader(fs)

    if (samples.length === 0) return null
    samples.sort((a, b) => a - b)
    return samples[Math.floor(samples.length / 2)]
  } catch {
    return null
  }
}

export function detectDeviceCapabilities(options?: { runBenchmark?: boolean }): DeviceCapabilities {
  const detectedAt = new Date().toISOString()
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      webgl2: false,
      webgl1: false,
      softwareRenderer: false,
      rendererName: null,
      maxTextureSize: 0,
      deviceMemoryGb: null,
      hardwareConcurrency: null,
      saveData: false,
      coarsePointer: false,
      smallScreen: false,
      medianFrameMs: null,
      supportedModes: ['2d'],
      recommendedMode: '2d',
      reason: 'Browser environment unavailable; defaulting to 2D Interactive mode.',
      detectedAt,
    }
  }

  const hints = navigator as NavigatorWithHints
  const deviceMemoryGb = typeof hints.deviceMemory === 'number' ? hints.deviceMemory : null
  const hardwareConcurrency = typeof hints.hardwareConcurrency === 'number' ? hints.hardwareConcurrency : null
  const saveData = Boolean(hints.connection?.saveData)
  const coarsePointer = window.matchMedia?.('(pointer: coarse)').matches ?? false
  const smallScreen = Math.min(window.screen?.width ?? 1024, window.screen?.height ?? 768) <= 480

  let webgl2 = false
  let webgl1 = false
  let rendererName: string | null = null
  let softwareRenderer = false
  let maxTextureSize = 0
  let medianFrameMs: number | null = null

  try {
    const canvas = document.createElement('canvas')
    canvas.width = 160
    canvas.height = 120
    const gl2 = canvas.getContext('webgl2', { antialias: false, depth: false, stencil: false })
    if (gl2) {
      webgl2 = true
      maxTextureSize = Number(gl2.getParameter(gl2.MAX_TEXTURE_SIZE) ?? 0)
      const debugInfo = gl2.getExtension('WEBGL_debug_renderer_info')
      if (debugInfo) {
        const raw = gl2.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL)
        if (typeof raw === 'string') {
          rendererName = raw
          softwareRenderer = SOFTWARE_RENDERER_RE.test(raw)
        }
      }
      if (options?.runBenchmark !== false && !softwareRenderer) {
        medianFrameMs = runMicroBenchmark(gl2)
      }
      gl2.getExtension('WEBGL_lose_context')?.loseContext()
    } else {
      const gl1 = canvas.getContext('webgl')
      webgl1 = Boolean(gl1)
      gl1?.getExtension('WEBGL_lose_context')?.loseContext()
    }
  } catch {
    webgl2 = false
  }

  const decision = chooseModeFromSignals({
    webgl2,
    softwareRenderer,
    deviceMemoryGb,
    hardwareConcurrency,
    saveData,
    coarsePointer,
    smallScreen,
    medianFrameMs,
  })

  return {
    webgl2,
    webgl1,
    softwareRenderer,
    rendererName,
    maxTextureSize,
    deviceMemoryGb,
    hardwareConcurrency,
    saveData,
    coarsePointer,
    smallScreen,
    medianFrameMs,
    ...decision,
    detectedAt,
  }
}
