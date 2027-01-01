import { useEffect, useRef } from 'react'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Scene } from '@babylonjs/core/scene'
import { resistorBandColors } from '@bz/core'
import { createFpsGuard } from './fpsGuard'
import type { AdaptiveCircuitRendererProps } from './types'

interface SceneHandles {
  bulbGlassMat: StandardMaterial
  bulbLight: PointLight | null
  switchLever: Mesh
  bandMats: StandardMaterial[]
  wireMats: StandardMaterial[]
  particles: Mesh[]
  currentSpeed: number
  isFlowing: boolean
  isShort: boolean
}

export function Circuit3DRenderer({
  profile,
  model,
  solution,
  onAction,
  onFpsSample,
  onContextLost,
}: AdaptiveCircuitRendererProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null)
  const handlesRef = useRef<SceneHandles | null>(null)
  const onActionRef = useRef(onAction)
  const onFpsRef = useRef(onFpsSample)
  const onContextLostRef = useRef(onContextLost)

  onActionRef.current = onAction
  onFpsRef.current = onFpsSample
  onContextLostRef.current = onContextLost

  // Build / rebuild engine only when quality profile changes (full3d <-> lite3d).
  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    let engine: Engine | null = null
    try {
      engine = new Engine(canvas, profile.antialias, {
        preserveDrawingBuffer: profile.preserveDrawingBuffer,
        antialias: profile.antialias,
        stencil: false,
      })
    } catch {
      onContextLostRef.current?.('Unable to initialize WebGL 2 context; switched to 2D Interactive mode.')
      return
    }

    const dpr = Math.min(window.devicePixelRatio || 1, profile.maxDpr)
    engine.setHardwareScalingLevel(1 / dpr)

    const scene = new Scene(engine)
    scene.clearColor = new Color4(0.035, 0.075, 0.145, 1)

    const camera = new ArcRotateCamera('cam', -Math.PI / 2, Math.PI / 3.1, 8.6, new Vector3(0, 0.35, 0), scene)
    camera.lowerRadiusLimit = 5
    camera.upperRadiusLimit = 14
    camera.lowerBetaLimit = 0.4
    camera.upperBetaLimit = Math.PI / 2.1
    camera.attachControl(canvas, true)

    const hemi = new HemisphericLight('hemi', new Vector3(0, 1, 0), scene)
    hemi.intensity = profile.mode === 'lite3d' ? 1.15 : 0.85

    if (profile.mode === 'full3d') {
      const dir = new DirectionalLight('key', new Vector3(-0.6, -1, 0.5), scene)
      dir.intensity = 0.9
    }

    // Bench board
    const bench = MeshBuilder.CreateBox('bench', { width: 7.4, height: 0.24, depth: 4.4 }, scene)
    bench.position.y = -0.12
    const benchMat = new StandardMaterial('benchMat', scene)
    benchMat.diffuseColor = Color3.FromHexString(profile.mode === 'lite3d' ? '#1e293b' : '#16243a')
    benchMat.specularColor = profile.mode === 'lite3d' ? Color3.Black() : new Color3(0.15, 0.18, 0.25)
    bench.material = benchMat

    // Battery body (clickable)
    const battery = MeshBuilder.CreateBox('battery', { width: 0.85, height: 1.05, depth: 0.65 }, scene)
    battery.position.set(-2.5, 0.53, 0)
    const batteryMat = new StandardMaterial('batteryMat', scene)
    batteryMat.diffuseColor = Color3.FromHexString('#0ea5e9')
    battery.material = batteryMat

    const term = MeshBuilder.CreateCylinder('term', { height: 0.18, diameter: 0.22, tessellation: profile.cylinderSegments }, scene)
    term.position.set(-2.5, 1.14, 0)
    const termMat = new StandardMaterial('termMat', scene)
    termMat.diffuseColor = Color3.FromHexString('#e2e8f0')
    term.material = termMat

    // Switch base & lever (clickable)
    const switchBase = MeshBuilder.CreateBox('switchBase', { width: 1.1, height: 0.18, depth: 0.55 }, scene)
    switchBase.position.set(-0.65, 0.09, -1.1)
    const switchBaseMat = new StandardMaterial('switchBaseMat', scene)
    switchBaseMat.diffuseColor = Color3.FromHexString('#334155')
    switchBase.material = switchBaseMat

    const switchLever = MeshBuilder.CreateBox('switchLever', { width: 0.9, height: 0.09, depth: 0.14 }, scene)
    switchLever.position.set(-0.65, 0.24, -1.1)
    const switchLeverMat = new StandardMaterial('switchLeverMat', scene)
    switchLeverMat.diffuseColor = Color3.FromHexString('#34d399')
    switchLever.material = switchLeverMat

    // Resistor body + 4 colour bands
    const resistor = MeshBuilder.CreateCylinder(
      'resistor',
      { height: 1.35, diameter: 0.42, tessellation: profile.cylinderSegments },
      scene,
    )
    resistor.rotation.z = Math.PI / 2
    resistor.position.set(1.25, 0.42, -1.1)
    const resMat = new StandardMaterial('resMat', scene)
    resMat.diffuseColor = Color3.FromHexString('#d6c5a3')
    resistor.material = resMat

    const bandMats: StandardMaterial[] = [0, 1, 2, 3].map((i) => {
      const band = MeshBuilder.CreateCylinder(
        `band-${i}`,
        { height: 0.11, diameter: 0.44, tessellation: profile.cylinderSegments },
        scene,
      )
      band.rotation.z = Math.PI / 2
      band.position.set(0.84 + i * 0.26, 0.42, -1.1)
      const mat = new StandardMaterial(`bandMat-${i}`, scene)
      mat.diffuseColor = Color3.FromHexString('#0f172a')
      band.material = mat
      return mat
    })

    // Bulb socket + glass globe
    const socket = MeshBuilder.CreateCylinder(
      'socket',
      { height: 0.36, diameter: 0.56, tessellation: profile.cylinderSegments },
      scene,
    )
    socket.position.set(2.35, 0.18, 0.65)
    const socketMat = new StandardMaterial('socketMat', scene)
    socketMat.diffuseColor = Color3.FromHexString('#64748b')
    socket.material = socketMat

    const bulb = MeshBuilder.CreateSphere(
      'bulb',
      { diameter: 0.88, segments: profile.sphereSegments },
      scene,
    )
    bulb.position.set(2.35, 0.72, 0.65)
    const bulbGlassMat = new StandardMaterial('bulbGlassMat', scene)
    bulbGlassMat.diffuseColor = Color3.FromHexString('#fef08a')
    bulbGlassMat.alpha = 0.88
    bulbGlassMat.emissiveColor = Color3.Black()
    bulb.material = bulbGlassMat

    const bulbLight = profile.pointLights
      ? new PointLight('bulbLight', new Vector3(2.35, 0.9, 0.65), scene)
      : null
    if (bulbLight) {
      bulbLight.diffuse = new Color3(1, 0.92, 0.55)
      bulbLight.range = 8
      bulbLight.intensity = 0
    }

    // Circuit wires (simple box rails for tiny draw/triangle budget)
    const wireMats: StandardMaterial[] = []
    const makeWire = (name: string, x: number, z: number, w: number, d: number) => {
      const mesh = MeshBuilder.CreateBox(name, { width: w, height: 0.08, depth: d }, scene)
      mesh.position.set(x, 0.06, z)
      const mat = new StandardMaterial(`${name}-mat`, scene)
      mat.diffuseColor = Color3.FromHexString('#38bdf8')
      mesh.material = mat
      wireMats.push(mat)
    }
    makeWire('w-left', -2.5, 0, 0.1, 2.2)
    makeWire('w-top', 0, -1.1, 5.0, 0.1)
    makeWire('w-right', 2.45, 0, 0.1, 2.2)
    makeWire('w-bottom', 0, 1.1, 5.0, 0.1)

    // Current flow particles ONLY in Full 3D (zero particle cost in Lite 3D!)
    const particles: Mesh[] = []
    if (profile.particles) {
      const pMat = new StandardMaterial('pMat', scene)
      pMat.diffuseColor = Color3.FromHexString('#7dd3fc')
      pMat.emissiveColor = Color3.FromHexString('#38bdf8')
      for (let i = 0; i < 8; i += 1) {
        const dot = MeshBuilder.CreateSphere(`electron-${i}`, { diameter: 0.14, segments: 6 }, scene)
        dot.material = pMat
        particles.push(dot)
      }
    }

    // Pointer clicks for battery & switch
    scene.onPointerDown = (_evt, pick) => {
      const name = pick?.pickedMesh?.name
      if (name === 'switchBase' || name === 'switchLever') {
        onActionRef.current({ type: 'TOGGLE_SWITCH' })
      } else if (name === 'battery' || name === 'term') {
        onActionRef.current({ type: 'TOGGLE_SUPPLY' })
      }
    }

    handlesRef.current = {
      bulbGlassMat,
      bulbLight,
      switchLever,
      bandMats,
      wireMats,
      particles,
      currentSpeed: 0,
      isFlowing: false,
      isShort: false,
    }

    const onLost = (event: Event) => {
      event.preventDefault()
      onContextLostRef.current?.('WebGL context was lost; switched to 2D Interactive mode.')
    }
    canvas.addEventListener('webglcontextlost', onLost, false)

    const fpsGuard = createFpsGuard()
    let phase = 0
    let lastReportAt = 0
    let paused = document.hidden

    const onVisibility = () => {
      paused = document.hidden
    }
    document.addEventListener('visibilitychange', onVisibility)

    const onResize = () => engine?.resize()
    window.addEventListener('resize', onResize)

    engine.runRenderLoop(() => {
      if (paused || !engine) return
      const dt = engine.getDeltaTime()
      const h = handlesRef.current
      if (h) {
        if (h.particles.length > 0) {
          if (h.isFlowing) phase = (phase + (dt / 1000) * h.currentSpeed) % 4
          h.particles.forEach((dot, idx) => {
            dot.setEnabled(h.isFlowing)
            if (!h.isFlowing) return
            const t = (phase + idx * 0.5) % 4
            if (t < 1) dot.position.set(-2.5 + t * 4.95, 0.16, -1.1)
            else if (t < 2) dot.position.set(2.45, 0.16, -1.1 + (t - 1) * 2.2)
            else if (t < 3) dot.position.set(2.45 - (t - 2) * 4.95, 0.16, 1.1)
            else dot.position.set(-2.5, 0.16, 1.1 - (t - 3) * 2.2)
          })
        }
      }
      scene.render()

      const { fps, shouldDowngrade } = fpsGuard.pushFrame(dt)
      const now = performance.now()
      if (now - lastReportAt > 500) {
        lastReportAt = now
        onFpsRef.current?.(fps)
      }
      if (shouldDowngrade) {
        onContextLostRef.current?.(`Sustained low FPS (${fps} FPS); downgraded graphics mode for smoother play.`)
      }
    })

    return () => {
      window.removeEventListener('resize', onResize)
      document.removeEventListener('visibilitychange', onVisibility)
      canvas.removeEventListener('webglcontextlost', onLost, false)
      handlesRef.current = null
      scene.dispose()
      engine?.dispose()
    }
  }, [profile])

  // Pure reactive state updates (never rebuilds scene!).
  useEffect(() => {
    const h = handlesRef.current
    if (!h) return
    const flowing = solution.status === 'running' && solution.supplyCurrentA > 0.001
    const brightness = solution.bulbBrightness
    h.isFlowing = flowing
    h.isShort = solution.status === 'short'
    h.currentSpeed = Math.max(0.25, Math.min(2.2, solution.supplyCurrentA * 1.4))

    h.switchLever.rotation.z = model.switchClosed ? 0 : 0.45
    h.switchLever.position.y = model.switchClosed ? 0.24 : 0.42
    ;(h.switchLever.material as StandardMaterial).diffuseColor = Color3.FromHexString(
      model.switchClosed ? '#34d399' : '#fbbf24',
    )

    h.bulbGlassMat.emissiveColor = new Color3(1 * brightness, 0.88 * brightness, 0.35 * brightness)
    if (h.bulbLight) h.bulbLight.intensity = brightness * 2.2

    const bands = resistorBandColors(model.resistance)
    h.bandMats.forEach((mat, i) => {
      mat.diffuseColor = Color3.FromHexString(bands[i] ?? '#0f172a')
    })

    const wireHex = solution.status === 'short' ? '#f87171' : flowing ? '#38bdf8' : '#475569'
    const wireCol = Color3.FromHexString(wireHex)
    h.wireMats.forEach((mat) => {
      mat.diffuseColor = wireCol
    })
  }, [model, solution])

  return (
    <div className="relative h-full min-h-[340px] w-full overflow-hidden rounded-2xl border border-slate-800 bg-[#091325]">
      <canvas
        ref={canvasRef}
        className="block h-[340px] w-full touch-none outline-none sm:h-[400px]"
        aria-label={`${profile.label} interactive circuit scene`}
      />
      <div className="pointer-events-none absolute left-3 top-3 flex flex-wrap gap-2 text-[11px] font-semibold">
        <span className="rounded-lg bg-slate-950/80 px-2.5 py-1 text-cyan-200 backdrop-blur">
          {profile.label} · DPR ≤ {profile.maxDpr} · {profile.particles ? 'Particles ON' : 'No Particles'}
        </span>
      </div>
      <div className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-slate-950/75 px-2.5 py-1 text-[11px] text-slate-300">
        Drag to orbit · Scroll/pinch to zoom · Click switch or battery
      </div>
    </div>
  )
}
