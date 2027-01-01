import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Material } from '@babylonjs/core/Materials/material'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Scene } from '@babylonjs/core/scene'
import type { Subject } from '../../../../lib/types'
import type { Objective, SceneEffect, UseContext, UseResult } from '../courseData'

export type Ctx2D = CanvasRenderingContext2D

export type AnyMat = Material & {
  alpha: number
  backFaceCulling: boolean
  albedoColor?: Color3
  diffuseColor?: Color3
  emissiveColor?: Color3
  specularColor?: Color3
  transparencyMode?: number
  metallic?: number
  roughness?: number
  disableLighting?: boolean
  emissiveTexture?: unknown
  diffuseTexture?: unknown
}

export interface GameObject {
  id: string
  root: TransformNode
  restPos: Vector3
  restRotY: number
  carryY: number
  anchorHeight: number
  movable: boolean
  held: boolean
  placeRadius: number
  snapRotation: boolean
}

export type GameObjectInit = Omit<GameObject, 'held'>

export interface BuildCtx {
  scene: Scene
  subject: Subject
  accent: Color3
  objects: Record<string, GameObject>
  pendingAssets: Promise<unknown>[]
  register: (init: GameObjectInit) => GameObject
}

export interface SnapTarget {
  position: Vector3
  rotY: number
  onSnapped?: () => void
  effect?: SceneEffect
}

export interface SubjectRuntime {
  objects: Record<string, GameObject>
  targetId: string
  targetRadius: number
  settleY: number
  targetPoint: () => Vector3
  update: (dt: number, now: number) => void
  onGrab: (id: string) => void
  snapTarget: (id: string, overTarget: boolean) => SnapTarget | null
  use: (id: string | null, heldId: string | null, ctx: UseContext) => Promise<UseResult>
  reset: () => void
  setIndicator?: (indicator: 'phenolphthalein' | 'bromothymol') => void
  setBurner?: (on: boolean) => void
  setMicroscope?: (opts: { lamp: boolean; objective: string; focus: number; slidePlaced: boolean }) => void
  setPhysics?: (opts: { voltage: number; resistance: number; power: boolean; installed: boolean; closed: boolean }) => void
}

/* ------------------------------------------------------------------ */
/* Math helpers                                                        */
/* ------------------------------------------------------------------ */

export const clamp = (value: number, min: number, max: number): number => Math.min(max, Math.max(min, value))

export const lerp = (a: number, b: number, t: number): number => a + (b - a) * t

/** Frame-rate independent exponential smoothing. */
export const damp = (current: number, target: number, rate: number, dt: number): number =>
  current + (target - current) * (1 - Math.exp(-rate * dt))

export const dampAngle = (current: number, target: number, rate: number, dt: number): number => {
  const delta = Math.atan2(Math.sin(target - current), Math.cos(target - current))
  return current + delta * (1 - Math.exp(-rate * dt))
}

export const easeOutCubic = (t: number): number => 1 - Math.pow(1 - t, 3)
export const easeInCubic = (t: number): number => t * t * t
export const easeInOutCubic = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
export const easeOutQuad = (t: number): number => 1 - (1 - t) * (1 - t)
export const smooth01 = (t: number): number => {
  const x = clamp(t, 0, 1)
  return x * x * (3 - 2 * x)
}

/* ------------------------------------------------------------------ */
/* Materials                                                           */
/* ------------------------------------------------------------------ */

export interface MatOptions {
  alpha?: number
  emissive?: string
  emissiveScale?: number
  specular?: number
  backFaceCulling?: boolean
  disableLighting?: boolean
}

export function makeMat(scene: Scene, name: string, hex: string, opts: MatOptions = {}): StandardMaterial {
  const material = new StandardMaterial(name, scene)
  const color = Color3.FromHexString(hex)
  material.diffuseColor = opts.disableLighting ? Color3.Black() : color
  const spec = opts.specular ?? 0.2
  material.specularColor = new Color3(spec, spec, spec)
  material.emissiveColor = opts.disableLighting
    ? color
    : opts.emissive
      ? Color3.FromHexString(opts.emissive).scale(opts.emissiveScale ?? 1)
      : color.scale(opts.emissiveScale ?? 0.04)
  if (opts.alpha !== undefined) material.alpha = opts.alpha
  if (opts.backFaceCulling === false) material.backFaceCulling = false
  if (opts.disableLighting) material.disableLighting = true
  return material
}

/** Translucent glass that still catches highlights. */
export function makeGlass(scene: Scene, name: string, tint = '#bfe3ef', alpha = 0.2): StandardMaterial {
  const material = makeMat(scene, name, tint, {
    alpha,
    emissive: tint,
    emissiveScale: 0.15,
    specular: 0.95,
    backFaceCulling: false,
  })
  material.needDepthPrePass = false
  return material
}

/* ------------------------------------------------------------------ */
/* Mesh / node helpers                                                 */
/* ------------------------------------------------------------------ */

export function addBox(
  scene: Scene,
  name: string,
  parent: TransformNode,
  size: [number, number, number],
  pos: [number, number, number],
  material: Material,
  rot?: [number, number, number],
): Mesh {
  const mesh = createBox(scene, name, size, pos, material, rot)
  mesh.parent = parent
  return mesh
}

export function createBox(
  scene: Scene,
  name: string,
  size: [number, number, number],
  pos: [number, number, number],
  material: Material,
  rot?: [number, number, number],
): Mesh {
  const mesh = MeshBuilder.CreateBox(name, { width: size[0], height: size[1], depth: size[2] }, scene)
  mesh.position.set(pos[0], pos[1], pos[2])
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2])
  mesh.material = material
  return mesh
}

export function addCyl(
  scene: Scene,
  name: string,
  parent: TransformNode,
  dims: { height: number; diameter?: number; diameterTop?: number; diameterBottom?: number; tessellation?: number },
  pos: [number, number, number],
  material: Material,
  rot?: [number, number, number],
): Mesh {
  const mesh = MeshBuilder.CreateCylinder(
    name,
    {
      height: dims.height,
      diameter: dims.diameter ?? dims.diameterBottom ?? dims.diameterTop ?? 1,
      diameterTop: dims.diameterTop,
      diameterBottom: dims.diameterBottom,
      tessellation: dims.tessellation ?? 20,
    },
    scene,
  )
  mesh.parent = parent
  mesh.position.set(pos[0], pos[1], pos[2])
  if (rot) mesh.rotation.set(rot[0], rot[1], rot[2])
  mesh.material = material
  return mesh
}

export function addSphere(
  scene: Scene,
  name: string,
  parent: TransformNode,
  diameter: number,
  pos: [number, number, number],
  material: Material,
  segments = 16,
): Mesh {
  const mesh = MeshBuilder.CreateSphere(name, { diameter, segments }, scene)
  mesh.parent = parent
  mesh.position.set(pos[0], pos[1], pos[2])
  mesh.material = material
  return mesh
}

export function tagObject(root: TransformNode, id: string): void {
  root.getChildMeshes(false).forEach((mesh) => {
    const previous = (mesh.metadata as Record<string, unknown> | null) ?? {}
    mesh.metadata = { ...previous, objectId: id }
    mesh.isPickable = true
  })
}

/* ------------------------------------------------------------------ */
/* Labels & dynamic textures                                           */
/* ------------------------------------------------------------------ */

export function roundedRectPath(ctx: Ctx2D, x: number, y: number, w: number, h: number, r: number): void {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.lineTo(x + w - radius, y)
  ctx.quadraticCurveTo(x + w, y, x + w, y + radius)
  ctx.lineTo(x + w, y + h - radius)
  ctx.quadraticCurveTo(x + w, y + h, x + w - radius, y + h)
  ctx.lineTo(x + radius, y + h)
  ctx.quadraticCurveTo(x, y + h, x, y + h - radius)
  ctx.lineTo(x, y + radius)
  ctx.quadraticCurveTo(x, y, x + radius, y)
  ctx.closePath()
}

export interface LabelOptions {
  texW?: number
  texH?: number
  unlit?: boolean
}

export interface LabelHandle {
  plane: Mesh
  material: StandardMaterial
  texture: DynamicTexture
  redraw: () => void
}

export function makeLabel(
  scene: Scene,
  name: string,
  width: number,
  height: number,
  draw: (ctx: Ctx2D, w: number, h: number) => void,
  opts: LabelOptions = {},
): LabelHandle {
  const texW = opts.texW ?? 512
  const texH = opts.texH ?? Math.max(32, Math.round((texW * height) / width))
  const texture = new DynamicTexture(`${name}-tex`, { width: texW, height: texH }, scene, true)
  texture.hasAlpha = true
  const context = texture.getContext() as unknown as Ctx2D
  const redraw = (): void => {
    context.clearRect(0, 0, texW, texH)
    draw(context, texW, texH)
    texture.update(true)
  }
  redraw()
  const material = new StandardMaterial(`${name}-mat`, scene)
  material.diffuseTexture = texture
  material.emissiveTexture = texture
  material.useAlphaFromDiffuseTexture = true
  material.backFaceCulling = false
  material.specularColor = Color3.Black()
  if (opts.unlit) {
    material.diffuseColor = Color3.Black()
    material.emissiveColor = Color3.White()
  } else {
    material.diffuseColor = new Color3(0.94, 0.94, 0.94)
    material.emissiveColor = new Color3(0.5, 0.5, 0.5)
  }
  const plane = MeshBuilder.CreatePlane(name, { width, height }, scene)
  plane.material = material
  plane.isPickable = false
  return { plane, material, texture, redraw }
}

/* ------------------------------------------------------------------ */
/* Glassware asset loading (CC0 GLBs under /models)                    */
/* ------------------------------------------------------------------ */

export interface GlassAsset {
  holder: TransformNode
  radius: number
  height: number
}

export async function loadGlassAsset(scene: Scene, file: string, targetHeight: number): Promise<GlassAsset | null> {
  const { SceneLoader } = await import('@babylonjs/core/Loading/sceneLoader')
  try {
    const result = await SceneLoader.ImportMeshAsync('', '/models/', file, scene)
    if (scene.isDisposed) {
      result.meshes.forEach((mesh) => mesh.dispose())
      return null
    }
    const holder = new TransformNode(`${file}-holder`, scene)
    result.transformNodes.filter((node) => !node.parent).forEach((node) => { node.parent = holder })
    result.meshes.filter((mesh) => !mesh.parent).forEach((mesh) => { mesh.parent = holder })
    holder.position.setAll(0)
    holder.rotation.setAll(0)
    holder.scaling.setAll(1)
    holder.computeWorldMatrix(true)
    const bounds = holder.getHierarchyBoundingVectors(true)
    const rawHeight = Math.max(0.0001, bounds.max.y - bounds.min.y)
    const scale = targetHeight / rawHeight
    const radiusX = ((bounds.max.x - bounds.min.x) * scale) / 2
    const radiusZ = ((bounds.max.z - bounds.min.z) * scale) / 2
    holder.scaling.setAll(scale)
    holder.position.set(
      -((bounds.min.x + bounds.max.x) / 2) * scale,
      -bounds.min.y * scale,
      -((bounds.min.z + bounds.max.z) / 2) * scale,
    )
    return { holder, radius: Math.max(radiusX, radiusZ), height: targetHeight }
  } catch (error) {
    console.warn(`[lab-game] could not load ${file}`, error)
    return null
  }
}

/** Make the imported glass see-through and hide the baked-in liquid mesh. */
export function prepareGlassAsset(root: TransformNode): void {
  const seen = new Set<Material>()
  root.getChildMeshes(false).forEach((mesh) => {
    const material = mesh.material as AnyMat | null
    if (!material) return
    if (/liquid/i.test(material.name)) {
      mesh.isVisible = false
      return
    }
    if (!/glass/i.test(material.name) || seen.has(material)) return
    seen.add(material)
    material.backFaceCulling = false
    if (material.alpha > 0.95) {
      material.alpha = 0.22
      material.transparencyMode = Material.MATERIAL_ALPHABLEND
    } else {
      material.alpha = Math.min(material.alpha, 0.32)
    }
    if (material.albedoColor) {
      material.albedoColor = new Color3(0.74, 0.9, 0.96)
      if (material.metallic !== undefined) material.metallic = 0
      if (material.roughness !== undefined) material.roughness = 0.08
    }
    if (material.specularColor) material.specularColor = new Color3(0.95, 0.98, 1)
  })
}

/* re-export for subject modules */
export type { Objective, UseContext, UseResult, SceneEffect }
