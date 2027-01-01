import { useEffect, useMemo, useRef } from 'react'
import '@babylonjs/core/Culling/ray'
import '@babylonjs/loaders/glTF'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup'
import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader'
import { useTranslation } from 'react-i18next'
import { LIQUID_COLORS, isEffervescent, liquidLevelFromProps } from '@bz/core'
import { useCatalog } from '../../store/catalog'
import { useExperiment, type PourAction } from '../../store/experiment'
import { useRenderMode } from '../../store/renderMode'
import type { ConnectionEndpoint, Item, ItemType, Subject } from '../../lib/types'
import { CIRCUIT_CATEGORIES, terminalPositions, terminalWorldPosition } from './labUtils'

const DND_MIME = 'application/x-bz-item'
const BENCH_WIDTH = 11
const BENCH_DEPTH = 7
const PX_PER_UNIT = 64

const palette: Record<string, Color3> = {
  beaker: new Color3(0.28, 0.7, 0.82),
  'test-tube': new Color3(0.36, 0.76, 0.86),
  'test-tube-rack': new Color3(0.76, 0.82, 0.84),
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
  bulb: new Color3(0.92, 0.86, 0.62),
  switch: new Color3(0.62, 0.66, 0.72),
  ammeter: new Color3(0.5, 0.6, 0.76),
  voltmeter: new Color3(0.72, 0.56, 0.6),
}

const FILAMENT_OFF = new Color3(0.1, 0.07, 0.04)
const FILAMENT_ON = new Color3(1, 0.72, 0.28)
const GLOW_COLOR = new Color3(1, 0.86, 0.4)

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

interface DynamicMeta {
  kind?: string
  itemId?: string
  baseX?: number
  baseY?: number
  omega?: number
  amp?: number
  swing?: number
  stretch?: number
  offX?: number
  offY?: number
  mode?: 'current' | 'voltage'
  value?: number
}

function terminalWorld3(item: Item, type: ItemType | undefined, portId: string): Vector3 | null {
  const width = type?.size.width ?? 60
  const height = type?.size.height ?? 60
  const point = terminalWorldPosition(item, width, height, portId)
  if (!point) return null
  const world = canvasToWorld(point.x, point.y)
  // Sits slightly below the anchor plane so wires meet the terminal dots.
  return new Vector3(world.x, numberProp(item.props, 'placementY', 0.35) - 0.1, world.z)
}

function wireColor(ports: string[]): Color3 {
  if (ports.includes('+')) return new Color3(0.86, 0.24, 0.2)
  if (ports.includes('-')) return new Color3(0.44, 0.47, 0.54)
  return new Color3(0.24, 0.55, 0.96)
}

function sampleWire(a: Vector3, b: Vector3, sag: number, t: number): Vector3 {
  const point = Vector3.Lerp(a, b, t)
  point.y -= sag * Math.sin(Math.PI * t)
  return point
}

function readingNumber(
  results: { readings: Array<{ label: string; value: string }> } | null,
  label: string,
): number | null {
  if (!results) return null
  const found = results.readings.find((entry) => entry.label === label)
  if (!found) return null
  const value = Number.parseFloat(found.value)
  return Number.isFinite(value) ? value : null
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
  let disposed = false
  root.onDisposeObservable.addOnce(() => {
    disposed = true
  })
  const color = palette[type?.icon ?? ''] ?? new Color3(0.58, 0.72, 0.82)

  // Physics models are drawn centred inside their 2D footprint so that the
  // circuit terminals (positioned from the anchor corner) line up with them.
  const body = new TransformNode(`item-${item.id}-body`, scene)
  body.parent = root
  if (type?.subject === 'physics') {
    body.position.set(type.size.width / 2 / PX_PER_UNIT, 0, type.size.height / 2 / PX_PER_UNIT)
  }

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
  const add = (mesh: TransformNode | ReturnType<typeof MeshBuilder.CreateBox>, parent = body, mat = material) => {
    mesh.parent = parent
    if ('material' in mesh) mesh.material = mat
    return mesh
  }

  if (icon === 'test-tube') {
    add(MeshBuilder.CreateCylinder(`${item.id}-tube`, { height: 1.2, diameter: 0.3 }, scene))
    add(MeshBuilder.CreateSphere(`${item.id}-tip`, { diameter: 0.3 }, scene)).position.y = -0.58
  } else if (icon === 'beaker' || icon === 'petri') {
    add(MeshBuilder.CreateCylinder(`${item.id}-body`, { height: icon === 'petri' ? 0.28 : 0.8, diameter: icon === 'petri' ? 1.1 : 0.72 }, scene), body, glass)
    add(MeshBuilder.CreateTorus(`${item.id}-rim`, { diameter: icon === 'petri' ? 1.12 : 0.74, thickness: 0.05 }, scene))
  } else if (icon === 'flask') {
    add(MeshBuilder.CreateSphere(`${item.id}-bulb`, { diameter: 0.9 }, scene), body, glass)
    add(MeshBuilder.CreateCylinder(`${item.id}-neck`, { height: 0.55, diameter: 0.24 }, scene), body, glass).position.y = 0.45
  } else if (icon === 'burner') {
    add(MeshBuilder.CreateCylinder(`${item.id}-base`, { height: 0.16, diameter: 0.55 }, scene)).position.y = -0.4
    add(MeshBuilder.CreateCylinder(`${item.id}-tube`, { height: 0.6, diameter: 0.2 }, scene))
    const intensity = clamp(numberProp(item.props, 'flameIntensity', 1), 0.2, 2)
    const flameMaterial = new StandardMaterial(`${item.id}-flame-material`, scene)
    flameMaterial.diffuseColor = new Color3(1, 0.42, 0.05)
    flameMaterial.emissiveColor = new Color3(1, 0.5, 0.08)
    flameMaterial.specularColor = new Color3(0.2, 0.1, 0.05)
    const flame = add(MeshBuilder.CreateCylinder(`${item.id}-flame`, { height: 0.5, diameterBottom: 0.22, diameterTop: 0, tessellation: 8 }, scene), body, flameMaterial)
    flame.position.y = 0.52
    flame.scaling.set(0.85 + intensity * 0.15, 0.6 + intensity * 0.45, 0.85 + intensity * 0.15)
    flame.metadata = { kind: 'flame', baseScaleY: flame.scaling.y, intensity }
    flame.isVisible = item.props.flame === true

    const innerMaterial = new StandardMaterial(`${item.id}-inner-flame-material`, scene)
    innerMaterial.diffuseColor = new Color3(1, 0.86, 0.28)
    innerMaterial.emissiveColor = new Color3(1, 0.78, 0.2)
    const inner = add(MeshBuilder.CreateCylinder(`${item.id}-inner-flame`, { height: 0.32, diameterBottom: 0.11, diameterTop: 0, tessellation: 8 }, scene), body, innerMaterial)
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
    add(MeshBuilder.CreateCylinder(`${item.id}-tube`, { height: 0.7, diameter: 0.24 }, scene), body, material).position.set(0.12, 0.45, 0)
  } else if (icon === 'slide') {
    add(MeshBuilder.CreateBox(`${item.id}-slide`, { width: 1.1, height: 0.06, depth: 0.5 }, scene), body, glass)
    add(MeshBuilder.CreateBox(`${item.id}-sample`, { width: 0.4, height: 0.08, depth: 0.3 }, scene)).position.y = 0.08
  } else if (icon === 'leaf') {
    add(MeshBuilder.CreateSphere(`${item.id}-leaf`, { diameter: 0.9 }, scene)).scaling.set(1.3, 0.12, 0.75)
    add(MeshBuilder.CreateCylinder(`${item.id}-stem`, { height: 0.5, diameter: 0.07 }, scene)).position.set(-0.55, -0.18, 0)
  } else if (icon === 'pendulum') {
    const length = clamp(numberProp(item.props, 'length', 1), 0.1, 5)
    const gravity = clamp(numberProp(item.props, 'gravity', 9.81), 1, 25)
    const armSpan = clamp(0.55 * Math.sqrt(length), 0.3, 1)
    add(MeshBuilder.CreateBox(`${item.id}-stand-base`, { width: 0.5, height: 0.08, depth: 0.42 }, scene)).position.set(-0.35, -0.33, 0)
    add(MeshBuilder.CreateBox(`${item.id}-stand-post`, { width: 0.1, height: 1.3, depth: 0.1 }, scene)).position.set(-0.35, 0.36, 0)
    add(MeshBuilder.CreateBox(`${item.id}-stand-arm`, { width: 0.55, height: 0.07, depth: 0.09 }, scene)).position.set(-0.1, 0.98, 0)
    const pivot = new TransformNode(`${item.id}-pendulum-pivot`, scene)
    pivot.parent = body
    pivot.position.set(0.14, 0.94, 0)
    pivot.metadata = { kind: 'pendulum-pivot', omega: Math.sqrt(gravity / Math.max(length, 0.1)), amp: 0.5, swing: 0 }
    const pendulumArm = MeshBuilder.CreateCylinder(`${item.id}-arm`, { height: armSpan, diameter: 0.025 }, scene)
    pendulumArm.parent = pivot
    pendulumArm.position.y = -armSpan / 2
    pendulumArm.material = material
    const bob = MeshBuilder.CreateSphere(`${item.id}-bob`, { diameter: 0.3 }, scene)
    bob.parent = pivot
    bob.position.y = -armSpan - 0.15
    bob.material = material
  } else if (icon === 'spring') {
    const constant = clamp(numberProp(item.props, 'constant', 20), 1, 500)
    const mass = clamp(numberProp(item.props, 'mass', 0.5), 0.1, 10)
    const omega = Math.sqrt(constant / mass)
    add(MeshBuilder.CreateBox(`${item.id}-base`, { width: 0.55, height: 0.07, depth: 0.45 }, scene)).position.y = -0.335
    add(MeshBuilder.CreateBox(`${item.id}-top`, { width: 0.55, height: 0.07, depth: 0.45 }, scene)).position.y = 0.6
    for (let index = 0; index < 5; index += 1) {
      const coil = add(MeshBuilder.CreateTorus(`${item.id}-coil-${index}`, { diameter: 0.4, thickness: 0.05 }, scene))
      const baseY = 0.5 - index * 0.12
      coil.position.y = baseY
      coil.metadata = { kind: 'spring-part', baseY, omega, stretch: 1 }
    }
    const massBlock = add(MeshBuilder.CreateSphere(`${item.id}-mass`, { diameter: 0.26 + clamp(mass, 0.1, 10) * 0.018 }, scene))
    massBlock.position.y = -0.17
    massBlock.metadata = { kind: 'spring-part', baseY: -0.17, omega, stretch: 1 }
  } else if (icon === 'ball') {
    const force = clamp(numberProp(item.props, 'force', 10), 0, 1000)
    const mass = clamp(numberProp(item.props, 'mass', 1), 0.1, 100)
    const ball = add(MeshBuilder.CreateSphere(`${item.id}-ball`, { diameter: 0.45, segments: 18 }, scene))
    ball.position.y = -0.145
    ball.metadata = { kind: 'ball-motion', baseX: 0, baseY: -0.145, omega: clamp(0.8 + (force / mass) * 0.12, 0.6, 6), offX: 0, offY: 0 }
  } else if (item.typeId === 'dc-supply') {
    add(MeshBuilder.CreateBox(`${item.id}-body`, { width: 1.1, height: 0.5, depth: 0.66 }, scene)).position.y = -0.12
    const screenMaterial = new StandardMaterial(`${item.id}-screen-material`, scene)
    screenMaterial.diffuseColor = new Color3(0.05, 0.1, 0.14)
    screenMaterial.emissiveColor = new Color3(0.1, 0.4, 0.5)
    const screen = add(MeshBuilder.CreateBox(`${item.id}-screen`, { width: 0.42, height: 0.03, depth: 0.22 }, scene), body, screenMaterial)
    screen.position.set(-0.15, 0.14, 0)
    add(MeshBuilder.CreateCylinder(`${item.id}-post-pos`, { height: 0.12, diameter: 0.1 }, scene)).position.set(0.47, 0.19, -0.12)
    add(MeshBuilder.CreateCylinder(`${item.id}-post-neg`, { height: 0.12, diameter: 0.1 }, scene)).position.set(0.47, 0.19, 0.19)
  } else if (icon === 'battery') {
    const cell = add(MeshBuilder.CreateCylinder(`${item.id}-cell`, { height: 0.8, diameter: 0.4, tessellation: 20 }, scene))
    cell.rotation.z = Math.PI / 2
    cell.position.y = -0.17
    const nub = add(MeshBuilder.CreateCylinder(`${item.id}-nub`, { height: 0.1, diameter: 0.16 }, scene), body, material)
    nub.rotation.z = Math.PI / 2
    nub.position.set(0.45, -0.17, 0)
    const bandMaterial = new StandardMaterial(`${item.id}-band-material`, scene)
    bandMaterial.diffuseColor = new Color3(0.95, 0.95, 0.92)
    const band = add(MeshBuilder.CreateCylinder(`${item.id}-band`, { height: 0.24, diameter: 0.405, tessellation: 20 }, scene), body, bandMaterial)
    band.rotation.z = Math.PI / 2
    band.position.y = -0.17
  } else if (icon === 'resistor') {
    const bodyTube = add(MeshBuilder.CreateCylinder(`${item.id}-body`, { height: 0.7, diameter: 0.26, tessellation: 16 }, scene))
    bodyTube.rotation.z = Math.PI / 2
    bodyTube.position.y = -0.24
    add(MeshBuilder.CreateBox(`${item.id}-lead-left`, { width: 0.35, height: 0.03, depth: 0.03 }, scene)).position.set(-0.52, -0.24, 0)
    add(MeshBuilder.CreateBox(`${item.id}-lead-right`, { width: 0.35, height: 0.03, depth: 0.03 }, scene)).position.set(0.52, -0.24, 0)
  } else if (icon === 'bulb') {
    const holderMaterial = new StandardMaterial(`${item.id}-holder-material`, scene)
    holderMaterial.diffuseColor = new Color3(0.32, 0.35, 0.4)
    holderMaterial.specularColor = new Color3(0.4, 0.4, 0.4)
    add(MeshBuilder.CreateCylinder(`${item.id}-holder`, { height: 0.1, diameter: 0.42, tessellation: 20 }, scene), body, holderMaterial).position.y = -0.32
    add(MeshBuilder.CreateCylinder(`${item.id}-socket`, { height: 0.14, diameter: 0.26, tessellation: 20 }, scene), body, holderMaterial).position.y = -0.2
    const screwMaterial = new StandardMaterial(`${item.id}-screw-material`, scene)
    screwMaterial.diffuseColor = new Color3(0.72, 0.74, 0.76)
    screwMaterial.specularColor = new Color3(0.5, 0.5, 0.5)
    add(MeshBuilder.CreateCylinder(`${item.id}-screw`, { height: 0.1, diameter: 0.22, tessellation: 20 }, scene), body, screwMaterial).position.y = -0.08
    add(MeshBuilder.CreateSphere(`${item.id}-globe`, { diameter: 0.56, segments: 18 }, scene), body, glass).position.y = 0.16
    const filamentMaterial = new StandardMaterial(`${item.id}-filament-material`, scene)
    filamentMaterial.diffuseColor = new Color3(0.3, 0.2, 0.1)
    filamentMaterial.emissiveColor = FILAMENT_OFF
    const filament = add(MeshBuilder.CreateCylinder(`${item.id}-filament`, { height: 0.16, diameter: 0.03, tessellation: 8 }, scene), body, filamentMaterial)
    filament.position.y = 0.1
    filament.metadata = { kind: 'bulb-filament' }
    const glowMaterial = new StandardMaterial(`${item.id}-glow-material`, scene)
    glowMaterial.diffuseColor = Color3.Black()
    glowMaterial.emissiveColor = GLOW_COLOR
    glowMaterial.alpha = 1
    const glow = add(MeshBuilder.CreateSphere(`${item.id}-glow`, { diameter: 0.78, segments: 14 }, scene), body, glowMaterial)
    glow.position.y = 0.16
    ;(glow as Mesh).visibility = 0
    glow.metadata = { kind: 'bulb-glow' }
  } else if (icon === 'switch') {
    add(MeshBuilder.CreateBox(`${item.id}-base`, { width: 0.9, height: 0.08, depth: 0.4 }, scene)).position.set(0, -0.33, 0)
    add(MeshBuilder.CreateBox(`${item.id}-lead-left`, { width: 0.45, height: 0.03, depth: 0.03 }, scene)).position.set(-0.36, -0.33, 0)
    add(MeshBuilder.CreateBox(`${item.id}-lead-right`, { width: 0.45, height: 0.03, depth: 0.03 }, scene)).position.set(0.36, -0.33, 0)
    add(MeshBuilder.CreateCylinder(`${item.id}-post-left`, { height: 0.12, diameter: 0.09 }, scene)).position.set(-0.35, -0.23, 0)
    add(MeshBuilder.CreateCylinder(`${item.id}-post-right`, { height: 0.12, diameter: 0.09 }, scene)).position.set(0.35, -0.23, 0)
    const leverPivot = new TransformNode(`${item.id}-lever-pivot`, scene)
    leverPivot.parent = body
    leverPivot.position.set(-0.35, -0.17, 0)
    const lever = MeshBuilder.CreateBox(`${item.id}-lever`, { width: 0.7, height: 0.05, depth: 0.09 }, scene)
    lever.parent = leverPivot
    lever.position.x = 0.35
    lever.material = material
    const knob = MeshBuilder.CreateSphere(`${item.id}-knob`, { diameter: 0.12 }, scene)
    knob.parent = leverPivot
    knob.position.x = 0.7
    knob.material = material
    leverPivot.rotation.z = item.props.closed === true ? 0 : 0.55
  } else if (icon === 'ammeter' || icon === 'voltmeter') {
    add(MeshBuilder.CreateBox(`${item.id}-case`, { width: 0.95, height: 0.34, depth: 0.72 }, scene)).position.y = -0.2
    const plateMaterial = new StandardMaterial(`${item.id}-plate-material`, scene)
    plateMaterial.diffuseColor = icon === 'ammeter' ? new Color3(0.9, 0.94, 0.98) : new Color3(0.98, 0.93, 0.93)
    plateMaterial.specularColor = new Color3(0.2, 0.2, 0.2)
    add(MeshBuilder.CreateCylinder(`${item.id}-plate`, { height: 0.03, diameter: 0.6, tessellation: 28 }, scene), body, plateMaterial).position.y = -0.015
    const tickMaterial = new StandardMaterial(`${item.id}-tick-material`, scene)
    tickMaterial.diffuseColor = new Color3(0.12, 0.14, 0.18)
    tickMaterial.emissiveColor = new Color3(0.05, 0.05, 0.06)
    for (let index = 0; index <= 10; index += 1) {
      const psi = ((150 - index * 12) * Math.PI) / 180
      const tick = add(
        MeshBuilder.CreateBox(`${item.id}-tick-${index}`, { width: 0.014, height: 0.014, depth: index % 5 === 0 ? 0.075 : 0.05 }, scene),
        body,
        tickMaterial,
      )
      tick.position.set(0.19 * Math.cos(psi), -0.002, 0.19 * Math.sin(psi))
      tick.rotation.y = Math.PI / 2 - psi
    }
    const pivot = new TransformNode(`${item.id}-needle-pivot`, scene)
    pivot.parent = body
    pivot.position.y = 0.008
    pivot.rotation.y = -((150 * Math.PI) / 180)
    pivot.metadata = { kind: 'meter-needle', mode: icon === 'ammeter' ? 'current' : 'voltage', value: 0 }
    const needleMaterial = new StandardMaterial(`${item.id}-needle-material`, scene)
    needleMaterial.diffuseColor = new Color3(0.88, 0.16, 0.24)
    needleMaterial.emissiveColor = new Color3(0.4, 0.06, 0.1)
    const needle = MeshBuilder.CreateBox(`${item.id}-needle`, { width: 0.17, height: 0.016, depth: 0.022 }, scene)
    needle.parent = pivot
    needle.position.x = 0.085
    needle.material = needleMaterial
  } else if (icon === 'lens') {
    add(MeshBuilder.CreateSphere(`${item.id}-lens`, { diameter: 0.85 }, scene), body, glass).scaling.z = 0.28
  } else {
    add(MeshBuilder.CreateBox(`${item.id}-body`, { width: 0.7, height: 0.55, depth: 0.7 }, scene))
  }

  // Imported CC0 equipment carries itemId metadata so selection, inspection,
  // and drag interactions work the same as the procedural fallback meshes.
  const importedModel = icon === 'beaker'
    ? { file: 'beaker-250-ml.glb', scale: 8, y: -0.4, z: 0, replaced: ['body', 'rim'] }
    : icon === 'flask'
      ? { file: 'conical-flask-250-ml.glb', scale: 6.33, y: -0.45, z: 0, replaced: ['bulb', 'neck'] }
      : icon === 'microscope'
        ? { file: 'laboratory-microscope.glb', scale: 0.76, y: 0.35, z: 0, replaced: ['base', 'arm', 'tube'] }
        : icon === 'petri'
          ? { file: 'glass-petri-dish.glb', scale: 0.42, y: -0.22, z: 0, replaced: ['body', 'rim'] }
          : icon === 'pipette'
            ? { file: 'laboratory-pipette.glb', scale: 0.7, y: -0.3, z: Math.PI / 2, replaced: ['stem', 'bulb'] }
            : icon === 'test-tube-rack'
              ? { file: 'test-tube-rack.glb', scale: 4.7, y: 0.35, z: 0, replaced: ['body'] }
              : null
  if (importedModel) {
    void SceneLoader.ImportMeshAsync('', '/models/', importedModel.file, scene)
      .then((result) => {
        if (disposed || scene.isDisposed) {
          result.meshes.forEach((mesh) => mesh.dispose(false, true))
          return
        }
        const gltfRoot = result.meshes.find((mesh) => mesh.name === '__root__')
        if (!gltfRoot) return
        gltfRoot.parent = body
        gltfRoot.scaling.setAll(importedModel.scale)
        gltfRoot.position.y = importedModel.y
        gltfRoot.rotation.z = importedModel.z
        gltfRoot.getChildMeshes(false).forEach((mesh) => {
          mesh.metadata = { ...(mesh.metadata as Record<string, unknown> | null), itemId: item.id }
          mesh.isPickable = true
        })
        scene.meshes
          .filter((mesh) => importedModel.replaced.some((part) => mesh.name === `${item.id}-${part}`))
          .forEach((mesh) => (mesh.isVisible = false))
        scene.materials
          .filter((material) => /liquid/i.test(material.name) && result.meshes.some((mesh) => mesh.material === material))
          .forEach((material) => (material.alpha = 0))
      })
      .catch((error: unknown) => {
        console.warn(`CC0 model ${importedModel.file} failed to load; keeping procedural fallback`, error)
      })
  }

  if (type && type.subject === 'physics' && CIRCUIT_CATEGORIES.has(type.category)) {
    const ports = terminalPositions(type.size.width, type.size.height, item.typeId)
    ports.forEach((port) => {
      const dot = MeshBuilder.CreateSphere(`${item.id}-term-${port.portId}`, { diameter: 0.17, segments: 10 }, scene)
      dot.parent = root
      dot.position.set(port.x / PX_PER_UNIT, -0.1, port.y / PX_PER_UNIT)
      const base =
        port.portId === '+'
          ? new Color3(0.85, 0.26, 0.22)
          : port.portId === '-' || port.label === '-'
            ? new Color3(0.4, 0.43, 0.5)
            : new Color3(0.24, 0.52, 0.94)
      const terminalMaterial = new StandardMaterial(`${item.id}-term-${port.portId}-material`, scene)
      terminalMaterial.diffuseColor = base
      terminalMaterial.emissiveColor = base.scale(0.45)
      terminalMaterial.specularColor = new Color3(0.3, 0.3, 0.3)
      dot.material = terminalMaterial
      dot.metadata = {
        itemId: item.id,
        kind: 'terminal',
        portId: port.portId,
        baseEmissive: { r: terminalMaterial.emissiveColor.r, g: terminalMaterial.emissiveColor.g, b: terminalMaterial.emissiveColor.b },
      }
    })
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
      body,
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
      const bubble = add(MeshBuilder.CreateSphere(`${item.id}-bubble-${index}`, { diameter: 0.045 + (index % 3) * 0.012, segments: 6 }, scene), body, bubbleMaterial)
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

  const labelPlane = add(MeshBuilder.CreatePlane(`${item.id}-label`, { width: 1.25, height: 0.32 }, scene), body)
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
  const pendingTerminalRef = useRef<{ endpoint: ConnectionEndpoint; mesh: Mesh } | null>(null)
  // Set whenever the scene changes so the render loop can skip redundant
  // frames while the bench is completely still (battery/GPU saver).
  const renderDirtyRef = useRef(true)
  const wiresRef = useRef(
    new Map<
      string,
      {
        tube: Mesh
        pickTube: Mesh
        material: StandardMaterial
        electronMaterial: StandardMaterial
        electrons: Mesh[]
        a: Vector3
        b: Vector3
        sag: number
        base: Color3
        phase: number
      }
    >(),
  )
  const { t } = useTranslation()
  const items = useExperiment((state) => state.items)
  const connections = useExperiment((state) => state.connections)
  const results = useExperiment((state) => state.results)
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
  const itemsRef = useRef(items)
  const connectionsRef = useRef(connections)
  const resultsRef = useRef(results)
  const typesRef = useRef(types)

  itemsRef.current = items
  connectionsRef.current = connections
  resultsRef.current = results
  typesRef.current = types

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
      // Low-end devices (Android Go class) get the cheaper pipeline: no
      // MSAA and a capped backing-store resolution instead of rendering at
      // the full devicePixelRatio (which is 4-9x the pixels on a DPR 2-3
      // phone). preserveDrawingBuffer/stencil are off: nothing screenshots
      // or clips here.
      const lowEnd = useRenderMode.getState().lowEnd
      const rawDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
      const dpr = Math.min(rawDpr, lowEnd ? 1 : 1.5)
      engine = new Engine(canvas, !lowEnd)
      engine.setHardwareScalingLevel(1 / dpr)
    } catch (error) {
      onError(error)
      return
    }
    engineRef.current = engine
    renderDirtyRef.current = true

    const scene = new Scene(engine)
    const isPhysics = subject === 'physics'
    scene.clearColor = isPhysics
      ? new Color4(0.047, 0.066, 0.11, 1)
      : new Color4(0.86, 0.94, 0.9, 1)
    sceneRef.current = scene

    const camera = new ArcRotateCamera('camera', -Math.PI / 2.4, Math.PI / 3.2, 15, new Vector3(0, 0, 0), scene)
    camera.lowerRadiusLimit = 8
    camera.upperRadiusLimit = 24
    camera.lowerBetaLimit = 0.25
    camera.upperBetaLimit = Math.PI / 2.05
    camera.wheelPrecision = 28
    camera.attachControl(true)
    cameraRef.current = camera

    // Rigged hands stay in the camera foreground and animate into a grasp
    // while equipment is being moved.
    const handsRig = new TransformNode('first-person-hands', scene)
    handsRig.parent = camera
    handsRig.position.set(0, 0, 3.6)
    const handAnimations: AnimationGroup[] = []
    let handsTargetX = 0
    let handsTargetY = 0
    let handPose = 0
    let handPoseTarget = 0
    const loadHand = async (side: -1 | 1): Promise<void> => {
      const result = await SceneLoader.ImportMeshAsync('', '/models/', 'rigged-human-hand.glb', scene)
      if (scene.isDisposed) {
        result.meshes.forEach((mesh) => mesh.dispose())
        return
      }
      const hand = new TransformNode(`first-person-hand-${side}`, scene)
      hand.parent = handsRig
      hand.position.x = side * 0.52
      hand.position.y = -1.4
      hand.scaling.set(side < 0 ? -4.8 : 4.8, 4.8, 4.8)
      result.transformNodes.filter((root) => !root.parent).forEach((root) => { root.parent = hand })
      result.meshes.filter((mesh) => !mesh.parent).forEach((root) => { root.parent = hand })
      result.meshes.forEach((mesh) => {
        mesh.isPickable = false
        mesh.renderingGroupId = 1
        const material = mesh.material as (StandardMaterial & { albedoColor?: Color3 }) | null
        if (material?.name.toLowerCase().includes('skin')) {
          const skinTone = new Color3(0.48, 0.25, 0.16)
          if ('albedoColor' in material) material.albedoColor = skinTone
          else material.diffuseColor = skinTone
        }
      })
      const animation = result.animationGroups.find((group) => group.name === 'hand_articulation')
      if (animation) {
        animation.start(false)
        animation.pause()
        animation.goToFrame(animation.from)
        handAnimations.push(animation)
      }
    }
    void Promise.all([loadHand(-1), loadHand(1)]).catch((error) => {
      onError?.(`Could not load rigged first-person hands: ${String(error)}`)
    })

    const light = new HemisphericLight('light', new Vector3(0.2, 1, 0.1), scene)
    light.intensity = isPhysics ? 1.1 : 0.95
    light.groundColor = isPhysics ? new Color3(0.3, 0.36, 0.52) : new Color3(0.45, 0.52, 0.48)

    const benchMaterial = new StandardMaterial('bench-material', scene)
    if (isPhysics) {
      // Dark navy bench with a faint measurement grid, like a circuit bench.
      const gridTexture = new DynamicTexture('bench-grid', { width: 512, height: 512 }, scene, false)
      const gridContext = gridTexture.getContext() as unknown as CanvasRenderingContext2D
      gridContext.fillStyle = '#131c33'
      gridContext.fillRect(0, 0, 512, 512)
      gridContext.strokeStyle = 'rgba(110, 145, 220, 0.16)'
      gridContext.lineWidth = 4
      gridContext.strokeRect(2, 2, 508, 508)
      gridTexture.update(false)
      gridTexture.wrapU = Texture.WRAP_ADDRESSMODE
      gridTexture.wrapV = Texture.WRAP_ADDRESSMODE
      gridTexture.uScale = 22
      gridTexture.vScale = 14
      benchMaterial.diffuseTexture = gridTexture
      benchMaterial.diffuseColor = Color3.White()
      benchMaterial.emissiveColor = new Color3(0.04, 0.055, 0.09)
    } else {
      benchMaterial.diffuseColor = new Color3(0.43, 0.47, 0.45)
    }
    benchMaterial.specularColor = new Color3(0.12, 0.12, 0.12)
    const bench = MeshBuilder.CreateBox('bench-top', { width: BENCH_WIDTH, height: 0.22, depth: BENCH_DEPTH }, scene)
    bench.position.y = -0.13
    bench.material = benchMaterial

    const floorMaterial = new StandardMaterial('floor-material', scene)
    floorMaterial.diffuseColor = isPhysics ? new Color3(0.05, 0.07, 0.12) : new Color3(0.26, 0.3, 0.29)
    const floor = MeshBuilder.CreateGround('floor', { width: 30, height: 30 }, scene)
    floor.position.y = -2.08
    floor.material = floorMaterial

    if (!isPhysics) {
      const wallMaterial = new StandardMaterial('lab-wall-material', scene)
      wallMaterial.diffuseColor = new Color3(0.67, 0.72, 0.7)
      const wall = MeshBuilder.CreateBox('lab-back-wall', { width: 22, height: 7.2, depth: 0.22 }, scene)
      wall.position.set(0, 2.25, 5.35)
      wall.material = wallMaterial

      const cabinetMaterial = new StandardMaterial('lab-cabinet-material', scene)
      cabinetMaterial.diffuseColor = new Color3(0.13, 0.2, 0.24)
      cabinetMaterial.specularColor = new Color3(0.2, 0.22, 0.23)
      const cabinet = MeshBuilder.CreateBox('lab-underbench-cabinet', { width: 4.6, height: 1.62, depth: 1.8 }, scene)
      cabinet.position.set(0, -1.12, 0.05)
      cabinet.material = cabinetMaterial

      const drawerMaterial = new StandardMaterial('lab-drawer-material', scene)
      drawerMaterial.diffuseColor = new Color3(0.2, 0.29, 0.33)
      const handleMaterial = new StandardMaterial('lab-handle-material', scene)
      handleMaterial.diffuseColor = new Color3(0.65, 0.69, 0.68)
      for (const x of [-1.08, 1.08]) {
        for (const y of [-0.65, -1.25]) {
          const drawer = MeshBuilder.CreateBox(`lab-drawer-${x}-${y}`, { width: 1.92, height: 0.48, depth: 0.08 }, scene)
          drawer.position.set(x, y, -0.88)
          drawer.material = drawerMaterial
          const handle = MeshBuilder.CreateBox(`lab-drawer-handle-${x}-${y}`, { width: 0.42, height: 0.055, depth: 0.07 }, scene)
          handle.position.set(x, y + 0.08, -0.96)
          handle.material = handleMaterial
        }
      }

      const legMaterial = new StandardMaterial('lab-bench-leg-material', scene)
      legMaterial.diffuseColor = new Color3(0.16, 0.2, 0.21)
      for (const x of [-5.05, 5.05]) {
        for (const z of [-3.05, 3.05]) {
          const leg = MeshBuilder.CreateBox(`lab-bench-leg-${x}-${z}`, { width: 0.16, height: 1.86, depth: 0.16 }, scene)
          leg.position.set(x, -1.12, z)
          leg.material = legMaterial
        }
      }

      const windowMaterial = new StandardMaterial('lab-window-material', scene)
      windowMaterial.diffuseColor = new Color3(0.33, 0.52, 0.64)
      windowMaterial.emissiveColor = new Color3(0.12, 0.2, 0.26)
      windowMaterial.specularColor = new Color3(0.7, 0.78, 0.82)
      const windowFrameMaterial = new StandardMaterial('lab-window-frame-material', scene)
      windowFrameMaterial.diffuseColor = new Color3(0.83, 0.86, 0.83)
      for (const x of [-4.55, 4.55]) {
        const pane = MeshBuilder.CreateBox(`lab-window-pane-${x}`, { width: 4.05, height: 2.72, depth: 0.06 }, scene)
        pane.position.set(x, 4.25, 5.18)
        pane.material = windowMaterial
        for (const offsetX of [-2.02, 0, 2.02]) {
          const frame = MeshBuilder.CreateBox(`lab-window-frame-x-${x}-${offsetX}`, { width: 0.08, height: 2.82, depth: 0.12 }, scene)
          frame.position.set(x + offsetX, 4.25, 5.08)
          frame.material = windowFrameMaterial
        }
        for (const offsetY of [-1.36, 1.36]) {
          const frame = MeshBuilder.CreateBox(`lab-window-frame-y-${x}-${offsetY}`, { width: 4.12, height: 0.08, depth: 0.12 }, scene)
          frame.position.set(x, 4.25 + offsetY, 5.08)
          frame.material = windowFrameMaterial
        }
      }
      const sill = MeshBuilder.CreateBox('lab-window-sill', { width: 9.1, height: 0.16, depth: 0.4 }, scene)
      sill.position.set(0, 2.78, 5.08)
      sill.material = windowFrameMaterial
    }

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

    let emptyClick: { x: number; y: number } | null = null

    const restoreTerminal = (mesh: Mesh | null | undefined): void => {
      if (!mesh || mesh.isDisposed()) return
      const metadata = mesh.metadata as { baseEmissive?: { r: number; g: number; b: number } } | null
      const base = metadata?.baseEmissive
      if (mesh.material instanceof StandardMaterial) {
        mesh.material.emissiveColor = base ? new Color3(base.r, base.g, base.b) : new Color3(0.2, 0.2, 0.2)
      }
    }

    const clearPendingTerminal = (): void => {
      const pending = pendingTerminalRef.current
      pendingTerminalRef.current = null
      if (pending) restoreTerminal(pending.mesh)
    }

    const onPointerDown = (event: PointerEvent) => {
      const pointerX = scene.pointerX / Math.max(1, engine.getRenderWidth())
      const pointerY = scene.pointerY / Math.max(1, engine.getRenderHeight())
      handsTargetX = clamp((pointerX - 0.5) * 0.9, -0.38, 0.38)
      handsTargetY = clamp((0.62 - pointerY) * 0.48, -0.18, 0.28)
      const pick = scene.pick(scene.pointerX, scene.pointerY, (mesh) => {
        const metadata = (mesh as Mesh).metadata as { kind?: string; itemId?: string } | null
        return Boolean(metadata && (metadata.kind === 'terminal' || metadata.kind === 'wire' || metadata.itemId))
      })
      const pickedMesh = (pick?.pickedMesh as Mesh | null) ?? null
      const metadata = pickedMesh?.metadata as
        | { kind?: string; itemId?: string; portId?: string; connectionId?: string }
        | null
      handPoseTarget = metadata?.itemId ? 1 : 0

      if (metadata?.kind === 'terminal' && metadata.itemId && metadata.portId && pickedMesh) {
        const endpoint: ConnectionEndpoint = { itemId: metadata.itemId, portId: metadata.portId }
        const pending = pendingTerminalRef.current
        if (pending && pending.endpoint.itemId === endpoint.itemId && pending.endpoint.portId === endpoint.portId) {
          clearPendingTerminal()
          return
        }
        const state = useExperiment.getState()
        const pendingValid = Boolean(
          pending && state.items.some((entry) => entry.id === pending.endpoint.itemId),
        )
        clearPendingTerminal()
        if (pending && pendingValid) {
          state.addConnection(pending.endpoint, endpoint)
          return
        }
        pendingTerminalRef.current = { endpoint, mesh: pickedMesh }
        if (pickedMesh.material instanceof StandardMaterial) {
          pickedMesh.material.emissiveColor = new Color3(0.25, 0.95, 0.45)
        }
        return
      }

      if (metadata?.kind === 'wire') {
        if (pendingTerminalRef.current) return
        if (metadata.connectionId) useExperiment.getState().removeConnection(metadata.connectionId)
        return
      }

      const itemId = metadata?.itemId
      if (!itemId) {
        emptyClick = { x: scene.pointerX, y: scene.pointerY }
        return
      }
      const state = useExperiment.getState()
      const item = state.items.find((entry) => entry.id === itemId)
      const point = groundPoint()
      if (!item || !point) return
      state.selectItem(itemId)
      if (item.typeId === 'bunsen-burner' && (event as MouseEvent).detail >= 2) state.toggleBurner(item.id)
      if (item.typeId === 'switch' && (event as MouseEvent).detail >= 2) {
        state.updateItemProp(item.id, 'closed', item.props.closed !== true)
      }
      dragRef.current = { id: itemId, startX: point.x, startZ: point.z, itemX: item.position.x, itemY: item.position.y }
      camera.detachControl()
      canvas.setPointerCapture?.(event.pointerId)
    }

    const onPointerUp = () => {
      handsTargetX = 0
      handsTargetY = 0
      handPoseTarget = 0
      if (!emptyClick) return
      const moved = Math.hypot(scene.pointerX - emptyClick.x, scene.pointerY - emptyClick.y)
      emptyClick = null
      if (moved >= 6) return
      clearPendingTerminal()
      useExperiment.getState().selectItem(null)
    }

    const onPointerMove = () => {
      const drag = dragRef.current
      if (!drag) return
      const pointerX = scene.pointerX / Math.max(1, engine.getRenderWidth())
      const pointerY = scene.pointerY / Math.max(1, engine.getRenderHeight())
      handsTargetX = clamp((pointerX - 0.5) * 0.9, -0.38, 0.38)
      handsTargetY = clamp((0.62 - pointerY) * 0.48, -0.18, 0.28)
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
      renderDirtyRef.current = true
      if (info.type === PointerEventTypes.POINTERDOWN) onPointerDown(info.event as PointerEvent)
      if (info.type === PointerEventTypes.POINTERMOVE) onPointerMove()
      if (info.type === PointerEventTypes.POINTERUP) {
        onPointerUp()
        releasePointer()
      }
    })
    window.addEventListener('pointerup', releasePointer)
    const cameraDirtyObserver = camera.onViewMatrixChangedObservable.add(() => {
      renderDirtyRef.current = true
    })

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
    let lastTick = performance.now()
    let lastRenderedAt = 0
    let physicsEnergized = false
    engine.runRenderLoop(() => {
      const now = performance.now()
      // Wall-clock driven so throttled frames never stall the animation
      // timeline; clamped so a backgrounded tab cannot jump it forward.
      elapsed += Math.min((now - lastTick) / 1000, 0.25)
      lastTick = now
      const running = runStateRef.current === 'running'
      // Set while convergence lerps (meter needle, pendulum, spring, ball)
      // are still moving after a run stops, so the scene fully settles
      // before the idle throttle starts skipping frames.
      let settling = false
      const speed = simulationSpeedRef.current
      const visual = pourRef.current
      const effervescentIds = new Set(
        itemsRef.current.filter((item) => isEffervescent(item)).map((item) => item.id),
      )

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
          const fizzing = effervescentIds.has(String((metadata as { itemId?: string }).itemId ?? ''))
          mesh.isVisible = fizzing
          if (fizzing) {
            const cycle = (elapsed * (0.35 + speed * 0.12) + metadata.phase) % 1
            mesh.position.y = metadata.baseY + cycle * (metadata.topY - metadata.baseY)
            mesh.scaling.setAll(0.7 + 0.4 * Math.sin(cycle * Math.PI))
          }
        }
      })

      if (isPhysics) {
        const stateItems = itemsRef.current
        const activeConnections = connectionsRef.current
        const lastResults = resultsRef.current
        const source = stateItems.find(
          (entry) =>
            (entry.typeId === 'battery' || entry.typeId === 'dc-supply') && entry.props.enabled !== false,
        )
        const currentMa = readingNumber(lastResults, 'Current')
        const energized = Boolean(source) && (running || (lastResults !== null && (currentMa === null || currentMa > 0)))
        physicsEnergized = energized
        const linked = new Set<string>()
        activeConnections.forEach((connection) => {
          linked.add(connection.from.itemId)
          linked.add(connection.to.itemId)
        })
        const sourceVoltage = source ? numberProp(source.props, 'voltage', 9) : 0
        const sweep = 0.34 + 0.18 * Math.sin(elapsed * 2.1)

        wiresRef.current.forEach((wire) => {
          wire.electrons.forEach((electron, index) => {
            electron.isVisible = energized
            if (!energized) return
            const travel = (elapsed * 0.35 * speed + index / wire.electrons.length + wire.phase) % 1
            electron.position.copyFrom(sampleWire(wire.a, wire.b, wire.sag, travel))
          })
          const pulse = energized ? 0.5 + 0.3 * Math.sin(elapsed * 6 + wire.phase * Math.PI * 2) : 0.18
          wire.material.emissiveColor = wire.base.scale(pulse)
        })

        scene.transformNodes.forEach((node) => {
          const metadata = node.metadata as DynamicMeta | null
          if (metadata?.kind === 'pendulum-pivot') {
            const omega = metadata.omega ?? 2
            const amp = metadata.amp ?? 0.5
            const target = running ? amp : 0
            const swing = (metadata.swing ?? 0) + (target - (metadata.swing ?? 0)) * 0.05
            if (Math.abs(target - swing) > 0.002) settling = true
            metadata.swing = swing
            node.rotation.z = swing * Math.cos(omega * elapsed * speed)
          } else if (metadata?.kind === 'meter-needle') {
            const target =
              metadata.mode === 'current'
                ? lastResults !== null
                  ? clamp((currentMa ?? 0) / 500, 0, 1)
                  : running
                    ? sweep
                    : 0
                : lastResults !== null
                  ? clamp(sourceVoltage / 24, 0, 1)
                  : running
                    ? sweep
                    : 0
            const value = (metadata.value ?? 0) + (target - (metadata.value ?? 0)) * 0.08
            if (Math.abs(target - value) > 0.002) settling = true
            metadata.value = value
            node.rotation.y = -((150 - 120 * value) * Math.PI) / 180
          }
        })

        scene.meshes.forEach((mesh) => {
          const metadata = mesh.metadata as DynamicMeta | null
          if (metadata?.kind === 'spring-part') {
            const omega = metadata.omega ?? 4
            const target = running ? 1 + 0.14 * Math.sin(omega * elapsed * speed) : 1
            const stretch = (metadata.stretch ?? 1) + (target - (metadata.stretch ?? 1)) * 0.12
            if (Math.abs(target - stretch) > 0.002) settling = true
            metadata.stretch = stretch
            mesh.position.y = (metadata.baseY ?? 0) * stretch
          } else if (metadata?.kind === 'ball-motion') {
            const omega = metadata.omega ?? 1.5
            const targetX = running ? Math.sin(omega * elapsed * speed) * 0.45 : 0
            const targetY = running ? Math.abs(Math.sin(omega * elapsed * speed)) * 0.3 : 0
            const offX = (metadata.offX ?? 0) + (targetX - (metadata.offX ?? 0)) * 0.12
            const offY = (metadata.offY ?? 0) + (targetY - (metadata.offY ?? 0)) * 0.12
            if (Math.abs(targetX - offX) > 0.002 || Math.abs(targetY - offY) > 0.002) settling = true
            metadata.offX = offX
            metadata.offY = offY
            mesh.position.x = (metadata.baseX ?? 0) + offX
            mesh.position.y = (metadata.baseY ?? 0) + offY
          } else if (metadata?.kind === 'bulb-filament' || metadata?.kind === 'bulb-glow') {
            const lit = energized && Boolean(metadata.itemId && linked.has(metadata.itemId))
            if (metadata.kind === 'bulb-filament' && mesh.material instanceof StandardMaterial) {
              mesh.material.emissiveColor = lit ? FILAMENT_ON.scale(1 + 0.3 * Math.sin(elapsed * 8)) : FILAMENT_OFF
            }
            if (metadata.kind === 'bulb-glow') {
              mesh.visibility = lit ? 0.3 + 0.12 * Math.sin(elapsed * 5) : 0
            }
          }
        })
      }

      // Idle throttle: while nothing on the bench is moving, cap the GPU
      // at ~10fps. Running sims, pours, drags, energised circuits, settling
      // animations and camera inertia keep it at full rate; renderDirtyRef
      // covers one-off changes such as selection, wiring or a resized window.
      const cameraActive =
        Math.abs(camera.inertialAlphaOffset) > 1e-4 ||
        Math.abs(camera.inertialBetaOffset) > 1e-4 ||
        Math.abs(camera.inertialRadiusOffset) > 1e-4 ||
        Math.abs(camera.inertialPanningX) > 1e-4 ||
        Math.abs(camera.inertialPanningY) > 1e-4
      const handsMoving =
        Math.abs(handsTargetX - handsRig.position.x) > 0.01 ||
        Math.abs(handsTargetY - handsRig.position.y) > 0.01 ||
        Math.abs(handPoseTarget - handPose) > 0.01
      const dynamic =
        renderDirtyRef.current ||
        running ||
        settling ||
        effervescentIds.size > 0 ||
        visual !== null ||
        dragRef.current !== null ||
        physicsEnergized ||
        cameraActive ||
        handsMoving
      if (!dynamic && now - lastRenderedAt < 100) return
      lastRenderedAt = now
      renderDirtyRef.current = false
      handsRig.position.x += (handsTargetX - handsRig.position.x) * 0.16
      handsRig.position.y += (handsTargetY - handsRig.position.y) * 0.16
      handPose += (handPoseTarget - handPose) * 0.18
      handAnimations.forEach((animation) => {
        const graspEnd = animation.from + (animation.to - animation.from) * 0.25
        animation.goToFrame(animation.from + (graspEnd - animation.from) * handPose)
      })
      scene.render()
    })
    const resize = () => {
      engine.resize()
      renderDirtyRef.current = true
    }
    window.addEventListener('resize', resize)

    return () => {
      window.removeEventListener('resize', resize)
      window.removeEventListener('pointerup', releasePointer)
      canvas.removeEventListener('dragover', onDragOver)
      canvas.removeEventListener('drop', onDrop)
      scene.onPointerObservable.remove(pointerObserver)
      camera.onViewMatrixChangedObservable.remove(cameraDirtyObserver)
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
    renderDirtyRef.current = true
    const nodes = nodesRef.current
    const pendingTerminal = pendingTerminalRef.current
    if (pendingTerminal && pendingTerminal.mesh.isDisposed()) pendingTerminalRef.current = null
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
      // Mirrored so the model rotates the same way as the 2D bench and the
      // terminal children land exactly on their 2D endpoints.
      node.rotation.y = -(item.rotation * Math.PI) / 180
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
    const disposeWires = (): void => {
      if (scene && !scene.isDisposed) {
        wiresRef.current.forEach((wire) => {
          wire.electrons.forEach((electron) => electron.dispose(false, true))
          wire.electronMaterial.dispose()
          wire.pickTube.dispose(false, true)
          wire.tube.dispose(false, true)
        })
      }
      wiresRef.current.clear()
    }

    disposeWires()
    if (!scene || scene.isDisposed || subject !== 'physics') return
    renderDirtyRef.current = true

    connections.forEach((connection) => {
      const fromItem = items.find((item) => item.id === connection.from.itemId)
      const toItem = items.find((item) => item.id === connection.to.itemId)
      if (!fromItem || !toItem) return
      const fromType = types.find((entry) => entry.id === fromItem.typeId)
      const toType = types.find((entry) => entry.id === toItem.typeId)
      const a = terminalWorld3(fromItem, fromType, connection.from.portId)
      const b = terminalWorld3(toItem, toType, connection.to.portId)
      if (!a || !b) return

      const sag = 0.16
      const path: Vector3[] = []
      for (let index = 0; index <= 14; index += 1) path.push(sampleWire(a, b, sag, index / 14))

      const color = wireColor([connection.from.portId, connection.to.portId])
      const material = new StandardMaterial(`wire-${connection.id}-material`, scene)
      material.diffuseColor = color
      material.emissiveColor = color.scale(0.18)
      material.specularColor = new Color3(0.1, 0.1, 0.1)
      const tube = MeshBuilder.CreateTube(`wire-${connection.id}`, { path, radius: 0.035, tessellation: 6 }, scene)
      tube.material = material
      tube.metadata = { kind: 'wire', connectionId: connection.id }

      // Fatter invisible twin so thin wires are easy to click to remove.
      const pickMaterial = new StandardMaterial(`wire-${connection.id}-pick-material`, scene)
      pickMaterial.alpha = 0
      pickMaterial.disableLighting = true
      pickMaterial.backFaceCulling = false
      const pickTube = MeshBuilder.CreateTube(`wire-${connection.id}-pick`, { path, radius: 0.16, tessellation: 4 }, scene)
      pickTube.material = pickMaterial
      pickTube.metadata = { kind: 'wire', connectionId: connection.id }

      const electronMaterial = new StandardMaterial(`wire-${connection.id}-electron-material`, scene)
      electronMaterial.diffuseColor = new Color3(1, 0.85, 0.35)
      electronMaterial.emissiveColor = new Color3(1, 0.78, 0.25)
      const electrons: Mesh[] = []
      for (let index = 0; index < 3; index += 1) {
        const electron = MeshBuilder.CreateSphere(`wire-${connection.id}-electron-${index}`, { diameter: 0.085, segments: 6 }, scene)
        electron.material = electronMaterial
        electron.isVisible = false
        electrons.push(electron)
      }

      wiresRef.current.set(connection.id, {
        tube,
        pickTube,
        material,
        electronMaterial,
        electrons,
        a,
        b,
        sag,
        base: color,
        phase: Math.random(),
      })
    })

    return disposeWires
  }, [items, connections, subject, types])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    renderDirtyRef.current = true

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
    renderDirtyRef.current = true
  }, [zoom])

  return <canvas ref={canvasRef} className="h-full w-full touch-none outline-none" aria-label="3D experiment bench" />
}
