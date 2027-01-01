import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Quaternion, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import {
  addBox,
  addCyl,
  clamp,
  damp,
  loadGlassAsset,
  makeGlass,
  makeLabel,
  makeMat,
  prepareGlassAsset,
  smooth01,
  tagObject,
  type BuildCtx,
  type Ctx2D,
  type SubjectRuntime,
} from './util'

type Indicator = 'phenolphthalein' | 'bromothymol'

const POUR_TILT = 1.02
const POUR_DURATION = 1.9
const POUR_RADIUS = 1.55

const distXZ = (a: Vector3, b: Vector3): number => Math.hypot(a.x - b.x, a.z - b.z)

function drawHclLabel(ctx: Ctx2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#f4efe2'
  ctx.fillRect(10, 10, w - 20, h - 20)
  ctx.lineWidth = 10
  ctx.strokeStyle = '#b91c1c'
  ctx.strokeRect(10, 10, w - 20, h - 20)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#111827'
  ctx.font = `900 ${Math.round(w * 0.3)}px "Segoe UI", sans-serif`
  ctx.fillText('HCl', w / 2, h * 0.3)
  ctx.font = `700 ${Math.round(w * 0.13)}px "Segoe UI", sans-serif`
  ctx.fillStyle = '#374151'
  ctx.fillText('0.1 M', w / 2, h * 0.53)
  const cx = w / 2
  const cy = h * 0.77
  const r = w * 0.14
  ctx.beginPath()
  ctx.moveTo(cx, cy - r)
  ctx.lineTo(cx + r, cy)
  ctx.lineTo(cx, cy + r)
  ctx.lineTo(cx - r, cy)
  ctx.closePath()
  ctx.fillStyle = '#dc2626'
  ctx.fill()
  ctx.lineWidth = 6
  ctx.strokeStyle = '#7f1d1d'
  ctx.stroke()
  ctx.fillStyle = '#ffffff'
  ctx.font = `900 ${Math.round(w * 0.13)}px "Segoe UI", sans-serif`
  ctx.fillText('!', cx, cy + 2)
}

function drawFlaskLabel(ctx: Ctx2D, w: number, h: number): void {
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#eef2f4'
  ctx.fillRect(10, 10, w - 20, h - 20)
  ctx.lineWidth = 8
  ctx.strokeStyle = '#2563eb'
  ctx.strokeRect(10, 10, w - 20, h - 20)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#0f172a'
  ctx.font = `900 ${Math.round(w * 0.19)}px "Segoe UI", sans-serif`
  ctx.fillText('CuSO₄', w / 2, h * 0.34)
  ctx.font = `700 ${Math.round(w * 0.12)}px "Segoe UI", sans-serif`
  ctx.fillStyle = '#334155'
  ctx.fillText('0.5 M · reference', w / 2, h * 0.62)
  ctx.fillStyle = '#2f8fe6'
  ctx.fillRect(w * 0.3, h * 0.78, w * 0.4, h * 0.06)
}

export function buildChemistry(ctx: BuildCtx): SubjectRuntime {
  const { scene, objects } = ctx
  const box = (name: string, parent: TransformNode, size: [number, number, number], pos: [number, number, number], material: StandardMaterial, rot?: [number, number, number]): Mesh =>
    addBox(scene, name, parent, size, pos, material, rot)
  const cyl = (name: string, parent: TransformNode, dims: Parameters<typeof addCyl>[3], pos: [number, number, number], material: StandardMaterial, rot?: [number, number, number]): Mesh =>
    addCyl(scene, name, parent, dims, pos, material, rot)

  /* ---------------- props & decor ---------------- */
  const props = new TransformNode('chem-props', scene)
  const tileMat = makeMat(scene, 'chem-tile', '#5d7278', { specular: 0.3, emissiveScale: 0.05 })
  box('chem-tile', props, [2.3, 0.04, 1.9], [-0.6, 0.02, 0.75], tileMat)
  box('chem-tile-inner', props, [2.0, 0.012, 1.6], [-0.6, 0.046, 0.75], makeMat(scene, 'chem-tile-inner', '#4c6066', { specular: 0.26 }))

  // test tube rack (decor, back right)
  const rackMat = makeMat(scene, 'chem-rack', '#3b2a1e', { specular: 0.25 })
  const rackX = 2.75
  const rackZ = 2.25
  box('chem-rack-base', props, [1.75, 0.09, 0.6], [rackX, 0.045, rackZ], rackMat)
  box('chem-rack-top', props, [1.75, 0.08, 0.16], [rackX, 0.62, rackZ + 0.22], rackMat)
  box('chem-rack-back', props, [1.75, 0.62, 0.08], [rackX, 0.31, rackZ + 0.3], rackMat)
  const tubeGlass = makeGlass(scene, 'chem-tube-glass', '#c8e8f2', 0.26)
  const tubeColors = ['#e0457f', '#3b82f6', '#f5c542', '#34c27a']
  tubeColors.forEach((hex, index) => {
    const tx = rackX - 0.63 + index * 0.42
    const tube = cyl(`chem-tube-${index}`, props, { height: 0.78, diameter: 0.17, tessellation: 16 }, [tx, 0.5, rackZ], tubeGlass)
    tube.alphaIndex = 10
    const liquid = cyl(`chem-tube-liquid-${index}`, props, { height: 0.42, diameter: 0.13, tessellation: 12 }, [tx, 0.32, rackZ], makeMat(scene, `chem-tube-liq-${index}`, hex, { alpha: 0.9, emissiveScale: 0.28 }))
    liquid.alphaIndex = 2
  })
  // wash bottle (decor, back left)
  const washMat = makeMat(scene, 'chem-wash', '#d7e6ea', { alpha: 0.34, specular: 0.8, emissiveScale: 0.12 })
  cyl('chem-wash-body', props, { height: 1.0, diameter: 0.55, tessellation: 20 }, [-4.65, 0.5, 2.05], washMat).alphaIndex = 10
  cyl('chem-wash-cap', props, { height: 0.16, diameter: 0.36, tessellation: 16 }, [-4.65, 1.06, 2.05], makeMat(scene, 'chem-wash-cap', '#2b6cb0', { specular: 0.45 }))
  cyl('chem-wash-nozzle', props, { height: 0.5, diameter: 0.07, tessellation: 10 }, [-4.42, 1.2, 2.05], makeMat(scene, 'chem-wash-nozzle', '#cfe2ea', { alpha: 0.7 }), [0, 0, -0.75])
  box('chem-wash-label', props, [0.36, 0.25, 0.02], [-4.65, 0.58, 1.765], makeMat(scene, 'chem-wash-label', '#e8eef2', { emissiveScale: 0.3 }))
  props.getChildMeshes(false).forEach((mesh) => { mesh.isPickable = false })

  /* ---------------- HCl reagent bottle ---------------- */
  const hclRest = new Vector3(-3.55, 0, 0.35)
  const hclRoot = new TransformNode('hcl', scene)
  hclRoot.position.copyFrom(hclRest)
  hclRoot.rotation.y = 0.28
  const amber = makeMat(scene, 'hcl-glass', '#8a4a16', { alpha: 0.93, specular: 0.8, emissive: '#3a1c05', emissiveScale: 1 })
  const capMat = makeMat(scene, 'hcl-cap', '#141a24', { specular: 0.45 })
  cyl('hcl-body', hclRoot, { height: 1.04, diameter: 0.74, tessellation: 24 }, [0, 0.56, 0], amber)
  cyl('hcl-shoulder', hclRoot, { height: 0.26, diameterBottom: 0.74, diameterTop: 0.36, tessellation: 24 }, [0, 1.2, 0], amber)
  cyl('hcl-neck', hclRoot, { height: 0.24, diameter: 0.34, tessellation: 20 }, [0, 1.42, 0], amber)
  cyl('hcl-cap', hclRoot, { height: 0.22, diameter: 0.44, tessellation: 20 }, [0, 1.62, 0], capMat)
  cyl('hcl-cap-ridge', hclRoot, { height: 0.05, diameter: 0.47, tessellation: 20 }, [0, 1.56, 0], capMat)
  const hclLabel = makeLabel(scene, 'hcl-label', 0.6, 0.6, drawHclLabel, { texW: 256, texH: 256 })
  hclLabel.plane.parent = hclRoot
  hclLabel.plane.position.set(0, 0.62, -0.382)
  const hclMouth = new TransformNode('hcl-mouth', scene)
  hclMouth.parent = hclRoot
  hclMouth.position.set(0, 1.66, -0.3)
  const hclObj = ctx.register({
    id: 'hcl', root: hclRoot, restPos: hclRest.clone(), restRotY: 0.28, carryY: 1.78, anchorHeight: 0.86,
    movable: true, placeRadius: 0.55, snapRotation: false,
  })
  tagObject(hclRoot, 'hcl')

  /* ---------------- NaOH beaker (GLB glass + live liquid) ---------------- */
  const beakerRest = new Vector3(-0.6, 0.04, 0.75)
  const beakerRoot = new TransformNode('beaker', scene)
  beakerRoot.position.copyFrom(beakerRest)
  const beakerLiquidMat = new StandardMaterial('chem-beaker-liquid-mat', scene)
  beakerLiquidMat.specularColor = new Color3(0.35, 0.35, 0.35)
  const beakerLiquid = MeshBuilder.CreateCylinder('chem-beaker-liquid', { height: 1, diameter: 1, tessellation: 28 }, scene)
  beakerLiquid.parent = beakerRoot
  beakerLiquid.material = beakerLiquidMat
  beakerLiquid.alphaIndex = 1
  let liquidDiameter = 0.88
  const LIQUID_BASE = 0.085
  const START_HEIGHT = 0.72
  const FULL_HEIGHT = 0.98
  const liquid = { color: Color3.FromHexString('#e6458f'), alpha: 0.9, height: START_HEIGHT, targetHeight: START_HEIGHT }
  const applyLiquid = (): void => {
    beakerLiquid.scaling.set(liquidDiameter, Math.max(0.01, liquid.height), liquidDiameter)
    beakerLiquid.position.y = LIQUID_BASE + liquid.height / 2
    beakerLiquidMat.diffuseColor.copyFrom(liquid.color)
    beakerLiquidMat.emissiveColor.copyFrom(liquid.color.scale(0.26))
    beakerLiquidMat.alpha = liquid.alpha
  }
  applyLiquid()
  ctx.register({
    id: 'beaker', root: beakerRoot, restPos: beakerRest.clone(), restRotY: 0, carryY: 1.62, anchorHeight: 0.7,
    movable: true, placeRadius: 0.72, snapRotation: false,
  })
  ctx.pendingAssets.push(
    loadGlassAsset(scene, 'beaker-250-ml.glb', 1.42).then((asset) => {
      if (!asset) {
        const glass = makeGlass(scene, 'chem-beaker-fallback', '#bfe3ef', 0.24)
        const wall = cyl('chem-beaker-fallback-wall', beakerRoot, { height: 1.36, diameter: 1.1, tessellation: 28 }, [0, 0.69, 0], glass)
        wall.alphaIndex = 10
        tagObject(beakerRoot, 'beaker')
        return
      }
      asset.holder.parent = beakerRoot
      prepareGlassAsset(asset.holder)
      liquidDiameter = asset.radius * 1.72
      applyLiquid()
      tagObject(beakerRoot, 'beaker')
    }),
  )

  /* ---------------- CuSO4 conical flask (reference) ---------------- */
  const flaskRest = new Vector3(3.55, 0, 0.95)
  const flaskRoot = new TransformNode('flask', scene)
  flaskRoot.position.copyFrom(flaskRest)
  flaskRoot.rotation.y = -0.22
  const flaskLiquidMat = new StandardMaterial('chem-flask-liquid-mat', scene)
  flaskLiquidMat.specularColor = new Color3(0.4, 0.4, 0.4)
  const flaskBlue = Color3.FromHexString('#2f8fe6')
  flaskLiquidMat.diffuseColor.copyFrom(flaskBlue)
  flaskLiquidMat.emissiveColor.copyFrom(flaskBlue.scale(0.26))
  flaskLiquidMat.alpha = 0.82
  const flaskLiquid = MeshBuilder.CreateCylinder('chem-flask-liquid', { height: 1, diameter: 1, tessellation: 24 }, scene)
  flaskLiquid.parent = flaskRoot
  flaskLiquid.material = flaskLiquidMat
  flaskLiquid.alphaIndex = 1
  let flaskLiquidDiameter = 0.62
  const applyFlaskLiquid = (): void => {
    flaskLiquid.scaling.set(flaskLiquidDiameter, 0.5, flaskLiquidDiameter)
    flaskLiquid.position.y = 0.1 + 0.25
  }
  applyFlaskLiquid()
  const flaskLabel = makeLabel(scene, 'flask-label', 0.62, 0.44, drawFlaskLabel, { texW: 256, texH: 182 })
  flaskLabel.plane.parent = flaskRoot
  flaskLabel.plane.position.set(0, 0.56, -0.47)
  ctx.register({
    id: 'flask', root: flaskRoot, restPos: flaskRest.clone(), restRotY: -0.22, carryY: 1.9, anchorHeight: 0.9,
    movable: true, placeRadius: 0.65, snapRotation: false,
  })
  tagObject(flaskRoot, 'flask')
  ctx.pendingAssets.push(
    loadGlassAsset(scene, 'conical-flask-250-ml.glb', 1.85).then((asset) => {
      if (!asset) {
        const glass = makeGlass(scene, 'chem-flask-fallback', '#bfe3ef', 0.24)
        const wall = cyl('chem-flask-fallback-wall', flaskRoot, { height: 1.2, diameterBottom: 1.06, diameterTop: 0.22, tessellation: 24 }, [0, 0.62, 0], glass)
        wall.alphaIndex = 10
        cyl('chem-flask-fallback-neck', flaskRoot, { height: 0.55, diameter: 0.22, tessellation: 16 }, [0, 1.48, 0], glass).alphaIndex = 10
        return
      }
      asset.holder.parent = flaskRoot
      prepareGlassAsset(asset.holder)
      flaskLiquidDiameter = asset.radius * 1.42
      applyFlaskLiquid()
      // label follows the loaded silhouette
      flaskLabel.plane.position.set(0, 0.72, -Math.max(0.38, asset.radius * 0.8))
      tagObject(flaskRoot, 'flask')
    }),
  )

  /* ---------------- Bunsen burner ---------------- */
  const burnerRest = new Vector3(1.95, 0, 0.8)
  const burnerRoot = new TransformNode('burner', scene)
  burnerRoot.position.copyFrom(burnerRest)
  const steel = makeMat(scene, 'chem-steel', '#96a3b0', { specular: 0.65, emissiveScale: 0.08 })
  const darkSteel = makeMat(scene, 'chem-dark-steel', '#1d2734', { specular: 0.4 })
  const brass = makeMat(scene, 'chem-brass', '#b28a3c', { specular: 0.55, emissiveScale: 0.08 })
  const rubber = makeMat(scene, 'chem-rubber', '#12161d', { specular: 0.2 })
  cyl('burner-base', burnerRoot, { height: 0.16, diameter: 1.05, tessellation: 28 }, [0, 0.08, 0], darkSteel)
  cyl('burner-base-rim', burnerRoot, { height: 0.08, diameter: 0.9, tessellation: 28 }, [0, 0.2, 0], steel)
  cyl('burner-barrel', burnerRoot, { height: 0.95, diameter: 0.22, tessellation: 20 }, [0, 0.66, 0], steel)
  cyl('burner-collar', burnerRoot, { height: 0.16, diameter: 0.3, tessellation: 20 }, [0, 0.46, 0], brass)
  cyl('burner-jet', burnerRoot, { height: 0.16, diameter: 0.17, tessellation: 16 }, [0, 1.18, 0], darkSteel)
  const gasPath = [
    new Vector3(0.32, 0.34, 0.05),
    new Vector3(0.78, 0.1, 0.05),
    new Vector3(1.12, 0.055, 0.22),
    new Vector3(1.12, 0.055, 0.95),
  ]
  const gasTube = MeshBuilder.CreateTube('burner-gas-tube', { path: gasPath, radius: 0.055, tessellation: 10 }, scene)
  gasTube.parent = burnerRoot
  gasTube.material = rubber
  const flameMat = makeMat(scene, 'chem-flame-outer', '#4da3ff', { disableLighting: true, alpha: 0.72, backFaceCulling: false })
  const flameInnerMat = makeMat(scene, 'chem-flame-inner', '#e0f2ff', { disableLighting: true, alpha: 0.9, backFaceCulling: false })
  const flameNode = new TransformNode('burner-flame', scene)
  flameNode.parent = burnerRoot
  flameNode.position.set(0, 1.27, 0)
  cyl('burner-flame-outer', flameNode, { height: 0.95, diameterBottom: 0.42, diameterTop: 0.01, tessellation: 14 }, [0, 0.475, 0], flameMat)
  cyl('burner-flame-mid', flameNode, { height: 0.7, diameterBottom: 0.3, diameterTop: 0.01, tessellation: 14 }, [0, 0.35, 0], makeMat(scene, 'chem-flame-mid', '#7cc4ff', { disableLighting: true, alpha: 0.85, backFaceCulling: false }))
  cyl('burner-flame-inner', flameNode, { height: 0.46, diameterBottom: 0.2, diameterTop: 0.01, tessellation: 12 }, [0, 0.23, 0], flameInnerMat)
  flameNode.setEnabled(false)
  const burnerLight = new PointLight('chem-burner-light', new Vector3(burnerRest.x, 1.85, burnerRest.z), scene)
  burnerLight.diffuse = new Color3(0.5, 0.72, 1)
  burnerLight.intensity = 0
  burnerLight.range = 6
  ctx.register({
    id: 'burner', root: burnerRoot, restPos: burnerRest.clone(), restRotY: 0, carryY: 2.4, anchorHeight: 0.95,
    movable: false, placeRadius: 0.72, snapRotation: false,
  })
  tagObject(burnerRoot, 'burner')

  /* ---------------- pour stream ---------------- */
  const streamMat = makeMat(scene, 'chem-stream', '#e8f4ff', { alpha: 0.78, specular: 0.8, emissive: '#bfe3ff', emissiveScale: 0.9, disableLighting: true, backFaceCulling: false })
  streamMat.alpha = 0.78
  const stream = MeshBuilder.CreateCylinder('chem-stream', { height: 1, diameter: 0.11, tessellation: 10 }, scene)
  stream.material = streamMat
  stream.isPickable = false
  stream.setEnabled(false)
  const tmpQuat = new Quaternion()
  const alignStream = (from: Vector3, to: Vector3, scale: number): void => {
    const dir = to.subtract(from)
    const length = Math.max(0.001, dir.length())
    stream.position.copyFrom(from.add(to).scale(0.5))
    stream.scaling.set(scale, length, scale)
    Quaternion.FromUnitVectorsToRef(Vector3.Up(), dir.normalize(), tmpQuat)
    stream.rotationQuaternion = tmpQuat.clone()
  }

  /* ---------------- runtime state ---------------- */
  const palette: Record<Indicator, { start: Color3; startAlpha: number; neutral: Color3; neutralAlpha: number }> = {
    phenolphthalein: {
      start: Color3.FromHexString('#e6458f'), startAlpha: 0.92,
      neutral: Color3.FromHexString('#d7eef5'), neutralAlpha: 0.34,
    },
    bromothymol: {
      start: Color3.FromHexString('#2563eb'), startAlpha: 0.92,
      neutral: Color3.FromHexString('#1fb56b'), neutralAlpha: 0.86,
    },
  }
  let indicator: Indicator = 'phenolphthalein'
  let neutralised = false
  let burnerOn = false
  let flameAmount = 0
  let pour: { t: number; basePos: Vector3; baseRotX: number; baseRotZ: number; resolve: () => void } | null = null

  const restoreBottle = (basePos: Vector3, baseRotX: number, baseRotZ: number): void => {
    hclObj.root.position.copyFrom(basePos)
    hclObj.root.rotation.x = baseRotX
    hclObj.root.rotation.z = baseRotZ
  }

  const cancelPour = (): void => {
    if (!pour) return
    const active = pour
    pour = null
    restoreBottle(active.basePos, active.baseRotX, active.baseRotZ)
    stream.setEnabled(false)
    active.resolve()
  }

  const runtime: SubjectRuntime = {
    objects,
    targetId: 'hcl',
    targetRadius: POUR_RADIUS,
    settleY: 0,
    targetPoint: () => new Vector3(beakerRoot.position.x, 0.07, beakerRoot.position.z),
    onGrab(id) {
      if (pour) cancelPour()
      if (id === 'hcl') hclObj.root.rotation.x = 0
    },
    snapTarget() {
      return null
    },
    setIndicator(next) {
      indicator = next
    },
    setBurner(on) {
      burnerOn = on
    },
    async use(id, heldId, useCtx) {
      const primary = heldId ?? id
      if (!primary) return { ok: false, tone: 'warn', message: 'Select an object on the bench first.' }
      if (primary === 'hcl') {
        if (neutralised || useCtx.neutralised) {
          return { ok: false, tone: 'info', message: 'The solution is already neutralised at pH 7. Press Reset Bench to repeat the experiment.' }
        }
        if (!heldId) {
          return { ok: false, tone: 'warn', message: 'Pick up the HCl bottle with Reach and Grab, then carry it over the beaker.' }
        }
        if (pour) return { ok: false, tone: 'info', message: 'Pouring…' }
        const distance = distXZ(hclRoot.position, beakerRoot.position)
        if (distance > POUR_RADIUS) {
          return { ok: false, tone: 'warn', message: `Move the HCl bottle over the NaOH beaker (${Math.max(0, Math.round(distance - POUR_RADIUS))} m to go), then press Use to pour.` }
        }
        const active = hclObj
        neutralised = true
        liquid.targetHeight = FULL_HEIGHT
        await new Promise<void>((resolve) => {
          pour = { t: 0, basePos: active.root.position.clone(), baseRotX: active.root.rotation.x, baseRotZ: active.root.rotation.z, resolve }
        })
        const change = indicator === 'phenolphthalein' ? 'the pink phenolphthalein fades to colourless' : 'the blue bromothymol turns green'
        return { ok: true, tone: 'success', message: `HCl added — ${change}. The solution is neutralised at pH 7.`, effect: { type: 'pour' } }
      }
      if (primary === 'burner') {
        burnerOn = !burnerOn
        return {
          ok: true,
          tone: 'info',
          message: burnerOn ? 'Burner lit — a clean blue flame for heating.' : 'Burner extinguished.',
          effect: { type: 'toggleBurner', on: burnerOn },
        }
      }
      if (primary === 'beaker') {
        return {
          ok: false,
          tone: 'info',
          message: neutralised
            ? 'The beaker now holds neutral NaCl solution and water at pH 7.'
            : `Sodium hydroxide with ${indicator === 'phenolphthalein' ? 'phenolphthalein (pink in base)' : 'bromothymol blue (blue in base)'}. Add HCl to neutralise it.`,
        }
      }
      if (primary === 'flask') {
        return { ok: false, tone: 'info', message: 'Copper sulfate solution is a reference only — it is not used in this neutralisation.' }
      }
      return { ok: false, tone: 'info', message: 'Nothing to use here.' }
    },
    reset() {
      cancelPour()
      neutralised = false
      indicator = 'phenolphthalein'
      burnerOn = false
      flameAmount = 0
      flameNode.setEnabled(false)
      burnerLight.intensity = 0
      liquid.targetHeight = START_HEIGHT
      liquid.height = START_HEIGHT
      liquid.color.copyFrom(palette.phenolphthalein.start)
      liquid.alpha = palette.phenolphthalein.startAlpha
      applyLiquid()
    },
    update(dt, now) {
      // liquid height + indicator colour
      liquid.height = damp(liquid.height, liquid.targetHeight, 4.2, dt)
      const pal = palette[indicator]
      const targetColor = neutralised ? pal.neutral : pal.start
      const targetAlpha = neutralised ? pal.neutralAlpha : pal.startAlpha
      const blend = 1 - Math.exp(-3.4 * dt)
      liquid.color.copyFrom(Color3.Lerp(liquid.color, targetColor, blend))
      liquid.alpha += (targetAlpha - liquid.alpha) * blend
      applyLiquid()

      // burner flame
      flameAmount = damp(flameAmount, burnerOn ? 1 : 0, 9, dt)
      if (flameAmount > 0.015) {
        flameNode.setEnabled(true)
        const flicker = 1 + 0.05 * Math.sin(now * 23) + 0.03 * Math.sin(now * 37 + 1.3)
        flameNode.scaling.set(0.8 + 0.2 * flameAmount, flameAmount * flicker, 0.8 + 0.2 * flameAmount)
        burnerLight.intensity = flameAmount * (0.95 + 0.12 * Math.sin(now * 19))
      } else if (flameNode.isEnabled()) {
        flameNode.setEnabled(false)
        burnerLight.intensity = 0
      }

      // pour animation
      if (pour) {
        pour.t += dt
        const progress = clamp(pour.t / POUR_DURATION, 0, 1)
        const up = smooth01(progress / 0.2)
        const down = smooth01((progress - 0.8) / 0.2)
        const tilt = up * (1 - down)
        hclObj.root.rotation.z = pour.baseRotZ + tilt * POUR_TILT
        hclObj.root.rotation.x = pour.baseRotX - tilt * 0.32
        hclObj.root.position.set(
          pour.basePos.x + tilt * (beakerRoot.position.x + 0.56 - pour.basePos.x),
          pour.basePos.y + tilt * 0.16,
          pour.basePos.z + tilt * (beakerRoot.position.z - pour.basePos.z) * 0.92,
        )
        hclObj.root.computeWorldMatrix(true)
        const mouth = hclMouth.getAbsolutePosition().clone()
        const target = new Vector3(beakerRoot.position.x, beakerRest.y + LIQUID_BASE + liquid.height + 0.02, beakerRoot.position.z)
        if (tilt > 0.1 && mouth.y > target.y + 0.04) {
          stream.setEnabled(true)
          alignStream(mouth, target, 1 + 0.22 * Math.sin(now * 26))
        } else {
          stream.setEnabled(false)
        }
        if (progress >= 1) {
          restoreBottle(pour.basePos, pour.baseRotX, pour.baseRotZ)
          stream.setEnabled(false)
          const done = pour.resolve
          pour = null
          done()
        }
      }
    },
  }
  return runtime
}
