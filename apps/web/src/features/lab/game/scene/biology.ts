import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import {
  addBox,
  addCyl,
  addSphere,
  clamp,
  damp,
  dampAngle,
  makeGlass,
  makeMat,
  tagObject,
  type BuildCtx,
  type Objective,
  type SubjectRuntime,
} from './util'

const OBJECTIVES: Objective[] = ['4x', '10x', '40x']
const TURRET_ANGLES: Record<Objective, number> = {
  '4x': 0,
  '10x': (Math.PI * 2) / 3,
  '40x': (Math.PI * 4) / 3,
}
const OBJECTIVE_LENGTHS: Record<Objective, number> = { '4x': 0.3, '10x': 0.36, '40x': 0.44 }
const OBJECTIVE_COLORS: Record<Objective, string> = { '4x': '#dc2626', '10x': '#eab308', '40x': '#2563eb' }
const SLIDE_STAGE_LOCAL = new Vector3(-0.08, 0.048, 0)
const SLIDE_REST = new Vector3(2.15, 0, 0.08)
const SLIDE_REST_ROT = 0.28
const STAGE_BASE_Y = 1.12
const TARGET_RADIUS = 1.5

const distXZ = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z)

export function buildBiology(ctx: BuildCtx): SubjectRuntime {
  const { scene, objects } = ctx
  const box = (name: string, parent: TransformNode, size: [number, number, number], pos: [number, number, number], material: StandardMaterial, rot?: [number, number, number]): Mesh =>
    addBox(scene, name, parent, size, pos, material, rot)
  const cyl = (name: string, parent: TransformNode, dims: Parameters<typeof addCyl>[3], pos: [number, number, number], material: StandardMaterial, rot?: [number, number, number]): Mesh =>
    addCyl(scene, name, parent, dims, pos, material, rot)
  const sphere = (name: string, parent: TransformNode, diameter: number, pos: [number, number, number], material: StandardMaterial, segments = 16): Mesh =>
    addSphere(scene, name, parent, diameter, pos, material, segments)

  const bodyMat = makeMat(scene, 'bio-body', '#d9e1e6', { specular: 0.5, emissiveScale: 0.06 })
  const darkMat = makeMat(scene, 'bio-dark', '#151c28', { specular: 0.45, emissiveScale: 0.05 })
  const metalMat = makeMat(scene, 'bio-metal', '#a9b5c1', { specular: 0.85, emissiveScale: 0.08 })
  const brassMat = makeMat(scene, 'bio-brass', '#c19a4b', { specular: 0.6, emissiveScale: 0.08 })

  /* ================= compound microscope ================= */
  const microRest = new Vector3(-2.0, 0, 0.95)
  const microRoot = new TransformNode('microscope', scene)
  microRoot.position.copyFrom(microRest)

  box('bio-base', microRoot, [1.8, 0.16, 1.75], [0, 0.08, 0.2], darkMat)
  box('bio-base-top', microRoot, [1.56, 0.08, 1.5], [0, 0.2, 0.2], bodyMat)
  const arm = box('bio-arm', microRoot, [0.48, 2.1, 0.52], [0, 1.25, 0.56], bodyMat)
  arm.rotation.x = -0.05
  box('bio-arm-spine', microRoot, [0.22, 1.92, 0.16], [0, 1.2, 0.84], darkMat)
  box('bio-head', microRoot, [0.92, 0.52, 0.94], [0, 2.26, 0.22], bodyMat)
  box('bio-head-top', microRoot, [0.8, 0.1, 0.82], [0, 2.56, 0.22], darkMat)
  box('bio-arm-knob-rail', microRoot, [0.3, 1.25, 0.2], [0, 1.0, 0.6], darkMat)

  // eyepiece (leaning towards the student)
  const eyepiece = new TransformNode('bio-eyepiece', scene)
  eyepiece.parent = microRoot
  eyepiece.position.set(0, 2.5, 0.08)
  eyepiece.rotation.x = -0.72
  cyl('bio-eyepiece-tube', eyepiece, { height: 0.66, diameter: 0.34, tessellation: 20 }, [0, 0.32, 0], bodyMat)
  cyl('bio-eyepiece-ring', eyepiece, { height: 0.08, diameter: 0.4, tessellation: 20 }, [0, 0.02, 0], darkMat)
  cyl('bio-eyepiece-cup', eyepiece, { height: 0.2, diameter: 0.44, tessellation: 20 }, [0, 0.69, 0], darkMat)
  cyl('bio-eyepiece-lens', eyepiece, { height: 0.03, diameter: 0.32, tessellation: 20 }, [0, 0.8, 0], makeMat(scene, 'bio-lens', '#7dd3fc', { emissive: '#38bdf8', emissiveScale: 0.55, specular: 0.9 }))

  // rotating nosepiece with three objectives
  const turret = new TransformNode('bio-turret', scene)
  turret.parent = microRoot
  turret.position.set(0, 1.84, -0.02)
  turret.rotation.y = -TURRET_ANGLES['10x']
  cyl('bio-turret-disc', turret, { height: 0.2, diameter: 0.78, tessellation: 28 }, [0, 0.04, 0], darkMat)
  cyl('bio-turret-neck', turret, { height: 0.3, diameter: 0.42, tessellation: 20 }, [0, 0.2, 0.04], bodyMat)
  cyl('bio-turret-cap', turret, { height: 0.06, diameter: 0.86, tessellation: 28 }, [0, 0.15, 0], metalMat)
  OBJECTIVES.forEach((objective) => {
    const angle = TURRET_ANGLES[objective]
    const length = OBJECTIVE_LENGTHS[objective]
    const px = Math.sin(angle) * 0.27
    const pz = -Math.cos(angle) * 0.27
    cyl(`bio-obj-${objective}`, turret, { height: length, diameter: 0.17, tessellation: 18 }, [px, -0.06 - length / 2, pz], metalMat)
    cyl(`bio-obj-band-${objective}`, turret, { height: 0.075, diameter: 0.19, tessellation: 18 }, [px, -0.06 - length * 0.72, pz], makeMat(scene, `bio-obj-band-mat-${objective}`, OBJECTIVE_COLORS[objective], { emissiveScale: 0.35, specular: 0.4 }))
    cyl(`bio-obj-tip-${objective}`, turret, { height: 0.06, diameter: 0.25, tessellation: 18 }, [px, -0.06 - length - 0.015, pz], darkMat)
  })

  // mechanical stage (moves slightly with focus)
  const stageNode = new TransformNode('bio-stage', scene)
  stageNode.parent = microRoot
  stageNode.position.set(0, STAGE_BASE_Y, -0.28)
  box('bio-stage-platform', stageNode, [1.5, 0.09, 1.2], [0, 0, 0], darkMat)
  box('bio-stage-edge', stageNode, [1.54, 0.03, 1.24], [0, -0.04, 0], metalMat)
  const apertureMat = makeMat(scene, 'bio-aperture', '#0b1220', { emissive: '#38bdf8', emissiveScale: 0.18, disableLighting: false })
  cyl('bio-aperture', stageNode, { height: 0.012, diameter: 0.36, tessellation: 24 }, [0, 0.05, 0], apertureMat)
  box('bio-clip-left', stageNode, [0.5, 0.035, 0.07], [-0.5, 0.065, 0.16], brassMat)
  box('bio-clip-right', stageNode, [0.5, 0.035, 0.07], [0.5, 0.065, 0.16], brassMat)
  sphere('bio-clip-knob-l', stageNode, 0.1, [-0.72, 0.09, 0.16], brassMat)
  sphere('bio-clip-knob-r', stageNode, 0.1, [0.72, 0.09, 0.16], brassMat)
  const stageAnchor = new TransformNode('bio-stage-anchor', scene)
  stageAnchor.parent = stageNode
  stageAnchor.position.copyFrom(SLIDE_STAGE_LOCAL)

  // illuminator + light beam
  box('bio-illuminator', microRoot, [0.58, 0.24, 0.58], [0, 0.72, -0.28], darkMat)
  box('bio-illuminator-top', microRoot, [0.46, 0.05, 0.46], [0, 0.865, -0.28], metalMat)
  const lampMat = makeMat(scene, 'bio-lamp', '#ffe6a8', { emissive: '#ffdf9a', emissiveScale: 0.06, specular: 0.6 })
  cyl('bio-lamp-disc', microRoot, { height: 0.04, diameter: 0.34, tessellation: 24 }, [0, 0.9, -0.28], lampMat)
  const beamMat = makeMat(scene, 'bio-beam', '#ffe2a6', { disableLighting: true, alpha: 0, backFaceCulling: false })
  const beam = cyl('bio-beam', microRoot, { height: 0.32, diameterBottom: 0.24, diameterTop: 0.5, tessellation: 20 }, [0, 1.0, -0.28], beamMat)
  beam.setEnabled(false)
  const lampLight = new PointLight('bio-lamp-light', new Vector3(microRest.x, 1.6, microRest.z - 0.28), scene)
  lampLight.diffuse = new Color3(1, 0.9, 0.68)
  lampLight.intensity = 0
  lampLight.range = 5.5

  // coaxial focus knobs
  const knobMat = makeMat(scene, 'bio-knob', '#202a3a', { specular: 0.5 })
  const knobNodes: TransformNode[] = []
  for (const side of [-1, 1]) {
    const knob = new TransformNode(`bio-focus-knob-${side}`, scene)
    knob.parent = microRoot
    knob.position.set(side * 0.32, 0.92, 0.52)
    cyl(`bio-focus-knob-cyl-${side}`, knob, { height: 0.2, diameter: 0.46, tessellation: 24 }, [0, 0, 0], knobMat, [0, 0, Math.PI / 2])
    cyl(`bio-focus-knob-hub-${side}`, knob, { height: 0.26, diameter: 0.2, tessellation: 18 }, [0, 0, 0], brassMat, [0, 0, Math.PI / 2])
    box(`bio-focus-knob-marker-${side}`, knob, [0.06, 0.24, 0.07], [0, 0.19, 0], makeMat(scene, `bio-knob-marker-${side}`, '#f8fafc', { emissiveScale: 0.35 }))
    knobNodes.push(knob)
  }

  ctx.register({
    id: 'microscope', root: microRoot, restPos: microRest.clone(), restRotY: 0, carryY: 2.6, anchorHeight: 1.5,
    movable: false, placeRadius: 1.15, snapRotation: true,
  })
  tagObject(microRoot, 'microscope')

  /* ================= glass slide ================= */
  const slideRoot = new TransformNode('slide', scene)
  slideRoot.position.copyFrom(SLIDE_REST)
  slideRoot.rotation.y = SLIDE_REST_ROT
  const slideGlass = makeGlass(scene, 'bio-slide-glass', '#cfe8f2', 0.34)
  const plate = box('bio-slide-plate', slideRoot, [1.04, 0.035, 0.48], [0, 0.022, 0], slideGlass)
  plate.alphaIndex = 6
  box('bio-slide-label', slideRoot, [0.3, 0.04, 0.46], [-0.34, 0.024, 0], makeMat(scene, 'bio-slide-paper', '#eff3f3', { emissiveScale: 0.25 }))
  box('bio-slide-stripe', slideRoot, [0.07, 0.043, 0.46], [-0.465, 0.024, 0], makeMat(scene, 'bio-slide-stripe', '#8b5cf6', { emissiveScale: 0.3 }))
  box('bio-slide-specimen', slideRoot, [0.28, 0.02, 0.28], [0.12, 0.032, 0], makeMat(scene, 'bio-slide-specimen', '#7c3aed', { emissiveScale: 0.35, alpha: 0.85 }))
  const nucleiMat = makeMat(scene, 'bio-slide-nuclei', '#3b0f70', { emissiveScale: 0.25 })
  sphere('bio-slide-nucleus-1', slideRoot, 0.06, [0.07, 0.046, 0.05], nucleiMat)
  sphere('bio-slide-nucleus-2', slideRoot, 0.055, [0.17, 0.046, -0.03], nucleiMat)
  sphere('bio-slide-nucleus-3', slideRoot, 0.05, [0.1, 0.046, -0.07], nucleiMat)
  const coverslip = box('bio-slide-coverslip', slideRoot, [0.42, 0.012, 0.36], [0.12, 0.044, 0], makeGlass(scene, 'bio-slide-coverslip', '#d9f0f8', 0.22))
  coverslip.alphaIndex = 8
  ctx.register({
    id: 'slide', root: slideRoot, restPos: SLIDE_REST.clone(), restRotY: SLIDE_REST_ROT, carryY: 1.34, anchorHeight: 0.06,
    movable: true, placeRadius: 0.48, snapRotation: true,
  })
  tagObject(slideRoot, 'slide')

  /* ================= petri dish ================= */
  const petriRest = new Vector3(2.5, 0, 0.98)
  const petriRoot = new TransformNode('petri', scene)
  petriRoot.position.copyFrom(petriRest)
  const petriGlass = makeGlass(scene, 'bio-petri-glass', '#cfe8f2', 0.24)
  cyl('bio-petri-base', petriRoot, { height: 0.14, diameter: 1.15, tessellation: 32 }, [0, 0.07, 0], petriGlass).alphaIndex = 10
  const agar = cyl('bio-petri-agar', petriRoot, { height: 0.07, diameter: 1.02, tessellation: 32 }, [0, 0.105, 0], makeMat(scene, 'bio-agar', '#d9b25f', { emissiveScale: 0.16, specular: 0.25 }))
  agar.alphaIndex = 2
  const colonyMat = makeMat(scene, 'bio-colony', '#f6e9b6', { emissive: '#f0d68a', emissiveScale: 0.35, specular: 0.2 })
  const colonyMat2 = makeMat(scene, 'bio-colony-2', '#e9c97c', { emissiveScale: 0.3, specular: 0.2 })
  const colonies: Array<[number, number, number, StandardMaterial]> = [
    [-0.22, 0.2, 0.14, colonyMat], [0.18, -0.16, 0.18, colonyMat2], [0.26, 0.24, 0.1, colonyMat],
    [-0.12, -0.28, 0.12, colonyMat2], [0.02, 0.04, 0.09, colonyMat], [-0.32, -0.08, 0.1, colonyMat],
  ]
  colonies.forEach(([cx, cz, d, mat], index) => {
    const c = sphere(`bio-colony-${index}`, petriRoot, d, [cx, 0.145, cz], mat, 10)
    c.scaling.y = 0.55
  })
  const lid = cyl('bio-petri-lid', petriRoot, { height: 0.05, diameter: 1.22, tessellation: 32 }, [0, 0.225, 0], petriGlass)
  lid.alphaIndex = 11
  ctx.register({
    id: 'petri', root: petriRoot, restPos: petriRest.clone(), restRotY: 0, carryY: 1.28, anchorHeight: 0.12,
    movable: true, placeRadius: 0.64, snapRotation: false,
  })
  tagObject(petriRoot, 'petri')

  /* ================= leaf specimen on a tile ================= */
  const leafRest = new Vector3(3.75, 0, 0.45)
  const leafRoot = new TransformNode('leaf', scene)
  leafRoot.position.copyFrom(leafRest)
  const leafTileMat = makeMat(scene, 'bio-leaf-tile', '#cdd7da', { specular: 0.3, emissiveScale: 0.05 })
  box('bio-leaf-tile', leafRoot, [1.75, 0.05, 1.3], [0, 0.025, 0], leafTileMat)
  const leafMat = makeMat(scene, 'bio-leaf-green', '#2f8f4e', { emissiveScale: 0.18, specular: 0.35 })
  const leafBlade = sphere('bio-leaf-blade', leafRoot, 1, [0.05, 0.075, 0], leafMat, 20)
  leafBlade.scaling.set(1.05, 0.05, 0.46)
  leafBlade.rotation.y = -0.35
  const leafVein = box('bio-leaf-vein', leafRoot, [1.2, 0.012, 0.035], [0.02, 0.086, 0.0], makeMat(scene, 'bio-leaf-vein', '#86c98a', { emissiveScale: 0.2 }))
  leafVein.rotation.y = -0.35
  const stem = box('bio-leaf-stem', leafRoot, [0.5, 0.035, 0.06], [-0.6, 0.07, 0.2], makeMat(scene, 'bio-leaf-stem', '#4d7c2f', { emissiveScale: 0.15 }))
  stem.rotation.y = -0.35
  ctx.register({
    id: 'leaf', root: leafRoot, restPos: leafRest.clone(), restRotY: 0, carryY: 1.3, anchorHeight: 0.08,
    movable: true, placeRadius: 0.72, snapRotation: false,
  })
  tagObject(leafRoot, 'leaf')

  /* ================= decor ================= */
  const props = new TransformNode('bio-props', scene)
  box('bio-book-cover', props, [1.2, 0.08, 0.85], [-4.35, 0.04, 0.55], makeMat(scene, 'bio-book', '#1e3a5f', { specular: 0.25 }))
  box('bio-book-pages', props, [1.12, 0.06, 0.79], [-4.35, 0.09, 0.55], makeMat(scene, 'bio-book-pages', '#e9e4d2', { emissiveScale: 0.15 }))
  box('bio-book-top', props, [1.2, 0.03, 0.85], [-4.35, 0.135, 0.55], makeMat(scene, 'bio-book-top', '#274b78', { specular: 0.25 }))
  props.getChildMeshes(false).forEach((mesh) => { mesh.isPickable = false })

  /* ================= runtime state ================= */
  let lampOn = false
  let lampAmount = 0
  let focusValue = 30
  let focusCurrent = 30
  let objective: Objective = '10x'
  let slidePlaced = false

  const stageAnchorWorld = (): Vector3 => {
    stageNode.computeWorldMatrix(true)
    stageAnchor.computeWorldMatrix(true)
    return stageAnchor.getAbsolutePosition().clone()
  }

  const applyStage = (): void => {
    stageNode.position.y = STAGE_BASE_Y + (focusCurrent / 100) * 0.08
    for (const knob of knobNodes) knob.rotation.x = focusCurrent * 0.065
    apertureMat.emissiveColor = Color3.FromHexString('#38bdf8').scale(lampAmount > 0.05 ? 0.55 + 0.2 * lampAmount : 0.14)
  }
  applyStage()

  const runtime: SubjectRuntime = {
    objects,
    targetId: 'slide',
    targetRadius: TARGET_RADIUS,
    settleY: 0,
    targetPoint: () => {
      const pos = stageAnchorWorld()
      pos.y += 0.035
      return pos
    },
    onGrab(id) {
      if (id !== 'slide' || !slidePlaced) return
      slideRoot.computeWorldMatrix(true)
      const world = slideRoot.getAbsolutePosition().clone()
      slideRoot.parent = null
      slideRoot.position.copyFrom(world)
      slideRoot.rotation.set(0, 0, 0)
      slidePlaced = false
    },
    snapTarget(id, overTarget) {
      if (id !== 'slide' || !overTarget) return null
      const anchor = stageAnchorWorld()
      return {
        position: anchor,
        rotY: 0,
        effect: { type: 'slidePlaced' },
        onSnapped: () => {
          slideRoot.parent = stageNode
          slideRoot.position.copyFrom(SLIDE_STAGE_LOCAL)
          slideRoot.rotation.set(0, 0, 0)
          slidePlaced = true
        },
      }
    },
    setMicroscope(opts) {
      lampOn = opts.lamp
      focusValue = clamp(opts.focus, 0, 100)
      if (opts.objective === '4x' || opts.objective === '10x' || opts.objective === '40x') objective = opts.objective
    },
    async use(id, heldId, useCtx) {
      const primary = heldId ?? id
      if (!primary) return { ok: false, tone: 'warn', message: 'Select an object on the bench first.' }
      if (primary === 'slide' && heldId) {
        const over = distXZ(slideRoot.getAbsolutePosition(), stageAnchorWorld()) <= TARGET_RADIUS
        return {
          ok: false,
          tone: 'warn',
          message: over
            ? 'The slide is over the stage — press Release to mount it on the stage.'
            : 'Carry the slide over the microscope stage, then press Release to mount it.',
        }
      }
      if (primary === 'microscope' || primary === 'slide') {
        if (!useCtx.slidePlaced) {
          return { ok: false, tone: 'warn', message: 'Mount the glass slide on the stage first: carry it over the stage and press Release.' }
        }
        if (!useCtx.lampOn) {
          return { ok: false, tone: 'warn', message: 'The microscope lamp is off — switch it on in the Lab controls panel.' }
        }
        const label = useCtx.objective.replace('x', '×')
        if (useCtx.focused && useCtx.objective === '40x') {
          return { ok: false, tone: 'info', message: 'The onion cells are already in focus at 40×. Press Reset Bench to repeat.' }
        }
        if (useCtx.objective !== '40x') {
          return {
            ok: true,
            tone: 'info',
            message: `Focused at ${label} — now switch the objective to 40× for the full onion-cell detail.`,
            effect: { type: 'focused' },
          }
        }
        return {
          ok: true,
          tone: 'success',
          message: 'Focused at 40× — onion epidermis cells with purple nuclei are clearly visible.',
          effect: { type: 'focused' },
        }
      }
      if (primary === 'petri') {
        return { ok: false, tone: 'info', message: 'Petri dish: nutrient agar with bacterial colonies. It is not needed for the onion-cell task.' }
      }
      if (primary === 'leaf') {
        return { ok: false, tone: 'info', message: 'Fresh bean leaf — a chloroplast specimen for a different practical.' }
      }
      return { ok: false, tone: 'info', message: 'Nothing to use here.' }
    },
    reset() {
      lampOn = false
      lampAmount = 0
      lampLight.intensity = 0
      beam.setEnabled(false)
      beamMat.alpha = 0
      focusValue = 30
      focusCurrent = 30
      objective = '10x'
      turret.rotation.y = -TURRET_ANGLES[objective]
      slidePlaced = false
      if (slideRoot.parent) slideRoot.parent = null
      slideRoot.position.copyFrom(SLIDE_REST)
      slideRoot.rotation.set(0, SLIDE_REST_ROT, 0)
      applyStage()
    },
    update(dt, now) {
      lampAmount = damp(lampAmount, lampOn ? 1 : 0, 8, dt)
      if (lampAmount > 0.01) {
        beam.setEnabled(true)
        beamMat.alpha = 0.15 * lampAmount
        lampMat.emissiveColor.set(0.2 + 1.25 * lampAmount, 0.18 + 1.02 * lampAmount, 0.12 + 0.58 * lampAmount)
        lampLight.intensity = lampAmount * (1.15 + 0.05 * Math.sin(now * 14))
      } else {
        beam.setEnabled(false)
        lampMat.emissiveColor.set(0.2, 0.18, 0.12)
        lampLight.intensity = 0
      }
      focusCurrent = damp(focusCurrent, focusValue, 7, dt)
      applyStage()
      turret.rotation.y = dampAngle(turret.rotation.y, -TURRET_ANGLES[objective], 8, dt)
    },
  }
  return runtime
}
