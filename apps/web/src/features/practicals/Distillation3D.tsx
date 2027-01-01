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
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader'
import {
  receiverAPercent,
  receiverTotalMl,
  remainingTotalMl,
  type DistillationState,
} from '@bz/core'
import { ASSEMBLY, type Piece } from './assembly'

interface Distillation3DProps {
  state: DistillationState
  assembled: Set<Piece>
  onAssemble(piece: Piece): void
  onHeat(value: number): void
  onStart(): void
  onPause(): void
  onReset(): void
  onChangeFlask(): void
  onUnavailable(): void
}

interface BenchMeta {
  kind?: string
  action?: 'toggleHeat' | 'changeFlask'
  piece?: Piece
  phase?: number
  index?: number
  radius?: number
  angle?: number
}

const FLASK_X = -1.8
const RECEIVER_X = 2.38

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function pointOnPath(path: Vector3[], t: number): Vector3 {
  const scaled = clamp(t, 0, 1) * (path.length - 1)
  const index = Math.min(path.length - 2, Math.floor(scaled))
  return Vector3.Lerp(path[index], path[index + 1], scaled - index)
}

function drawReadout(texture: DynamicTexture, text: string): void {
  const context = texture.getContext() as unknown as CanvasRenderingContext2D
  context.clearRect(0, 0, 512, 128)
  context.fillStyle = 'rgba(5, 15, 25, 0.88)'
  context.fillRect(0, 0, 512, 128)
  context.strokeStyle = 'rgba(103, 232, 249, 0.65)'
  context.lineWidth = 5
  context.strokeRect(3, 3, 506, 122)
  context.fillStyle = '#e0f2fe'
  context.font = 'bold 66px Arial'
  context.textAlign = 'center'
  context.textBaseline = 'middle'
  context.fillText(text, 256, 68)
  texture.update(false)
}

export function Distillation3D({
  state,
  assembled,
  onAssemble,
  onHeat,
  onStart,
  onPause,
  onReset,
  onChangeFlask,
  onUnavailable,
}: Distillation3DProps) {
  const { t } = useTranslation()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const stateRef = useRef(state)
  const assembledRef = useRef(assembled)
  const nextPieceRef = useRef<Piece | null>(null)
  const dirtyRef = useRef(true)
  const callbacksRef = useRef({
    onAssemble,
    onStart,
    onPause,
    onChangeFlask,
    onUnavailable,
  })

  stateRef.current = state
  assembledRef.current = assembled
  nextPieceRef.current = ASSEMBLY.find((piece) => !assembled.has(piece)) ?? null
  callbacksRef.current = { onAssemble, onStart, onPause, onChangeFlask, onUnavailable }

  useEffect(() => {
    dirtyRef.current = true
  }, [state, assembled])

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
      console.warn('3D distillation bench could not start', error)
      callbacksRef.current.onUnavailable()
      return
    }

    let scene: Scene | null = null
    let resizeObserver: ResizeObserver | null = null

    try {
      scene = new Scene(engine)
      scene.clearColor = new Color4(0.025, 0.045, 0.075, 1)

      const camera = new ArcRotateCamera(
        'distillation-camera',
        -Math.PI / 2,
        1.22,
        9.8,
        new Vector3(0.1, 1.85, 0),
        scene,
      )
      camera.lowerRadiusLimit = 5.2
      camera.upperRadiusLimit = 16
      camera.lowerBetaLimit = 0.45
      camera.upperBetaLimit = Math.PI / 2.02
      camera.wheelPrecision = 32
      camera.pinchPrecision = 60
      camera.panningSensibility = 0
      camera.attachControl(true)
      camera.onViewMatrixChangedObservable.add(() => {
        dirtyRef.current = true
      })

      const hemi = new HemisphericLight('lab-fill', new Vector3(0.2, 1, -0.3), scene)
      hemi.intensity = 0.72
      hemi.diffuse = new Color3(0.8, 0.9, 1)
      hemi.groundColor = new Color3(0.12, 0.16, 0.24)

      const bake = new PointLight('bench-light', new Vector3(-2.5, 5.5, -4.5), scene)
      bake.intensity = 0.55
      bake.diffuse = new Color3(0.75, 0.88, 1)
      bake.range = 18

      const makeMat = (
        name: string,
        hex: string,
        options: { alpha?: number; specular?: number; emissive?: number; doubleSided?: boolean } = {},
      ): StandardMaterial => {
        const material = new StandardMaterial(name, scene as Scene)
        const color = Color3.FromHexString(hex)
        material.diffuseColor = color
        material.specularColor = new Color3(1, 1, 1).scale(options.specular ?? 0.28)
        material.emissiveColor = color.scale(options.emissive ?? 0.03)
        if (options.alpha !== undefined) material.alpha = options.alpha
        if (options.doubleSided || (options.alpha !== undefined && options.alpha < 1)) {
          material.backFaceCulling = false
        }
        return material
      }

      const matBench = makeMat('bench-top', '#1c2a3a', { specular: 0.18, emissive: 0.02 })
      const matBenchEdge = makeMat('bench-edge', '#0d1724', { specular: 0.16 })
      const matFloor = makeMat('floor', '#060c14', { specular: 0.04 })
      const matMetalDark = makeMat('metal-dark', '#273449', { specular: 0.55, emissive: 0.04 })
      const matMetal = makeMat('metal', '#8291a7', { specular: 0.7, emissive: 0.03 })
      const matGlass = makeMat('glass', '#cdeeff', { alpha: 0.25, specular: 0.85, emissive: 0.06, doubleSided: true })
      const matGlassBlue = makeMat('glass-blue', '#7fd8ff', {
        alpha: 0.17,
        specular: 0.85,
        emissive: 0.05,
        doubleSided: true,
      })
      const matGlassThick = makeMat('glass-thick', '#b6e2f6', {
        alpha: 0.4,
        specular: 0.8,
        emissive: 0.05,
        doubleSided: true,
      })
      const matBead = makeMat('packing-bead', '#94a3b8', { specular: 0.6, emissive: 0.05 })
      const matLiquid = makeMat('liquid', '#f59e0b', { alpha: 0.9, emissive: 0.24, specular: 0.45 })
      const matDistillate = makeMat('distillate', '#fde68a', { alpha: 0.9, emissive: 0.28, specular: 0.45 })
      const matRed = makeMat('red', '#ef4444', { emissive: 0.28, specular: 0.35 })
      const matWhite = makeMat('white', '#f8fafc', { emissive: 0.12, specular: 0.3 })
      const matChip = makeMat('boiling-chip', '#7c4a21', { specular: 0.2, emissive: 0.03 })
      const matWaterBlue = makeMat('water-in', '#2563eb', { alpha: 0.92, emissive: 0.16, specular: 0.45 })
      const matWaterTeal = makeMat('water-out', '#0d9488', { alpha: 0.92, emissive: 0.16, specular: 0.45 })
      const matWaterDrop = makeMat('water-drop', '#60a5fa', { alpha: 0.9, emissive: 0.5, specular: 0.4 })
      const matVapour = makeMat('vapour', '#fde68a', { alpha: 0.7, emissive: 0.75, specular: 0.1 })
      const matBubble = makeMat('bubble', '#fff7ed', { alpha: 0.8, emissive: 0.55, specular: 0.2 })
      const matGlow = makeMat('mantle-glow', '#fb923c', { emissive: 0.8, specular: 0.1 })

      const root = new TransformNode('distillation-lab', scene)

      const box = (
        name: string,
        width: number,
        height: number,
        depth: number,
        x: number,
        y: number,
        z: number,
        material: StandardMaterial,
        parent: TransformNode,
        meta?: BenchMeta,
      ): Mesh => {
        const mesh = MeshBuilder.CreateBox(name, { width, height, depth }, scene as Scene)
        mesh.position.set(x, y, z)
        mesh.material = material
        mesh.parent = parent
        if (meta) mesh.metadata = meta
        return mesh
      }

      const cylinder = (
        name: string,
        height: number,
        diameterBottom: number,
        diameterTop: number,
        x: number,
        y: number,
        z: number,
        material: StandardMaterial,
        parent: TransformNode,
        meta?: BenchMeta,
      ): Mesh => {
        const mesh = MeshBuilder.CreateCylinder(
          name,
          { height, diameterBottom, diameterTop, tessellation: 24 },
          scene as Scene,
        )
        mesh.position.set(x, y, z)
        mesh.material = material
        mesh.parent = parent
        if (meta) mesh.metadata = meta
        return mesh
      }

      const rod = (
        name: string,
        from: Vector3,
        to: Vector3,
        diameter: number,
        material: StandardMaterial,
        parent: TransformNode,
        meta?: BenchMeta,
      ): Mesh => {
        const direction = to.subtract(from)
        const length = Math.max(0.001, direction.length())
        const mesh = MeshBuilder.CreateCylinder(
          name,
          { height: length, diameter, tessellation: 16 },
          scene as Scene,
        )
        mesh.position.copyFrom(from.add(to).scale(0.5))
        const quaternion = new Quaternion()
        Quaternion.FromUnitVectorsToRef(Vector3.Up(), direction.normalize(), quaternion)
        mesh.rotationQuaternion = quaternion
        mesh.material = material
        mesh.parent = parent
        if (meta) mesh.metadata = meta
        return mesh
      }

      const tube = (
        name: string,
        path: Vector3[],
        radius: number,
        material: StandardMaterial,
        parent: TransformNode,
        meta?: BenchMeta,
      ): Mesh => {
        const mesh = MeshBuilder.CreateTube(
          name,
          { path, radius, tessellation: 14, cap: Mesh.CAP_ALL },
          scene as Scene,
        )
        mesh.material = material
        mesh.parent = parent
        if (meta) mesh.metadata = meta
        return mesh
      }

      const partRoots = new Map<Piece, TransformNode>()
      const partRoot = (piece: Piece): TransformNode => {
        const node = new TransformNode(`part-${piece}`, scene as Scene)
        node.parent = root
        partRoots.set(piece, node)
        return node
      }

      // --------------------------------------------------------------- bench
      box('bench-top', 12, 0.22, 6.4, 0.1, -0.11, 0.2, matBench, root)
      box('bench-front', 12, 0.46, 0.16, 0.1, -0.49, -2.96, matBenchEdge, root)
      box('bench-back', 12, 0.55, 0.16, 0.1, -0.52, 3.28, matBenchEdge, root)
      box('bench-leg-left', 0.42, 2.5, 0.55, -5.15, -1.47, 0.2, matBenchEdge, root)
      box('bench-leg-right', 0.42, 2.5, 0.55, 5.35, -1.47, 0.2, matBenchEdge, root)

      const floor = MeshBuilder.CreateGround('floor', { width: 34, height: 34 }, scene)
      floor.position.y = -2.72
      floor.material = matFloor

      const gridTexture = new DynamicTexture('bench-mat-texture', { width: 512, height: 512 }, scene, true)
      const grid = gridTexture.getContext() as unknown as CanvasRenderingContext2D
      grid.fillStyle = '#0c2530'
      grid.fillRect(0, 0, 512, 512)
      grid.strokeStyle = 'rgba(94, 234, 212, 0.16)'
      grid.lineWidth = 2
      for (let index = 32; index < 512; index += 32) {
        grid.beginPath()
        grid.moveTo(index, 0)
        grid.lineTo(index, 512)
        grid.stroke()
        grid.beginPath()
        grid.moveTo(0, index)
        grid.lineTo(512, index)
        grid.stroke()
      }
      grid.strokeStyle = 'rgba(125, 211, 252, 0.4)'
      grid.lineWidth = 5
      grid.strokeRect(4, 4, 504, 504)
      gridTexture.update(false)

      const matBenchMat = new StandardMaterial('bench-mat', scene)
      matBenchMat.diffuseTexture = gridTexture
      matBenchMat.diffuseColor = Color3.White()
      matBenchMat.emissiveColor = new Color3(0.04, 0.07, 0.08)
      matBenchMat.specularColor = new Color3(0.08, 0.08, 0.08)
      const benchMat = MeshBuilder.CreateGround('bench-mat', { width: 8.9, height: 3.9 }, scene)
      benchMat.position.set(0.3, 0.012, 0)
      benchMat.material = matBenchMat

      // ------------------------------------------------------- retort stand
      const stand = new TransformNode('retort-stand', scene)
      stand.parent = root
      box('stand-base', 1.3, 0.13, 0.95, -3.35, 0.065, 0.02, matMetalDark, stand)
      cylinder('stand-rod', 3.85, 0.09, 0.09, -3.35, 1.98, 0.02, matMetal, stand)
      box('stand-clamp-flask', 1.52, 0.07, 0.07, -2.57, 1.64, 0.02, matMetal, stand)
      const neckClamp = MeshBuilder.CreateTorus(
        'stand-clamp-ring',
        { diameter: 0.36, thickness: 0.06, tessellation: 22 },
        scene,
      )
      neckClamp.position.set(FLASK_X, 1.64, 0)
      neckClamp.material = matMetal
      neckClamp.parent = stand

      // -------------------------------------------------------------- mantle
      const mantleRoot = partRoot('mantle')
      const mantleShell = MeshBuilder.CreateCylinder(
        'mantle-shell',
        { height: 0.46, diameterBottom: 1.18, diameterTop: 1.02, tessellation: 30 },
        scene,
      )
      mantleShell.position.set(FLASK_X, 0.23, 0)
      mantleShell.material = matMetalDark
      mantleShell.parent = mantleRoot
      mantleShell.metadata = { action: 'toggleHeat' }
      const mantleRim = MeshBuilder.CreateTorus(
        'mantle-rim',
        { diameter: 0.99, thickness: 0.075, tessellation: 30 },
        scene,
      )
      mantleRim.position.set(FLASK_X, 0.455, 0)
      mantleRim.material = matMetal
      mantleRim.parent = mantleRoot
      mantleRim.metadata = { action: 'toggleHeat' }
      const mantleGlow = MeshBuilder.CreateTorus(
        'mantle-glow',
        { diameter: 0.78, thickness: 0.05, tessellation: 30 },
        scene,
      )
      mantleGlow.position.set(FLASK_X, 0.485, 0)
      mantleGlow.material = matGlow
      mantleGlow.parent = mantleRoot
      mantleGlow.metadata = { kind: 'mantle-glow' }
      box('mantle-control', 0.48, 0.23, 0.06, FLASK_X, 0.2, -0.555, matMetalDark, mantleRoot, {
        action: 'toggleHeat',
      })
      const dialRoot = new TransformNode('mantle-dial-root', scene)
      dialRoot.parent = mantleRoot
      dialRoot.position.set(FLASK_X + 0.06, 0.2, -0.61)
      const dialKnob = MeshBuilder.CreateCylinder(
        'mantle-dial-knob',
        { height: 0.075, diameter: 0.28, tessellation: 26 },
        scene,
      )
      dialKnob.rotation.x = Math.PI / 2
      dialKnob.material = matRed
      dialKnob.parent = dialRoot
      dialKnob.metadata = { action: 'toggleHeat' }
      box('mantle-dial-notch', 0.036, 0.105, 0.03, 0, 0.065, -0.048, matWhite, dialRoot, {
        action: 'toggleHeat',
      })
      const mantleLed = MeshBuilder.CreateSphere('mantle-led', { diameter: 0.07, segments: 10 }, scene)
      mantleLed.position.set(FLASK_X - 0.14, 0.205, -0.59)
      mantleLed.material = matGlow
      mantleLed.parent = mantleRoot
      const mantleLight = new PointLight('mantle-light', new Vector3(FLASK_X, 0.68, -0.2), scene)
      mantleLight.diffuse = new Color3(1, 0.42, 0.12)
      mantleLight.specular = new Color3(0.4, 0.2, 0.08)
      mantleLight.range = 4.5
      mantleLight.intensity = 0

      // --------------------------------------------------------------- flask
      const flaskRoot = partRoot('flask')
      const flaskBody = MeshBuilder.CreateSphere('flask-body', { diameter: 1, segments: 26 }, scene)
      flaskBody.position.set(FLASK_X, 1.0, 0)
      flaskBody.material = matGlass
      flaskBody.parent = flaskRoot
      cylinder('flask-neck', 0.41, 0.28, 0.28, FLASK_X, 1.63, 0, matGlass, flaskRoot)
      const flaskLip = MeshBuilder.CreateTorus(
        'flask-lip',
        { diameter: 0.35, thickness: 0.045, tessellation: 22 },
        scene,
      )
      flaskLip.position.set(FLASK_X, 1.84, 0)
      flaskLip.material = matGlassThick
      flaskLip.parent = flaskRoot
      const flaskLiquid = MeshBuilder.CreateSphere('flask-liquid', { diameter: 1, segments: 22 }, scene)
      flaskLiquid.material = matLiquid
      flaskLiquid.parent = flaskRoot
      flaskLiquid.metadata = { kind: 'flask-liquid' }

      // CC0 glassware asset; the simulation-controlled liquid remains a
      // separate mesh so its level still follows the distillation engine.
      const importedFlaskRoot = new TransformNode('imported-round-flask-root', scene)
      importedFlaskRoot.parent = flaskRoot
      importedFlaskRoot.position.x = FLASK_X
      importedFlaskRoot.scaling.setAll(10.8)
      void SceneLoader.ImportMeshAsync('', '/models/', 'round-bottom-flask.glb', scene)
        .then((result) => {
          if (!scene || scene.isDisposed) return
          const gltfRoot = result.meshes.find((mesh) => mesh.name === '__root__')
          if (gltfRoot) gltfRoot.parent = importedFlaskRoot
          flaskBody.isVisible = false
          const flaskNeck = scene.meshes.find((mesh) => mesh.name === 'flask-neck')
          if (flaskNeck) flaskNeck.isVisible = false
          flaskLip.isVisible = false
          const bakedLiquid = scene.materials.find((material) => material.name.includes('liquid_amber'))
          if (bakedLiquid) bakedLiquid.alpha = 0
        })
        .catch((error: unknown) => {
          console.warn('CC0 round flask model failed to load; keeping procedural flask', error)
        })

      const chipsRoot = partRoot('chips')
      for (let index = 0; index < 7; index += 1) {
        const chip = MeshBuilder.CreateBox(
          `boiling-chip-${index}`,
          { width: 0.085, height: 0.05, depth: 0.07 },
          scene,
        )
        const angle = index * 2.4
        const radius = 0.06 + (index % 3) * 0.055
        chip.position.set(
          FLASK_X + Math.cos(angle) * radius,
          0.62 + (index % 2) * 0.035,
          Math.sin(angle) * radius,
        )
        chip.rotation.y = angle
        chip.material = matChip
        chip.parent = chipsRoot
      }

      // -------------------------------------------------------------- column
      const columnRoot = partRoot('column')
      cylinder('column-glass', 1.22, 0.34, 0.34, FLASK_X, 2.42, 0, matGlass, columnRoot)
      for (const y of [1.84, 3.0]) {
        const flange = MeshBuilder.CreateTorus(
          `column-flange-${y}`,
          { diameter: 0.36, thickness: 0.045, tessellation: 24 },
          scene,
        )
        flange.position.set(FLASK_X, y, 0)
        flange.material = matGlassThick
        flange.parent = columnRoot
      }
      for (let index = 0; index < 32; index += 1) {
        const bead = MeshBuilder.CreateSphere(
          `packing-bead-${index}`,
          { diameter: 0.065, segments: 8 },
          scene,
        )
        const angle = index * 2.399
        const radius = 0.045 + (index % 3) * 0.03
        bead.position.set(
          FLASK_X + Math.cos(angle) * radius,
          1.93 + (index / 31) * 0.98,
          Math.sin(angle) * radius,
        )
        bead.material = matBead
        bead.parent = columnRoot
      }

      // ---------------------------------------------------------------- head
      const condenserStart = new Vector3(-1.04, 3.13, 0)
      const condenserEnd = new Vector3(1.78, 2.38, 0)
      const condenserDirection = condenserEnd.subtract(condenserStart)
      const condenserLength = condenserDirection.length()
      condenserDirection.normalize()

      const headRoot = partRoot('head')
      cylinder('head-neck', 0.4, 0.34, 0.34, FLASK_X, 3.2, 0, matGlass, headRoot)
      tube(
        'head-arm',
        [
          new Vector3(FLASK_X, 3.29, 0),
          new Vector3(FLASK_X + 0.26, 3.33, 0),
          new Vector3(FLASK_X + 0.58, 3.27, 0),
          condenserStart,
        ],
        0.15,
        matGlass,
        headRoot,
      )
      const headTop = MeshBuilder.CreateTorus(
        'head-top-rim',
        { diameter: 0.35, thickness: 0.045, tessellation: 22 },
        scene,
      )
      headTop.position.set(FLASK_X, 3.4, 0)
      headTop.material = matGlassThick
      headTop.parent = headRoot

      // --------------------------------------------------------- thermometer
      const thermometerRoot = partRoot('thermometer')
      cylinder('thermometer-stem', 0.8, 0.09, 0.09, FLASK_X, 3.75, 0, matGlassThick, thermometerRoot)
      const thermometerBulb = MeshBuilder.CreateSphere(
        'thermometer-bulb',
        { diameter: 0.15, segments: 16 },
        scene,
      )
      thermometerBulb.position.set(FLASK_X, 3.38, 0)
      thermometerBulb.material = matRed
      thermometerBulb.parent = thermometerRoot
      const thermometerLiquid = MeshBuilder.CreateCylinder(
        'thermometer-liquid',
        { height: 1, diameter: 0.04, tessellation: 12 },
        scene,
      )
      thermometerLiquid.position.set(FLASK_X, 3.38, 0)
      thermometerLiquid.material = matRed
      thermometerLiquid.parent = thermometerRoot
      thermometerLiquid.metadata = { kind: 'thermo-liquid' }
      for (let index = 0; index < 7; index += 1) {
        box(
          `thermometer-tick-${index}`,
          0.05 + (index % 2) * 0.02,
          0.012,
          0.018,
          FLASK_X + 0.075,
          3.53 + index * 0.095,
          -0.01,
          matWhite,
          thermometerRoot,
        )
      }
      const thermoTexture = new DynamicTexture('thermometer-readout-texture', { width: 512, height: 128 }, scene, true)
      thermoTexture.hasAlpha = true
      drawReadout(thermoTexture, '25 °C')
      const thermoLabelMaterial = new StandardMaterial('thermometer-readout-material', scene)
      thermoLabelMaterial.diffuseTexture = thermoTexture
      thermoLabelMaterial.emissiveColor = new Color3(1, 1, 1)
      thermoLabelMaterial.useAlphaFromDiffuseTexture = true
      thermoLabelMaterial.disableLighting = true
      const thermoLabel = MeshBuilder.CreatePlane('thermometer-readout', { width: 1.0, height: 0.27 }, scene)
      thermoLabel.position.set(FLASK_X, 4.38, 0)
      thermoLabel.billboardMode = 7
      thermoLabel.material = thermoLabelMaterial
      thermoLabel.parent = thermometerRoot

      // ----------------------------------------------------------- condenser
      const condenserRoot = partRoot('condenser')
      tube('condenser-jacket', [condenserStart, condenserEnd], 0.27, matGlassBlue, condenserRoot)
      tube('condenser-inner', [condenserStart, condenserEnd], 0.095, matGlassThick, condenserRoot)
      rod(
        'condenser-collar-start',
        condenserStart.add(condenserDirection.scale(0.02)),
        condenserStart.add(condenserDirection.scale(0.15)),
        0.62,
        matMetal,
        condenserRoot,
      )
      rod(
        'condenser-collar-end',
        condenserEnd.subtract(condenserDirection.scale(0.15)),
        condenserEnd.subtract(condenserDirection.scale(0.02)),
        0.62,
        matMetal,
        condenserRoot,
      )
      const inletPoint = condenserStart.add(condenserDirection.scale(condenserLength * 0.86))
      const outletPoint = condenserStart.add(condenserDirection.scale(condenserLength * 0.14))
      const inletNozzle = new Vector3(inletPoint.x, inletPoint.y, -0.42)
      const outletNozzle = new Vector3(outletPoint.x, outletPoint.y, -0.42)
      rod(
        'condenser-inlet-port',
        new Vector3(inletPoint.x, inletPoint.y, -0.25),
        inletNozzle,
        0.13,
        matGlassThick,
        condenserRoot,
      )
      rod(
        'condenser-outlet-port',
        new Vector3(outletPoint.x, outletPoint.y, -0.25),
        outletNozzle,
        0.13,
        matGlassThick,
        condenserRoot,
      )

      const condenserClampPosition = condenserStart.add(condenserDirection.scale(condenserLength * 0.3))
      const condenserClamp = MeshBuilder.CreateTorus(
        'stand-clamp-condenser',
        { diameter: 0.58, thickness: 0.055, tessellation: 22 },
        scene,
      )
      condenserClamp.position.set(condenserClampPosition.x, condenserClampPosition.y, 0.04)
      condenserClamp.rotation.z = Math.PI / 2 - Math.atan2(condenserDirection.y, condenserDirection.x)
      condenserClamp.material = matMetal
      condenserClamp.parent = stand
      box('stand-clamp-condenser-arm', 3.1, 0.065, 0.065, -1.85, 2.98, 0.23, matMetal, stand)

      // ---------------------------------------------------- cooling-water hoses
      const waterInRoot = partRoot('waterIn')
      tube(
        'water-in-hose',
        [
          inletNozzle,
          new Vector3(inletNozzle.x + 0.02, inletNozzle.y - 0.38, -0.58),
          new Vector3(inletNozzle.x + 0.12, 0.62, -0.76),
          new Vector3(inletNozzle.x + 0.26, 0.045, -0.82),
        ],
        0.05,
        matWaterBlue,
        waterInRoot,
      )

      const waterOutRoot = partRoot('waterOut')
      tube(
        'water-out-hose',
        [
          outletNozzle,
          new Vector3(outletNozzle.x - 0.04, outletNozzle.y - 0.22, -0.58),
          new Vector3(outletNozzle.x - 0.2, 1.15, -0.78),
          new Vector3(outletNozzle.x - 0.52, 0.045, -0.82),
        ],
        0.05,
        matWaterTeal,
        waterOutRoot,
      )

      // ------------------------------------------------------------- adapter
      const adapterRoot = partRoot('adapter')
      tube(
        'receiving-adapter',
        [
          condenserEnd,
          new Vector3(1.98, 2.2, 0),
          new Vector3(2.23, 1.95, 0),
          new Vector3(RECEIVER_X, 1.58, 0),
          new Vector3(RECEIVER_X, 1.14, 0),
        ],
        0.085,
        matGlass,
        adapterRoot,
      )

      // ------------------------------------------------------------ receiver
      const receiverRoot = partRoot('receiver')
      const receiverBody = MeshBuilder.CreateCylinder(
        'receiver-body',
        { height: 0.88, diameterBottom: 1.0, diameterTop: 0.42, tessellation: 28 },
        scene,
      )
      receiverBody.position.set(RECEIVER_X, 0.46, 0)
      receiverBody.material = matGlass
      receiverBody.parent = receiverRoot
      receiverBody.metadata = { action: 'changeFlask' }
      cylinder('receiver-neck', 0.38, 0.34, 0.34, RECEIVER_X, 1.05, 0, matGlass, receiverRoot, {
        action: 'changeFlask',
      })
      const receiverRim = MeshBuilder.CreateTorus(
        'receiver-rim',
        { diameter: 0.36, thickness: 0.045, tessellation: 22 },
        scene,
      )
      receiverRim.position.set(RECEIVER_X, 1.25, 0)
      receiverRim.material = matGlassThick
      receiverRim.parent = receiverRoot
      receiverRim.metadata = { action: 'changeFlask' }
      const receiverLiquid = MeshBuilder.CreateCylinder(
        'receiver-liquid',
        { height: 1, diameterBottom: 0.84, diameterTop: 0.34, tessellation: 26 },
        scene,
      )
      receiverLiquid.position.set(RECEIVER_X, 0.06, 0)
      receiverLiquid.material = matDistillate
      receiverLiquid.parent = receiverRoot
      receiverLiquid.metadata = { kind: 'receiver-liquid', action: 'changeFlask' }

      // --------------------------------------------------------------- effects
      const effects = new TransformNode('effects', scene)
      effects.parent = root

      const bubbles: Mesh[] = []
      for (let index = 0; index < 10; index += 1) {
        const bubble = MeshBuilder.CreateSphere(
          `bubble-${index}`,
          { diameter: 0.06 + (index % 3) * 0.014, segments: 8 },
          scene,
        )
        bubble.material = matBubble
        bubble.parent = effects
        bubble.isVisible = false
        bubble.metadata = {
          kind: 'bubble',
          phase: index / 10,
          radius: 0.08 + (index % 4) * 0.065,
          angle: index * 2.1,
        } satisfies BenchMeta
        bubbles.push(bubble)
      }

      const vapourPath = [
        new Vector3(FLASK_X, 1.95, 0),
        new Vector3(FLASK_X, 3.25, 0),
        new Vector3(FLASK_X + 0.45, 3.3, 0),
        condenserStart,
        condenserStart.add(condenserDirection.scale(condenserLength * 0.36)),
        condenserStart.add(condenserDirection.scale(condenserLength * 0.72)),
        condenserEnd,
        new Vector3(2.04, 2.14, 0),
        new Vector3(RECEIVER_X, 1.68, 0),
        new Vector3(RECEIVER_X, 1.2, 0),
      ]
      const vapourParticles: Mesh[] = []
      for (let index = 0; index < 14; index += 1) {
        const particle = MeshBuilder.CreateSphere(
          `vapour-${index}`,
          { diameter: 0.07, segments: 8 },
          scene,
        )
        particle.material = matVapour
        particle.parent = effects
        particle.isVisible = false
        particle.metadata = { kind: 'vapour', phase: index / 14 } satisfies BenchMeta
        vapourParticles.push(particle)
      }

      const waterStart = condenserStart
        .add(condenserDirection.scale(condenserLength * 0.83))
        .add(new Vector3(0, 0, -0.15))
      const waterEnd = condenserStart
        .add(condenserDirection.scale(condenserLength * 0.17))
        .add(new Vector3(0, 0, -0.15))
      const waterParticles: Mesh[] = []
      for (let index = 0; index < 12; index += 1) {
        const drop = MeshBuilder.CreateSphere(
          `cooling-water-${index}`,
          { diameter: 0.06, segments: 8 },
          scene,
        )
        drop.material = matWaterDrop
        drop.parent = effects
        drop.isVisible = false
        drop.metadata = { kind: 'water', phase: index / 12 } satisfies BenchMeta
        waterParticles.push(drop)
      }

      const drips: Mesh[] = []
      for (let index = 0; index < 2; index += 1) {
        const drip = MeshBuilder.CreateSphere(`drip-${index}`, { diameter: 0.085, segments: 10 }, scene)
        drip.material = matDistillate
        drip.parent = effects
        drip.isVisible = false
        drip.metadata = { kind: 'drip', phase: index / 2 } satisfies BenchMeta
        drips.push(drip)
      }

      // Attach a piece id to every mesh in each apparatus part so both the
      // assembly visibility pass and picking can identify it.
      const partMeshes = new Map<Piece, Mesh[]>()
      partRoots.forEach((node, piece) => {
        const meshes: Mesh[] = []
        node.getChildMeshes(false).forEach((child) => {
          if (!(child instanceof Mesh)) return
          const metadata = (child.metadata ?? {}) as BenchMeta
          child.metadata = { ...metadata, piece }
          meshes.push(child)
        })
        partMeshes.set(piece, meshes)
      })

      // ------------------------------------------------------------- pointer
      let pointerDown: { x: number; y: number } | null = null
      let lastRenderedAt = 0
      let elapsed = 0
      let lastTick = performance.now()
      let lastThermoText = ''

      const handleClick = (): void => {
        if (!scene) return
        const pick = scene.pick(scene.pointerX, scene.pointerY, (mesh) => {
          // scene.pick still visits meshes hidden by the assembly pass; only
          // assembled parts and the current glowing piece may be selected.
          if (!mesh.isVisible || !mesh.isEnabled() || mesh.visibility <= 0.05) return false
          const metadata = mesh.metadata as BenchMeta | null
          if (!metadata) return false
          if (metadata.action) return true
          return Boolean(metadata.piece && !assembledRef.current.has(metadata.piece))
        })
        const metadata = (pick?.pickedMesh?.metadata ?? null) as BenchMeta | null
        if (!metadata) return

        if (metadata.piece && !assembledRef.current.has(metadata.piece)) {
          callbacksRef.current.onAssemble(metadata.piece)
          return
        }

        const current = stateRef.current
        const ready = assembledRef.current.size === ASSEMBLY.length
        if (metadata.action === 'toggleHeat') {
          if (!ready) return
          if (current.running) callbacksRef.current.onPause()
          else callbacksRef.current.onStart()
        } else if (metadata.action === 'changeFlask') {
          if (ready && receiverTotalMl(current) > 0.5) callbacksRef.current.onChangeFlask()
        }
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

      // ------------------------------------------------------------ animation
      engine.runRenderLoop(() => {
        if (!scene || scene.isDisposed) return
        const now = performance.now()
        elapsed += Math.min((now - lastTick) / 1000, 0.25)
        lastTick = now

        const cameraActive =
          Math.abs(camera.inertialAlphaOffset) > 1e-4 ||
          Math.abs(camera.inertialBetaOffset) > 1e-4 ||
          Math.abs(camera.inertialRadiusOffset) > 1e-4 ||
          Math.abs(camera.inertialPanningX) > 1e-4 ||
          Math.abs(camera.inertialPanningY) > 1e-4

        const current = stateRef.current
        const assembledNow = assembledRef.current
        const nextPiece = nextPieceRef.current
        const running = current.running
        const dynamic = dirtyRef.current || running || nextPiece !== null || cameraActive
        if (!dynamic && now - lastRenderedAt < 100) return
        lastRenderedAt = now
        dirtyRef.current = false

        // Assembly visibility: assembled parts are solid, the next piece is a
        // glowing translucent ghost, and later pieces stay hidden.
        partMeshes.forEach((meshes, piece) => {
          if (assembledNow.has(piece)) {
            meshes.forEach((mesh) => {
              mesh.isVisible = true
              mesh.visibility = 1
            })
          } else if (piece === nextPiece) {
            const pulse = 0.28 + 0.16 * (0.5 + 0.5 * Math.sin(elapsed * 4))
            meshes.forEach((mesh) => {
              mesh.isVisible = true
              mesh.visibility = pulse
            })
          } else {
            meshes.forEach((mesh) => {
              mesh.isVisible = false
            })
          }
        })

        const remaining = remainingTotalMl(current)
        const receiver = receiverTotalMl(current)
        const liquidFill = clamp(remaining / 100, 0, 1)
        const receiverFill = clamp(receiver / 60, 0, 1)
        const heatFraction = clamp(current.heat / 10, 0, 1)
        const tempRatio = clamp((current.vapourTempC - 20) / 85, 0, 1)
        const boiling = running && current.heat >= 5 && current.vapourTempC > 52
        const liquidTop = 0.57 + liquidFill * 0.82

        // Flask liquid is a squashed ellipsoid whose bottom stays on the flask
        // wall as the mixture boils away.
        flaskLiquid.isVisible = assembledNow.has('flask') && liquidFill > 0.002
        if (flaskLiquid.isVisible) {
          const width = 0.55 + 0.34 * liquidFill
          const height = Math.max(0.02, liquidFill * 0.82)
          flaskLiquid.scaling.set(width, height, width)
          flaskLiquid.position.set(FLASK_X, 0.57 + height / 2, 0)
        }

        receiverLiquid.isVisible = assembledNow.has('receiver') && receiverFill > 0.002
        if (receiverLiquid.isVisible) {
          const height = Math.max(0.02, receiverFill * 0.8)
          receiverLiquid.scaling.set(0.86 + receiverFill * 0.14, height, 0.86 + receiverFill * 0.14)
          receiverLiquid.position.set(RECEIVER_X, 0.055 + height / 2, 0)
        }

        // Mantle heat, control dial, and thermometer.
        const flicker = running ? 0.9 + 0.1 * Math.sin(elapsed * 8) : 0.82
        matGlow.emissiveColor = new Color3(1, 0.38 + 0.18 * heatFraction, 0.06).scale(
          heatFraction * flicker * 1.25,
        )
        mantleLight.intensity = heatFraction * flicker * (running ? 2.4 : 1.2)
        dialRoot.rotation.z = -heatFraction * Math.PI * 1.5

        const thermoHeight = Math.max(0.05, tempRatio * 0.68)
        thermometerLiquid.scaling.y = thermoHeight
        thermometerLiquid.position.y = 3.38 + thermoHeight / 2
        const thermoText = `${Math.round(current.vapourTempC)} °C`
        if (thermoText !== lastThermoText) {
          lastThermoText = thermoText
          drawReadout(thermoTexture, thermoText)
        }

        // Bubbles rise through the liquid when it is boiling.
        bubbles.forEach((bubble) => {
          const metadata = bubble.metadata as BenchMeta
          const phase = metadata.phase ?? 0
          const radius = metadata.radius ?? 0.1
          const angle = metadata.angle ?? 0
          bubble.isVisible = boiling && assembledNow.has('flask') && assembledNow.has('chips') && liquidFill > 0.02
          if (!bubble.isVisible) return
          const cycle = (elapsed * (0.34 + heatFraction * 0.35) + phase) % 1
          const travel = Math.max(0.08, liquidTop - 0.63)
          bubble.position.set(
            FLASK_X + Math.cos(angle + cycle * 1.2) * radius * 0.65,
            0.63 + cycle * travel,
            Math.sin(angle + cycle * 1.2) * radius * 0.65,
          )
          const size = 0.7 + 0.45 * Math.sin(cycle * Math.PI)
          bubble.scaling.setAll(size)
        })

        // Vapour travels from the flask, through the column, head and
        // condenser, and condenses into the receiving adapter.
        const vapourFlow =
          running &&
          current.vapourTempC > 48 &&
          assembledNow.has('flask') &&
          assembledNow.has('column') &&
          assembledNow.has('head') &&
          assembledNow.has('condenser') &&
          assembledNow.has('adapter')
        vapourParticles.forEach((particle) => {
          particle.isVisible = vapourFlow
          if (!vapourFlow) return
          const metadata = particle.metadata as BenchMeta
          const t = (elapsed * 0.17 + (metadata.phase ?? 0)) % 1
          particle.position.copyFrom(pointOnPath(vapourPath, t))
          particle.scaling.setAll(0.7 + 0.5 * Math.sin(t * Math.PI))
        })

        // Cooling water runs through the outer jacket, never the vapour tube.
        const waterFlow =
          running &&
          assembledNow.has('condenser') &&
          assembledNow.has('waterIn') &&
          assembledNow.has('waterOut')
        waterParticles.forEach((drop) => {
          drop.isVisible = waterFlow
          if (!waterFlow) return
          const metadata = drop.metadata as BenchMeta
          const t = (elapsed * 0.36 + (metadata.phase ?? 0)) % 1
          drop.position.set(
            waterStart.x + (waterEnd.x - waterStart.x) * t,
            waterStart.y + (waterEnd.y - waterStart.y) * t,
            -0.15 + Math.sin((t + (metadata.phase ?? 0)) * Math.PI * 4) * 0.035,
          )
          drop.scaling.setAll(0.7 + 0.35 * Math.sin(t * Math.PI))
        })

        // Drops fall from the adapter into the receiving flask.
        const dripping =
          running &&
          current.heat >= 5 &&
          current.vapourTempC > 52 &&
          receiver < 59.5 &&
          assembledNow.has('condenser') &&
          assembledNow.has('adapter') &&
          assembledNow.has('receiver')
        drips.forEach((drip) => {
          drip.isVisible = dripping
          if (!dripping) return
          const metadata = drip.metadata as BenchMeta
          const cycle = (elapsed * 1.4 + (metadata.phase ?? 0)) % 1
          drip.position.set(RECEIVER_X, 1.15 - cycle * 0.46, 0)
          drip.scaling.setAll(0.55 + 0.6 * Math.sin(cycle * Math.PI))
        })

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
      console.warn('3D distillation bench failed to build', error)
      resizeObserver?.disconnect()
      scene?.dispose()
      engine.dispose()
      callbacksRef.current.onUnavailable()
      return
    }
  }, [])

  const ready = assembled.size === ASSEMBLY.length
  const running = state.running
  const remaining = remainingTotalMl(state)
  const receiver = receiverTotalMl(state)
  const nextPiece = ASSEMBLY.find((piece) => !assembled.has(piece)) ?? null
  const hint = ready ? t('practical.interact3dRun') : t('practical.interact3dBuild')

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-200 bg-slate-950">
      <div className="relative h-[430px] w-full select-none sm:h-[520px]">
        <canvas
          ref={canvasRef}
          className="block h-full w-full touch-none outline-none"
          aria-label={t('practical.labTitle')}
        />
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <p className="max-w-[82%] rounded-lg border border-slate-700/80 bg-slate-950/75 px-3 py-2 text-[11px] font-medium leading-snug text-slate-200 backdrop-blur">
            {hint}
          </p>
          <span className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-2 py-1 text-[10px] font-bold uppercase tracking-widest text-cyan-200">
            3D
          </span>
        </div>
        {nextPiece ? (
          <div className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
            <p className="rounded-full border border-cyan-400/40 bg-slate-950/80 px-3 py-1.5 text-[11px] font-semibold text-cyan-100 backdrop-blur">
              {t('practical.nextPiece', { name: t(`practical.equipmentNames.${nextPiece}`) })}
            </p>
          </div>
        ) : null}
      </div>

      <div className="border-t border-slate-800 bg-slate-50 p-3">
        <div className="grid gap-3 sm:grid-cols-[1fr_auto] sm:items-center">
          <label className="flex items-center gap-3 text-sm font-semibold text-slate-700">
            <span className="whitespace-nowrap">{t('practical.heat')}</span>
            <input
              type="range"
              min={0}
              max={10}
              step={1}
              value={state.heat}
              onChange={(event) => onHeat(Number(event.target.value))}
              className="h-2 w-full accent-orange-500"
              aria-label={t('practical.heat')}
            />
            <span className="w-20 whitespace-nowrap text-right tabular-nums">
              {t('practical.heatValue', { value: state.heat })}
            </span>
          </label>

          <div className="flex flex-wrap gap-2">
            {running ? (
              <button
                type="button"
                onClick={onPause}
                className="min-h-11 rounded-lg bg-slate-800 px-4 text-sm font-semibold text-white hover:bg-slate-700"
              >
                {t('practical.pause')}
              </button>
            ) : (
              <button
                type="button"
                onClick={onStart}
                disabled={!ready || remaining <= 0.25}
                className="min-h-11 rounded-lg bg-orange-600 px-4 text-sm font-semibold text-white hover:bg-orange-500 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {t('practical.run')}
              </button>
            )}
            <button
              type="button"
              onClick={onChangeFlask}
              disabled={receiver < 0.5}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {t('practical.changeFlask')}
            </button>
            <button
              type="button"
              onClick={onReset}
              className="min-h-11 rounded-lg border border-slate-300 bg-white px-4 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              {t('practical.reset')}
            </button>
          </div>
        </div>

        <div className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-xs text-slate-600">
          <span>
            {t('practical.distillate')}:{' '}
            <strong className="tabular-nums">{t('practical.volumeValue', { value: receiver.toFixed(1) })}</strong>
          </span>
          <span>
            {t('practical.remaining')}:{' '}
            <strong className="tabular-nums">{t('practical.volumeValue', { value: remaining.toFixed(1) })}</strong>
          </span>
          <span>
            {t('practical.composition')}:{' '}
            <strong className="tabular-nums">
              {t('practical.compositionValue', {
                a: Math.round(receiverAPercent(state)),
                b: Math.round(100 - receiverAPercent(state)),
              })}
            </strong>
          </span>
        </div>
      </div>
    </div>
  )
}
