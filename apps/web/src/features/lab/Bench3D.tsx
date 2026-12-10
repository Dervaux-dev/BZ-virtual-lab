import { useEffect, useMemo, useRef } from 'react'
import '@babylonjs/core/Culling/ray'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { useTranslation } from 'react-i18next'
import { LIQUID_COLORS, liquidLevelFromProps } from '@bz/core'
import { useCatalog } from '../../store/catalog'
import { useExperiment, type PourAction } from '../../store/experiment'
import type { Item, ItemType, Subject } from '../../lib/types'

const DND_MIME = 'application/x-bz-item'
const BENCH_WIDTH = 11
const BENCH_DEPTH = 7
const PX_PER_UNIT = 64

const palette: Record<string, Color3> = {
  beaker: new Color3(0.28, 0.7, 0.82),
  'test-tube': new Color3(0.36, 0.76, 0.86),
  flask: new Color3(0.32, 0.82, 0.68),
  burner: new Color3(0.95, 0.48, 0.18),
  pipette: new Color3(0.55, 0.72, 0.95),
  balance: new Color3(0.78, 0.82, 0.86),
  microscope: new Color3(0.5, 0.62, 0.78),
  petri: new Color3(0.58, 0.8, 0.72),
  slide: new Color3(0.72, 0.86, 0.9),
  leaf: new Color3(0.3, 0.72, 0.36),
  pendulum: new Color3(0.86, 0.7, 0.28),
  spring: new Color3(0.72, 0.74, 0.8),
  ball: new Color3(0.86, 0.42, 0.36),
  battery: new Color3(0.86, 0.68, 0.24),
  resistor: new Color3(0.7, 0.52, 0.36),
  lens: new Color3(0.58, 0.84, 0.92),
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function smoothstep(value: number): number {
  const t = clamp(value, 0, 1)
  return t * t * (3 - 2 * t)
}

function numberProp(props: Record<string, unknown>, key: string, fallback: number): number {
  const value = props[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

interface PourVisual {
  action: PourAction
  source: TransformNode
  sourceBaseY: number
  particles: Mesh[]
  particleMaterial: StandardMaterial
  target: TransformNode
  targetLiquid: Mesh
  temporaryLiquid: Mesh | null
  startScale: number
  endScale: number
  shape: { diameter: number; maxHeight: number; baseY: number }
}

function disposePourVisual(visual: PourVisual | null): void {
  if (!visual) return
  visual.source.dispose(false, true)
  visual.particles.forEach((particle) => particle.dispose())
  visual.particleMaterial.dispose()
  visual.temporaryLiquid?.dispose(false, true)
}

function liquidColor(value: unknown): Color3 {
  return Color3.FromHexString(LIQUID_COLORS[String(value ?? 'clear')] ?? LIQUID_COLORS.clear)
}

const LIQUID_SHAPES: Record<string, { diameter: number; maxHeight: number; baseY: number }> = {
  beaker: { diameter: 0.62, maxHeight: 0.66, baseY: -0.4 },
  'test-tube': { diameter: 0.24, maxHeight: 1, baseY: -0.6 },
  flask: { diameter: 0.68, maxHeight: 0.56, baseY: -0.36 },
}

function worldToCanvas(x: number, z: number): { x: number; y: number } {
  return {
    x: clamp((x + BENCH_WIDTH / 2) * PX_PER_UNIT, 24, 712 - 24),
    y: clamp((z + BENCH_DEPTH / 2) * PX_PER_UNIT, 24, 448 - 24),
  }
}

function canvasToWorld(x: number, y: number): { x: number; z: number } {
  return {
    x: clamp(x / PX_PER_UNIT - BENCH_WIDTH / 2, -BENCH_WIDTH / 2 + 0.4, BENCH_WIDTH / 2 - 0.4),
    z: clamp(y / PX_PER_UNIT - BENCH_DEPTH / 2, -BENCH_DEPTH / 2 + 0.4, BENCH_DEPTH / 2 - 0.4),
  }
}

function drawLabel(texture: DynamicTexture, label: string): void {
  const context = texture.getContext() as unknown as CanvasRenderingContext2D
  context.clearRect(0, 0, 512, 128)
  context.fillStyle = 'rgba(8, 24, 18, 0.82)'
  context.fillRect(0, 0, 512, 128)
  context.fillStyle = '#eafff2'
  context.font = 'bold 44px Arial'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(label.slice(0, 20), 256, 64)
  texture.update(false)
}

function meshFromNode(node: TransformNode | null): string | null {
  let current = node
  while (current) {
    const id: unknown = current.metadata?.itemId
    if (typeof id === 'string') return id
    current = current.parent as TransformNode | null
  }
  return null
}

function buildItem(
  scene: Scene,
  item: Item,
  type: ItemType | undefined,
  label: string,
  selected: boolean,
  signature: string,
): TransformNode {
  const root = new TransformNode(`item-${item.id}`, scene)
  root.metadata = { itemId: item.id, signature }
  const color = palette[type?.icon ?? ''] ?? new Color3(0.58, 0.72, 0.82)

  const material = new StandardMaterial(`item-${item.id}-material`, scene)
  material.diffuseColor = color
  material.emissiveColor = color.scale(selected ? 0.32 : 0.06)
  material.specularColor = new Color3(0.18, 0.18, 0.18)

  const glass = new StandardMaterial(`item-${item.id}-glass`, scene)
  glass.diffuseColor = new Color3(0.76, 0.9, 0.94)
  glass.emissiveColor = new Color3(0.08, 0.12, 0.14)
  glass.alpha = 0.55
  glass.specularColor = new Color3(0.35, 0.35, 0.35)

  const icon = type?.icon ?? ''
  const add = (mesh: TransformNode | ReturnType<typeof MeshBuilder.CreateBox>, parent = root, mat = material) => {
    mesh.parent = parent
    if ('material' in mesh) mesh.material = mat
    return mesh
  }

  if (icon === 'test-tube') {
    add(MeshBuilder.CreateCylinder(`${item.id}-tube`, { height: 1.2, diameter: 0.3 }, scene))
    add(MeshBuilder.CreateSphere(`${item.id}-tip`, { diameter: 0.3 }, scene)).position.y = -0.58
  } else if (icon === 'beaker' || icon === 'petri') {
    add(MeshBuilder.CreateCylinder(`${item.id}-body`, { height: icon === 'petri' ? 0.28 : 0.8, diameter: icon === 'petri' ? 1.1 : 0.72 }, scene), root, glass)
    add(MeshBuilder.CreateTorus(`${item.id}-rim`, { diameter: icon === 'petri' ? 1.12 : 0.74, thickness: 0.05 }, scene))
  } else if (icon === 'flask') {
    add(MeshBuilder.CreateSphere(`${item.id}-bulb`, { diameter: 0.9 }, scene), root, glass)
    add(MeshBuilder.CreateCylinder(`${item.id}-neck`, { height: 0.55, diameter: 0.24 }, scene), root, glass).position.y = 0.45
  } else if (icon === 'burner') {
    add(MeshBuilder.CreateCylinder(`${item.id}-base`, { height: 0.16, diameter: 0.55 }, scene)).position.y = -0.4
    add(MeshBuilder.CreateCylinder(`${item.id}-tube`, { height: 0.6, diameter: 0.2 }, scene))
    const intensity = clamp(numberProp(item.props, 'flameIntensity', 1), 0.2, 2)
    const flameMaterial = new StandardMaterial(`${item.id}-flame-material`, scene)
    flameMaterial.diffuseColor = new Color3(1, 0.42, 0.05)
    flameMaterial.emissiveColor = new Color3(1, 0.5, 0.08)
    flameMaterial.specularColor = new Color3(0.2, 0.1, 0.05)
    const flame = add(MeshBuilder.CreateCylinder(`${item.id}-flame`, { height: 0.5, diameterBottom: 0.22, diameterTop: 0, tessellation: 8 }, scene), root, flameMaterial)
    flame.position.y = 0.52
    flame.scaling.set(0.85 + intensity * 0.15, 0.6 + intensity * 0.45, 0.85 + intensity * 0.15)
    flame.metadata = { kind: 'flame', baseScaleY: flame.scaling.y, intensity }
    flame.isVisible = item.props.flame === true

    const innerMaterial = new StandardMaterial(`${item.id}-inner-flame-material`, scene)
    innerMaterial.diffuseColor = new Color3(1, 0.86, 0.28)
    innerMaterial.emissiveColor = new Color3(1, 0.78, 0.2)
    const inner = add(MeshBuilder.CreateCylinder(`${item.id}-inner-flame`, { height: 0.32, diameterBottom: 0.11, diameterTop: 0, tessellation: 8 }, scene), root, innerMaterial)
    inner.position.y = 0.46
    inner.scaling.y = 0.6 + intensity * 0.35
    inner.metadata = { kind: 'flame', baseScaleY: inner.scaling.y, intensity }
    inner.isVisible = item.props.flame === true
  } else if (icon === 'pipette') {
    add(MeshBuilder.CreateCylinder(`${item.id}-stem`, { height: 1.1, diameter: 0.12 }, scene))
    add(MeshBuilder.CreateSphere(`${item.id}-bulb`, { diameter: 0.32 }, scene)).position.y = 0.58
  } else if (icon === 'balance') {
    add(MeshBuilder.CreateBox(`${item.id}-base`, { width: 1.1, height: 0.14, depth: 0.6 }, scene)).position.y = -0.42
    add(MeshBuilder.CreateCylinder(`${item.id}-post`, { height: 0.9, diameter: 0.12 }, scene))
    add(MeshBuilder.CreateBox(`${item.id}-beam`, { width: 1.2, height: 0.08, depth: 0.1 }, scene)).position.y = 0.42
  } else if (icon === 'microscope') {
    add(MeshBuilder.CreateBox(`${item.id}-base`, { width: 0.9, height: 0.14, depth: 0.6 }, scene)).position.y = -0.45
    add(MeshBuilder.CreateCylinder(`${item.id}-arm`, { height: 0.9, diameter: 0.12 }, scene)).rotation.z = 0.2
    add(MeshBuilder.CreateCylinder(`${item.id}-tube`, { height: 0.7, diameter: 0.24 }, scene), root, material).position.set(0.12, 0.45, 0)
  } else if (icon === 'slide') {
    add(MeshBuilder.CreateBox(`${item.id}-slide`, { width: 1.1, height: 0.06, depth: 0.5 }, scene), root, glass)
    add(MeshBuilder.CreateBox(`${item.id}-sample`, { width: 0.4, height: 0.08, depth: 0.3 }, scene)).position.y = 0.08
  } else if (icon === 'leaf') {
    add(MeshBuilder.CreateSphere(`${item.id}-leaf`, { diameter: 0.9 }, scene)).scaling.set(1.3, 0.12, 0.75)
    add(MeshBuilder.CreateCylinder(`${item.id}-stem`, { height: 0.5, diameter: 0.07 }, scene)).position.set(-0.55, -0.18, 0)
  } else if (icon === 'pendulum') {
    add(MeshBuilder.CreateBox(`${item.id}-stand`, { width: 0.12, height: 1.2, depth: 0.12 }, scene)).position.set(-0.4, 0, 0)
    add(MeshBuilder.CreateCylinder(`${item.id}-wire`, { height: 1, diameter: 0.03 }, scene)).position.set(-0.15, 0.1, 0)
    add(MeshBuilder.CreateSphere(`${item.id}-bob`, { diameter: 0.36 }, scene)).position.set(0.1, -0.4, 0)
  } else if (icon === 'spring') {
    for (let index = 0; index < 4; index += 1) {
      add(MeshBuilder.CreateTorus(`${item.id}-coil-${index}`, { diameter: 0.5, thickness: 0.07 }, scene)).position.y = -0.45 + index * 0.3
    }
  } else if (icon === 'battery') {
    add(MeshBuilder.CreateBox(`${item.id}-body`, { width: 0.9, height: 0.45, depth: 0.45 }, scene))
    add(MeshBuilder.CreateCylinder(`${item.id}-terminal`, { height: 0.12, diameter: 0.14 }, scene)).position.y = 0.28
  } else if (icon === 'resistor') {
    add(MeshBuilder.CreateCylinder(`${item.id}-body`, { height: 0.8, diameter: 0.24 }, scene)).rotation.z = Math.PI / 2
    add(MeshBuilder.CreateBox(`${item.id}-lead-left`, { width: 0.4, height: 0.04, depth: 0.04 }, scene)).position.x = -0.6
    add(MeshBuilder.CreateBox(`${item.id}-lead-right`, { width: 0.4, height: 0.04, depth: 0.04 }, scene)).position.x = 0.6
  } else if (icon === 'lens') {
    add(MeshBuilder.CreateSphere(`${item.id}-lens`, { diameter: 0.85 }, scene), root, glass).scaling.z = 0.28
  } else {
    add(MeshBuilder.CreateBox(`${item.id}-body`, { width: 0.7, height: 0.55, depth: 0.7 }, scene))
  }

  const shape = LIQUID_SHAPES[icon]
  const level = liquidLevelFromProps(item.props)
  if (shape && level > 0) {
    const height = Math.max(0.05, shape.maxHeight * (level / 100))
    const liquidMaterial = new StandardMaterial(`${item.id}-liquid-material`, scene)
    liquidMaterial.diffuseColor = liquidColor(item.props.liquidColor)
    liquidMaterial.emissiveColor = liquidMaterial.diffuseColor.scale(0.18)
    liquidMaterial.specularColor = new Color3(0.32, 0.32, 0.32)
    liquidMaterial.alpha = item.props.liquidColor === 'clear' ? 0.55 : 0.84
    const liquid = add(
      MeshBuilder.CreateCylinder(`${item.id}-liquid`, { height: 1, diameter: shape.diameter, tessellation: 20 }, scene),
      root,
      liquidMaterial,
    )
    liquid.position.y = shape.baseY + height / 2
    liquid.scaling.y = height
    liquid.metadata = { itemId: item.id, kind: 'liquid', baseScaleY: height }

    const bubbleMaterial = new StandardMaterial(`${item.id}-bubble-material`, scene)
    bubbleMaterial.diffuseColor = new Color3(0.92, 0.98, 1)
    bubbleMaterial.emissiveColor = new Color3(0.45, 0.65, 0.72)
    bubbleMaterial.alpha = 0.7
    for (let index = 0; index < 6; index += 1) {
      const bubble = add(MeshBuilder.CreateSphere(`${item.id}-bubble-${index}`, { diameter: 0.045 + (index % 3) * 0.012, segments: 6 }, scene), root, bubbleMaterial)
      bubble.position.set(((index % 3) - 1) * shape.diameter * 0.22, shape.baseY + 0.04, ((index % 2) - 0.5) * shape.diameter * 0.22)
      bubble.isVisible = false
      bubble.metadata = {
        kind: 'bubble',
        baseY: shape.baseY + 0.04,
        topY: Math.max(shape.baseY + 0.06, shape.baseY + height - 0.04),
        phase: index / 6,
      }
    }
  }

  const labelPlane = add(MeshBuilder.CreatePlane(`${item.id}-label`, { width: 1.25, height: 0.32 }, scene), root)
  labelPlane.position.y = 1.05
  labelPlane.billboardMode = 7
  const texture = new DynamicTexture(`${item.id}-label-texture`, { width: 512, height: 128 }, scene, false)
  texture.hasAlpha = true
  drawLabel(texture, label)
  const labelMaterial = new StandardMaterial(`${item.id}-label-material`, scene)
  labelMaterial.diffuseTexture = texture
  labelMaterial.emissiveColor = new Color3(1, 1, 1)
  labelMaterial.useAlphaFromDiffuseTexture = true
  ;(labelPlane as Mesh).material = labelMaterial

  root.getChildMeshes(false).forEach((mesh) => {
    mesh.metadata = { ...(mesh.metadata as Record<string, unknown> | null), itemId: item.id }
  })
  root.scaling.setAll(selected ? 1.08 : 1)
  return root
}

interface Bench3DProps {
  subject: Subject
  onError(error: unknown): void
}

export function Bench3D({ subject, onError }: Bench3DProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const engineRef = useRef<Engine | null>(null)
  const sceneRef = useRef<Scene | null>(null)
  const cameraRef = useRef<ArcRotateCamera | null>(null)
  const nodesRef = useRef(new Map<string, TransformNode>())
  const dragRef = useRef<{ id: string; startX: number; startZ: number; itemX: number; itemY: number } | null>(null)
  const pourRef = useRef<PourVisual | null>(null)
  const { t } = useTranslation()
  const items = useExperiment((state) => state.items)
  const selectedId = useExperiment((state) => state.selectedId)
  const zoom = useExperiment((state) => state.zoom)
  const runState = useExperiment((state) => state.runState)
  const runProgress = useExperiment((state) => state.runProgress)
  const simulationSpeed = useExperiment((state) => state.simulationSpeed)
  const pour = useExperiment((state) => state.pour)
  const itemsBySubject = useCatalog((state) => state.itemsBySubject)
  const types = useMemo(() => itemsBySubject[subject] ?? [], [itemsBySubject, subject])
  const runStateRef = useRef(runState)
  const runProgressRef = useRef(runProgress)
  const simulationSpeedRef = useRef(simulationSpeed)

  useEffect(() => {
    runStateRef.current = runState
  }, [runState])

  useEffect(() => {
    runProgressRef.current = runProgress
  }, [runProgress])

  useEffect(() => {
    simulationSpeedRef.current = simulationSpeed
  }, [simulationSpeed])

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return
    const nodes = nodesRef.current

    let engine: Engine
    try {
      engine = new Engine(canvas, true, { preserveDrawingBuffer: true, stencil: true }, true)
    } catch (error) {
      onError(error)
      return
    }
    engineRef.current = engine

    const scene = new Scene(engine)
    scene.clearColor = new Color4(0.86, 0.94, 0.9, 1)
    sceneRef.current = scene

    const camera = new ArcRotateCamera('camera', -Math.PI / 2.4, Math.PI / 3.2, 15, new Vector3(0, 0, 0), scene)
    camera.lowerRadiusLimit = 8
    camera.upperRadiusLimit = 24
    camera.lowerBetaLimit = 0.25
    camera.upperBetaLimit = Math.PI / 2.05
    camera.wheelPrecision = 28
    camera.attachControl(true)
    cameraRef.current = camera

    const light = new HemisphericLight('light', new Vector3(0.2, 1, 0.1), scene)
    light.intensity = 0.95
    light.groundColor = new Color3(0.45, 0.52, 0.48)

    const benchMaterial = new StandardMaterial('bench-material', scene)
    benchMaterial.diffuseColor = new Color3(0.48, 0.62, 0.52)
    benchMaterial.specularColor = new Color3(0.12, 0.12, 0.12)
    const bench = MeshBuilder.CreateBox('bench-top', { width: BENCH_WIDTH, height: 0.22, depth: BENCH_DEPTH }, scene)
    bench.position.y = -0.13
    bench.material = benchMaterial

    const floorMaterial = new StandardMaterial('floor-material', scene)
    floorMaterial.diffuseColor = new Color3(0.74, 0.82, 0.76)
    const floor = MeshBuilder.CreateGround('floor', { width: 30, height: 30 }, scene)
    floor.position.y = -0.42
    floor.material = floorMaterial

    const planeOrigin = new Vector3(0, 0, 0)
    const planeNormal = Vector3.Up()
    const groundPoint = () => {
      const ray = scene.createPickingRay(scene.pointerX, scene.pointerY, Matrix.Identity(), camera)
      const denominator = Vector3.Dot(ray.direction, planeNormal)
      if (Math.abs(denominator) < 0.0001) return null
      const distance = Vector3.Dot(planeOrigin.subtract(ray.origin), planeNormal) / denominator
      if (distance < 0) return null
      const point = ray.origin.add(ray.direction.scale(distance))
      return { x: point.x, z: point.z }
    }

    const onPointerDown = (event: PointerEvent) => {
      const pick = scene.pick(scene.pointerX, scene.pointerY, (mesh) => Boolean(meshFromNode(mesh as TransformNode)))
      const itemId = meshFromNode((pick?.pickedMesh as TransformNode | null) ?? null)
      if (!itemId) return
      const state = useExperiment.getState()
      const item = state.items.find((entry) => entry.id === itemId)
      const point = groundPoint()
      if (!item || !point) return
      state.selectItem(itemId)
      if (item.typeId === 'bunsen-burner' && (event as MouseEvent).detail >= 2) state.toggleBurner(item.id)
      dragRef.current = { id: itemId, startX: point.x, startZ: point.z, itemX: item.position.x, itemY: item.position.y }
      camera.detachControl()
      canvas.setPointerCapture?.(event.pointerId)
    }

    const onPointerMove = () => {
      const drag = dragRef.current
      if (!drag) return
      const point = groundPoint()
      if (!point) return
      useExperiment.getState().moveItem(drag.id, {
        x: clamp(drag.itemX + (point.x - drag.startX) * PX_PER_UNIT, 24, 688),
        y: clamp(drag.itemY + (point.z - drag.startZ) * PX_PER_UNIT, 24, 424),
      })
    }

    const releasePointer = () => {
      if (!dragRef.current) return
      dragRef.current = null
      camera.attachControl(true)
    }

    const pointerObserver = scene.onPointerObservable.add((info) => {
      if (info.type === PointerEventTypes.POINTERDOWN) onPointerDown(info.event as PointerEvent)
      if (info.type === PointerEventTypes.POINTERMOVE) onPointerMove()
      if (info.type === PointerEventTypes.POINTERUP) releasePointer()
    })
    window.addEventListener('pointerup', releasePointer)

    const onDragOver = (event: DragEvent) => event.preventDefault()
    const onDrop = (event: DragEvent) => {
      event.preventDefault()
      const typeId = event.dataTransfer?.getData(DND_MIME)
      if (!typeId) return
      const type = (itemsBySubject[subject] ?? []).find((entry) => entry.id === typeId)
      if (!type) return
      const rect = canvas.getBoundingClientRect()
      const world = canvasToWorld(
        ((event.clientX - rect.left) / rect.width) * BENCH_WIDTH * PX_PER_UNIT,
        ((event.clientY - rect.top) / rect.height) * BENCH_DEPTH * PX_PER_UNIT,
      )
      const position = worldToCanvas(world.x, world.z)
      useExperiment.getState().addItem(type, position)
    }
    canvas.addEventListener('dragover', onDragOver)
    canvas.addEventListener('drop', onDrop)

    let elapsed = 0
    engine.runRenderLoop(() => {
      elapsed += engine.getDeltaTime() / 1000
      const running = runStateRef.current === 'running'
      const speed = simulationSpeedRef.current
      const visual = pourRef.current

      if (visual) {
        const progress = clamp((Date.now() - visual.action.startedAt) / visual.action.duration, 0, 1)
        const tilt =
          progress < 0.18
            ? smoothstep(progress / 0.18)
            : progress > 0.88
              ? 1 - smoothstep((progress - 0.88) / 0.12)
              : 1
        visual.source.rotation.z = tilt * 1.05
        visual.source.position.y = visual.sourceBaseY + tilt * 0.08
        visual.source.computeWorldMatrix(true)

        const flowing = progress > 0.2 && progress < 0.9
        const mouth = Vector3.TransformCoordinates(new Vector3(0, 0.72, 0), visual.source.getWorldMatrix())
        const rim = visual.target.getAbsolutePosition().add(new Vector3(0, 0.46, 0))
        visual.particles.forEach((particle, index) => {
          particle.isVisible = flowing
          if (!flowing) return
          const offset = index / visual.particles.length
          const travel = (progress * 2.4 + offset) % 1
          const point = Vector3.Lerp(mouth, rim, travel)
          if (visual.action.phase === 'solid') {
            point.x += Math.sin(index * 7 + travel * 9) * 0.045
            point.z += Math.cos(index * 5 + travel * 7) * 0.03
            point.y -= 0.22 * travel * (1 - travel)
          }
          particle.position.copyFrom(point)
          particle.scaling.setAll(0.65 + 0.35 * Math.sin(travel * Math.PI))
        })

        if (visual.action.phase === 'liquid') {
          const fill = smoothstep((progress - 0.2) / 0.65)
          const scale = visual.startScale + (visual.endScale - visual.startScale) * fill
          visual.targetLiquid.scaling.y = Math.max(0.02, scale)
          visual.targetLiquid.position.y = visual.shape.baseY + visual.targetLiquid.scaling.y / 2
        }
      }

      scene.meshes.forEach((mesh) => {
        const metadata = mesh.metadata as
          | { kind?: string; baseScaleY?: number; intensity?: number; baseY?: number; topY?: number; phase?: number }
          | null
        if (metadata?.kind === 'liquid' && typeof metadata.baseScaleY === 'number') {
          if (visual && mesh === visual.targetLiquid) return
          mesh.scaling.y = running ? metadata.baseScaleY * (1 + 0.05 * Math.sin(elapsed * 8)) : metadata.baseScaleY
        }
        if (metadata?.kind === 'flame' && typeof metadata.baseScaleY === 'number' && mesh.isVisible) {
          const intensity = typeof metadata.intensity === 'number' ? metadata.intensity : 1
          mesh.scaling.y = running
            ? metadata.baseScaleY * (1 + 0.22 * intensity * Math.sin(elapsed * 14 * speed))
            : metadata.baseScaleY
        }
        if (
          metadata?.kind === 'bubble' &&
          typeof metadata.baseY === 'number' &&
          typeof metadata.topY === 'number' &&
          typeof metadata.phase === 'number'
        ) {
          mesh.isVisible = running && runProgressRef.current > 0
          if (mesh.isVisible) {
            const cycle = (elapsed * (0.35 + speed * 0.12) + metadata.phase) % 1
            mesh.position.y = metadata.baseY + cycle * (metadata.topY - metadata.baseY)
            mesh.scaling.setAll(0.7 + 0.4 * Math.sin(cycle * Math.PI))
          }
        }
      })
      scene.render()
    })
    const resize = () => engine.resize()
    window.addEventListener('resize', resize)

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointerup', releasePointer)
      canvas.removeEventListener('dragover', onDragOver)
      canvas.removeEventListener('drop', onDrop)
      scene.onPointerObservable.remove(pointerObserver)
      disposePourVisual(pourRef.current)
      pourRef.current = null
      scene.dispose()
      engine.dispose()
      engineRef.current = null
      sceneRef.current = null
      cameraRef.current = null
      nodes.clear()
    }
  }, [itemsBySubject, onError, subject])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const nodes = nodesRef.current
    const ids = new Set(items.map((item) => item.id))

    nodes.forEach((node, id) => {
      if (!ids.has(id)) {
        node.dispose(false, true)
        nodes.delete(id)
      }
    })

    items.forEach((item) => {
      const type = types.find((entry) => entry.id === item.typeId)
      const position = canvasToWorld(item.position.x, item.position.y)
      const label = item.label || (type ? t(type.nameKey) : item.typeId)
      const signature = JSON.stringify(item.props)
      let node = nodes.get(item.id)
      const currentSignature = (node?.metadata as { signature?: string } | null)?.signature
      if (!node || currentSignature !== signature) {
        node?.dispose(false, true)
        node = buildItem(scene, item, type, label, item.id === selectedId, signature)
        nodes.set(item.id, node)
      }
      node.position.set(position.x, numberProp(item.props, 'placementY', 0.35), position.z)
      node.rotation.y = (item.rotation * Math.PI) / 180
      node.scaling.setAll(item.id === selectedId ? 1.08 : 1)
      node.getChildMeshes(false).forEach((mesh) => {
        if (mesh.name.endsWith('-label') && mesh.material instanceof StandardMaterial) {
          const material = mesh.material
          const texture = material.diffuseTexture
          if (texture instanceof DynamicTexture) drawLabel(texture, label)
        }
      })
    })
  }, [items, selectedId, t, types])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return

    const previous = pourRef.current
    if (previous && (!pour || previous.action.id !== pour.id)) {
      disposePourVisual(previous)
      pourRef.current = null
    }
    if (!pour || pourRef.current) return

    const targetItem = items.find((item) => item.id === pour.targetId)
    const targetNode = nodesRef.current.get(pour.targetId)
    const type = types.find((entry) => entry.id === targetItem?.typeId)
    const shape = type ? LIQUID_SHAPES[type.icon] : undefined
    if (!targetItem || !targetNode || !shape) return

    const reagentColor = Color3.FromHexString(pour.color)
    const existingLiquid = targetNode
      .getChildMeshes(false)
      .find((mesh) => (mesh.metadata as { kind?: string } | null)?.kind === 'liquid') as Mesh | undefined
    let targetLiquid = existingLiquid
    let temporaryLiquid: Mesh | null = null

    if (!targetLiquid) {
      const liquidMaterial = new StandardMaterial(`${pour.id}-liquid-material`, scene)
      liquidMaterial.diffuseColor = liquidColor(targetItem.props.liquidColor)
      liquidMaterial.emissiveColor = liquidMaterial.diffuseColor.scale(0.18)
      liquidMaterial.specularColor = new Color3(0.32, 0.32, 0.32)
      liquidMaterial.alpha = targetItem.props.liquidColor === 'clear' ? 0.55 : 0.84
      targetLiquid = MeshBuilder.CreateCylinder(`${pour.id}-liquid`, { height: 1, diameter: shape.diameter, tessellation: 20 }, scene)
      targetLiquid.parent = targetNode
      targetLiquid.material = liquidMaterial
      targetLiquid.position.y = shape.baseY + 0.01
      targetLiquid.scaling.y = 0.02
      targetLiquid.metadata = { kind: 'liquid', baseScaleY: 0.02 }
      temporaryLiquid = targetLiquid
    }

    const startLevel = liquidLevelFromProps(targetItem.props)
    const capacity = numberProp(targetItem.props, 'capacity', 250)
    const endLevel =
      pour.phase === 'liquid' ? clamp(startLevel + (pour.amount / (capacity > 0 ? capacity : 250)) * 100, 0, 100) : startLevel
    const startScale = Math.max(0.02, shape.maxHeight * (startLevel / 100))
    const endScale = Math.max(0.02, shape.maxHeight * (endLevel / 100))

    const source = new TransformNode(`pour-source-${pour.id}`, scene)
    source.position.copyFrom(targetNode.position.add(new Vector3(1.7, 1.1, 0)))

    const bottleMaterial = new StandardMaterial(`${pour.id}-bottle-material`, scene)
    bottleMaterial.diffuseColor = new Color3(0.82, 0.92, 0.95)
    bottleMaterial.emissiveColor = reagentColor.scale(0.12)
    bottleMaterial.specularColor = new Color3(0.42, 0.42, 0.42)
    bottleMaterial.alpha = 0.52

    const fillMaterial = new StandardMaterial(`${pour.id}-fill-material`, scene)
    fillMaterial.diffuseColor = reagentColor
    fillMaterial.emissiveColor = reagentColor.scale(0.22)
    fillMaterial.specularColor = new Color3(0.25, 0.25, 0.25)
    fillMaterial.alpha = pour.phase === 'liquid' ? 0.88 : 1

    const body = MeshBuilder.CreateCylinder(`${pour.id}-bottle-body`, { height: 0.9, diameter: 0.42, tessellation: 16 }, scene)
    body.parent = source
    body.material = bottleMaterial

    const contents = MeshBuilder.CreateCylinder(
      `${pour.id}-bottle-contents`,
      { height: pour.phase === 'liquid' ? 0.42 : 0.5, diameter: 0.35, tessellation: 16 },
      scene,
    )
    contents.parent = source
    contents.material = fillMaterial
    contents.position.y = -0.12

    const neck = MeshBuilder.CreateCylinder(`${pour.id}-bottle-neck`, { height: 0.34, diameter: 0.17 }, scene)
    neck.parent = source
    neck.material = bottleMaterial
    neck.position.y = 0.53

    const cap = MeshBuilder.CreateCylinder(`${pour.id}-bottle-cap`, { height: 0.12, diameter: 0.22 }, scene)
    cap.parent = source
    cap.material = fillMaterial
    cap.position.y = 0.73

    const labelPlane = MeshBuilder.CreatePlane(`${pour.id}-bottle-label`, { width: 0.66, height: 0.16 }, scene)
    labelPlane.parent = source
    labelPlane.position.set(0, -0.08, 0.22)
    labelPlane.billboardMode = 7
    const labelTexture = new DynamicTexture(`${pour.id}-label-texture`, { width: 512, height: 128 }, scene, false)
    labelTexture.hasAlpha = true
    drawLabel(labelTexture, pour.label)
    const labelMaterial = new StandardMaterial(`${pour.id}-label-material`, scene)
    labelMaterial.diffuseTexture = labelTexture
    labelMaterial.emissiveColor = new Color3(1, 1, 1)
    labelMaterial.useAlphaFromDiffuseTexture = true
    labelPlane.material = labelMaterial

    const particleMaterial = new StandardMaterial(`${pour.id}-particle-material`, scene)
    particleMaterial.diffuseColor = reagentColor
    particleMaterial.emissiveColor = reagentColor.scale(0.35)
    particleMaterial.specularColor = new Color3(0.15, 0.15, 0.15)
    particleMaterial.alpha = pour.phase === 'liquid' ? 0.9 : 1

    const particles: Mesh[] = []
    for (let index = 0; index < 12; index += 1) {
      const particle = MeshBuilder.CreateSphere(
        `${pour.id}-particle-${index}`,
        { diameter: pour.phase === 'liquid' ? 0.075 : 0.055 + (index % 3) * 0.012, segments: 6 },
        scene,
      )
      particle.material = particleMaterial
      particle.isVisible = false
      particles.push(particle)
    }

    pourRef.current = {
      action: pour,
      source,
      sourceBaseY: source.position.y,
      particles,
      particleMaterial,
      target: targetNode,
      targetLiquid,
      temporaryLiquid,
      startScale,
      endScale,
      shape,
    }
  }, [items, pour, types])

  useEffect(() => {
    const camera = cameraRef.current
    if (camera) camera.radius = 15 / zoom
  }, [zoom])

  return <canvas ref={canvasRef} className="h-full w-full touch-none outline-none" aria-label="3D experiment bench" />
}
