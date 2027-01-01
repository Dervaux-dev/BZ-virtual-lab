import { useEffect, useRef } from 'react'
import { useTranslation } from 'react-i18next'
import '@babylonjs/core/Culling/ray'
import '@babylonjs/loaders/glTF'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import {
  OBJECTIVES,
  STAIN_TINTS,
  type Objective,
  type SpecimenId,
  type StainId,
} from './specimens'

export interface Microscope3DProps {
  specimenId: SpecimenId
  objective: Objective
  focus: number
  lightOn: boolean
  stain: StainId
  onSelectObjective(objective: Objective): void
  onToggleLight(): void
  onFocusStep(): void
  onNextSpecimen(): void
  onUnavailable(): void
}

interface MicroMeta {
  action?: 'selectObjective' | 'toggleLight' | 'focus' | 'nextSpecimen'
  objective?: Objective
}

const OBJECTIVE_COLORS: Record<Objective, string> = {
  '40x': '#ef4444',
  '100x': '#facc15',
  '400x': '#38bdf8',
  '1000x': '#f8fafc',
}

const OBJECTIVE_LENGTHS: Record<Objective, number> = {
  '40x': 0.36,
  '100x': 0.48,
  '400x': 0.62,
  '1000x': 0.76,
}

const SPECIMEN_SMEAR: Record<SpecimenId, string> = {
  onion: '#eab308',
  plant: '#22c55e',
  animal: '#60a5fa',
  leaf: '#4ade80',
}

const NOSE_RADIUS = 0.44
const NOSE_HEIGHT = 2.76

function shortAngleDelta(target: number, current: number): number {
  let delta = (target - current) % (Math.PI * 2)
  if (delta > Math.PI) delta -= Math.PI * 2
  if (delta < -Math.PI) delta += Math.PI * 2
  return delta
}

function mixHex(hex: string, target: string, amount: number): Color3 {
  const a = Color3.FromHexString(hex)
  const b = Color3.FromHexString(target)
  return Color3.Lerp(a, b, Math.min(1, Math.max(0, amount)))
}

export function Microscope3D({
  specimenId,
  objective,
  focus,
  lightOn,
  stain,
  onSelectObjective,
  onToggleLight,
  onFocusStep,
  onNextSpecimen,
  onUnavailable,
}: Microscope3DProps) {
  const { t } = useTranslation()
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const propsRef = useRef({ specimenId, objective, focus, lightOn, stain })
  const dirtyRef = useRef(true)
  const callbacksRef = useRef({
    onSelectObjective,
    onToggleLight,
    onFocusStep,
    onNextSpecimen,
    onUnavailable,
  })

  propsRef.current = { specimenId, objective, focus, lightOn, stain }
  callbacksRef.current = {
    onSelectObjective,
    onToggleLight,
    onFocusStep,
    onNextSpecimen,
    onUnavailable,
  }

  useEffect(() => {
    dirtyRef.current = true
  }, [specimenId, objective, focus, lightOn, stain])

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
      console.warn('3D microscope could not start', error)
      callbacksRef.current.onUnavailable()
      return
    }

    let scene: Scene | null = null
    let resizeObserver: ResizeObserver | null = null

    try {
      scene = new Scene(engine)
      scene.clearColor = new Color4(0.03, 0.05, 0.09, 1)

      const camera = new ArcRotateCamera(
        'microscope-camera',
        -Math.PI / 2 + 0.28,
        1.2,
        8.6,
        new Vector3(0, 1.98, 0.05),
        scene,
      )
      camera.lowerRadiusLimit = 4.6
      camera.upperRadiusLimit = 13.5
      camera.lowerBetaLimit = 0.35
      camera.upperBetaLimit = Math.PI / 2.04
      camera.wheelPrecision = 36
      camera.pinchPrecision = 70
      camera.panningSensibility = 0
      camera.attachControl(true)
      camera.onViewMatrixChangedObservable.add(() => {
        dirtyRef.current = true
      })

      const hemi = new HemisphericLight('bio-fill', new Vector3(0.1, 1, -0.35), scene)
      hemi.intensity = 0.82
      hemi.diffuse = new Color3(0.84, 0.92, 1)
      hemi.groundColor = new Color3(0.12, 0.18, 0.3)

      const rim = new PointLight('bio-rim', new Vector3(-3.5, 5.2, -4.5), scene)
      rim.intensity = 0.55
      rim.diffuse = new Color3(0.55, 0.85, 1)
      rim.range = 20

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
        if (options.alpha !== undefined && options.alpha < 1) {
          material.needDepthPrePass = true
        }
        return material
      }

      const matTable = makeMat('table', '#0b1624', { specular: 0.12, emissive: 0.01 })
      const matMat = makeMat('lab-mat', '#132a3d', { specular: 0.1, emissive: 0.02 })
      const matBody = makeMat('scope-body', '#e6edf6', { specular: 0.38, emissive: 0.04 })
      const matBodyAccent = makeMat('scope-accent', '#c3d2e4', { specular: 0.34, emissive: 0.03 })
      const matGraphite = makeMat('scope-graphite', '#1f2b3d', { specular: 0.4, emissive: 0.02 })
      const matStage = makeMat('scope-stage', '#141d2c', { specular: 0.55, emissive: 0.02 })
      const matMetal = makeMat('scope-metal', '#b6c2d4', { specular: 0.75, emissive: 0.03 })
      const matBlack = makeMat('scope-black', '#0b1019', { specular: 0.3, emissive: 0.01 })
      const matAccent = makeMat('scope-glow-accent', '#22d3ee', { specular: 0.3, emissive: 0.5 })
      const matSlide = makeMat('scope-slide', '#cdeeff', {
        alpha: 0.45,
        specular: 0.9,
        emissive: 0.08,
        doubleSided: true,
      })
      const matCoverslip = makeMat('scope-coverslip', '#e0f7ff', {
        alpha: 0.26,
        specular: 0.95,
        emissive: 0.06,
        doubleSided: true,
      })
      const matSmear = makeMat('scope-smear', SPECIMEN_SMEAR[propsRef.current.specimenId], {
        specular: 0.15,
        emissive: 0.35,
      })
      const matLamp = makeMat('scope-lamp', '#334155', { specular: 0.4, emissive: 0.04 })
      const matLens = makeMat('scope-lens', '#7dd3fc', { specular: 0.9, emissive: 0.2, alpha: 0.9 })
      const matPower = makeMat('scope-power', '#134e4a', { specular: 0.3, emissive: 0.08 })
      const matBeam = makeMat('scope-beam', '#fde68a', {
        alpha: 0.0,
        specular: 0,
        emissive: 1,
        doubleSided: true,
      })
      matBeam.disableLighting = true

      // ------------------------------------------------------------- bench
      const table = MeshBuilder.CreateGround('table', { width: 26, height: 20 }, scene)
      table.position.y = -0.02
      table.material = matTable
      table.isPickable = false

      const labMat = MeshBuilder.CreateDisc('lab-mat-disc', { radius: 3.1, tessellation: 64 }, scene)
      labMat.rotation.x = Math.PI / 2
      labMat.position.set(0, 0.005, 0.05)
      labMat.material = matMat
      labMat.isPickable = false

      const matRim = MeshBuilder.CreateTorus(
        'lab-mat-rim',
        { diameter: 6.2, thickness: 0.055, tessellation: 72 },
        scene,
      )
      matRim.position.set(0, 0.02, 0.05)
      const matRimMat = makeMat('lab-mat-rim-mat', '#38bdf8', { emissive: 0.55, specular: 0.2 })
      matRim.material = matRimMat
      matRim.isPickable = false

      // ---------------------------------------------------------- base / arm
      const addBox = (
        name: string,
        size: { width: number; height: number; depth: number },
        position: [number, number, number],
        material: StandardMaterial,
        options: { rotationX?: number; rotationZ?: number; meta?: MicroMeta; parent?: TransformNode } = {},
      ): Mesh => {
        const mesh = MeshBuilder.CreateBox(name, size, scene as Scene)
        mesh.position.set(position[0], position[1], position[2])
        if (options.rotationX) mesh.rotation.x = options.rotationX
        if (options.rotationZ) mesh.rotation.z = options.rotationZ
        mesh.material = material
        if (options.meta) mesh.metadata = options.meta
        if (options.parent) mesh.parent = options.parent
        return mesh
      }

      const addCylinder = (
        name: string,
        dimensions: { diameterTop?: number; diameterBottom?: number; diameter?: number; height: number; tessellation?: number },
        position: [number, number, number],
        material: StandardMaterial,
        options: {
          rotationX?: number
          rotationZ?: number
          meta?: MicroMeta
          parent?: TransformNode
        } = {},
      ): Mesh => {
        const mesh = MeshBuilder.CreateCylinder(
          name,
          { tessellation: 36, ...dimensions },
          scene as Scene,
        )
        mesh.position.set(position[0], position[1], position[2])
        if (options.rotationX) mesh.rotation.x = options.rotationX
        if (options.rotationZ) mesh.rotation.z = options.rotationZ
        mesh.material = material
        if (options.meta) mesh.metadata = options.meta
        if (options.parent) mesh.parent = options.parent
        return mesh
      }

      // Plinth, deck and blue trim on the front edge.
      addBox('base-plinth', { width: 2.24, height: 0.16, depth: 2.62 }, [0, 0.08, -0.1], matGraphite)
      addBox('base-deck', { width: 2.04, height: 0.2, depth: 2.38 }, [0, 0.25, -0.1], matBody)
      addBox('base-trim', { width: 1.3, height: 0.055, depth: 0.03 }, [0, 0.285, -1.295], matAccent)
      addBox('base-trim-left', { width: 0.16, height: 0.055, depth: 0.03 }, [-0.86, 0.285, -1.295], matBodyAccent)
      addBox('base-trim-right', { width: 0.16, height: 0.055, depth: 0.03 }, [0.86, 0.285, -1.295], matBodyAccent)

      // Rear arm / pillar and head.
      addBox('arm-pillar', { width: 0.74, height: 2.95, depth: 0.5 }, [0, 1.79, 0.82], matBody)
      addBox('arm-spine', { width: 0.44, height: 2.55, depth: 0.14 }, [0, 1.8, 1.11], matBodyAccent)
      addBox('arm-panel', { width: 0.46, height: 0.36, depth: 0.05 }, [0, 0.78, 0.555], matAccent)
      addBox('arm-panel-inset', { width: 0.32, height: 0.1, depth: 0.03 }, [0, 0.78, 0.53], matGraphite)
      addBox('scope-head', { width: 1.16, height: 0.58, depth: 1.02 }, [0, 3.33, 0.4], matBody)
      addBox('scope-head-trim', { width: 1.0, height: 0.07, depth: 0.04 }, [0, 3.13, -0.125], matAccent)
      addBox('scope-head-cap', { width: 1.24, height: 0.08, depth: 1.1 }, [0, 3.65, 0.4], matBodyAccent)
      addCylinder('nosepiece-post', { diameter: 0.5, height: 0.32 }, [0, 2.98, 0.3], matGraphite)

      // Eyepiece tilted slightly toward the viewer.
      const eyeTilt = -0.32
      addCylinder('eyepiece-tube', { diameter: 0.34, height: 0.82 }, [0, 3.86, 0.03], matBody, {
        rotationX: eyeTilt,
      })
      addCylinder('eyepiece-collar', { diameter: 0.42, height: 0.16 }, [0, 4.2, -0.085], matGraphite, {
        rotationX: eyeTilt,
      })
      addCylinder('eyepiece-cup', { diameter: 0.47, height: 0.2 }, [0, 4.31, -0.12], matBlack, {
        rotationX: eyeTilt,
      })
      addCylinder('eyepiece-lens', { diameter: 0.33, height: 0.04 }, [0, 4.415, -0.156], matLens, {
        rotationX: eyeTilt,
      })
      addCylinder('eyepiece-ring', { diameter: 0.44, height: 0.06 }, [0, 4.12, -0.058], matMetal, {
        rotationX: eyeTilt,
      })

      // --------------------------------------------------------- illuminator
      const lampMeta: MicroMeta = { action: 'toggleLight' }
      addCylinder('illuminator-housing', { diameter: 0.48, height: 0.15 }, [0, 0.425, -0.12], matGraphite, {
        meta: lampMeta,
      })
      addCylinder('illuminator-ring', { diameter: 0.4, height: 0.05 }, [0, 0.5, -0.12], matMetal, {
        meta: lampMeta,
      })
      addCylinder('lamp-lens', { diameter: 0.32, height: 0.05 }, [0, 0.525, -0.12], matLamp, {
        meta: lampMeta,
      })
      const powerButton = addCylinder(
        'power-button',
        { diameter: 0.16, height: 0.05 },
        [0.64, 0.37, -0.92],
        matPower,
        { meta: lampMeta },
      )
      addCylinder('power-button-ring', { diameter: 0.22, height: 0.03 }, [0.64, 0.355, -0.92], matMetal, {
        meta: lampMeta,
      })

      // Light cones (not pickable so clicks reach the slide behind them).
      const beamLower = addCylinder(
        'beam-lower',
        { diameterTop: 0.28, diameterBottom: 0.4, height: 0.84 },
        [0, 0.97, -0.12],
        matBeam,
      )
      beamLower.isPickable = false
      const beamUpper = addCylinder(
        'beam-upper',
        { diameterTop: 0.1, diameterBottom: 0.32, height: 0.52 },
        [0, 1.86, -0.12],
        matBeam,
      )
      beamUpper.isPickable = false

      // Condenser below the stage.
      addCylinder('condenser', { diameter: 0.42, height: 0.16 }, [0, 1.32, -0.12], matGraphite)
      const condenserLens = addCylinder(
        'condenser-lens',
        { diameter: 0.3, height: 0.05 },
        [0, 1.42, -0.12],
        matLamp,
        { meta: lampMeta },
      )

      // --------------------------------------------------------------- stage
      const stageGroup = new TransformNode('stage-group', scene)
      stageGroup.position.set(0, 1.5, -0.12)

      addBox('stage-plate', { width: 2.0, height: 0.1, depth: 1.46 }, [0, 0, 0], matStage, {
        parent: stageGroup,
      })
      addBox('stage-edge', { width: 2.04, height: 0.035, depth: 1.5 }, [0, 0.035, 0], matGraphite, {
        parent: stageGroup,
      })
      // Mechanical stage drop-down lip on the right.
      addBox('stage-drive', { width: 0.16, height: 0.42, depth: 0.62 }, [1.08, -0.16, 0.42], matGraphite, {
        parent: stageGroup,
      })
      addCylinder('stage-drive-knob', { diameter: 0.16, height: 0.1 }, [1.2, -0.02, 0.42], matMetal, {
        rotationZ: Math.PI / 2,
        parent: stageGroup,
      })

      const slideMeta: MicroMeta = { action: 'nextSpecimen' }
      addBox('slide-glass', { width: 1.12, height: 0.035, depth: 0.42 }, [0.02, 0.09, 0], matSlide, {
        parent: stageGroup,
        meta: slideMeta,
      })
      const smear = addBox('slide-smear', { width: 0.62, height: 0.012, depth: 0.28 }, [0.02, 0.112, 0], matSmear, {
        parent: stageGroup,
        meta: slideMeta,
      })
      addBox('slide-coverslip', { width: 0.5, height: 0.006, depth: 0.24 }, [0.03, 0.12, 0], matCoverslip, {
        parent: stageGroup,
        meta: slideMeta,
      })
      addBox('slide-clip-left', { width: 0.12, height: 0.055, depth: 0.38 }, [-0.4, 0.13, 0], matMetal, {
        parent: stageGroup,
        meta: slideMeta,
      })
      addBox('slide-clip-right', { width: 0.12, height: 0.055, depth: 0.38 }, [0.46, 0.13, 0], matMetal, {
        parent: stageGroup,
        meta: slideMeta,
      })

      // ------------------------------------------------------------ nosepiece
      const nosePivot = new TransformNode('nosepiece', scene)
      nosePivot.position.set(0, NOSE_HEIGHT, 0.3)

      const turret = MeshBuilder.CreateCylinder(
        'turret-disc',
        { diameter: 1.16, height: 0.16, tessellation: 48 },
        scene,
      )
      turret.position.y = 0.08
      turret.material = matBodyAccent
      turret.parent = nosePivot

      const turretRim = MeshBuilder.CreateTorus(
        'turret-rim',
        { diameter: 1.14, thickness: 0.07, tessellation: 48 },
        scene,
      )
      turretRim.position.y = 0.08
      turretRim.material = matMetal
      turretRim.parent = nosePivot

      const objectiveBarrelMats: Record<Objective, StandardMaterial> = {} as Record<Objective, StandardMaterial>
      const objectiveBandMats: Record<Objective, StandardMaterial> = {} as Record<Objective, StandardMaterial>

      OBJECTIVES.forEach((id, index) => {
        const angle = (index * Math.PI * 2) / OBJECTIVES.length
        const node = new TransformNode(`objective-${id}`, scene)
        node.parent = nosePivot
        node.position.set(Math.sin(angle) * NOSE_RADIUS, 0, -Math.cos(angle) * NOSE_RADIUS)
        const meta: MicroMeta = { action: 'selectObjective', objective: id }

        const barrelMat = makeMat(`objective-barrel-${id}`, '#d7e1ee', {
          specular: 0.6,
          emissive: 0.03,
        })
        const bandMat = makeMat(`objective-band-${id}`, OBJECTIVE_COLORS[id], {
          specular: 0.35,
          emissive: 0.14,
        })
        objectiveBarrelMats[id] = barrelMat
        objectiveBandMats[id] = bandMat

        const addPart = (
          name: string,
          dimensions: { diameterTop?: number; diameterBottom?: number; diameter?: number; height: number },
          y: number,
          material: StandardMaterial,
        ): Mesh => {
          const mesh = MeshBuilder.CreateCylinder(name, { tessellation: 28, ...dimensions }, scene as Scene)
          mesh.position.set(0, y, 0)
          mesh.material = material
          mesh.metadata = meta
          mesh.parent = node
          return mesh
        }

        addPart(`objective-collar-${id}`, { diameter: 0.3, height: 0.12 }, -0.04, matGraphite)
        addPart(`objective-upper-${id}`, { diameter: 0.27, height: 0.28 }, -0.22, barrelMat)
        const length = OBJECTIVE_LENGTHS[id]
        addPart(
          `objective-barrel-${id}`,
          { diameterTop: 0.22, diameterBottom: 0.15, height: length },
          -0.36 - length / 2,
          barrelMat,
        )
        addPart(`objective-band-${id}`, { diameter: 0.17, height: 0.07 }, -0.36 - length + 0.09, bandMat)
        addPart(`objective-tip-${id}`, { diameter: 0.12, height: 0.06 }, -0.36 - length + 0.03, matBlack)
      })

      // Load the detailed CC0 laboratory microscope as the main body. The procedural
      // objective and focus controls remain overlaid so their picks and motion
      // continue to drive the microscope interaction.
      const microscopeRoot = new TransformNode('imported-microscope-root', scene)
      void SceneLoader.ImportMeshAsync('', '/models/', 'laboratory-microscope.glb', scene)
        .then((result) => {
          if (!scene || scene.isDisposed) return
          const gltfRoot = result.meshes.find((mesh) => mesh.name === '__root__')
          if (gltfRoot) {
            gltfRoot.parent = microscopeRoot
            microscopeRoot.scaling.setAll(1.9)
          }
          const replacedParts = /^(base-|arm-|scope-|eyepiece-|nosepiece-post|illuminator-housing|illuminator-ring|stage-plate|stage-edge|stage-drive)/
          scene.meshes.forEach((mesh) => {
            if (replacedParts.test(mesh.name)) mesh.isVisible = false
          })
          dirtyRef.current = true
        })
        .catch((error: unknown) => {
          console.warn('CC0 microscope model failed to load; keeping procedural model', error)
        })

      // ---------------------------------------------------------- focus knobs
      const knobGroups: TransformNode[] = []

      ;[-1, 1].forEach((side) => {
        const group = new TransformNode(`focus-knob-${side}`, scene)
        group.position.set(0, 1.32, 0.82)
        const meta: MicroMeta = { action: 'focus' }

        addCylinder(
          `focus-coarse-${side}`,
          { diameter: 0.56, height: 0.22 },
          [side * 0.5, 0, 0],
          matGraphite,
          { rotationZ: Math.PI / 2, meta, parent: group },
        )
        addCylinder(
          `focus-fine-${side}`,
          { diameter: 0.3, height: 0.16 },
          [side * 0.68, 0, 0],
          matMetal,
          { rotationZ: Math.PI / 2, meta, parent: group },
        )
        for (let spoke = 0; spoke < 4; spoke += 1) {
          addBox(
            `focus-spoke-${side}-${spoke}`,
            { width: 0.03, height: 0.075, depth: 0.46 },
            [side * 0.772, 0, 0],
            matMetal,
            { rotationX: (spoke * Math.PI) / 4, meta, parent: group },
          )
        }
        knobGroups.push(group)
      })

      // Small status LED next to the power button.
      const ledMat = makeMat('power-led', '#22c55e', { emissive: 0.9, specular: 0.2 })
      addCylinder('power-led', { diameter: 0.06, height: 0.03 }, [0.87, 0.37, -0.92], ledMat, {
        meta: lampMeta,
      })

      // ------------------------------------------------------------- picking
      let pointerDown: { x: number; y: number } | null = null

      const handleClick = (): void => {
        if (!scene) return
        const pick = scene.pick(scene.pointerX, scene.pointerY, (mesh) => {
          if (!mesh.isVisible || !mesh.isEnabled() || mesh.visibility <= 0.05) return false
          const meta = mesh.metadata as MicroMeta | null
          return Boolean(meta && meta.action)
        })
        const meta = (pick?.pickedMesh?.metadata ?? null) as MicroMeta | null
        if (!meta || !meta.action) return
        if (meta.action === 'selectObjective' && meta.objective) {
          callbacksRef.current.onSelectObjective(meta.objective)
        } else if (meta.action === 'toggleLight') {
          callbacksRef.current.onToggleLight()
        } else if (meta.action === 'focus') {
          callbacksRef.current.onFocusStep()
        } else if (meta.action === 'nextSpecimen') {
          callbacksRef.current.onNextSpecimen()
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
      let lastTick = performance.now()
      let lastRenderedAt = 0
      let lastKey = ''

      const smooth = (current: number, target: number, rate: number, dt: number): number => {
        const factor = 1 - Math.exp(-rate * dt)
        const next = current + (target - current) * factor
        return Math.abs(target - next) < 0.0008 ? target : next
      }

      engine.runRenderLoop(() => {
        if (!scene || scene.isDisposed) return
        const now = performance.now()
        const dt = Math.min((now - lastTick) / 1000, 0.12)
        lastTick = now

        const current = propsRef.current
        const key = `${current.specimenId}|${current.objective}|${Math.round(current.focus)}|${current.lightOn}|${current.stain}`

        const cameraActive =
          Math.abs(camera.inertialAlphaOffset) > 1e-4 ||
          Math.abs(camera.inertialBetaOffset) > 1e-4 ||
          Math.abs(camera.inertialRadiusOffset) > 1e-4

        // Static appearance updates whenever props change.
        if (key !== lastKey) {
          lastKey = key
          dirtyRef.current = true
        }
        if (dirtyRef.current) {
          dirtyRef.current = false
          const on = current.lightOn

          // Lamp, lens, LED and light cones.
          if (on) {
            matLamp.diffuseColor = Color3.FromHexString('#fef3c7')
            matLamp.emissiveColor = Color3.FromHexString('#fbbf24').scale(1.15)
            matLamp.specularColor = new Color3(1, 1, 1).scale(0.4)
            matLens.diffuseColor = Color3.FromHexString('#bae6fd')
            matLens.emissiveColor = Color3.FromHexString('#38bdf8').scale(0.85)
            matBeam.alpha = 0.13
            matBeam.emissiveColor = Color3.FromHexString('#fde68a')
            matPower.diffuseColor = Color3.FromHexString('#22c55e')
            matPower.emissiveColor = Color3.FromHexString('#22c55e').scale(0.9)
            ledMat.emissiveColor = Color3.FromHexString('#4ade80').scale(1.2)
          } else {
            matLamp.diffuseColor = Color3.FromHexString('#334155')
            matLamp.emissiveColor = Color3.FromHexString('#334155').scale(0.05)
            matLens.diffuseColor = Color3.FromHexString('#64748b')
            matLens.emissiveColor = new Color3(0.03, 0.05, 0.08)
            matBeam.alpha = 0
            matPower.diffuseColor = Color3.FromHexString('#134e4a')
            matPower.emissiveColor = Color3.FromHexString('#134e4a').scale(0.2)
            ledMat.emissiveColor = Color3.FromHexString('#14532d').scale(0.25)
          }

          // Specimen smear colour, brightened by lamp, tinted by stain.
          const base = SPECIMEN_SMEAR[current.specimenId]
          const tint = STAIN_TINTS[current.stain]
          const stained = tint.opacity > 0 ? mixHex(base, tint.color, Math.min(0.75, tint.opacity * 2.4)) : Color3.FromHexString(base)
          matSmear.diffuseColor = stained
          matSmear.emissiveColor = stained.scale(on ? 0.55 : 0.06)

          // Active objective is brighter and its colour band glows.
          OBJECTIVES.forEach((id) => {
            const active = id === current.objective
            const barrel = objectiveBarrelMats[id]
            const band = objectiveBandMats[id]
            const bandColor = Color3.FromHexString(OBJECTIVE_COLORS[id])
            band.emissiveColor = bandColor.scale(active ? 0.95 : 0.12)
            if (active) {
              barrel.diffuseColor = Color3.FromHexString('#f8fbff')
              barrel.emissiveColor = Color3.FromHexString('#22d3ee').scale(0.28)
            } else {
              barrel.diffuseColor = Color3.FromHexString('#b7c3d4')
              barrel.emissiveColor = Color3.FromHexString('#1e293b').scale(0.08)
            }
          })

          // Keep the glowing smear flush on the slide.
          smear.scaling.y = on ? 1.2 : 0.8
          void condenserLens
          void powerButton
        }

        // Smooth turret, stage and knob motion.
        const objectiveIndex = Math.max(0, OBJECTIVES.indexOf(current.objective))
        const targetNose = (objectiveIndex * Math.PI * 2) / OBJECTIVES.length
        const noseTarget = nosePivot.rotation.y + shortAngleDelta(targetNose, nosePivot.rotation.y)
        nosePivot.rotation.y = smooth(nosePivot.rotation.y, noseTarget, 9, dt)
        const targetStageY = 1.5 + (Math.min(100, Math.max(0, current.focus)) / 100 - 1) * 0.14
        stageGroup.position.y = smooth(stageGroup.position.y, targetStageY, 10, dt)
        const targetKnob = -(Math.min(100, Math.max(0, current.focus)) / 100) * Math.PI * 1.6
        knobGroups.forEach((group) => {
          group.rotation.x = smooth(group.rotation.x, targetKnob, 10, dt)
        })

        const moving =
          Math.abs(nosePivot.rotation.y - noseTarget) > 0.0008 ||
          Math.abs(stageGroup.position.y - targetStageY) > 0.0008 ||
          knobGroups.some((group) => Math.abs(group.rotation.x - targetKnob) > 0.0008)

        if (!cameraActive && !moving && !dirtyRef.current && now - lastRenderedAt < 100) return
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
      console.warn('3D microscope failed to build', error)
      resizeObserver?.disconnect()
      scene?.dispose()
      engine.dispose()
      callbacksRef.current.onUnavailable()
      return
    }
  }, [])

  return (
    <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-950">
      <div className="relative h-[430px] w-full select-none sm:h-[540px]">
        <canvas
          ref={canvasRef}
          className="block h-full w-full touch-none outline-none"
          aria-label={t('microscope.title')}
        />
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <p className="max-w-[78%] rounded-lg border border-slate-700/80 bg-slate-950/75 px-3 py-2 text-[11px] font-medium leading-snug text-slate-200 backdrop-blur">
            {t('microscope.hint')}
          </p>
          <span className="rounded-full border border-cyan-400/40 bg-cyan-400/10 px-2.5 py-1 text-[10px] font-bold uppercase tracking-[0.14em] text-cyan-200 backdrop-blur">
            {objective}
          </span>
        </div>
        <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-2">
          <span className="rounded-full border border-white/10 bg-slate-950/70 px-2.5 py-1 text-[10px] font-semibold text-slate-200 backdrop-blur">
            {t(`microscope.specimens.${specimenId}.name`)}
          </span>
          <span
            className={[
              'rounded-full border px-2.5 py-1 text-[10px] font-semibold backdrop-blur',
              lightOn
                ? 'border-amber-300/40 bg-amber-300/10 text-amber-200'
                : 'border-slate-600 bg-slate-900/70 text-slate-400',
            ].join(' ')}
          >
            {lightOn ? t('microscope.lightOn') : t('microscope.lightOff')}
          </span>
        </div>
      </div>
    </div>
  )
}
