import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import {
  addBox,
  addCyl,
  addSphere,
  clamp,
  damp,
  makeLabel,
  makeMat,
  tagObject,
  type BuildCtx,
  type SubjectRuntime,
} from './util'
import { drawAmmeterFace, drawBatteryDisplay, type PhysicsReadout } from './physicsDraw'

const BOARD_TOP = 0.07
const WIRE_Y = 0.125
const WIRE_R = 0.042

const BATTERY_POS = new Vector3(-3.2, BOARD_TOP, 0.75)
const RESISTOR_POS = new Vector3(0, BOARD_TOP, 1.65)
const BULB_POS = new Vector3(3.2, BOARD_TOP, 0.75)
const AMMETER_POS = new Vector3(2.0, BOARD_TOP, -0.75)
const BAY_POS = new Vector3(0.12, BOARD_TOP, -0.85)
const SWITCH_REST = new Vector3(-2.45, BOARD_TOP, -0.92)
const SWITCH_REST_ROT = 0.3
const BAY_SEAT_Y = BOARD_TOP + 0.05
const TARGET_RADIUS = 1.35

type P2 = [number, number]

/** Round the corners of an XZ polyline so wire tubes bend smoothly. */
function roundPath(points: P2[], radius = 0.28, steps = 6): P2[] {
  if (points.length < 3) return points
  const out: P2[] = [points[0]]
  for (let i = 1; i < points.length - 1; i += 1) {
    const [px, pz] = points[i - 1]
    const [cx, cz] = points[i]
    const [nx, nz] = points[i + 1]
    const inLen = Math.hypot(cx - px, cz - pz)
    const outLen = Math.hypot(nx - cx, nz - cz)
    const r = Math.min(radius, inLen / 2, outLen / 2)
    if (r < 0.01) {
      out.push([cx, cz])
      continue
    }
    const ax = cx + ((px - cx) / inLen) * r
    const az = cz + ((pz - cz) / inLen) * r
    const bx = cx + ((nx - cx) / outLen) * r
    const bz = cz + ((nz - cz) / outLen) * r
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps
      const u = 1 - t
      const x = u * u * ax + 2 * u * t * cx + t * t * bx
      const z = u * u * az + 2 * u * t * cz + t * t * bz
      out.push([x, z])
    }
  }
  out.push(points[points.length - 1])
  return out
}

/** Sample an XZ polyline into a 3D tube path. */
function toTubePath(points: P2[], y: number, step = 0.12): Vector3[] {
  const out: Vector3[] = []
  for (let i = 0; i < points.length - 1; i += 1) {
    const [ax, az] = points[i]
    const [bx, bz] = points[i + 1]
    const len = Math.hypot(bx - ax, bz - az)
    const count = Math.max(1, Math.ceil(len / step))
    for (let s = 0; s < count; s += 1) {
      const t = s / count
      out.push(new Vector3(ax + (bx - ax) * t, y, az + (bz - az) * t))
    }
  }
  const last = points[points.length - 1]
  out.push(new Vector3(last[0], y, last[1]))
  return out
}

export function buildPhysics(ctx: BuildCtx): SubjectRuntime {
  const { scene, objects } = ctx
  const box = (name: string, parent: TransformNode, size: [number, number, number], pos: [number, number, number], material: StandardMaterial, rot?: [number, number, number]): Mesh =>
    addBox(scene, name, parent, size, pos, material, rot)
  const cyl = (name: string, parent: TransformNode, dims: Parameters<typeof addCyl>[3], pos: [number, number, number], material: StandardMaterial, rot?: [number, number, number]): Mesh =>
    addCyl(scene, name, parent, dims, pos, material, rot)
  const sphere = (name: string, parent: TransformNode, diameter: number, pos: [number, number, number], material: StandardMaterial): Mesh =>
    addSphere(scene, name, parent, diameter, pos, material)

  /* ================= board ================= */
  const props = new TransformNode('physics-props', scene)
  const boardMat = makeMat(scene, 'phy-board', '#16233a', { specular: 0.35, emissiveScale: 0.06 })
  box('phy-board', props, [9.9, 0.06, 4.34], [0, 0.04, 0.55], boardMat)
  const frameMat = makeMat(scene, 'phy-frame', '#2c4a72', { specular: 0.5, emissiveScale: 0.1 })
  box('phy-frame-front', props, [9.98, 0.035, 0.09], [0, 0.066, -1.585], frameMat)
  box('phy-frame-back', props, [9.98, 0.035, 0.09], [0, 0.066, 2.685], frameMat)
  box('phy-frame-left', props, [0.09, 0.035, 4.3], [-4.94, 0.066, 0.55], frameMat)
  box('phy-frame-right', props, [0.09, 0.035, 4.3], [4.94, 0.066, 0.55], frameMat)
  const screwMat = makeMat(scene, 'phy-screw', '#c9a44b', { specular: 0.8, emissiveScale: 0.12 })
  for (const sx of [-4.78, 4.78]) {
    for (const sz of [-1.42, 2.52]) {
      cyl(`phy-screw-${sx}-${sz}`, props, { height: 0.035, diameter: 0.14, tessellation: 14 }, [sx, 0.088, sz], screwMat)
    }
  }
  // soft dashed "circuit loop" hint printed on the board
  const hintMat = makeMat(scene, 'phy-print', '#3b5f92', { emissive: '#3b5f92', emissiveScale: 0.35, alpha: 0.5, specular: 0.1 })
  const hintA = box('phy-print-a', props, [0.06, 0.006, 3.3], [4.48, 0.073, 0.5], hintMat)
  hintA.isPickable = false
  props.getChildMeshes(false).forEach((mesh) => { mesh.isPickable = false })

  /* ================= shared material palette ================= */
  const darkMat = makeMat(scene, 'phy-dark', '#151d2b', { specular: 0.35, emissiveScale: 0.04 })
  const panelMat = makeMat(scene, 'phy-panel', '#22314a', { specular: 0.45, emissiveScale: 0.07 })
  const steelMat = makeMat(scene, 'phy-steel', '#9aa8b6', { specular: 0.75, emissiveScale: 0.08 })
  const brassMat = makeMat(scene, 'phy-brass', '#c29a48', { specular: 0.7, emissiveScale: 0.1 })
  const redMat = makeMat(scene, 'phy-red', '#dc2626', { specular: 0.5, emissiveScale: 0.2 })
  const blackMat = makeMat(scene, 'phy-black', '#0d1117', { specular: 0.35, emissiveScale: 0.02 })
  const creamMat = makeMat(scene, 'phy-cream', '#d9c9a3', { specular: 0.3, emissiveScale: 0.08 })

  const addPost = (parent: TransformNode, name: string, wx: number, wz: number, cap: StandardMaterial): Vector3 => {
    cyl(`${name}-post`, parent, { height: 0.17, diameter: 0.16, tessellation: 16 }, [wx, BOARD_TOP + 0.085, wz], steelMat)
    sphere(`${name}-cap`, parent, 0.17, [wx, BOARD_TOP + 0.19, wz], cap)
    return new Vector3(wx, BOARD_TOP + 0.1, wz)
  }

  /* ================= power supply (battery) ================= */
  const batteryRoot = new TransformNode('battery', scene)
  batteryRoot.position.copyFrom(BATTERY_POS)
  box('phy-bat-body', batteryRoot, [1.85, 0.92, 1.35], [0, 0.46, 0], darkMat)
  box('phy-bat-face', batteryRoot, [1.78, 0.84, 0.05], [0, 0.47, -0.68], panelMat)
  box('phy-bat-top', batteryRoot, [1.7, 0.05, 1.2], [0, 0.935, 0], panelMat)
  box('phy-bat-foot-l', batteryRoot, [0.26, 0.08, 1.2], [-0.7, 0.04, 0], blackMat)
  box('phy-bat-foot-r', batteryRoot, [0.26, 0.08, 1.2], [0.7, 0.04, 0], blackMat)
  for (const side of [-1, 1]) {
    box(`phy-bat-vent-${side}`, batteryRoot, [0.05, 0.42, 0.7], [side * 0.93, 0.5, 0.1], panelMat)
    for (let i = 0; i < 4; i += 1) {
      box(`phy-bat-vent-slit-${side}-${i}`, batteryRoot, [0.02, 0.035, 0.5], [side * 0.958, 0.34 + i * 0.1, 0.1], blackMat)
    }
  }
  // knob + output LED on the front panel corners (visual only)
  cyl('phy-bat-knob', batteryRoot, { height: 0.06, diameter: 0.2, tessellation: 18 }, [-0.66, 0.2, -0.72], steelMat, [Math.PI / 2, 0, 0])
  const batteryLedMat = makeMat(scene, 'phy-bat-led', '#22c55e', { disableLighting: true })
  sphere('phy-bat-led', batteryRoot, 0.09, [0.66, 0.2, -0.72], batteryLedMat)
  addPost(batteryRoot, 'phy-bat-plus', -2.55, 0.0, redMat)
  addPost(batteryRoot, 'phy-bat-minus', -3.85, 0.0, blackMat)
  cyl('phy-bat-plus-mark', batteryRoot, { height: 0.012, diameter: 0.18, tessellation: 16 }, [-2.55, BOARD_TOP + 0.006, -0.24], redMat)
  const plusLabel = makeLabel(scene, 'phy-plus-label', 0.3, 0.3, (c, w, h) => {
    c.clearRect(0, 0, w, h)
    c.fillStyle = '#f87171'
    c.font = `900 ${Math.round(h * 0.8)}px "Segoe UI", sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('+', w / 2, h * 0.52)
  }, { texW: 96, texH: 96, unlit: true })
  plusLabel.plane.parent = props
  plusLabel.plane.rotation.x = Math.PI / 2
  plusLabel.plane.position.set(-2.24, BOARD_TOP + 0.012, -0.05)
  const minusLabel = makeLabel(scene, 'phy-minus-label', 0.3, 0.3, (c, w, h) => {
    c.clearRect(0, 0, w, h)
    c.fillStyle = '#e2e8f0'
    c.font = `900 ${Math.round(h * 0.8)}px "Segoe UI", sans-serif`
    c.textAlign = 'center'
    c.textBaseline = 'middle'
    c.fillText('−', w / 2, h * 0.52)
  }, { texW: 96, texH: 96, unlit: true })
  minusLabel.plane.parent = props
  minusLabel.plane.rotation.x = Math.PI / 2
  minusLabel.plane.position.set(-3.56, BOARD_TOP + 0.012, -0.05)
  ctx.register({
    id: 'battery', root: batteryRoot, restPos: BATTERY_POS.clone(), restRotY: 0, carryY: 2.2, anchorHeight: 0.75,
    movable: false, placeRadius: 1.15, snapRotation: true,
  })
  tagObject(batteryRoot, 'battery')

  /* ================= resistor ================= */
  const resistorRoot = new TransformNode('resistor', scene)
  resistorRoot.position.copyFrom(RESISTOR_POS)
  const resBody = cyl('phy-res-body', resistorRoot, { height: 1.24, diameter: 0.42, tessellation: 24 }, [0, 0.34, 0], creamMat, [0, 0, Math.PI / 2])
  void resBody
  const bandMats: Array<[number, string]> = [[-0.38, '#5b3418'], [-0.24, '#111111'], [-0.1, '#111111'], [0.32, '#c9a227']]
  bandMats.forEach(([bx, hex], index) => {
    cyl(`phy-res-band-${index}`, resistorRoot, { height: 0.09, diameter: 0.432, tessellation: 24 }, [bx, 0.34, 0], makeMat(scene, `phy-res-band-mat-${index}`, hex, { specular: 0.35, emissiveScale: 0.06 }), [0, 0, Math.PI / 2])
  })
  const leadL = cyl('phy-res-lead-l', resistorRoot, { height: 0.52, diameter: 0.07, tessellation: 10 }, [-0.8, 0.22, 0], steelMat, [0, 0, Math.PI / 2])
  leadL.rotation.z = Math.PI / 2 - 0.22
  const leadR = cyl('phy-res-lead-r', resistorRoot, { height: 0.52, diameter: 0.07, tessellation: 10 }, [0.8, 0.22, 0], steelMat, [0, 0, Math.PI / 2 + 0.22])
  void leadR
  addPost(resistorRoot, 'phy-res-left', -1.05, 1.65, brassMat)
  addPost(resistorRoot, 'phy-res-right', 1.05, 1.65, brassMat)
  ctx.register({
    id: 'resistor', root: resistorRoot, restPos: RESISTOR_POS.clone(), restRotY: 0, carryY: 1.8, anchorHeight: 0.4,
    movable: false, placeRadius: 1.1, snapRotation: true,
  })
  tagObject(resistorRoot, 'resistor')

  /* ================= filament lamp ================= */
  const bulbRoot = new TransformNode('bulb', scene)
  bulbRoot.position.copyFrom(BULB_POS)
  box('phy-bulb-base', bulbRoot, [1.15, 0.26, 0.95], [0, 0.13, 0], darkMat)
  box('phy-bulb-base-top', bulbRoot, [1.0, 0.04, 0.8], [0, 0.275, 0], panelMat)
  cyl('phy-bulb-holder', bulbRoot, { height: 0.3, diameter: 0.44, tessellation: 22 }, [0, 0.42, 0], brassMat)
  cyl('phy-bulb-screw', bulbRoot, { height: 0.14, diameter: 0.36, tessellation: 22 }, [0, 0.6, 0], steelMat)
  const bulbGlassMat = makeMat(scene, 'phy-bulb-glass', '#cfe6f5', { alpha: 0.34, specular: 0.9, emissiveScale: 0.1, backFaceCulling: false })
  bulbGlassMat.transparencyMode = 2
  const bulbGlass = sphere('phy-bulb-glass', bulbRoot, 0.82, [0, 1.0, 0], bulbGlassMat)
  bulbGlass.scaling.set(1, 1.06, 1)
  bulbGlass.alphaIndex = 8
  const filamentMat = makeMat(scene, 'phy-filament', '#8a6a3a', { disableLighting: true })
  box('phy-filament-top', bulbRoot, [0.22, 0.03, 0.03], [0, 1.02, 0], filamentMat)
  box('phy-filament-l', bulbRoot, [0.03, 0.22, 0.03], [-0.095, 0.92, 0], filamentMat)
  box('phy-filament-r', bulbRoot, [0.03, 0.22, 0.03], [0.095, 0.92, 0], filamentMat)
  cyl('phy-bulb-support', bulbRoot, { height: 0.34, diameter: 0.07, tessellation: 10 }, [0, 0.74, 0], steelMat)
  const haloMat = makeMat(scene, 'phy-halo', '#ffcf7a', { disableLighting: true, alpha: 0, backFaceCulling: false })
  const halo = sphere('phy-halo', bulbRoot, 2.1, [0, 1.0, 0], haloMat)
  halo.isPickable = false
  halo.setEnabled(false)
  const bulbLight = new PointLight('phy-bulb-light', new Vector3(BULB_POS.x, 1.35, BULB_POS.z), scene)
  bulbLight.diffuse = new Color3(1, 0.82, 0.5)
  bulbLight.intensity = 0
  bulbLight.range = 12
  addPost(bulbRoot, 'phy-bulb-left', 2.35, 0.85, brassMat)
  addPost(bulbRoot, 'phy-bulb-right', 4.05, 0.85, brassMat)
  ctx.register({
    id: 'bulb', root: bulbRoot, restPos: BULB_POS.clone(), restRotY: 0, carryY: 2.1, anchorHeight: 1.0,
    movable: false, placeRadius: 0.95, snapRotation: true,
  })
  tagObject(bulbRoot, 'bulb')

  /* ================= ammeter ================= */
  const ammeterRoot = new TransformNode('ammeter', scene)
  ammeterRoot.position.copyFrom(AMMETER_POS)
  box('phy-amm-body', ammeterRoot, [1.4, 0.8, 0.85], [0, 0.4, 0], darkMat)
  box('phy-amm-bezel', ammeterRoot, [1.46, 0.86, 0.08], [0, 0.42, -0.43], panelMat)
  box('phy-amm-top', ammeterRoot, [1.3, 0.05, 0.72], [0, 0.82, 0], panelMat)
  addPost(ammeterRoot, 'phy-amm-left', 1.15, -0.85, blackMat)
  addPost(ammeterRoot, 'phy-amm-right', 2.9, -0.85, blackMat)
  ctx.register({
    id: 'ammeter', root: ammeterRoot, restPos: AMMETER_POS.clone(), restRotY: 0, carryY: 1.8, anchorHeight: 0.6,
    movable: false, placeRadius: 0.95, snapRotation: true,
  })
  tagObject(ammeterRoot, 'ammeter')

  /* ================= switch bay (socket) ================= */
  const bayRoot = new TransformNode('switch-bay', scene)
  bayRoot.position.copyFrom(BAY_POS)
  box('phy-bay-plate', bayRoot, [1.3, 0.05, 0.62], [0, 0.025, 0], makeMat(scene, 'phy-bay-plate', '#0f1a2c', { specular: 0.3, emissiveScale: 0.04 }))
  box('phy-bay-inset', bayRoot, [1.1, 0.02, 0.46], [0, 0.055, 0], makeMat(scene, 'phy-bay-inset', '#1c2c44', { specular: 0.35, emissiveScale: 0.06 }))
  for (const side of [-1, 1]) {
    box(`phy-bay-clip-${side}`, bayRoot, [0.08, 0.08, 0.3], [side * 0.4, 0.085, 0], brassMat)
    cyl(`phy-bay-hole-${side}`, bayRoot, { height: 0.02, diameter: 0.16, tessellation: 16 }, [side * 0.4, 0.07, 0], blackMat)
  }
  addPost(bayRoot, 'phy-bay-left', -0.72, -0.85, blackMat)
  addPost(bayRoot, 'phy-bay-right', 0.95, -0.85, brassMat)
  bayRoot.getChildMeshes(false).forEach((mesh) => { mesh.isPickable = false })

  /* ================= loose switch ================= */
  const switchRoot = new TransformNode('switch', scene)
  switchRoot.position.copyFrom(SWITCH_REST)
  switchRoot.rotation.y = SWITCH_REST_ROT
  box('phy-sw-base', switchRoot, [0.95, 0.1, 0.44], [0, 0.05, 0], darkMat)
  box('phy-sw-plate', switchRoot, [0.82, 0.025, 0.34], [0, 0.108, 0], panelMat)
  cyl('phy-sw-hinge', switchRoot, { height: 0.16, diameter: 0.14, tessellation: 16 }, [-0.31, 0.17, 0.09], brassMat)
  box('phy-sw-clip-l', switchRoot, [0.06, 0.07, 0.16], [-0.31, 0.16, 0.07], brassMat)
  box('phy-sw-clip-r', switchRoot, [0.08, 0.14, 0.2], [0.31, 0.18, 0], brassMat)
  cyl('phy-sw-post-r', switchRoot, { height: 0.1, diameter: 0.12, tessellation: 14 }, [0.31, 0.16, 0.02], steelMat)
  const blade = new TransformNode('phy-sw-blade', scene)
  blade.parent = switchRoot
  blade.position.set(-0.31, 0.19, 0.02)
  const bladeArm = cyl('phy-sw-blade-arm', blade, { height: 0.74, diameter: 0.07, tessellation: 12 }, [0.35, 0, 0], steelMat, [0, 0, Math.PI / 2])
  void bladeArm
  cyl('phy-sw-handle', blade, { height: 0.24, diameter: 0.16, tessellation: 16 }, [0.74, 0, 0], redMat, [0, 0, Math.PI / 2])
  sphere('phy-sw-handle-tip', blade, 0.17, [0.86, 0, 0], redMat)
  ctx.register({
    id: 'switch', root: switchRoot, restPos: SWITCH_REST.clone(), restRotY: SWITCH_REST_ROT, carryY: 1.5, anchorHeight: 0.2,
    movable: true, placeRadius: 0.55, snapRotation: true,
  })
  tagObject(switchRoot, 'switch')

  /* ================= wires ================= */
  const wireMat = makeMat(scene, 'phy-wire', '#1f2a3c', { specular: 0.55, emissiveScale: 0.06 })
  const wireMatRed = makeMat(scene, 'phy-wire-red', '#7f1d1d', { specular: 0.55, emissiveScale: 0.1 })
  const wirePaths: Record<string, P2[]> = {
    w1: [[-2.55, 0.0], [-1.95, 0.0], [-1.95, 2.25], [-1.05, 2.25], [-1.05, 1.65]],
    w2: [[1.05, 1.65], [1.05, 2.05], [4.25, 2.05], [4.25, 0.85], [4.05, 0.85]],
    w3a: [[2.35, 0.85], [2.35, -0.12], [2.9, -0.12], [2.9, -0.85]],
    w3b: [[0.95, -0.85], [1.15, -0.85]],
    w4: [[-0.72, -0.85], [-0.72, -1.4], [-3.85, -1.4], [-3.85, 0.0]],
  }
  const wireTubes: Array<{ mesh: Mesh; mat: StandardMaterial; baseEmissive: Color3 }> = []
  ;(Object.keys(wirePaths) as Array<keyof typeof wirePaths>).forEach((key) => {
    const path = toTubePath(roundPath(wirePaths[key]), WIRE_Y)
    const tube = MeshBuilder.CreateTube(`phy-wire-${key}`, { path, radius: WIRE_R, tessellation: 10, cap: 3 }, scene)
    const mat = (key === 'w1' ? wireMatRed : wireMat).clone(`phy-wire-${key}-mat`) as StandardMaterial
    tube.material = mat
    tube.isPickable = false
    wireTubes.push({ mesh: tube, mat, baseEmissive: mat.emissiveColor.clone() })
  })

  /* ================= electron loop ================= */
  const tmpCurve: Array<[number, number]> = []
  const pushPath = (key: keyof typeof wirePaths): void => {
    roundPath(wirePaths[key]).forEach(([x, z]) => tmpCurve.push([x, z]))
  }
  pushPath('w1')
  tmpCurve.push([1.05, 1.65]) // through resistor
  pushPath('w2')
  tmpCurve.push([2.35, 0.85]) // through lamp
  pushPath('w3a')
  tmpCurve.push([1.15, -0.85]) // through ammeter
  pushPath('w3b')
  tmpCurve.push([-0.72, -0.85]) // through switch
  pushPath('w4')
  tmpCurve.push([-2.55, 0.0]) // back through the power supply
  const loopPoints: Vector3[] = []
  const cumLen: number[] = [0]
  for (let i = 0; i < tmpCurve.length; i += 1) {
    const [ax, az] = tmpCurve[i]
    const [bx, bz] = tmpCurve[(i + 1) % tmpCurve.length]
    const len = Math.hypot(bx - ax, bz - az)
    const steps = Math.max(1, Math.ceil(len / 0.14))
    for (let s = 0; s < steps; s += 1) {
      const t = s / steps
      const px = ax + (bx - ax) * t
      const pz = az + (bz - az) * t
      if (loopPoints.length > 0) {
        const prev = loopPoints[loopPoints.length - 1]
        cumLen.push(cumLen[cumLen.length - 1] + Math.hypot(px - prev.x, pz - prev.z))
      }
      loopPoints.push(new Vector3(px, WIRE_Y + 0.075, pz))
    }
  }
  const lastPoint = loopPoints[loopPoints.length - 1]
  const firstPoint = loopPoints[0]
  cumLen.push(cumLen[cumLen.length - 1] + Math.hypot(firstPoint.x - lastPoint.x, firstPoint.z - lastPoint.z))
  loopPoints.push(firstPoint.clone())
  const loopLength = cumLen[cumLen.length - 1]
  const ELECTRON_COUNT = 14
  const electronMat = makeMat(scene, 'phy-electron', '#67e8f9', { disableLighting: true })
  electronMat.emissiveColor = new Color3(0.4, 0.92, 1)
  const electrons: Mesh[] = []
  for (let i = 0; i < ELECTRON_COUNT; i += 1) {
    const dot = sphere(`phy-electron-${i}`, props, 0.1, [0, 0, 0], electronMat)
    dot.isPickable = false
    dot.setEnabled(false)
    electrons.push(dot)
  }
  const sampleLoop = (distance: number, out: Vector3): void => {
    let d = ((distance % loopLength) + loopLength) % loopLength
    let lo = 0
    let hi = cumLen.length - 1
    while (lo + 1 < hi) {
      const mid = (lo + hi) >> 1
      if (cumLen[mid] <= d) lo = mid
      else hi = mid
    }
    const segLen = Math.max(0.0001, cumLen[hi] - cumLen[lo])
    const t = clamp((d - cumLen[lo]) / segLen, 0, 1)
    Vector3.LerpToRef(loopPoints[lo], loopPoints[hi], t, out)
  }

  /* ================= dynamic readout labels ================= */
  const readout: PhysicsReadout = { voltage: 6, current: 0, power: false }
  const batteryLabel = makeLabel(scene, 'phy-battery-label', 1.58, 0.62, (c, w, h) => drawBatteryDisplay(c, w, h, readout), { texW: 512, texH: 200, unlit: true })
  batteryLabel.plane.parent = batteryRoot
  batteryLabel.plane.position.set(0, 0.56, -0.711)
  const ammeterLabel = makeLabel(scene, 'phy-ammeter-label', 1.24, 0.64, (c, w, h) => drawAmmeterFace(c, w, h, readout), { texW: 448, texH: 232, unlit: true })
  ammeterLabel.plane.parent = ammeterRoot
  ammeterLabel.plane.position.set(0, 0.47, -0.476)

  /* ================= runtime state ================= */
  let voltage = 6
  let resistance = 10
  let powerOn = false
  let installed = false
  let closed = false
  let displayCurrent = 0
  let lastDrawnCurrent = -1
  let glow = 0
  let flow = 0
  let bladeAngle = 0.46

  const targetCurrent = (): number => (powerOn && installed && closed ? voltage / resistance : 0)

  const applyReadout = (): void => {
    let changed = false
    if (readout.voltage !== voltage) {
      readout.voltage = voltage
      changed = true
    }
    if (readout.power !== powerOn) {
      readout.power = powerOn
      changed = true
    }
    const rounded = Math.round(displayCurrent * 200) / 200
    if (Math.abs(readout.current - rounded) > 0.0005) {
      readout.current = displayCurrent
      changed = true
    }
    if (changed) {
      batteryLedMat.diffuseColor.set(powerOn ? 0.13 : 0.25, powerOn ? 0.77 : 0.12, powerOn ? 0.33 : 0.12)
      batteryLedMat.emissiveColor.copyFrom(batteryLedMat.diffuseColor)
      batteryLabel.redraw()
    }
    if (Math.abs(displayCurrent - lastDrawnCurrent) > 0.002) {
      lastDrawnCurrent = displayCurrent
      ammeterLabel.redraw()
    }
  }

  const runtime: SubjectRuntime = {
    objects,
    targetId: 'switch',
    targetRadius: TARGET_RADIUS,
    settleY: BOARD_TOP,
    targetPoint: () => new Vector3(BAY_POS.x, BAY_SEAT_Y + 0.05, BAY_POS.z),
    onGrab(id) {
      if (id === 'switch' && installed) {
        installed = false
        closed = false
      }
    },
    snapTarget(id, overTarget) {
      if (id !== 'switch' || !overTarget || installed) return null
      return {
        position: new Vector3(BAY_POS.x, BAY_SEAT_Y, BAY_POS.z),
        rotY: 0,
        effect: { type: 'switchInstalled' },
        onSnapped: () => {
          installed = true
          closed = false
        },
      }
    },
    setPhysics(opts) {
      voltage = clamp(opts.voltage, 1, 12)
      resistance = clamp(opts.resistance, 2, 20)
      powerOn = opts.power
      const wasInstalled = installed
      installed = opts.installed
      closed = opts.installed && opts.closed
      if (installed && !wasInstalled) {
        switchRoot.position.set(BAY_POS.x, BAY_SEAT_Y, BAY_POS.z)
        switchRoot.rotation.set(0, 0, 0)
      } else if (!installed && wasInstalled) {
        switchRoot.position.copyFrom(SWITCH_REST)
        switchRoot.rotation.set(0, SWITCH_REST_ROT, 0)
      }
    },
    async use(id, heldId) {
      const primary = heldId ?? id
      if (!primary) return { ok: false, tone: 'warn', message: 'Select a component on the circuit board first.' }
      if (primary === 'switch') {
        if (!installed) {
          return { ok: false, tone: 'warn', message: 'The switch is loose. Grab it, move it over the labelled bay on the board, then press Release to snap it in.' }
        }
        closed = !closed
        const current = (voltage / resistance).toFixed(2)
        return {
          ok: true,
          tone: closed ? 'success' : 'info',
          message: closed
            ? powerOn
              ? `Switch closed — current flows! I = V ÷ R = ${voltage} V ÷ ${resistance} Ω = ${current} A.`
              : 'Switch closed. Switch the power supply ON in the Lab controls to send current around the circuit.'
            : 'Switch opened — the circuit is broken, so no current flows.',
          effect: { type: 'switchToggled', closed },
        }
      }
      if (primary === 'battery') {
        powerOn = !powerOn
        return {
          ok: true,
          tone: powerOn ? 'info' : 'info',
          message: powerOn
            ? installed && closed
              ? `Power on at ${voltage} V — current is ${(voltage / resistance).toFixed(2)} A.`
              : `Power on at ${voltage} V. The circuit needs the switch installed and closed to light the lamp.`
            : 'Power supply switched off.',
          effect: { type: 'powerToggled', on: powerOn },
        }
      }
      if (primary === 'resistor') {
        return { ok: false, tone: 'info', message: `Fixed resistor R = ${resistance} Ω. Change the resistance in the Lab controls to see how it limits current.` }
      }
      if (primary === 'bulb') {
        const on = powerOn && installed && closed
        return {
          ok: false,
          tone: 'info',
          message: on
            ? `The filament lamp is lit — current ${(voltage / resistance).toFixed(2)} A heats the filament until it glows.`
            : 'The filament lamp is off. Complete the circuit, close the switch and turn the power on.',
        }
      }
      if (primary === 'ammeter') {
        const current = powerOn && installed && closed ? voltage / resistance : 0
        return { ok: false, tone: 'info', message: `Ammeter reads ${current.toFixed(2)} A in series. I = V ÷ R = ${voltage} ÷ ${resistance}.` }
      }
      return { ok: false, tone: 'info', message: 'Nothing to use here.' }
    },
    reset() {
      voltage = 6
      resistance = 10
      powerOn = false
      installed = false
      closed = false
      displayCurrent = 0
      lastDrawnCurrent = -1
      glow = 0
      bladeAngle = 0.46
      readout.voltage = 6
      readout.current = 0
      readout.power = false
      switchRoot.position.copyFrom(SWITCH_REST)
      switchRoot.rotation.set(0, SWITCH_REST_ROT, 0)
      blade.rotation.z = bladeAngle
      electrons.forEach((dot) => dot.setEnabled(false))
      halo.setEnabled(false)
      haloMat.alpha = 0
      bulbLight.intensity = 0
      bulbGlassMat.emissiveColor.set(0, 0, 0)
      filamentMat.emissiveColor.copyFrom(Color3.FromHexString('#8a6a3a'))
      wireTubes.forEach((wire) => wire.mat.emissiveColor.copyFrom(wire.baseEmissive))
      batteryLabel.redraw()
      ammeterLabel.redraw()
    },
    update(dt, now) {
      const current = targetCurrent()
      displayCurrent = damp(displayCurrent, current, 6, dt)
      applyReadout()

      const active = powerOn && installed && closed
      const targetGlow = active ? clamp(displayCurrent / 0.42, 0, 1.35) : 0
      glow = damp(glow, targetGlow, 7, dt)
      if (glow > 0.02) {
        halo.setEnabled(true)
        haloMat.alpha = 0.1 * glow + 0.025 * glow * Math.sin(now * 9)
        halo.scaling.setAll(0.9 + 0.16 * glow)
        const warm = new Color3(1, 0.82, 0.48)
        bulbGlassMat.emissiveColor.copyFrom(warm.scale(0.95 * glow))
        bulbGlassMat.alpha = 0.34 + 0.24 * Math.min(1, glow)
        filamentMat.emissiveColor.set(1, 0.72 + 0.2 * Math.min(1, glow), 0.32)
        bulbLight.intensity = 1.9 * glow
      } else {
        halo.setEnabled(false)
        bulbGlassMat.emissiveColor.set(0, 0, 0)
        bulbGlassMat.alpha = 0.34
        filamentMat.emissiveColor.copyFrom(Color3.FromHexString('#8a6a3a'))
        bulbLight.intensity = 0
      }

      // blade follows open/closed target
      const targetBlade = installed && closed ? 0 : 0.46
      bladeAngle = damp(bladeAngle, targetBlade, 12, dt)
      blade.rotation.z = bladeAngle

      // wire shimmer + flowing electrons
      const glowScale = active ? 0.25 + 0.75 * clamp(displayCurrent / 0.6, 0, 1) : 0
      wireTubes.forEach((wire) => {
        wire.mat.emissiveColor.set(
          wire.baseEmissive.r + 0.06 * glowScale,
          wire.baseEmissive.g + 0.24 * glowScale,
          wire.baseEmissive.b + 0.36 * glowScale,
        )
      })
      if (active) {
        flow += dt * clamp(displayCurrent, 0.08, 2.2) * 2.6
        const tmp = new Vector3()
        electrons.forEach((dot, index) => {
          dot.setEnabled(true)
          sampleLoop(flow + (index / ELECTRON_COUNT) * loopLength, tmp)
          dot.position.copyFrom(tmp)
          const pulse = 0.085 + 0.02 * Math.sin(now * 10 + index * 1.7)
          dot.scaling.setAll(pulse / 0.05)
        })
      } else if (electrons[0]?.isEnabled()) {
        electrons.forEach((dot) => dot.setEnabled(false))
      }
    },
  }
  return runtime
}

