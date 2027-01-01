import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import '@babylonjs/core/Culling/ray'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { AbstractMesh } from '@babylonjs/core/Meshes/abstractMesh'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import {
  resistorBandColors,
  type CircuitModelState,
  type CircuitPreset,
  type CircuitSolution,
} from '@bz/core'

export interface Circuit3DProps {
  state: CircuitModelState
  solution: CircuitSolution
  onToggleSwitch(): void
  onToggleSupply(): void
  onUnavailable(): void
}

interface CircuitMeta {
  action?: 'toggleSwitch' | 'toggleSupply'
}

type P = [number, number, number]
type CurrentKey = 'supply' | 'resistor' | 'bulb' | 'none'

interface WireDef {
  id: string
  color: string
  current: CurrentKey
  path: P[]
}

interface Center {
  x: number
  z: number
}

interface Layout {
  battery: Center
  switch: Center
  ammeter: Center
  voltmeter: Center
  resistor: Center
  bulb: Center
  wires: WireDef[]
}

interface DotRuntime {
  mesh: Mesh
  phase: number
}

interface WireRuntime {
  current: CurrentKey
  path: Vector3[]
  cumulative: number[]
  length: number
  dots: DotRuntime[]
}

const WIRE_POSITIVE = '#ef4444'
const WIRE_NEGATIVE = '#64748b'
const WIRE_METER = '#38bdf8'
const BENCH_Y = 0.14

function batNeg(c: Center): P {
  return [c.x - 0.86, 0.5, c.z]
}
function batPos(c: Center): P {
  return [c.x + 0.9, 0.5, c.z]
}
function swLeft(c: Center): P {
  return [c.x - 0.45, 0.42, c.z]
}
function swRight(c: Center): P {
  return [c.x + 0.45, 0.42, c.z]
}
function meterLeft(c: Center): P {
  return [c.x - 0.72, 0.38, c.z]
}
function meterRight(c: Center): P {
  return [c.x + 0.72, 0.38, c.z]
}
function bulbLeft(c: Center): P {
  return [c.x - 0.56, 0.36, c.z]
}
function bulbRight(c: Center): P {
  return [c.x + 0.56, 0.36, c.z]
}

/** Smooth drooping cable between two elevated terminals that settles on the bench. */
function droop(a: P, b: P): P[] {
  const midY = (a[1] + b[1]) / 2
  const controlY = 2 * BENCH_Y - midY
  const points: P[] = []
  for (let index = 0; index <= 8; index += 1) {
    const t = index / 8
    const inv = 1 - t
    const x = inv * a[0] + t * b[0]
    const z = inv * a[2] + t * b[2]
    const y = inv * inv * a[1] + 2 * inv * t * controlY + t * t * b[1]
    points.push([x, y, z])
  }
  return points
}

/** Round the corners of a bench cable so it reads as a flexible wire. */
function smoothPath(points: P[], bend = 0.26): P[] {
  if (points.length <= 2) return points
  const out: P[] = [points[0]]
  for (let index = 1; index < points.length - 1; index += 1) {
    const prev = points[index - 1]
    const corner = points[index]
    const next = points[index + 1]
    const inX = corner[0] - prev[0]
    const inY = corner[1] - prev[1]
    const inZ = corner[2] - prev[2]
    const outX = next[0] - corner[0]
    const outY = next[1] - corner[1]
    const outZ = next[2] - corner[2]
    const lenIn = Math.hypot(inX, inY, inZ)
    const lenOut = Math.hypot(outX, outY, outZ)
    if (lenIn < 1e-6 || lenOut < 1e-6) {
      out.push(corner)
      continue
    }
    const trim = Math.min(bend, lenIn * 0.35, lenOut * 0.35)
    const start: P = [
      corner[0] - (inX / lenIn) * trim,
      corner[1] - (inY / lenIn) * trim,
      corner[2] - (inZ / lenIn) * trim,
    ]
    const end: P = [
      corner[0] + (outX / lenOut) * trim,
      corner[1] + (outY / lenOut) * trim,
      corner[2] + (outZ / lenOut) * trim,
    ]
    for (let step = 1; step <= 4; step += 1) {
      const t = step / 4
      const inv = 1 - t
      out.push([
        inv * inv * start[0] + 2 * inv * t * corner[0] + t * t * end[0],
        inv * inv * start[1] + 2 * inv * t * corner[1] + t * t * end[1],
        inv * inv * start[2] + 2 * inv * t * corner[2] + t * t * end[2],
      ])
    }
  }
  out.push(points[points.length - 1])
  return out
}

function makeLayout(preset: CircuitPreset): Layout {
  if (preset === 'series') {
    const battery = { x: -4.8, z: 0.55 }
    const sw = { x: -2.75, z: 0.55 }
    const ammeter = { x: -0.55, z: 0.55 }
    const resistor = { x: 1.55, z: 0.55 }
    const bulb = { x: 3.55, z: 0.55 }
    const voltmeter = { x: 1.55, z: -0.95 }
    const returnPath: P[] = [
      bulbRight(bulb),
      [4.95, BENCH_Y, 0.55],
      [5.5, BENCH_Y, 0.85],
      [5.5, BENCH_Y, 1.55],
      [5.15, BENCH_Y, 1.85],
      [-6.1, BENCH_Y, 1.85],
      [-6.45, BENCH_Y, 1.55],
      [-6.45, BENCH_Y, 0.85],
      [-6.05, BENCH_Y, 0.55],
      batNeg(battery),
    ]
    return {
      battery,
      switch: sw,
      ammeter,
      resistor,
      bulb,
      voltmeter,
      wires: [
        { id: 's-bat-sw', color: WIRE_POSITIVE, current: 'supply', path: droop(batPos(battery), swLeft(sw)) },
        { id: 's-sw-amm', color: WIRE_POSITIVE, current: 'supply', path: droop(swRight(sw), meterLeft(ammeter)) },
        { id: 's-amm-res', color: WIRE_POSITIVE, current: 'supply', path: droop(meterRight(ammeter), meterLeft(resistor)) },
        { id: 's-res-bulb', color: WIRE_POSITIVE, current: 'supply', path: droop(meterRight(resistor), bulbLeft(bulb)) },
        { id: 's-return', color: WIRE_NEGATIVE, current: 'supply', path: smoothPath([bulbRight(bulb), ...returnPath.slice(1)]) },
        {
          id: 's-vm-left',
          color: WIRE_METER,
          current: 'none',
          path: smoothPath([
            [resistor.x - 0.72, 0.38, 0.55],
            [resistor.x - 0.95, 0.2, 0.4],
            [resistor.x - 1.12, BENCH_Y, 0.1],
            [resistor.x - 1.12, BENCH_Y, -0.75],
            [resistor.x - 0.95, 0.2, -0.95],
            meterLeft(voltmeter),
          ]),
        },
        {
          id: 's-vm-right',
          color: WIRE_METER,
          current: 'none',
          path: smoothPath([
            meterRight(resistor),
            [resistor.x + 0.95, 0.2, 0.4],
            [resistor.x + 1.12, BENCH_Y, 0.1],
            [resistor.x + 1.12, BENCH_Y, -0.75],
            [resistor.x + 0.95, 0.2, -0.95],
            meterRight(voltmeter),
          ]),
        },
      ],
    }
  }

  // Parallel: one rail splits into two branches (ammeter + R1, and the bulb),
  // then rejoins and returns around the front of the bench to the battery.
  const battery = { x: -4.7, z: 1.05 }
  const sw = { x: -2.6, z: 1.05 }
  const ammeter = { x: 0.15, z: 0.25 }
  const resistor = { x: 1.95, z: 0.25 }
  const bulb = { x: 1.45, z: -1.05 }
  const voltmeter = { x: 1.95, z: -2.15 }
  const railX = -1.2
  const mergeX = 4.1

  return {
    battery,
    switch: sw,
    ammeter,
    resistor,
    bulb,
    voltmeter,
    wires: [
      { id: 'p-bat-sw', color: WIRE_POSITIVE, current: 'supply', path: droop(batPos(battery), swLeft(sw)) },
      {
        id: 'p-sw-rail',
        color: WIRE_POSITIVE,
        current: 'supply',
        path: smoothPath([
          swRight(sw),
          [-1.7, BENCH_Y, 1.05],
          [railX, BENCH_Y, 1.05],
          [railX, BENCH_Y, 0.45],
          [railX, BENCH_Y, 0.25],
        ]),
      },
      {
        id: 'p-rail-b',
        color: WIRE_POSITIVE,
        current: 'bulb',
        path: [
          [railX, BENCH_Y, 0.25],
          [railX, BENCH_Y, -1.05],
        ],
      },
      {
        id: 'p-rungA-1',
        color: WIRE_POSITIVE,
        current: 'resistor',
        path: droop([railX, BENCH_Y, 0.25], meterLeft(ammeter)),
      },
      {
        id: 'p-rungA-2',
        color: WIRE_POSITIVE,
        current: 'resistor',
        path: droop(meterRight(ammeter), meterLeft(resistor)),
      },
      {
        id: 'p-rungA-3',
        color: WIRE_NEGATIVE,
        current: 'resistor',
        path: droop(meterRight(resistor), [mergeX, BENCH_Y, 0.25]),
      },
      {
        id: 'p-rungB-1',
        color: WIRE_POSITIVE,
        current: 'bulb',
        path: droop([railX, BENCH_Y, -1.05], bulbLeft(bulb)),
      },
      {
        id: 'p-rungB-2',
        color: WIRE_NEGATIVE,
        current: 'bulb',
        path: droop(bulbRight(bulb), [mergeX, BENCH_Y, -1.05]),
      },
      {
        id: 'p-neg-rail',
        color: WIRE_NEGATIVE,
        current: 'bulb',
        path: [
          [mergeX, BENCH_Y, -1.05],
          [mergeX, BENCH_Y, 0.25],
        ],
      },
      {
        id: 'p-return',
        color: WIRE_NEGATIVE,
        current: 'supply',
        path: smoothPath([
          [mergeX, BENCH_Y, 0.25],
          [4.55, BENCH_Y, 0.25],
          [4.9, BENCH_Y, -0.1],
          [4.9, BENCH_Y, -3.2],
          [4.55, BENCH_Y, -3.55],
          [4.15, BENCH_Y, -3.6],
          [-5.85, BENCH_Y, -3.6],
          [-6.3, BENCH_Y, -3.25],
          [-6.35, BENCH_Y, -2.9],
          [-6.35, BENCH_Y, 0.85],
          [-6.3, BENCH_Y, 1.05],
          [-6.0, BENCH_Y, 1.05],
          batNeg(battery),
        ]),
      },
      {
        id: 'p-vm-left',
        color: WIRE_METER,
        current: 'none',
        path: smoothPath([
          meterLeft(voltmeter),
          [0.95, BENCH_Y, -2.2],
          [0.65, BENCH_Y, -2.5],
          [-1.55, BENCH_Y, -2.5],
          [-1.8, BENCH_Y, -2.25],
          [-1.8, BENCH_Y, -1.35],
          [-1.6, BENCH_Y, -1.05],
          [railX, BENCH_Y, -1.05],
        ]),
      },
      {
        id: 'p-vm-right',
        color: WIRE_METER,
        current: 'none',
        path: smoothPath([
          meterRight(voltmeter),
          [3.15, BENCH_Y, -2.15],
          [3.5, BENCH_Y, -1.8],
          [3.8, BENCH_Y, -1.35],
          [mergeX, BENCH_Y, -1.05],
        ]),
      },
    ],
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  width: number,
  height: number,
  radius: number,
): void {
  const r = Math.min(radius, width / 2, height / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.quadraticCurveTo(x + width, y, x + width, y + r)
  ctx.lineTo(x + width, y + height - r)
  ctx.quadraticCurveTo(x + width, y + height, x + width - r, y + height)
  ctx.lineTo(x + r, y + height)
  ctx.quadraticCurveTo(x, y + height, x, y + height - r)
  ctx.lineTo(x, y + r)
  ctx.quadraticCurveTo(x, y, x + r, y)
  ctx.closePath()
}

function drawMeterFace(
  texture: DynamicTexture,
  label: string,
  value: string,
  unit: string,
  accent: string,
): void {
  const width = 512
  const height = 256
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, width, height)
  roundRect(ctx, 6, 6, width - 12, height - 12, 26)
  ctx.fillStyle = '#041422'
  ctx.fill()
  ctx.strokeStyle = accent
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = accent
  ctx.font = 'bold 30px Arial'
  ctx.fillText(label, 32, 46)
  ctx.beginPath()
  ctx.arc(width - 40, 45, 9, 0, Math.PI * 2)
  ctx.fillStyle = accent
  ctx.fill()
  ctx.strokeStyle = 'rgba(148,163,184,0.35)'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(28, 76)
  ctx.lineTo(width - 28, 76)
  ctx.stroke()

  ctx.font = 'bold 96px Arial'
  const valueWidth = ctx.measureText(value).width
  ctx.font = 'bold 44px Arial'
  const unitWidth = ctx.measureText(unit).width
  const total = valueWidth + 14 + unitWidth
  let x = (width - total) / 2
  ctx.textAlign = 'left'
  ctx.font = 'bold 96px Arial'
  ctx.fillStyle = '#f8fafc'
  ctx.fillText(value, x, 142)
  x += valueWidth + 14
  ctx.font = 'bold 44px Arial'
  ctx.fillStyle = accent
  ctx.fillText(unit, x, 160)
  texture.update(false)
}

function drawBatteryLabel(texture: DynamicTexture, voltage: string, on: boolean): void {
  const width = 512
  const height = 160
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, width, height)
  roundRect(ctx, 6, 6, width - 12, height - 12, 28)
  ctx.fillStyle = 'rgba(6, 18, 32, 0.92)'
  ctx.fill()
  ctx.strokeStyle = on ? '#f59e0b' : '#475569'
  ctx.lineWidth = 6
  ctx.stroke()

  ctx.textBaseline = 'middle'
  ctx.textAlign = 'center'
  ctx.font = 'bold 64px Arial'
  ctx.fillStyle = on ? '#fbbf24' : '#64748b'
  ctx.fillText('+', 52, 66)
  ctx.fillText('−', width - 52, 66)
  ctx.fillStyle = on ? '#fef3c7' : '#94a3b8'
  ctx.font = 'bold 62px Arial'
  ctx.fillText(voltage, width / 2, 64)
  ctx.font = 'bold 26px Arial'
  ctx.fillStyle = on ? '#fbbf24' : '#f87171'
  ctx.fillText(on ? 'DC SUPPLY ON' : 'SUPPLY OFF', width / 2, 122)
  texture.update(false)
}

function drawBenchLabel(texture: DynamicTexture, text: string, accent: string): void {
  const width = 512
  const height = 128
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, width, height)
  roundRect(ctx, 8, 18, width - 16, height - 36, 22)
  ctx.fillStyle = 'rgba(4, 15, 27, 0.88)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.35)'
  ctx.lineWidth = 3
  ctx.stroke()
  ctx.fillStyle = accent
  ctx.font = 'bold 46px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, width / 2, height / 2 + 2)
  texture.update(false)
}

function formatCurrent(amps: number): { value: string; unit: string } {
  const safe = Math.abs(amps) < 1e-7 ? 0 : amps
  if (Math.abs(safe) < 1) return { value: (safe * 1000).toFixed(1), unit: 'mA' }
  return { value: safe.toFixed(3), unit: 'A' }
}

function formatVoltage(volts: number): string {
  return (Math.abs(volts) < 0.005 ? 0 : volts).toFixed(2)
}

function samplePath(path: Vector3[], cumulative: number[], total: number, t: number): Vector3 {
  const target = Math.min(1, Math.max(0, t)) * total
  let low = 0
  let high = cumulative.length - 1
  while (low < high - 1) {
    const mid = (low + high) >> 1
    if (cumulative[mid] <= target) low = mid
    else high = mid
  }
  const segLength = cumulative[high] - cumulative[low]
  const ratio = segLength > 1e-6 ? (target - cumulative[low]) / segLength : 0
  return Vector3.Lerp(path[low], path[high], ratio)
}

export function Circuit3D({ state, solution, onToggleSwitch, onToggleSupply, onUnavailable }: Circuit3DProps) {
  const { t } = useTranslation()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const preset = state.preset
  const propsRef = useRef({ state, solution })
  const dirtyRef = useRef(true)
  const callbacksRef = useRef({ onToggleSwitch, onToggleSupply, onUnavailable })

  propsRef.current = { state, solution }
  callbacksRef.current = { onToggleSwitch, onToggleSupply, onUnavailable }

  useEffect(() => {
    dirtyRef.current = true
  }, [state, solution])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return

    const lowEnd =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(max-width: 760px)').matches
    const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, lowEnd ? 1 : 1.5)

    let engine: Engine
    try {
      engine = new Engine(
        canvas,
        !lowEnd,
        {
          preserveDrawingBuffer: false,
          stencil: false,
          antialias: !lowEnd,
          powerPreference: 'high-performance',
        },
        false,
      )
      engine.setHardwareScalingLevel(1 / dpr)
    } catch (error) {
      console.warn('3D circuit bench could not start', error)
      callbacksRef.current.onUnavailable()
      return
    }

    let scene: Scene | null = null
    let resizeObserver: ResizeObserver | null = null

    try {
      scene = new Scene(engine)
      scene.clearColor = new Color4(0.02, 0.035, 0.06, 1)

      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
      const initialRadius = aspect < 1.05 ? 20.5 : aspect < 1.35 ? 16.5 : 14.2
      const camera = new ArcRotateCamera(
        'circuit-camera',
        -Math.PI / 2 + 0.16,
        1.02,
        initialRadius,
        new Vector3(0, 0.5, preset === 'parallel' ? -0.9 : -0.1),
        scene,
      )
      camera.lowerRadiusLimit = initialRadius * 0.55
      camera.upperRadiusLimit = initialRadius * 1.7
      camera.lowerBetaLimit = 0.35
      camera.upperBetaLimit = Math.PI / 2.06
      camera.wheelPrecision = 36
      camera.pinchPrecision = 70
      camera.panningSensibility = 0
      camera.attachControl(true)
      camera.onViewMatrixChangedObservable.add(() => {
        dirtyRef.current = true
      })

      const hemi = new HemisphericLight('circuit-fill', new Vector3(0.1, 1, -0.25), scene)
      hemi.intensity = 0.78
      hemi.diffuse = new Color3(0.82, 0.9, 1)
      hemi.groundColor = new Color3(0.1, 0.14, 0.22)

      const keyLight = new PointLight('circuit-key', new Vector3(0, 7.5, -3.5), scene)
      keyLight.intensity = 0.55
      keyLight.diffuse = new Color3(1, 0.96, 0.88)
      keyLight.range = 26

      const makeMat = (
        name: string,
        hex: string,
        options: {
          alpha?: number
          specular?: number
          emissive?: number
          doubleSided?: boolean
        } = {},
      ): StandardMaterial => {
        const material = new StandardMaterial(name, scene as Scene)
        const color = Color3.FromHexString(hex)
        material.diffuseColor = color
        material.specularColor = new Color3(1, 1, 1).scale(options.specular ?? 0.25)
        material.emissiveColor = color.scale(options.emissive ?? 0.03)
        if (options.alpha !== undefined) material.alpha = options.alpha
        if (options.doubleSided || (options.alpha !== undefined && options.alpha < 1)) {
          material.backFaceCulling = false
        }
        return material
      }

      const addBox = (
        name: string,
        size: { width: number; height: number; depth: number },
        position: [number, number, number],
        material: StandardMaterial,
      ): Mesh => {
        const mesh = MeshBuilder.CreateBox(name, size, scene as Scene)
        mesh.position.set(position[0], position[1], position[2])
        mesh.material = material
        return mesh
      }

      const addCyl = (
        name: string,
        dimensions: { diameterTop?: number; diameterBottom?: number; diameter?: number; height: number },
        position: [number, number, number],
        material: StandardMaterial,
        rotation: { x?: number; z?: number } = {},
      ): Mesh => {
        const mesh = MeshBuilder.CreateCylinder(name, { tessellation: 28, ...dimensions }, scene as Scene)
        mesh.position.set(position[0], position[1], position[2])
        if (rotation.x) mesh.rotation.x = rotation.x
        if (rotation.z) mesh.rotation.z = rotation.z
        mesh.material = material
        return mesh
      }

      const benchMat = makeMat('circuit-bench', '#122033', { specular: 0.22, emissive: 0.02 })
      const benchEdgeMat = makeMat('circuit-bench-edge', '#0a1422', { specular: 0.18 })
      const matGraphite = makeMat('circuit-graphite', '#263345', { specular: 0.4, emissive: 0.02 })
      const matInstrument = makeMat('circuit-instrument', '#1e293b', { specular: 0.45, emissive: 0.03 })
      const matMetal = makeMat('circuit-metal', '#b6c2d4', { specular: 0.8, emissive: 0.03 })
      const matBrass = makeMat('circuit-brass', '#f59e0b', { specular: 0.75, emissive: 0.12 })
      const matBatteryBody = makeMat('circuit-battery-body', '#2563eb', { specular: 0.5, emissive: 0.12 })
      const matBatteryPos = makeMat('circuit-battery-pos', '#dc2626', { specular: 0.5, emissive: 0.14 })
      const matGold = makeMat('circuit-gold', '#fbbf24', { specular: 0.65, emissive: 0.12 })
      const matRedKnob = makeMat('circuit-red-knob', '#ef4444', { specular: 0.5, emissive: 0.12 })
      const matResistor = makeMat('circuit-resistor', '#d6c39a', { specular: 0.45, emissive: 0.05 })
      const matBulbGlass = makeMat('circuit-bulb-glass', '#cfefff', {
        alpha: 0.32,
        specular: 0.95,
        emissive: 0.05,
        doubleSided: true,
      })
      const matFilament = makeMat('circuit-filament', '#334155', { specular: 0.4, emissive: 0.02 })
      const matGlow = new StandardMaterial('circuit-glow', scene)
      matGlow.diffuseColor = Color3.FromHexString('#fde68a')
      matGlow.emissiveColor = Color3.FromHexString('#fde68a')
      matGlow.specularColor = Color3.Black()
      matGlow.alpha = 0
      matGlow.backFaceCulling = false
      matGlow.disableLighting = true
      const matElectron = makeMat('circuit-electron', '#67e8f9', { specular: 0.3, emissive: 1.4 })

      // ------------------------------------------------------------- bench
      const floor = MeshBuilder.CreateGround('circuit-floor', { width: 34, height: 26 }, scene)
      floor.position.set(0, -0.14, -0.2)
      const floorMat = makeMat('circuit-floor-mat', '#060c16', { specular: 0.04, emissive: 0.01 })
      floor.material = floorMat
      floor.isPickable = false

      const benchTop = addBox('circuit-bench-top', { width: 15.2, height: 0.2, depth: 7.5 }, [0, -0.04, -0.2], benchMat)
      benchTop.isPickable = false
      const benchFront = addBox('circuit-bench-front', { width: 15.3, height: 0.07, depth: 0.12 }, [0, -0.06, -3.97], benchEdgeMat)
      benchFront.isPickable = false
      const trimMat = makeMat('circuit-bench-trim', '#22d3ee', { emissive: 0.7, specular: 0.2 })
      const benchTrim = addBox('circuit-bench-trim', { width: 5.4, height: 0.05, depth: 0.04 }, [0, -0.02, -3.99], trimMat)
      benchTrim.isPickable = false

      const gridTexture = new DynamicTexture('circuit-grid-texture', { width: 512, height: 512 }, scene, true)
      const gridCtx = gridTexture.getContext() as unknown as CanvasRenderingContext2D
      gridCtx.fillStyle = '#0d1a2b'
      gridCtx.fillRect(0, 0, 512, 512)
      gridCtx.strokeStyle = 'rgba(56, 189, 248, 0.14)'
      gridCtx.lineWidth = 1.5
      for (let line = 0; line <= 512; line += 32) {
        gridCtx.beginPath()
        gridCtx.moveTo(line, 0)
        gridCtx.lineTo(line, 512)
        gridCtx.stroke()
        gridCtx.beginPath()
        gridCtx.moveTo(0, line)
        gridCtx.lineTo(512, line)
        gridCtx.stroke()
      }
      gridCtx.strokeStyle = 'rgba(56, 189, 248, 0.3)'
      gridCtx.lineWidth = 3
      gridCtx.strokeRect(8, 8, 496, 496)
      gridTexture.update(false)
      const gridMat = new StandardMaterial('circuit-grid-mat', scene)
      gridMat.diffuseTexture = gridTexture
      gridMat.diffuseColor = new Color3(1, 1, 1)
      gridMat.emissiveColor = new Color3(1, 1, 1)
      gridMat.specularColor = Color3.Black()
      gridMat.disableLighting = true
      const gridGround = MeshBuilder.CreateGround('circuit-grid', { width: 14.3, height: 6.55 }, scene)
      gridGround.position.set(0, 0.062, -0.2)
      gridGround.material = gridMat
      gridGround.isPickable = false

      // Helper for planes that show a DynamicTexture (meter faces, labels).
      const makeLabelMaterial = (name: string, texture: DynamicTexture, unlit: boolean): StandardMaterial => {
        const material = new StandardMaterial(name, scene as Scene)
        material.diffuseTexture = texture
        material.diffuseColor = new Color3(0, 0, 0)
        material.specularColor = Color3.Black()
        material.emissiveColor = new Color3(1, 1, 1)
        material.emissiveTexture = texture
        material.useAlphaFromDiffuseTexture = true
        if (unlit) material.disableLighting = true
        material.backFaceCulling = false
        return material
      }

      const addBenchLabel = (text: string, x: number, z: number, accent: string): void => {
        const texture = new DynamicTexture(`bench-label-${text}`, { width: 512, height: 128 }, scene as Scene, true)
        texture.hasAlpha = true
        drawBenchLabel(texture, text, accent)
        const plane = MeshBuilder.CreatePlane(`bench-label-plane-${text}`, { width: 1.36, height: 0.34 }, scene)
        plane.position.set(x, 0.069, z)
        plane.rotation.x = Math.PI / 2
        plane.material = makeLabelMaterial(`bench-label-mat-${text}`, texture, true)
        plane.isPickable = false
      }

      const layout = makeLayout(preset)
      const zeroMeta = (mesh: AbstractMesh, meta: CircuitMeta): AbstractMesh => {
        mesh.metadata = meta
        return mesh
      }

      // ----------------------------------------------------------- battery
      const batteryRoot = new TransformNode('battery-root', scene)
      batteryRoot.position.set(layout.battery.x, 0, layout.battery.z)
      const batMeta: CircuitMeta = { action: 'toggleSupply' }
      const batteryBody = addCyl(
        'battery-body',
        { diameter: 0.84, height: 1.5 },
        [0, 0.48, 0],
        matBatteryBody,
        { z: Math.PI / 2 },
      )
      batteryBody.parent = batteryRoot
      const batteryNegCap = addCyl(
        'battery-cap-neg',
        { diameter: 0.66, height: 0.12 },
        [-0.77, 0.48, 0],
        matGraphite,
        { z: Math.PI / 2 },
      )
      batteryNegCap.parent = batteryRoot
      const batteryPosCap = addCyl(
        'battery-cap-pos',
        { diameter: 0.66, height: 0.12 },
        [0.77, 0.48, 0],
        matBatteryPos,
        { z: Math.PI / 2 },
      )
      batteryPosCap.parent = batteryRoot
      const batteryBand = addCyl(
        'battery-band',
        { diameter: 0.86, height: 0.22 },
        [0, 0.48, 0],
        matGold,
        { z: Math.PI / 2 },
      )
      batteryBand.parent = batteryRoot
      const batteryNub = addCyl(
        'battery-nub',
        { diameter: 0.2, height: 0.16 },
        [0.87, 0.48, 0],
        matMetal,
        { z: Math.PI / 2 },
      )
      batteryNub.parent = batteryRoot
      const batteryPlate = addCyl(
        'battery-plate',
        { diameter: 0.3, height: 0.05 },
        [-0.84, 0.48, 0],
        matMetal,
        { z: Math.PI / 2 },
      )
      batteryPlate.parent = batteryRoot
      batteryRoot.getChildMeshes(false).forEach((mesh) => zeroMeta(mesh, batMeta))

      const batteryTexture = new DynamicTexture('battery-label-texture', { width: 512, height: 160 }, scene, true)
      batteryTexture.hasAlpha = true
      const initialState = propsRef.current.state
      drawBatteryLabel(batteryTexture, `${initialState.voltage.toFixed(1)} V`, initialState.supplyOn)
      const batteryLabel = MeshBuilder.CreatePlane('battery-label', { width: 1.7, height: 0.53 }, scene)
      batteryLabel.position.set(0, 1.22, 0)
      batteryLabel.billboardMode = 7
      batteryLabel.material = makeLabelMaterial('battery-label-mat', batteryTexture, false)
      batteryLabel.parent = batteryRoot
      batteryLabel.isPickable = false

      // ------------------------------------------------------------ switch
      const switchRoot = new TransformNode('switch-root', scene)
      switchRoot.position.set(layout.switch.x, 0, layout.switch.z)
      const switchMeta: CircuitMeta = { action: 'toggleSwitch' }
      const switchBase = addBox('switch-base', { width: 1.15, height: 0.14, depth: 0.62 }, [0, 0.13, 0], matInstrument)
      switchBase.parent = switchRoot
      const switchBaseTrim = addBox('switch-base-trim', { width: 1.19, height: 0.035, depth: 0.66 }, [0, 0.07, 0], matGraphite)
      switchBaseTrim.parent = switchRoot
      ;[-0.45, 0.45].forEach((x, index) => {
        const post = addCyl(
          `switch-post-${index}`,
          { diameter: 0.18, height: 0.24 },
          [x, 0.33, 0],
          matBrass,
        )
        post.parent = switchRoot
        const cap = addCyl(
          `switch-post-cap-${index}`,
          { diameter: 0.23, height: 0.05 },
          [x, 0.455, 0],
          matMetal,
        )
        cap.parent = switchRoot
      })
      const switchLedMat = makeMat('switch-led', '#22c55e', { emissive: 1.0, specular: 0.2 })
      const switchLed = MeshBuilder.CreateSphere('switch-led', { diameter: 0.085, segments: 12 }, scene)
      switchLed.position.set(0.4, 0.135, -0.32)
      switchLed.material = switchLedMat
      switchLed.parent = switchRoot

      const leverPivot = new TransformNode('switch-lever-pivot', scene)
      leverPivot.position.set(-0.45, 0.475, 0)
      leverPivot.parent = switchRoot
      const leverBlade = addBox('switch-lever-blade', { width: 0.88, height: 0.06, depth: 0.105 }, [0.44, 0, 0], matMetal)
      leverBlade.parent = leverPivot
      const leverKnob = MeshBuilder.CreateSphere('switch-lever-knob', { diameter: 0.18, segments: 16 }, scene)
      leverKnob.position.set(0.88, 0.025, 0)
      leverKnob.material = matRedKnob
      leverKnob.parent = leverPivot
      switchRoot.getChildMeshes(false).forEach((mesh) => zeroMeta(mesh, switchMeta))

      // ------------------------------------------------------------ meters
      const buildMeter = (
        name: string,
        center: Center,
        label: string,
        accent: string,
      ): { texture: DynamicTexture } => {
        const root = new TransformNode(`${name}-root`, scene)
        root.position.set(center.x, 0, center.z)
        const body = addBox(`${name}-body`, { width: 1.2, height: 0.95, depth: 0.58 }, [0, 0.55, 0], matInstrument)
        body.parent = root
        const topTrim = addBox(`${name}-top`, { width: 1.24, height: 0.06, depth: 0.62 }, [0, 1.03, 0], matGraphite)
        topTrim.parent = root
        const baseTrim = addBox(`${name}-base`, { width: 1.24, height: 0.05, depth: 0.62 }, [0, 0.09, 0], matGraphite)
        baseTrim.parent = root
        ;[-0.72, 0.72].forEach((x, index) => {
          const foot = addCyl(`${name}-foot-${index}`, { diameter: 0.24, height: 0.07 }, [x, 0.095, 0], matGraphite)
          foot.parent = root
          const post = addCyl(`${name}-post-${index}`, { diameter: 0.14, height: 0.36 }, [x, 0.29, 0], matBrass)
          post.parent = root
          const cap = addCyl(`${name}-post-cap-${index}`, { diameter: 0.19, height: 0.05 }, [x, 0.465, 0], matMetal)
          cap.parent = root
        })
        const texture = new DynamicTexture(`${name}-texture`, { width: 512, height: 256 }, scene as Scene, true)
        drawMeterFace(texture, label, '0.0', 'mA', accent)
        const face = MeshBuilder.CreatePlane(`${name}-face`, { width: 1.0, height: 0.5 }, scene)
        face.position.set(0, 0.64, -0.295)
        face.material = makeLabelMaterial(`${name}-face-mat`, texture, true)
        face.parent = root
        face.isPickable = false
        return { texture }
      }

      const ammeter = buildMeter('ammeter', layout.ammeter, 'AMMETER  DC', '#22d3ee')
      const voltmeter = buildMeter('voltmeter', layout.voltmeter, 'VOLTMETER  DC', '#fbbf24')

      // ---------------------------------------------------------- resistor
      const resistorRoot = new TransformNode('resistor-root', scene)
      resistorRoot.position.set(layout.resistor.x, 0, layout.resistor.z)
      const resistorBody = addCyl(
        'resistor-body',
        { diameter: 0.42, height: 0.82 },
        [0, 0.34, 0],
        matResistor,
        { z: Math.PI / 2 },
      )
      resistorBody.parent = resistorRoot
      ;[-0.6, 0.6].forEach((x, index) => {
        const lead = addCyl(
          `resistor-lead-${index}`,
          { diameter: 0.07, height: 0.42 },
          [x, 0.34, 0],
          matMetal,
          { z: Math.PI / 2 },
        )
        lead.parent = resistorRoot
        const foot = addCyl(`resistor-foot-${index}`, { diameter: 0.22, height: 0.07 }, [x * 1.2, 0.095, 0], matGraphite)
        foot.parent = resistorRoot
        const post = addCyl(`resistor-post-${index}`, { diameter: 0.13, height: 0.34 }, [x * 1.2, 0.27, 0], matBrass)
        post.parent = resistorRoot
        const cap = addCyl(`resistor-post-cap-${index}`, { diameter: 0.18, height: 0.05 }, [x * 1.2, 0.44, 0], matMetal)
        cap.parent = resistorRoot
      })
      const bandMats: StandardMaterial[] = []
      const initialBands = resistorBandColors(propsRef.current.state.resistance)
      ;[-0.28, -0.14, 0.0, 0.2].forEach((x, index) => {
        const bandMat = makeMat(`resistor-band-${index}`, initialBands[index] ?? '#0f172a', {
          specular: 0.3,
          emissive: 0.12,
        })
        bandMats.push(bandMat)
        const band = addCyl(
          `resistor-band-${index}`,
          { diameter: 0.45, height: 0.075 },
          [x, 0.34, 0],
          bandMat,
          { z: Math.PI / 2 },
        )
        band.parent = resistorRoot
      })

      // ------------------------------------------------------------- bulb
      const bulbRoot = new TransformNode('bulb-root', scene)
      bulbRoot.position.set(layout.bulb.x, 0, layout.bulb.z)
      const bulbBase = addCyl('bulb-base', { diameter: 0.62, height: 0.2 }, [0, 0.16, 0], matGraphite)
      bulbBase.parent = bulbRoot
      const bulbBaseRing = addCyl('bulb-base-ring', { diameter: 0.56, height: 0.05 }, [0, 0.27, 0], matMetal)
      bulbBaseRing.parent = bulbRoot
      const bulbSocket = addCyl('bulb-socket', { diameter: 0.3, height: 0.18 }, [0, 0.36, 0], matMetal)
      bulbSocket.parent = bulbRoot
      ;[-0.56, 0.56].forEach((x, index) => {
        const strip = addBox(`bulb-strip-${index}`, { width: 0.36, height: 0.045, depth: 0.1 }, [x * 0.62, 0.135, 0], matMetal)
        strip.parent = bulbRoot
        const foot = addCyl(`bulb-foot-${index}`, { diameter: 0.22, height: 0.07 }, [x, 0.095, 0], matGraphite)
        foot.parent = bulbRoot
        const post = addCyl(`bulb-post-${index}`, { diameter: 0.13, height: 0.34 }, [x, 0.27, 0], matBrass)
        post.parent = bulbRoot
        const cap = addCyl(`bulb-post-cap-${index}`, { diameter: 0.18, height: 0.05 }, [x, 0.44, 0], matMetal)
        cap.parent = bulbRoot
      })
      const bulbGlass = MeshBuilder.CreateSphere('bulb-glass', { diameter: 0.78, segments: 24 }, scene)
      bulbGlass.position.set(0, 0.84, 0)
      bulbGlass.material = matBulbGlass
      bulbGlass.parent = bulbRoot
      const bulbFilament = MeshBuilder.CreateSphere('bulb-filament', { diameter: 0.17, segments: 14 }, scene)
      bulbFilament.position.set(0, 0.84, 0)
      bulbFilament.material = matFilament
      bulbFilament.parent = bulbRoot
      const bulbGlow = MeshBuilder.CreateSphere('bulb-glow', { diameter: 1.55, segments: 16 }, scene)
      bulbGlow.position.set(0, 0.84, 0)
      bulbGlow.material = matGlow
      bulbGlow.parent = bulbRoot
      bulbGlow.isPickable = false

      const bulbLight = new PointLight('bulb-light', new Vector3(layout.bulb.x, 1.0, layout.bulb.z - 0.3), scene)
      bulbLight.intensity = 0
      bulbLight.diffuse = new Color3(1, 0.82, 0.48)
      bulbLight.range = 6.5

      // ------------------------------------------------------------- wires
      const wireMats: Record<string, StandardMaterial> = {}
      const wireMaterial = (hex: string): StandardMaterial => {
        const existing = wireMats[hex]
        if (existing) return existing
        const material = makeMat(`wire-${hex.replace('#', '')}`, hex, { specular: 0.45, emissive: 0.18 })
        wireMats[hex] = material
        return material
      }

      const wires: WireRuntime[] = layout.wires.map((def) => {
        const path = def.path.map(([x, y, z]) => new Vector3(x, y, z))
        const tube = MeshBuilder.CreateTube(
          def.id,
          { path, radius: 0.05, tessellation: 10, cap: Mesh.CAP_ALL },
          scene as Scene,
        )
        tube.material = wireMaterial(def.color)
        tube.isPickable = false
        const cumulative: number[] = [0]
        let length = 0
        for (let index = 1; index < path.length; index += 1) {
          length += Vector3.Distance(path[index - 1], path[index])
          cumulative.push(length)
        }
        const dots: DotRuntime[] = []
        if (def.current !== 'none') {
          const count = Math.min(26, Math.max(2, Math.round(length / 0.5)))
          for (let index = 0; index < count; index += 1) {
            const dot = MeshBuilder.CreateSphere(`${def.id}-dot-${index}`, { diameter: 0.11, segments: 8 }, scene)
            dot.position.copyFrom(path[0])
            dot.material = matElectron
            dot.isPickable = false
            dot.isVisible = false
            dots.push({ mesh: dot, phase: (index + 0.5) / count })
          }
        }
        return { current: def.current, path, cumulative, length, dots }
      })

      // ------------------------------------------------------- bench labels
      const labels: Array<[string, number, number, string]> =
        preset === 'series'
          ? [
              ['BATTERY', layout.battery.x, layout.battery.z - 0.7, '#fbbf24'],
              ['SWITCH', layout.switch.x, layout.switch.z - 0.7, '#34d399'],
              ['AMMETER (A)', layout.ammeter.x, layout.ammeter.z - 0.7, '#22d3ee'],
              ['RESISTOR R1', layout.resistor.x, layout.resistor.z - 0.7, '#fb7185'],
              ['BULB L1', layout.bulb.x, layout.bulb.z - 0.7, '#fde047'],
              ['VOLTMETER (V)', layout.voltmeter.x, layout.voltmeter.z - 0.7, '#fbbf24'],
            ]
          : [
              ['BATTERY', layout.battery.x, layout.battery.z - 0.7, '#fbbf24'],
              ['SWITCH', layout.switch.x, layout.switch.z - 0.7, '#34d399'],
              ['AMMETER (A)', layout.ammeter.x, layout.ammeter.z - 0.7, '#22d3ee'],
              ['RESISTOR R1', layout.resistor.x, layout.resistor.z - 0.7, '#fb7185'],
              ['BULB L1', layout.bulb.x, layout.bulb.z - 0.7, '#fde047'],
              ['VOLTMETER (V)', layout.voltmeter.x, layout.voltmeter.z - 0.7, '#fbbf24'],
            ]
      labels.forEach(([text, x, z, accent]) => addBenchLabel(text, x, z, accent))

      // ----------------------------------------------------------- picking
      let pointerDown: { x: number; y: number } | null = null

      const handleClick = (): void => {
        if (!scene) return
        const pick = scene.pick(scene.pointerX, scene.pointerY, (mesh) => {
          if (!mesh.isVisible || !mesh.isEnabled() || mesh.visibility <= 0.05) return false
          const meta = mesh.metadata as CircuitMeta | null
          return Boolean(meta && meta.action)
        })
        const meta = (pick?.pickedMesh?.metadata ?? null) as CircuitMeta | null
        if (!meta || !meta.action) return
        if (meta.action === 'toggleSwitch') callbacksRef.current.onToggleSwitch()
        else if (meta.action === 'toggleSupply') callbacksRef.current.onToggleSupply()
      }

      const pointerObserver = scene.onPointerObservable.add((info) => {
        dirtyRef.current = true
        if (info.type === PointerEventTypes.POINTERDOWN) {
          const event = info.event as PointerEvent
          if (event.pointerType === 'mouse' && event.button !== 0) return
          pointerDown = { x: scene?.pointerX ?? 0, y: scene?.pointerY ?? 0 }
        } else if (info.type === PointerEventTypes.POINTERUP) {
          const down = pointerDown
          pointerDown = null
          if (!down) return
          const distance = Math.hypot((scene?.pointerX ?? 0) - down.x, (scene?.pointerY ?? 0) - down.y)
          if (distance <= 6) handleClick()
        }
      })

      // --------------------------------------------------------- animation
      let lastTick = performance.now()
      let lastRenderedAt = 0
      let elapsed = 0
      let lastMeterKey = ''
      let lastBatteryKey = ''

      const smooth = (current: number, target: number, rate: number, dt: number): number => {
        const factor = 1 - Math.exp(-rate * dt)
        const next = current + (target - current) * factor
        return Math.abs(target - next) < 0.0006 ? target : next
      }

      engine.runRenderLoop(() => {
        if (!scene || scene.isDisposed) return
        const now = performance.now()
        const dt = Math.min((now - lastTick) / 1000, 0.12)
        lastTick = now
        elapsed += dt

        const cameraActive =
          Math.abs(camera.inertialAlphaOffset) > 1e-4 ||
          Math.abs(camera.inertialBetaOffset) > 1e-4 ||
          Math.abs(camera.inertialRadiusOffset) > 1e-4

        const { state: currentState, solution: currentSolution } = propsRef.current

        if (dirtyRef.current) {
          dirtyRef.current = false

          const current = formatCurrent(currentSolution.ammeter.currentA)
          const voltText = formatVoltage(currentSolution.voltmeter.voltageV)
          const meterKey = `${current.value}|${current.unit}|${voltText}`
          if (meterKey !== lastMeterKey) {
            lastMeterKey = meterKey
            drawMeterFace(ammeter.texture, 'AMMETER  DC', current.value, current.unit, '#22d3ee')
            drawMeterFace(voltmeter.texture, 'VOLTMETER  DC', voltText, 'V', '#fbbf24')
          }

          const batteryKey = `${currentState.voltage.toFixed(1)}|${currentState.supplyOn}`
          if (batteryKey !== lastBatteryKey) {
            lastBatteryKey = batteryKey
            drawBatteryLabel(batteryTexture, `${currentState.voltage.toFixed(1)} V`, currentState.supplyOn)
          }

          matBatteryBody.emissiveColor = Color3.FromHexString('#2563eb').scale(currentState.supplyOn ? 0.16 : 0.015)
          matBatteryPos.emissiveColor = Color3.FromHexString('#dc2626').scale(currentState.supplyOn ? 0.18 : 0.02)
          matGold.emissiveColor = Color3.FromHexString('#fbbf24').scale(currentState.supplyOn ? 0.14 : 0.03)

          resistorBandColors(currentState.resistance).forEach((hex, index) => {
            const material = bandMats[index]
            if (!material) return
            material.diffuseColor = Color3.FromHexString(hex)
            material.emissiveColor = Color3.FromHexString(hex).scale(0.14)
          })

          const ledHex = currentState.switchClosed ? '#22c55e' : '#ef4444'
          switchLedMat.diffuseColor = Color3.FromHexString(ledHex)
          switchLedMat.emissiveColor = Color3.FromHexString(ledHex).scale(1.05)

          const brightness = Math.min(1, Math.max(0, currentSolution.bulbBrightness))
          const overloaded = currentSolution.bulbOverloaded
          const lit = currentSolution.status === 'running' && brightness > 0.001
          matFilament.diffuseColor = Color3.FromHexString(lit ? '#fde68a' : '#334155')
          matFilament.emissiveColor = Color3.FromHexString(overloaded ? '#fef9c3' : '#fbbf24').scale(
            lit ? 0.4 + brightness * 1.9 : 0.04,
          )
          const glassHex = overloaded ? '#fef3c7' : '#fde68a'
          matBulbGlass.emissiveColor = Color3.FromHexString(glassHex).scale(lit ? brightness * 0.42 : 0.03)
          matBulbGlass.alpha = 0.3 + brightness * 0.22
          matGlow.alpha = brightness * 0.17
          bulbGlow.scaling.setAll(0.82 + brightness * 0.28)
          bulbLight.intensity = lit ? brightness * 1.7 : 0
          bulbLight.diffuse = overloaded ? new Color3(1, 0.97, 0.88) : new Color3(1, 0.82, 0.48)
          trimMat.emissiveColor = Color3.FromHexString(overloaded ? '#fb7185' : '#22d3ee').scale(
            currentSolution.status === 'running' ? 0.9 : 0.35,
          )
        }

        // Animate the switch blade.
        const leverTarget = currentState.switchClosed ? 0 : 0.64
        leverPivot.rotation.z = smooth(leverPivot.rotation.z, leverTarget, 14, dt)
        const leverMoving = Math.abs(leverPivot.rotation.z - leverTarget) > 0.001

        // Electron markers travel along each cable with the solved branch current.
        const running = currentSolution.status === 'running'
        const ampsByKey: Record<CurrentKey, number> = {
          supply: running ? currentSolution.supplyCurrentA : 0,
          resistor: running ? Math.abs(currentSolution.resistor.currentA) : 0,
          bulb: running ? Math.abs(currentSolution.bulb.currentA) : 0,
          none: 0,
        }
        let flowing = false
        for (const wire of wires) {
          const amps = ampsByKey[wire.current]
          if (!running || amps <= 0.0005) {
            for (const dot of wire.dots) {
              if (dot.mesh.isVisible) dot.mesh.isVisible = false
            }
            continue
          }
          flowing = true
          const loopsPerSecond = Math.min(1.8, 0.12 + amps * 2.3)
          for (const dot of wire.dots) {
            dot.mesh.isVisible = true
            const t = (dot.phase + elapsed * loopsPerSecond) % 1
            const point = samplePath(wire.path, wire.cumulative, wire.length, t)
            dot.mesh.position.set(point.x, point.y, point.z)
          }
        }

        if (!cameraActive && !leverMoving && !flowing && !dirtyRef.current && now - lastRenderedAt < 100) return
        lastRenderedAt = now
        scene.render()
      })

      const resize = (): void => {
        engine.resize()
        dirtyRef.current = true
      }
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(resize)
        resizeObserver.observe(canvas)
      }
      window.addEventListener('resize', resize)

      return () => {
        window.removeEventListener('resize', resize)
        resizeObserver?.disconnect()
        if (scene) {
          scene.onPointerObservable.remove(pointerObserver)
          scene.dispose()
        }
        engine.dispose()
      }
    } catch (error) {
      console.warn('3D circuit bench failed to build', error)
      resizeObserver?.disconnect()
      scene?.dispose()
      engine.dispose()
      callbacksRef.current.onUnavailable()
      return
    }
  }, [preset])

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
      <div className="relative h-[380px] w-full select-none sm:h-[500px]">
        <canvas
          ref={canvasRef}
          className="block h-full w-full touch-none outline-none"
          aria-label={t('physics.title')}
        />
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <p className="max-w-[82%] rounded-lg border border-slate-700/80 bg-slate-950/75 px-3 py-2 text-[11px] font-medium leading-snug text-slate-200 backdrop-blur">
            {t('physics.hint')}
          </p>
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-200 backdrop-blur">
            {t(`physics.presets.${state.preset}`)}
          </span>
          <span
            className={[
              'rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur',
              solution.status === 'running'
                ? 'border-emerald-400/40 bg-emerald-400/10 text-emerald-200'
                : solution.status === 'short'
                  ? 'border-rose-400/40 bg-rose-400/10 text-rose-200'
                  : 'border-slate-600 bg-slate-900/70 text-slate-300',
            ].join(' ')}
          >
            {t(`physics.status.${solution.status}`)}
          </span>
        </div>
      </div>
    </div>
  )
}

