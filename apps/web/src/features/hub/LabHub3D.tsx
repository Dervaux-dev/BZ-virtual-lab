import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import '@babylonjs/core/Culling/ray'
import '@babylonjs/loaders/glTF'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'

export type DepartmentId = 'chemistry' | 'biology' | 'physics'
export const DEPARTMENT_IDS: DepartmentId[] = ['chemistry', 'biology', 'physics']

export interface LabHub3DProps {
  selected: DepartmentId
  labels: Record<DepartmentId, string>
  onSelect(id: DepartmentId): void
  onEnter(id: DepartmentId): void
  onUnavailable(): void
}

interface HubMeta {
  department?: DepartmentId
  kind?: string
  phase?: number
  radius?: number
  angle?: number
  speed?: number
}

interface StationVisual {
  id: DepartmentId
  root: TransformNode
  rimMat: StandardMaterial
  haloMat: StandardMaterial
  ringNode: TransformNode
  labelPlane: Mesh
  baseY: number
  phase: number
}

const STATIONS: Record<
  DepartmentId,
  { x: number; z: number; rot: number; color: string; accent: string; phase: number }
> = {
  chemistry: { x: -4.15, z: 0.7, rot: -0.24, color: '#f59e0b', accent: '#fbbf24', phase: 0 },
  biology: { x: 0, z: 2.95, rot: 0, color: '#22c55e', accent: '#86efac', phase: 1.7 },
  physics: { x: 4.15, z: 0.7, rot: 0.24, color: '#38bdf8', accent: '#7dd3fc', phase: 3.1 },
}

function seeded(seed: number): number {
  const value = Math.sin(seed * 127.1 + 311.7) * 43758.5453
  return value - Math.floor(value)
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

function drawStationLabel(texture: DynamicTexture, text: string, accent: string): void {
  const width = 512
  const height = 144
  const ctx = texture.getContext() as unknown as CanvasRenderingContext2D
  ctx.clearRect(0, 0, width, height)
  roundRect(ctx, 10, 20, width - 20, height - 40, 34)
  ctx.fillStyle = 'rgba(4, 11, 22, 0.9)'
  ctx.fill()
  ctx.strokeStyle = accent
  ctx.lineWidth = 5
  ctx.stroke()
  ctx.beginPath()
  ctx.arc(62, height / 2, 17, 0, Math.PI * 2)
  ctx.fillStyle = accent
  ctx.fill()
  ctx.fillStyle = '#f8fafc'
  ctx.font = 'bold 52px Arial'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text.toUpperCase(), width / 2 + 24, height / 2 + 3)
  texture.update(false)
}

export function LabHub3D({ selected, labels, onSelect, onEnter, onUnavailable }: LabHub3DProps) {
  const { t } = useTranslation()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const selectedRef = useRef(selected)
  const labelsRef = useRef(labels)
  const callbacksRef = useRef({ onSelect, onEnter, onUnavailable })
  const redrawLabelsRef = useRef<((next: Record<DepartmentId, string>) => void) | null>(null)

  selectedRef.current = selected
  labelsRef.current = labels
  callbacksRef.current = { onSelect, onEnter, onUnavailable }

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
      console.warn('3D lab hub could not start', error)
      callbacksRef.current.onUnavailable()
      return
    }

    let scene: Scene | null = null
    let resizeObserver: ResizeObserver | null = null

    try {
      const activeScene = new Scene(engine)
      scene = activeScene
      activeScene.clearColor = new Color4(0.014, 0.027, 0.052, 1)

      const aspect = canvas.clientWidth / Math.max(1, canvas.clientHeight)
      const initialRadius = aspect < 0.85 ? 21 : aspect < 1.25 ? 17.6 : 14.8
      const camera = new ArcRotateCamera(
        'hub-camera',
        -Math.PI / 2,
        1.12,
        initialRadius,
        new Vector3(0, 1.42, 1.05),
        activeScene,
      )
      camera.lowerRadiusLimit = initialRadius * 0.58
      camera.upperRadiusLimit = initialRadius * 1.6
      camera.lowerBetaLimit = 0.62
      camera.upperBetaLimit = 1.43
      camera.wheelPrecision = 38
      camera.pinchPrecision = 72
      camera.panningSensibility = 0
      camera.inertia = 0.82
      camera.attachControl(true)

      const hemi = new HemisphericLight('hub-fill', new Vector3(0.1, 1, -0.35), activeScene)
      hemi.intensity = 0.78
      hemi.diffuse = new Color3(0.76, 0.86, 1)
      hemi.groundColor = new Color3(0.08, 0.12, 0.2)

      const makeMat = (
        name: string,
        hex: string,
        options: {
          alpha?: number
          specular?: number
          emissive?: number
          doubleSided?: boolean
          unlit?: boolean
        } = {},
      ): StandardMaterial => {
        const material = new StandardMaterial(name, activeScene)
        const color = Color3.FromHexString(hex)
        material.diffuseColor = color
        material.specularColor = new Color3(1, 1, 1).scale(options.specular ?? 0.25)
        material.emissiveColor = color.scale(options.emissive ?? 0.03)
        if (options.alpha !== undefined) material.alpha = options.alpha
        if (options.doubleSided || (options.alpha !== undefined && options.alpha < 1)) {
          material.backFaceCulling = false
        }
        if (options.unlit) material.disableLighting = true
        return material
      }

      const matFloor = makeMat('hub-floor', '#081426', { specular: 0.32, emissive: 0.015 })
      const matGraphite = makeMat('hub-graphite', '#122036', { specular: 0.4, emissive: 0.02 })
      const matDeck = makeMat('hub-deck', '#16304c', { specular: 0.38, emissive: 0.04 })
      const matMetal = makeMat('hub-metal', '#9fb0c6', { specular: 0.75, emissive: 0.03 })
      const matGlass = makeMat('hub-glass', '#bfe6ff', {
        alpha: 0.3,
        specular: 0.9,
        emissive: 0.06,
        doubleSided: true,
      })
      const matGlassClear = makeMat('hub-glass-clear', '#d8f1ff', {
        alpha: 0.2,
        specular: 0.95,
        emissive: 0.04,
        doubleSided: true,
      })

      // ------------------------------------------------------------ helpers
      const box = (
        name: string,
        size: { width: number; height: number; depth: number },
        position: [number, number, number],
        material: StandardMaterial,
        parent?: TransformNode,
        rotation?: [number, number, number],
      ): Mesh => {
        const mesh = MeshBuilder.CreateBox(name, size, activeScene)
        mesh.position.set(position[0], position[1], position[2])
        if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2])
        mesh.material = material
        if (parent) mesh.parent = parent
        return mesh
      }

      const cyl = (
        name: string,
        dims: { diameterTop?: number; diameterBottom?: number; diameter?: number; height: number },
        position: [number, number, number],
        material: StandardMaterial,
        parent?: TransformNode,
        rotation?: [number, number, number],
      ): Mesh => {
        const mesh = MeshBuilder.CreateCylinder(name, { tessellation: 30, ...dims }, activeScene)
        mesh.position.set(position[0], position[1], position[2])
        if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2])
        mesh.material = material
        if (parent) mesh.parent = parent
        return mesh
      }

      const sphere = (
        name: string,
        diameter: number,
        position: [number, number, number],
        material: StandardMaterial,
        parent?: TransformNode,
        segments = 20,
      ): Mesh => {
        const mesh = MeshBuilder.CreateSphere(name, { diameter, segments }, activeScene)
        mesh.position.set(position[0], position[1], position[2])
        mesh.material = material
        if (parent) mesh.parent = parent
        return mesh
      }

      const torus = (
        name: string,
        diameter: number,
        thickness: number,
        position: [number, number, number],
        material: StandardMaterial,
        parent?: TransformNode,
        rotation?: [number, number, number],
      ): Mesh => {
        const mesh = MeshBuilder.CreateTorus(
          name,
          { diameter, thickness, tessellation: 56 },
          activeScene,
        )
        mesh.position.set(position[0], position[1], position[2])
        if (rotation) mesh.rotation.set(rotation[0], rotation[1], rotation[2])
        mesh.material = material
        if (parent) mesh.parent = parent
        return mesh
      }

      const tube = (
        name: string,
        points: Array<[number, number, number]>,
        radius: number,
        material: StandardMaterial,
        parent?: TransformNode,
      ): Mesh => {
        const path = points.map(([x, y, z]) => new Vector3(x, y, z))
        const mesh = MeshBuilder.CreateTube(name, { path, radius, tessellation: 10, cap: Mesh.CAP_ALL }, activeScene)
        mesh.material = material
        if (parent) mesh.parent = parent
        return mesh
      }

      // ------------------------------------------------------ environment
      const floor = MeshBuilder.CreateDisc('hub-floor-disc', { radius: 34, tessellation: 72 }, activeScene)
      floor.rotation.x = Math.PI / 2
      floor.position.set(0, -0.02, 0)
      floor.material = matFloor
      floor.isPickable = false

      const ringMatA = makeMat('hub-ring-cyan', '#1e6b8c', { emissive: 0.65, specular: 0.2, alpha: 0.65 })
      const ringMatB = makeMat('hub-ring-violet', '#5b4b9e', { emissive: 0.6, specular: 0.2, alpha: 0.55 })
      ;[
        { diameter: 8.6, mat: ringMatA, y: 0.012 },
        { diameter: 12.8, mat: ringMatB, y: 0.012 },
        { diameter: 17.2, mat: ringMatA, y: 0.012 },
      ].forEach((ring, index) => {
        const mesh = torus(`hub-floor-ring-${index}`, ring.diameter, 0.045, [0, ring.y, 0.8], ring.mat)
        mesh.isPickable = false
      })

      // Ambient dust / star points.
      const dustMat = makeMat('hub-dust', '#7dd3fc', { emissive: 0.9, specular: 0, alpha: 0.7 })
      const dust: Array<{ mesh: Mesh; baseY: number; phase: number }> = []
      for (let index = 0; index < 26; index += 1) {
        const angle = seeded(index * 3.1) * Math.PI * 2
        const radius = 6.5 + seeded(index * 5.3 + 2) * 8.5
        const x = Math.cos(angle) * radius
        const z = Math.sin(angle) * radius + 0.6
        const baseY = 1.2 + seeded(index * 7.7 + 4) * 5.4
        const mesh = sphere(`hub-dust-${index}`, 0.055 + seeded(index + 9) * 0.06, [x, baseY, z], dustMat)
        mesh.isPickable = false
        dust.push({ mesh, baseY, phase: seeded(index * 11.3) * Math.PI * 2 })
      }

      // Central medallion between the stations.
      const medallion = cyl(
        'hub-medallion',
        { diameter: 2.1, height: 0.08 },
        [0, 0.03, 0.42],
        matGraphite,
      )
      medallion.isPickable = false
      const medallionRingMat = makeMat('hub-medallion-ring', '#8b5cf6', { emissive: 0.8, specular: 0.2 })
      const medallionRing = torus('hub-medallion-ring', 1.9, 0.06, [0, 0.075, 0.42], medallionRingMat)
      medallionRing.isPickable = false
      const medallionCoreMat = makeMat('hub-medallion-core', '#22d3ee', { emissive: 0.55, specular: 0.3 })
      const medallionCore = cyl('hub-medallion-core', { diameter: 0.85, height: 0.04 }, [0, 0.085, 0.42], medallionCoreMat)
      medallionCore.isPickable = false

      const coreMat = makeMat('hub-core', '#a78bfa', { emissive: 0.95, specular: 0.4 })
      const core = MeshBuilder.CreatePolyhedron('hub-core-gem', { type: 1, size: 0.3 }, activeScene)
      core.position.set(0, 1.25, 0.42)
      core.material = coreMat
      core.isPickable = false
      const coreRingMat = makeMat('hub-core-ring', '#22d3ee', { emissive: 0.8, specular: 0.2, alpha: 0.6 })
      const coreRingA = torus('hub-core-ring-a', 1.0, 0.035, [0, 1.25, 0.42], coreRingMat)
      const coreRingB = torus('hub-core-ring-b', 1.3, 0.03, [0, 1.25, 0.42], coreRingMat, undefined, [1.2, 0.4, 0])
      coreRingA.isPickable = false
      coreRingB.isPickable = false

      // Light paths from the hub to each department pad.
      ;(Object.keys(STATIONS) as DepartmentId[]).forEach((id) => {
        const pos = STATIONS[id]
        const dx = pos.x
        const dz = pos.z - 0.42
        const length = Math.hypot(dx, dz) - 1.55
        const midX = dx * (0.5 + 0.6 / Math.hypot(dx, dz))
        const midZ = 0.42 + dz * (0.5 - 0.15 / Math.hypot(dx, dz))
        const pathMat = makeMat(`hub-path-${id}`, pos.color, { emissive: 0.5, specular: 0.1, alpha: 0.38 })
        const line = box(
          `hub-path-line-${id}`,
          { width: 0.07, height: 0.015, depth: Math.max(0.4, length) },
          [midX, 0.005, midZ],
          pathMat,
          undefined,
          [0, Math.atan2(dx, dz), 0],
        )
        line.isPickable = false
      })

      // Floating holo rings above stations and animations.
      const animators: Array<(elapsed: number, dt: number) => void> = []
      const stationVisuals: StationVisual[] = []
      const labelUpdaters: Array<(text: string) => void> = []
      const floorY = 0.27

      DEPARTMENT_IDS.forEach((id) => {
        const pos = STATIONS[id]
        const root = new TransformNode(`station-${id}`, activeScene)
        root.position.set(pos.x, 0, pos.z)
        root.rotation.y = pos.rot

        // Common station pad.
        cyl(`${id}-pad`, { diameter: 3.2, height: 0.22 }, [0, 0.11, 0], matGraphite, root)
        cyl(`${id}-pad-deck`, { diameter: 2.72, height: 0.08 }, [0, 0.235, 0], matDeck, root)
        const rimMat = makeMat(`${id}-pad-rim`, pos.color, { emissive: 0.55, specular: 0.3 })
        torus(`${id}-pad-rim-ring`, 3.22, 0.09, [0, 0.205, 0], rimMat, root)
        const glowMat = makeMat(`${id}-pad-glow`, pos.color, { emissive: 0.4, specular: 0.1, alpha: 0.4 })
        torus(`${id}-pad-glow-ring`, 3.72, 0.05, [0, 0.02, 0], glowMat, root)

        // Floating halo with orbiting beads.
        const haloMat = makeMat(`${id}-halo`, pos.color, { emissive: 0.6, specular: 0.2, alpha: 0.45, doubleSided: true })
        const ringNode = new TransformNode(`${id}-halo-node`, activeScene)
        ringNode.parent = root
        ringNode.position.set(0, 3.45, 0)
        torus(`${id}-halo-ring`, 2.75, 0.04, [0, 0, 0], haloMat, ringNode)
        const beadMat = makeMat(`${id}-halo-bead`, pos.accent, { emissive: 1.0, specular: 0.2 })
        for (let beadIndex = 0; beadIndex < 4; beadIndex += 1) {
          const angle = (beadIndex * Math.PI) / 2
          sphere(
            `${id}-halo-bead-${beadIndex}`,
            0.11,
            [Math.cos(angle) * 1.375, 0, Math.sin(angle) * 1.375],
            beadMat,
            ringNode,
            10,
          )
        }

        const light = new PointLight(`${id}-light`, new Vector3(pos.x, 2.6, pos.z - 0.65), activeScene)
        light.intensity = 0.95
        light.diffuse = Color3.FromHexString(pos.color)
        light.range = 6.5

        // ------------------------------------------------------- chemistry
        if (id === 'chemistry') {
          const matAmber = makeMat('chem-liquid-amber', '#f59e0b', {
            alpha: 0.86,
            emissive: 0.36,
            specular: 0.5,
            doubleSided: true,
          })
          const matTeal = makeMat('chem-liquid-teal', '#2dd4bf', {
            alpha: 0.86,
            emissive: 0.32,
            specular: 0.5,
            doubleSided: true,
          })
          const matRose = makeMat('chem-liquid-rose', '#fb7185', {
            alpha: 0.86,
            emissive: 0.3,
            specular: 0.5,
            doubleSided: true,
          })
          const matMark = makeMat('chem-mark', '#e2e8f0', { emissive: 0.35, specular: 0.2 })
          const matBubble = makeMat('chem-bubble', '#fde68a', { emissive: 1.0, specular: 0.3 })

          // Imported CC0 glassware replaces the matching blockout meshes while
          // keeping the station's animated liquid and click-to-enter metadata.
          const addChemAsset = (
            filename: string,
            scale: number,
            position: Vector3,
            replacedNames: string[],
          ): void => {
            void SceneLoader.ImportMeshAsync('', '/models/', filename, activeScene)
              .then((result) => {
                if (activeScene.isDisposed) {
                  result.meshes.forEach((mesh) => mesh.dispose(false, true))
                  return
                }
                const gltfRoot = result.meshes.find((mesh) => mesh.name === '__root__')
                if (!gltfRoot) return
                gltfRoot.parent = root
                gltfRoot.scaling.setAll(scale)
                gltfRoot.position.copyFrom(position)
                gltfRoot.getChildMeshes(false).forEach((mesh) => {
                  mesh.metadata = { department: 'chemistry', kind: 'imported-equipment' } satisfies HubMeta
                  mesh.isPickable = true
                })
                activeScene.meshes
                  .filter((mesh) => replacedNames.includes(mesh.name))
                  .forEach((mesh) => (mesh.isVisible = false))
                activeScene.materials
                  .filter((material) => /liquid_amber/i.test(material.name))
                  .forEach((material) => (material.alpha = 0))
              })
              .catch((error: unknown) => {
                console.warn(`CC0 chemistry model ${filename} failed to load; keeping the station blockout`, error)
              })
          }
          addChemAsset(
            'round-bottom-flask.glb',
            11.3,
            new Vector3(0.1, floorY, -0.35),
            ['chem-flask', 'chem-flask-neck', 'chem-flask-lip'],
          )
          addChemAsset(
            'beaker-250-ml.glb',
            8.6,
            new Vector3(-0.98, floorY, 0.28),
            ['chem-beaker', 'chem-beaker-rim'],
          )
          addChemAsset(
            'graduated-cylinder.glb',
            3,
            new Vector3(1.22, floorY, 0.78),
            [],
          )

          // Retort stand with clamp.
          box('chem-stand-base', { width: 0.62, height: 0.08, depth: 0.46 }, [-0.68, floorY + 0.04, -0.35], matGraphite, root)
          cyl('chem-stand-rod', { diameter: 0.065, height: 1.9 }, [-0.68, floorY + 0.99, -0.35], matMetal, root)
          box('chem-clamp-arm', { width: 0.62, height: 0.055, depth: 0.06 }, [-0.36, floorY + 1.4, -0.35], matMetal, root)
          torus('chem-clamp-ring', 0.34, 0.045, [0.1, floorY + 1.4, -0.35], matMetal, root)

          // Round-bottom flask with amber liquid.
          sphere('chem-flask', 1.02, [0.1, floorY + 0.55, -0.35], matGlass, root, 26)
          sphere('chem-flask-liquid', 0.86, [0.1, floorY + 0.46, -0.35], matAmber, root, 24)
          cyl('chem-flask-neck', { diameter: 0.25, height: 0.64 }, [0.1, floorY + 1.32, -0.35], matGlass, root)
          torus('chem-flask-lip', 0.3, 0.05, [0.1, floorY + 1.64, -0.35], matGlass, root)

          const bubbles: Array<{ mesh: Mesh; phase: number; radius: number; angle: number }> = []
          for (let index = 0; index < 7; index += 1) {
            const bubble = sphere(
              `chem-bubble-${index}`,
              0.075 + seeded(index * 2.3) * 0.035,
              [0.1, floorY + 0.4, -0.35],
              matBubble,
              root,
              10,
            )
            const meta: HubMeta = {
              department: 'chemistry',
              kind: 'bubble',
              phase: seeded(index * 4.1 + 1),
              radius: 0.14 + seeded(index * 6.7) * 0.16,
              angle: seeded(index * 8.3) * Math.PI * 2,
            }
            bubble.metadata = meta
            bubbles.push({
              mesh: bubble,
              phase: meta.phase ?? 0,
              radius: meta.radius ?? 0.2,
              angle: meta.angle ?? 0,
            })
          }
          animators.push((elapsed) => {
            bubbles.forEach((bubble) => {
              const cycle = (elapsed * 0.32 + bubble.phase) % 1
              const angle = bubble.angle + elapsed * 0.5
              bubble.mesh.position.set(
                0.1 + Math.cos(angle) * bubble.radius * (0.5 + cycle * 0.6),
                floorY + 0.14 + cycle * 0.58,
                -0.35 + Math.sin(angle) * bubble.radius * (0.5 + cycle * 0.6),
              )
              bubble.mesh.scaling.setAll(0.75 + cycle * 0.45)
              bubble.mesh.isVisible = cycle < 0.94
            })
          })

          // Beaker with teal solution and graduation marks.
          cyl('chem-beaker', { diameter: 0.78, height: 0.86 }, [-0.98, floorY + 0.43, 0.28], matGlass, root, undefined)
          cyl('chem-beaker-liquid', { diameter: 0.68, height: 0.5 }, [-0.98, floorY + 0.32, 0.28], matTeal, root)
          torus('chem-beaker-rim', 0.78, 0.045, [-0.98, floorY + 0.86, 0.28], matGlass, root)
          for (let mark = 0; mark < 4; mark += 1) {
            box(
              `chem-beaker-mark-${mark}`,
              { width: 0.16 - mark * 0.015, height: 0.018, depth: 0.014 },
              [-1.13, floorY + 0.24 + mark * 0.17, 0.28 - 0.335],
              matMark,
              root,
            )
          }

          // Test-tube rack.
          box('chem-rack', { width: 0.84, height: 0.12, depth: 0.34 }, [0.28, floorY + 0.06, -1.05], matGraphite, root)
          const tubeColors = [matAmber, matTeal, matRose]
          tubeColors.forEach((liquidMat, index) => {
            const x = 0.08 + index * 0.2
            cyl(`chem-tube-${index}`, { diameter: 0.17, height: 0.62 }, [x, floorY + 0.48, -1.05], matGlass, root)
            cyl(`chem-tube-liquid-${index}`, { diameter: 0.135, height: 0.34 }, [x, floorY + 0.33, -1.05], liquidMat, root)
            torus(`chem-tube-lip-${index}`, 0.17, 0.025, [x, floorY + 0.79, -1.05], matGlass, root)
          })

          // Liebig condenser leaning beside the flask.
          const tilt = 0.92
          cyl('chem-condenser', { diameter: 0.3, height: 1.15 }, [1.16, floorY + 1.02, 0.02], matGlass, root, [0, 0, tilt])
          cyl('chem-condenser-inner', { diameter: 0.13, height: 1.06 }, [1.16, floorY + 1.02, 0.02], matTeal, root, [0, 0, tilt])
          cyl('chem-condenser-nozzle-a', { diameter: 0.085, height: 0.3 }, [0.86, floorY + 1.46, 0.02], matGlassClear, root, [0, 0, 0.18])
          cyl('chem-condenser-nozzle-b', { diameter: 0.085, height: 0.3 }, [1.46, floorY + 0.58, 0.02], matGlassClear, root, [0, 0, 0.18])
        }

        // --------------------------------------------------------- biology
        if (id === 'biology') {
          const matMint = makeMat('bio-body', '#d1fae5', { specular: 0.4, emissive: 0.08 })
          const matMintAccent = makeMat('bio-body-accent', '#6ee7b7', { specular: 0.35, emissive: 0.12 })
          const matLeaf = makeMat('bio-leaf', '#4ade80', { specular: 0.32, emissive: 0.28 })
          const matStem = makeMat('bio-stem', '#15803d', { specular: 0.3, emissive: 0.14 })
          const matPot = makeMat('bio-pot', '#334155', { specular: 0.35, emissive: 0.04 })
          const matSpecimen = makeMat('bio-specimen', '#4ade80', { emissive: 1.15, specular: 0.2 })
          const matFirefly = makeMat('bio-firefly', '#bbf7d0', { emissive: 1.05, specular: 0.2, alpha: 0.9 })

          // Compound microscope.
          box('bio-base', { width: 1.16, height: 0.2, depth: 0.88 }, [0.12, floorY + 0.1, 0.1], matMint, root)
          box('bio-base-trim', { width: 1.2, height: 0.05, depth: 0.92 }, [0.12, floorY + 0.025, 0.1], matGraphite, root)
          box('bio-pillar', { width: 0.32, height: 1.38, depth: 0.32 }, [0.12, floorY + 0.95, 0.42], matMint, root)
          box('bio-pillar-spine', { width: 0.12, height: 1.16, depth: 0.05 }, [0.12, floorY + 0.93, 0.6], matMintAccent, root)
          box('bio-head', { width: 0.78, height: 0.36, depth: 0.6 }, [0.12, floorY + 1.78, 0.24], matMint, root)
          cyl('bio-eyepiece', { diameter: 0.26, height: 0.58 }, [0.12, floorY + 2.18, 0.06], matGraphite, root, [-0.35, 0, 0])
          cyl('bio-eyepiece-cup', { diameter: 0.32, height: 0.13 }, [0.12, floorY + 2.44, -0.03], matMintAccent, root, [-0.35, 0, 0])
          cyl('bio-turret', { diameter: 0.52, height: 0.12 }, [0.12, floorY + 1.55, -0.02], matGraphite, root)
          ;[
            [0.12 - 0.19, floorY + 1.34, -0.02, 0.34],
            [0.12 + 0.19, floorY + 1.34, -0.02, 0.34],
            [0.12, floorY + 1.3, -0.17, 0.38],
          ].forEach(([x, y, z, height], index) => {
            cyl(`bio-objective-${index}`, { diameter: 0.14, height }, [x, y, z], matMetal, root)
            cyl(`bio-objective-band-${index}`, { diameter: 0.155, height: 0.06 }, [x, y - height / 2 + 0.05, z], matMintAccent, root)
          })
          box('bio-stage', { width: 1.0, height: 0.1, depth: 0.82 }, [0.12, floorY + 1.02, -0.08], matGraphite, root)
          box('bio-slide', { width: 0.62, height: 0.03, depth: 0.28 }, [0.12, floorY + 1.085, -0.12], matGlassClear, root)
          const specimen = box('bio-specimen', { width: 0.34, height: 0.022, depth: 0.18 }, [0.12, floorY + 1.105, -0.12], matSpecimen, root)
          specimen.metadata = { department: 'biology' }
          ;[-0.16, 0.16].forEach((offset, index) => {
            box(`bio-clip-${index}`, { width: 0.08, height: 0.035, depth: 0.26 }, [0.12 + offset, floorY + 1.125, -0.12], matMetal, root)
          })
          cyl('bio-focus-knob', { diameter: 0.3, height: 0.16 }, [0.38, floorY + 0.86, 0.42], matMetal, root, [0, 0, Math.PI / 2])
          cyl('bio-focus-knob-inner', { diameter: 0.16, height: 0.24 }, [0.45, floorY + 0.86, 0.42], matGraphite, root, [0, 0, Math.PI / 2])

          // Potted sprout swaying gently.
          const sprout = new TransformNode('bio-sprout', activeScene)
          sprout.parent = root
          sprout.position.set(-1.02, floorY, -0.16)
          cyl('bio-pot', { diameterTop: 0.5, diameterBottom: 0.38, height: 0.42 }, [0, 0.21, 0], matPot, sprout)
          torus('bio-pot-rim', 0.5, 0.055, [0, 0.42, 0], matGraphite, sprout)
          cyl('bio-soil', { diameter: 0.4, height: 0.05 }, [0, 0.425, 0], matStem, sprout)
          cyl('bio-stem', { diameter: 0.075, height: 0.8 }, [0, 0.83, 0], matStem, sprout, [0, 0, -0.12])
          const leafA = sphere('bio-leaf-a', 0.7, [-0.3, 1.2, 0], matLeaf, sprout)
          leafA.scaling.set(1.25, 0.16, 0.72)
          leafA.rotation.set(0, 0.25, 0.5)
          const leafB = sphere('bio-leaf-b', 0.62, [0.28, 1.34, 0.02], matLeaf, sprout)
          leafB.scaling.set(1.2, 0.15, 0.68)
          leafB.rotation.set(0, -0.2, -0.55)
          const leafC = sphere('bio-leaf-c', 0.42, [-0.06, 1.52, 0.02], matMintAccent, sprout)
          leafC.scaling.set(1.05, 0.15, 0.62)
          leafC.rotation.set(0, 0.1, 0.1)

          const fireflies: Array<{ mesh: Mesh; phase: number; radius: number; angle: number; height: number }> = []
          for (let index = 0; index < 5; index += 1) {
            const firefly = sphere(`bio-firefly-${index}`, 0.1, [0, 1.5, 0], matFirefly, root, 10)
            const meta: HubMeta = {
              department: 'biology',
              kind: 'firefly',
              phase: seeded(index * 3.7 + 2),
              radius: 1.25 + seeded(index * 5.9) * 0.55,
              angle: seeded(index * 7.1 + 3) * Math.PI * 2,
              speed: 0.35 + seeded(index * 2.2) * 0.3,
            }
            firefly.metadata = meta
            fireflies.push({
              mesh: firefly,
              phase: meta.phase ?? 0,
              radius: meta.radius ?? 1.4,
              angle: meta.angle ?? 0,
              height: 1.05 + seeded(index * 9.3 + 5) * 1.45,
            })
          }
          animators.push((elapsed) => {
            sprout.rotation.z = Math.sin(elapsed * 1.15 + 0.2) * 0.05
            leafA.rotation.z = 0.5 + Math.sin(elapsed * 1.5) * 0.035
            leafB.rotation.z = -0.55 + Math.sin(elapsed * 1.5 + 1.2) * 0.035
            fireflies.forEach((firefly) => {
              const angle = firefly.angle + elapsed * 0.32
              firefly.mesh.position.set(
                Math.cos(angle) * firefly.radius,
                firefly.height + Math.sin(elapsed * 1.6 + firefly.phase) * 0.16,
                Math.sin(angle) * firefly.radius * 0.8,
              )
              firefly.mesh.scaling.setAll(0.75 + Math.sin(elapsed * 3 + firefly.phase) * 0.25)
            })
          })
        }

        // --------------------------------------------------------- physics
        if (id === 'physics') {
          const matBoard = makeMat('phys-board', '#12243a', { specular: 0.42, emissive: 0.05 })
          const matTrace = makeMat('phys-trace', '#38bdf8', { emissive: 0.9, specular: 0.2 })
          const matBulbGlass = makeMat('phys-bulb-glass', '#fde68a', {
            alpha: 0.42,
            emissive: 0.75,
            specular: 0.9,
            doubleSided: true,
          })
          const matBulbCore = makeMat('phys-bulb-core', '#fbbf24', { emissive: 1.35, specular: 0.2 })
          const matGlow = makeMat('phys-bulb-glow', '#fde68a', {
            alpha: 0.13,
            emissive: 1,
            specular: 0,
            doubleSided: true,
          })
          const matResistor = makeMat('phys-resistor', '#d6c39a', { specular: 0.45, emissive: 0.06 })
          const matRing = makeMat('phys-atom-ring', '#38bdf8', {
            emissive: 0.8,
            specular: 0.25,
            alpha: 0.72,
            doubleSided: true,
          })
          const matNucleus = makeMat('phys-nucleus', '#a5f3fc', { emissive: 1.1, specular: 0.3 })
          const matElectron = makeMat('phys-electron', '#7dd3fc', { emissive: 1.5, specular: 0.2 })
          const matWireAmber = makeMat('phys-wire-amber', '#f59e0b', { emissive: 0.5, specular: 0.3 })

          // Circuit board with traces.
          box('phys-board', { width: 1.85, height: 0.16, depth: 1.3 }, [0, floorY + 0.08, -0.05], matBoard, root)
          box('phys-trace-top', { width: 1.3, height: 0.015, depth: 0.035 }, [0, floorY + 0.165, 0.4], matTrace, root)
          box('phys-trace-bottom', { width: 1.3, height: 0.015, depth: 0.035 }, [0, floorY + 0.165, -0.42], matTrace, root)
          ;[-0.62, 0.62].forEach((x, index) => {
            box(`phys-trace-side-${index}`, { width: 0.035, height: 0.015, depth: 0.82 }, [x, floorY + 0.165, -0.01], matTrace, root)
            box(`phys-pad-${index}`, { width: 0.13, height: 0.026, depth: 0.13 }, [x, floorY + 0.175, 0.4], matMetal, root)
          })

          // Glowing bulb.
          cyl('phys-bulb-foot', { diameter: 0.36, height: 0.04 }, [0.5, floorY + 0.185, 0.02], matGraphite, root)
          cyl('phys-bulb-socket', { diameter: 0.27, height: 0.2 }, [0.5, floorY + 0.29, 0.02], matMetal, root)
          sphere('phys-bulb-glass', 0.56, [0.5, floorY + 0.62, 0.02], matBulbGlass, root, 22)
          sphere('phys-bulb-core', 0.17, [0.5, floorY + 0.62, 0.02], matBulbCore, root, 12)
          const glow = sphere('phys-bulb-glow', 1.1, [0.5, floorY + 0.62, 0.02], matGlow, root, 16)
          glow.isPickable = false

          // Resistor with colour bands.
          cyl('phys-resistor-body', { diameter: 0.22, height: 0.58 }, [-0.52, floorY + 0.36, 0.02], matResistor, root, [0, 0, Math.PI / 2])
          const bandDefs: Array<[number, string]> = [
            [-0.18, '#7c3aed'],
            [-0.07, '#dc2626'],
            [0.04, '#0f172a'],
            [0.16, '#d4af37'],
          ]
          bandDefs.forEach(([offset, hex], index) => {
            const bandMat = makeMat(`phys-band-${index}`, hex, { specular: 0.3, emissive: 0.15 })
            cyl(`phys-resistor-band-${index}`, { diameter: 0.235, height: 0.055 }, [-0.52 + offset, floorY + 0.36, 0.02], bandMat, root, [0, 0, Math.PI / 2])
          })
          ;[-0.92, -0.12].forEach((x, index) => {
            cyl(`phys-resistor-lead-${index}`, { diameter: 0.045, height: 0.24 }, [x, floorY + 0.36, 0.02], matMetal, root, [0, 0, Math.PI / 2])
            cyl(`phys-resistor-post-${index}`, { diameter: 0.06, height: 0.2 }, [x, floorY + 0.26, 0.02], matMetal, root)
          })
          tube('phys-wire', [[-0.12, floorY + 0.18, 0.02], [0.1, floorY + 0.235, 0.02], [0.36, floorY + 0.18, 0.02]], 0.028, matWireAmber, root)

          // Atom model with three orbiting electron pairs.
          const atomRoot = new TransformNode('phys-atom', activeScene)
          atomRoot.parent = root
          atomRoot.position.set(0, floorY + 2.06, -0.02)
          sphere('phys-nucleus', 0.52, [0, 0, 0], matNucleus, atomRoot, 22)
          sphere('phys-nucleus-core', 0.32, [0, 0, 0], matElectron, atomRoot, 16)
          const electronRings: Array<{ ring: Mesh; electrons: Mesh[]; speed: number; start: number }> = []
          for (let ringIndex = 0; ringIndex < 3; ringIndex += 1) {
            const ring = torus(
              `phys-orbit-${ringIndex}`,
              1.85,
              0.042,
              [0, 0, 0],
              matRing,
              atomRoot,
              [1.12, (ringIndex * Math.PI * 2) / 3, 0],
            )
            const electrons: Mesh[] = []
            for (let electronIndex = 0; electronIndex < 2; electronIndex += 1) {
              const electron = sphere(
                `phys-electron-${ringIndex}-${electronIndex}`,
                0.17,
                [0.925, 0, 0],
                matElectron,
                ring,
                12,
              )
              electron.metadata = { department: 'physics', kind: 'electron' }
              electrons.push(electron)
            }
            electronRings.push({
              ring,
              electrons,
              speed: 1.05 + ringIndex * 0.25,
              start: ringIndex * 1.6,
            })
          }
          animators.push((elapsed) => {
            atomRoot.position.y = floorY + 2.06 + Math.sin(elapsed * 1.25) * 0.06
            atomRoot.rotation.y = elapsed * 0.16
            electronRings.forEach((entry) => {
              entry.electrons.forEach((electron, electronIndex) => {
                const angle = elapsed * entry.speed + entry.start + electronIndex * Math.PI
                electron.position.set(Math.cos(angle) * 0.925, 0, Math.sin(angle) * 0.925)
              })
            })
            const pulse = 0.5 + 0.5 * Math.sin(elapsed * 3.2)
            matBulbCore.emissiveColor = Color3.FromHexString('#fbbf24').scale(1.1 + pulse * 0.35)
            matBulbGlass.emissiveColor = Color3.FromHexString('#fde68a').scale(0.62 + pulse * 0.22)
            matGlow.alpha = 0.09 + pulse * 0.05
          })
        }

        // Give every station mesh a pickable department tag.
        root.getChildMeshes(false).forEach((mesh) => {
          const existing = mesh.metadata as HubMeta | null
          if (existing && existing.kind) mesh.metadata = { ...existing, department: id }
          else mesh.metadata = { department: id } satisfies HubMeta
        })

        // Floating department label.
        const labelTexture = new DynamicTexture(`${id}-label-texture`, { width: 512, height: 144 }, activeScene, true)
        labelTexture.hasAlpha = true
        drawStationLabel(labelTexture, labelsRef.current[id], pos.accent)
        const labelMat = new StandardMaterial(`${id}-label-mat`, activeScene)
        labelMat.diffuseTexture = labelTexture
        labelMat.diffuseColor = new Color3(0, 0, 0)
        labelMat.emissiveTexture = labelTexture
        labelMat.emissiveColor = new Color3(1, 1, 1)
        labelMat.specularColor = Color3.Black()
        labelMat.useAlphaFromDiffuseTexture = true
        labelMat.disableLighting = true
        labelMat.backFaceCulling = false
        const labelPlane = MeshBuilder.CreatePlane(`${id}-label`, { width: 2.7, height: 0.76 }, activeScene)
        labelPlane.position.set(0, 4.12, 0)
        labelPlane.billboardMode = 7
        labelPlane.material = labelMat
        labelPlane.parent = root
        labelPlane.isPickable = false
        labelUpdaters.push((text) => drawStationLabel(labelTexture, text, pos.accent))

        stationVisuals.push({
          id,
          root,
          rimMat,
          haloMat,
          ringNode,
          labelPlane,
          baseY: 0,
          phase: pos.phase,
        })
      })

      // --------------------------------------------- selection + picking
      const accentColors: Record<DepartmentId, Color3> = {
        chemistry: Color3.FromHexString(STATIONS.chemistry.color),
        biology: Color3.FromHexString(STATIONS.biology.color),
        physics: Color3.FromHexString(STATIONS.physics.color),
      }
      const glowLevels: Record<DepartmentId, number> = { chemistry: 0, biology: 0, physics: 0 }

      redrawLabelsRef.current = (nextLabels) => {
        ;(Object.keys(STATIONS) as DepartmentId[]).forEach((id, index) => {
          labelUpdaters[index]?.(nextLabels[id])
        })
      }

      const pickStation = (x: number, y: number): DepartmentId | null => {
        const pick = activeScene.pick(x, y, (mesh) => {
          const meta = mesh.metadata as HubMeta | null
          return Boolean(meta?.department)
        })
        if (!pick?.hit || !pick.pickedMesh) return null
        const meta = pick.pickedMesh.metadata as HubMeta | null
        return meta?.department ?? null
      }

      let downX = 0
      let downY = 0
      let downTime = 0
      let downStation: DepartmentId | null = null

      const pointerObserver = activeScene.onPointerObservable.add((info) => {
        const event = info.event as PointerEvent
        if (info.type === PointerEventTypes.POINTERDOWN) {
          downX = event.clientX
          downY = event.clientY
          downTime = performance.now()
          downStation = pickStation(activeScene.pointerX, activeScene.pointerY)
          return
        }
        if (info.type === PointerEventTypes.POINTERMOVE) {
          if (event.buttons !== 0) return
          const hovered = pickStation(activeScene.pointerX, activeScene.pointerY)
          canvas.style.cursor = hovered ? 'pointer' : 'grab'
          return
        }
        if (info.type === PointerEventTypes.POINTERUP) {
          const moved = Math.hypot(event.clientX - downX, event.clientY - downY)
          const elapsed = performance.now() - downTime
          if (moved > 9 || elapsed > 650) return
          const station = pickStation(activeScene.pointerX, activeScene.pointerY)
          if (!station) return
          if (station === selectedRef.current && downStation === station) {
            callbacksRef.current.onEnter(station)
          } else {
            callbacksRef.current.onSelect(station)
          }
        }
      })

      // ------------------------------------------------------- render loop
      let elapsed = 0
      let lastTime = performance.now()
      const basePositions: Record<DepartmentId, Vector3> = {
        chemistry: new Vector3(STATIONS.chemistry.x, 0, STATIONS.chemistry.z),
        biology: new Vector3(STATIONS.biology.x, 0, STATIONS.biology.z),
        physics: new Vector3(STATIONS.physics.x, 0, STATIONS.physics.z),
      }

      activeScene.registerBeforeRender(() => {
        const now = performance.now()
        const dt = Math.min(0.05, (now - lastTime) / 1000)
        lastTime = now
        elapsed += dt

        stationVisuals.forEach((station) => {
          const isSelected = selectedRef.current === station.id
          const accent = accentColors[station.id]
          const target = isSelected ? 1 : 0
          glowLevels[station.id] += (target - glowLevels[station.id]) * Math.min(1, dt * 6.5)
          const glow = glowLevels[station.id]

          station.rimMat.emissiveColor = accent.scale(0.28 + glow * 0.95)
          station.haloMat.emissiveColor = accent.scale(0.3 + glow * 0.9)
          station.haloMat.alpha = 0.16 + glow * 0.6
          station.ringNode.rotation.y += dt * (0.25 + glow * 0.85)
          station.ringNode.position.y = 3.45 + Math.sin(elapsed * 0.9 + station.phase) * 0.09 + glow * 0.16
          station.ringNode.scaling.setAll(0.92 + glow * 0.1)
          station.labelPlane.position.y = 4.12 + Math.sin(elapsed * 1.1 + station.phase) * 0.04 + glow * 0.14
          station.labelPlane.scaling.setAll(0.94 + glow * 0.12)

          const base = basePositions[station.id]
          station.root.position.x = base.x
          station.root.position.z = base.z + Math.sin(elapsed * 0.7 + station.phase) * 0.025 + glow * 0.12
        })

        dust.forEach((particle) => {
          particle.mesh.position.y =
            particle.baseY + Math.sin(elapsed * 0.55 + particle.phase) * 0.28
          particle.mesh.position.x += Math.cos(elapsed * 0.3 + particle.phase) * dt * 0.08
        })

        core.rotation.y += dt * 0.55
        core.rotation.x += dt * 0.22
        core.position.y = 1.25 + Math.sin(elapsed * 1.3) * 0.07
        coreRingA.rotation.y += dt * 0.4
        coreRingB.rotation.z += dt * 0.34
        coreRingB.rotation.x = 1.2 + Math.sin(elapsed * 0.6) * 0.12
        medallionRing.rotation.y -= dt * 0.16
        medallionCore.scaling.y = 1 + Math.sin(elapsed * 2.1) * 0.25

        animators.forEach((animate) => animate(elapsed, dt))
      })

      engine.runRenderLoop(() => {
        activeScene.render()
      })

      const handleResize = () => engine.resize()
      resizeObserver = new ResizeObserver(handleResize)
      resizeObserver.observe(canvas)
      window.addEventListener('resize', handleResize)

      const handleKey = (event: KeyboardEvent) => {
        const target = event.target as HTMLElement | null
        if (target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)) return
        const currentIndex = DEPARTMENT_IDS.indexOf(selectedRef.current)
        if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
          event.preventDefault()
          callbacksRef.current.onSelect(DEPARTMENT_IDS[(currentIndex + 1) % DEPARTMENT_IDS.length])
        } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
          event.preventDefault()
          callbacksRef.current.onSelect(
            DEPARTMENT_IDS[(currentIndex + DEPARTMENT_IDS.length - 1) % DEPARTMENT_IDS.length],
          )
        } else if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          callbacksRef.current.onEnter(selectedRef.current)
        } else if (event.key === '1' || event.key === '2' || event.key === '3') {
          callbacksRef.current.onSelect(DEPARTMENT_IDS[Number(event.key) - 1])
        }
      }
      window.addEventListener('keydown', handleKey)

      redrawLabelsRef.current?.(labelsRef.current)

      return () => {
        window.removeEventListener('keydown', handleKey)
        window.removeEventListener('resize', handleResize)
        resizeObserver?.disconnect()
        activeScene.onPointerObservable.remove(pointerObserver)
        redrawLabelsRef.current = null
        activeScene.dispose()
        engine.dispose()
      }
    } catch (error) {
      console.warn('3D lab hub failed to build', error)
      resizeObserver?.disconnect()
      scene?.dispose()
      engine.dispose()
      callbacksRef.current.onUnavailable()
      return
    }
  }, [])

  useEffect(() => {
    redrawLabelsRef.current?.(labels)
  }, [labels])

  return (
    <div className="overflow-hidden rounded-3xl border border-slate-800 bg-slate-950 shadow-[0_24px_70px_rgba(2,6,23,0.55)]">
      <div className="relative h-[460px] w-full select-none sm:h-[560px] lg:h-[600px]">
        <canvas
          ref={canvasRef}
          className="block h-full w-full touch-none outline-none"
          aria-label={t('hub.title')}
        />
        <div className="pointer-events-none absolute left-3 top-3 max-w-[72%] rounded-xl border border-slate-700/80 bg-slate-950/75 px-3 py-2 text-[11px] font-medium leading-snug text-slate-200 backdrop-blur sm:left-4 sm:top-4">
          {t('hub.hint')}
        </div>
      </div>
    </div>
  )
}
