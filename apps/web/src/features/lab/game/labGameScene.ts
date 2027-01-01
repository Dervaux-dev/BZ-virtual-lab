import '@babylonjs/core/Culling/ray'
import '@babylonjs/loaders/glTF'
import { ArcRotateCamera } from '@babylonjs/core/Cameras/arcRotateCamera'
import { Engine } from '@babylonjs/core/Engines/engine'
import { PointerEventTypes } from '@babylonjs/core/Events/pointerEvents'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { Matrix, Vector3 } from '@babylonjs/core/Maths/math.vector'
import type { Mesh } from '@babylonjs/core/Meshes/mesh'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import { Scene } from '@babylonjs/core/scene'
import type { Subject } from '../../../lib/types'
import {
  COURSE_META,
  type LabSceneApi,
  type ReleaseResult,
  type ScenePoint,
  type UseContext,
  type UseResult,
} from './courseData'
import { configureBabylonDecoders } from '../../rendering-modes/configureDecoders'
import { QUALITY_PROFILES } from '../../rendering-modes/types'
import type { QualityMode } from '../../device-detection/detectDevice'
import { buildEnvironment } from './scene/environment'
import { createHands, GRIP_Y, HAND_DIST } from './scene/hands'
import { buildChemistry } from './scene/chemistry'
import { buildBiology } from './scene/biology'
import { buildPhysics } from './scene/physics'
import {
  clamp,
  damp,
  easeInOutCubic,
  easeOutCubic,
  easeOutQuad,
  type BuildCtx,
  type GameObject,
  type GameObjectInit,
  type SubjectRuntime,
} from './scene/util'

export interface LabGameSceneCallbacks {
  onSelect: (id: string | null) => void
  onOverTarget: (over: boolean) => void
  onReady: () => void
  onError: (message: string) => void
}

export interface LabSceneHandle {
  api: LabSceneApi
  /** Internal handles exposed for automated checks (scene, camera, object registry, runtime). */
  __debug?: {
    scene: Scene
    camera: ArcRotateCamera
    objects: Record<string, GameObject>
    runtime: SubjectRuntime
    timeScale: number
  }
  dispose: () => void
}

interface Tween {
  elapsed: number
  duration: number
  update: (t: number) => void
  ease: (t: number) => number
  resolve: () => void
  done: boolean
  cancelled: boolean
}

const REST_X = 0
const REST_Y = 0.05
const CARRY_X_MIN = -4.9
const CARRY_X_MAX = 4.9
const CARRY_Z_MIN = -1.7
const CARRY_Z_MAX = 2.2
const NEUTRAL_HOLD = new Vector3(0, 0, -0.15)

export function createLabGameScene(
  canvas: HTMLCanvasElement,
  subject: Subject,
  callbacks: LabGameSceneCallbacks,
  qualityMode: QualityMode = 'full3d',
): LabSceneHandle {
  configureBabylonDecoders()
  const profile = QUALITY_PROFILES[qualityMode]
  const liteMode = qualityMode === 'lite3d'
  const meta = COURSE_META[subject]
  const engine = new Engine(canvas, profile.antialias, {
    preserveDrawingBuffer: liteMode ? false : true,
    stencil: !liteMode,
    antialias: profile.antialias,
  })
  engine.setHardwareScalingLevel(1 / Math.min(window.devicePixelRatio || 1, profile.maxDpr))
  const scene = new Scene(engine)
  scene.skipPointerMovePicking = true

  let disposed = false
  const accent = Color3.FromHexString(meta.accent)
  const gold = Color3.FromHexString('#fbbf24')
  const okGreen = Color3.FromHexString('#4ade80')

  /* ------------------------------------------------------------------ */
  /* camera                                                              */
  /* ------------------------------------------------------------------ */
  const camera = new ArcRotateCamera('lab-camera', -Math.PI / 2, 1.16, 11.4, new Vector3(0, 1.05, 0.35), scene)
  camera.fov = 0.78
  camera.minZ = 0.1
  camera.maxZ = 80
  camera.lowerRadiusLimit = 8.6
  camera.upperRadiusLimit = 14.5
  camera.lowerBetaLimit = 0.6
  camera.upperBetaLimit = 1.42
  if (subject === 'physics') {
    camera.radius = 12.25
    camera.beta = 1.1
    camera.target.y = 0.92
  } else if (subject === 'biology') {
    camera.radius = 11.1
  }
  camera.angularSensibilityX = 1600
  camera.angularSensibilityY = 1600
  camera.wheelDeltaPercentage = 0.012
  camera.panningSensibility = 0
  camera.inertia = 0.82
  camera.attachControl(canvas, true)
  // keep the horizon roughly level: no roll, gentle vertical orbit only
  camera.inputs.removeByType('ArcRotateCameraKeyboardMoveInput')
  camera.useAutoRotationBehavior = false

  /* ------------------------------------------------------------------ */
  /* world + subject                                                     */
  /* ------------------------------------------------------------------ */
  buildEnvironment(scene, subject === 'physics')

  const objects: Record<string, GameObject> = {}
  const startPose: Record<string, { pos: Vector3; rotY: number }> = {}
  const ctx: BuildCtx = {
    scene,
    subject,
    accent,
    objects,
    pendingAssets: [],
    register(init: GameObjectInit) {
      const obj: GameObject = { ...init, held: false }
      objects[init.id] = obj
      startPose[init.id] = { pos: init.restPos.clone(), rotY: init.restRotY }
      return obj
    },
  }
  let runtime: SubjectRuntime
  if (subject === 'chemistry') runtime = buildChemistry(ctx)
  else if (subject === 'biology') runtime = buildBiology(ctx)
  else runtime = buildPhysics(ctx)

  const hands = createHands(scene, camera, liteMode)

  /* ------------------------------------------------------------------ */
  /* selection ring + target ring                                        */
  /* ------------------------------------------------------------------ */
  const ringMat = new StandardMaterial('select-ring-mat', scene)
  ringMat.disableLighting = true
  ringMat.emissiveColor = accent.clone()
  ringMat.diffuseColor = Color3.Black()
  ringMat.alpha = 0.9
  const selectRing = MeshBuilder.CreateTorus('select-ring', { diameter: 2, thickness: 0.042, tessellation: 56 }, scene)
  selectRing.material = ringMat
  selectRing.isPickable = false
  selectRing.setEnabled(false)

  const targetMat = new StandardMaterial('target-ring-mat', scene)
  targetMat.disableLighting = true
  targetMat.emissiveColor = gold.clone()
  targetMat.diffuseColor = Color3.Black()
  targetMat.alpha = 0.95
  const targetGroup = new TransformNode('target-group', scene)
  const targetRing = MeshBuilder.CreateTorus('target-ring', { diameter: 2, thickness: 0.05, tessellation: 56 }, scene)
  targetRing.parent = targetGroup
  targetRing.material = targetMat
  targetRing.isPickable = false
  const targetInner = MeshBuilder.CreateTorus('target-ring-inner', { diameter: 1.62, thickness: 0.02, tessellation: 48 }, scene)
  targetInner.parent = targetGroup
  targetInner.material = targetMat
  targetInner.isPickable = false
  const pips: Mesh[] = []
  for (let i = 0; i < 3; i += 1) {
    const pip = MeshBuilder.CreateSphere(`target-pip-${i}`, { diameter: 0.14, segments: 10 }, scene)
    pip.parent = targetGroup
    pip.material = targetMat
    pip.isPickable = false
    pips.push(pip)
  }
  const targetPoint0 = runtime.targetPoint()
  targetGroup.position.set(targetPoint0.x, 0.05, targetPoint0.z)
  const targetRingRadius = Math.min(0.92, runtime.targetRadius * 0.58)
  targetGroup.scaling.set(targetRingRadius, 1, targetRingRadius)

  /* ------------------------------------------------------------------ */
  /* state                                                               */
  /* ------------------------------------------------------------------ */
  let selectedId: string | null = runtime.targetId
  let heldId: string | null = null
  let followMode: 'rest' | 'follow' = 'rest'
  let carryMode = false
  let targetVisible = true
  let overTarget = false
  let lastOverNotified = false
  const carryTarget = new Vector3()
  const tweens: Tween[] = []
  let handExtraSpread = 0.5
  let pointerDownX = 0
  let pointerDownY = 0
  let pointerDownTime = 0
  let hoverDirty = false
  let moveCounter = 0

  const anchorWorld = (obj: GameObject, out: Vector3): Vector3 => {
    obj.root.computeWorldMatrix(true)
    out.copyFrom(obj.root.getAbsolutePosition())
    out.y += obj.anchorHeight * 0.62
    return out
  }

  const overNow = (): boolean => {
    if (!heldId || heldId !== runtime.targetId) return false
    const obj = objects[heldId]
    if (!obj) return false
    obj.root.computeWorldMatrix(true)
    const p = obj.root.getAbsolutePosition()
    const t = runtime.targetPoint()
    return Math.hypot(p.x - t.x, p.z - t.z) <= runtime.targetRadius
  }

  const setHandPose = (pose: number, cup: number, spread: number): void => {
    handExtraSpread = spread
    hands.poseTarget = pose
    hands.cupTarget = cup
    hands.spreadTarget = spread
  }

  const hoverPredicate = (mesh: { isPickable?: boolean; metadata?: unknown }): boolean => {
    if (mesh.isPickable === false) return false
    const meta2 = mesh.metadata as { objectId?: string } | null
    return Boolean(meta2 && meta2.objectId)
  }

  /* ------------------------------------------------------------------ */
  /* pointer interaction                                                 */
  /* ------------------------------------------------------------------ */
  const pointerPlanePoint = (x: number, y: number, planeY: number): Vector3 | null => {
    const ray = scene.createPickingRay(x, y, Matrix.Identity(), camera)
    if (Math.abs(ray.direction.y) < 0.0001) return null
    const t = (planeY - ray.origin.y) / ray.direction.y
    if (t <= 0) return null
    return ray.origin.add(ray.direction.scale(t))
  }

  const applyCarryFromPointer = (): void => {
    if (!heldId || !carryMode) return
    const obj = objects[heldId]
    if (!obj) return
    const point = pointerPlanePoint(scene.pointerX, scene.pointerY, obj.carryY)
    if (!point) return
    carryTarget.x = clamp(point.x, CARRY_X_MIN, CARRY_X_MAX)
    carryTarget.z = clamp(point.z, CARRY_Z_MIN, CARRY_Z_MAX)
  }

  const selectInternal = (id: string | null, notify: boolean): void => {
    if (selectedId === id) return
    selectedId = id
    if (notify) callbacks.onSelect(id)
  }

  /* ------------------------------------------------------------------ */
  /* tween helpers                                                       */
  /* ------------------------------------------------------------------ */
  const addTween = (duration: number, ease: (t: number) => number, update: (t: number) => void): { promise: Promise<void>; cancel: () => void } => {
    let resolveFn: () => void = () => undefined
    const promise = new Promise<void>((resolve) => { resolveFn = resolve })
    const tween: Tween = {
      elapsed: 0,
      duration: Math.max(0.001, duration),
      update: (t) => { void update(t) },
      ease,
      resolve: resolveFn,
      done: false,
      cancelled: false,
    }
    tweens.push(tween)
    return {
      promise,
      cancel: () => {
        if (!tween.done) {
          tween.cancelled = true
          tween.done = true
          resolveFn()
        }
      },
    }
  }

  const wait = (seconds: number): Promise<void> => addTween(seconds, (t) => t, () => undefined).promise

  const cancelAllTweens = (): void => {
    for (const tween of tweens) {
      if (!tween.done) {
        tween.done = true
        tween.resolve()
      }
    }
    tweens.length = 0
  }

  /* ------------------------------------------------------------------ */
  /* grab / release internals                                            */
  /* ------------------------------------------------------------------ */
  const liftForSnap = (obj: GameObject, position: Vector3, rotY: number, duration = 0.46): Promise<void> => {
    const startPos = obj.root.position.clone()
    let startRot = obj.root.rotation.y
    const delta = Math.atan2(Math.sin(rotY - startRot), Math.cos(rotY - startRot))
    if (obj.root.rotationQuaternion) {
      obj.root.rotationQuaternion = null
      startRot = obj.root.rotation.y
    }
    return addTween(duration, easeInOutCubic, (t) => {
      obj.root.position.set(
        startPos.x + (position.x - startPos.x) * t,
        startPos.y + (position.y - startPos.y) * t + Math.sin(t * Math.PI) * 0.22,
        startPos.z + (position.z - startPos.z) * t,
      )
      obj.root.rotation.y = startRot + delta * t
    }).promise
  }

  const settlePositionFor = (obj: GameObject): Vector3 => {
    const target = new Vector3(clamp(obj.root.position.x, -5.15, 5.15), obj.restPos.y, clamp(obj.root.position.z, -1.95, 2.55))
    for (const otherId of Object.keys(objects)) {
      if (otherId === obj.id) continue
      const other = objects[otherId]
      if (otherId === 'switch' && other.held) continue
      other.root.computeWorldMatrix(true)
      const op = other.root.getAbsolutePosition()
      const opY = other.restPos.y
      // don't collide with objects physically stacked far above/below
      if (Math.abs(opY - target.y) > 0.4) continue
      const minDist = (obj.placeRadius + other.placeRadius) * 0.82
      let dx = target.x - op.x
      let dz = target.z - op.z
      let dist = Math.hypot(dx, dz)
      let ux: number
      let uz: number
      if (dist < 0.0001) {
        // Centres coincide (e.g. released on top of another item): nudge toward the front-right.
        ux = 0.48
        uz = 0.88
        dist = 0
      } else {
        ux = dx / dist
        uz = dz / dist
      }
      if (dist < minDist) {
        const push = minDist - dist + 0.02
        target.x = clamp(target.x + ux * push, -5.15, 5.15)
        target.z = clamp(target.z + uz * push, -1.95, 2.55)
      }
    }
    return target
  }

  const settleRelease = (obj: GameObject): Promise<void> => {
    const startPos = obj.root.position.clone()
    const goal = settlePositionFor(obj)
    const dropDistance = Math.max(0, startPos.y - goal.y)
    const duration = 0.32 + Math.min(0.3, dropDistance * 0.09)
    const startRotX = obj.root.rotation.x
    const startRotZ = obj.root.rotation.z
    return addTween(duration, easeOutQuad, (t) => {
      if (t < 0.72) {
        const k = t / 0.72
        obj.root.position.set(
          startPos.x + (goal.x - startPos.x) * easeOutCubic(k),
          startPos.y + (goal.y - startPos.y) * easeOutQuad(k),
          startPos.z + (goal.z - startPos.z) * easeOutCubic(k),
        )
      } else {
        const k = (t - 0.72) / 0.28
        obj.root.position.set(goal.x, goal.y + Math.sin(k * Math.PI) * 0.07 * Math.min(1, dropDistance / 0.5 + 0.25), goal.z)
      }
      obj.root.rotation.x = startRotX * (1 - t)
      obj.root.rotation.z = startRotZ * (1 - t)
    }).promise
  }

  const finishRelease = (): void => {
    heldId = null
    carryMode = false
    if (targetVisible) camera.attachControl(canvas, true)
  }

  /* ------------------------------------------------------------------ */
  /* public API                                                          */
  /* ------------------------------------------------------------------ */
  const api: LabSceneApi = {
    async reach(id) {
      const obj = objects[id]
      if (!obj) return
      selectInternal(id, true)
      carryMode = false
      followMode = 'follow'
      const holding = Boolean(heldId && heldId === id)
      if (holding) setHandPose(0.55, 1, 0.4)
      else setHandPose(0.04, 0.32, 0.5)
      await wait(0.62)
    },

    async grab(id) {
      const obj = objects[id]
      if (!obj || heldId) return
      selectInternal(id, true)
      followMode = 'follow'
      runtime.onGrab(id)
      obj.held = true
      heldId = id
      setHandPose(1, 1, 0.4)
      carryMode = false
      carryTarget.set(obj.root.position.x, obj.carryY, obj.root.position.z)
      const startY = obj.root.position.y
      await addTween(0.42, easeOutCubic, (t) => {
        obj.root.position.y = startY + (obj.carryY - startY) * t
      }).promise
      await wait(0.14)
    },

    async moveHeldTo(point: ScenePoint) {
      if (!heldId) return
      const obj = objects[heldId]
      if (!obj) return
      carryTarget.set(clamp(point.x, CARRY_X_MIN, CARRY_X_MAX), obj.carryY, clamp(point.z, CARRY_Z_MIN, CARRY_Z_MAX))
      await wait(0.08)
    },

    setCarryMode(active) {
      if (active && (!heldId || carryMode)) return
      if (!active && !carryMode) return
      carryMode = active && Boolean(heldId)
      if (carryMode) {
        camera.detachControl()
        // keep the object where it is until the pointer actually moves over the bench
        const obj = heldId ? objects[heldId] : null
        if (obj) carryTarget.set(obj.root.position.x, obj.carryY, obj.root.position.z)
        canvas.style.cursor = 'grabbing'
      } else {
        camera.attachControl(canvas, true)
        canvas.style.cursor = 'grab'
        // park the held object where it currently is
        const obj = heldId ? objects[heldId] : null
        if (obj) carryTarget.set(obj.root.position.x, obj.carryY, obj.root.position.z)
      }
    },

    async rotate(id) {
      const obj = objects[id]
      if (!obj) return
      selectInternal(id, true)
      followMode = 'follow'
      obj.root.computeWorldMatrix(true)
      let startRot = obj.root.rotation.y
      if (obj.root.rotationQuaternion) {
        obj.root.rotationQuaternion = null
        startRot = obj.root.rotation.y
      }
      const targetRot = startRot + Math.PI / 4
      await addTween(0.42, easeInOutCubic, (t) => {
        obj.root.rotation.y = startRot + (targetRot - startRot) * t
      }).promise
    },

    async use(id, held, context: UseContext): Promise<UseResult> {
      return runtime.use(id, held, context)
    },

    async release(id, snapPoint: ScenePoint | null): Promise<ReleaseResult> {
      const obj = objects[id]
      if (!obj || heldId !== id) return { onTarget: false }
      obj.root.computeWorldMatrix(true)
      const over = id === runtime.targetId && (() => {
        const p = obj.root.getAbsolutePosition()
        const t = runtime.targetPoint()
        return Math.hypot(p.x - t.x, p.z - t.z) <= runtime.targetRadius
      })()
      const snap = runtime.snapTarget(id, over)
      carryMode = false
      if (snap) {
        const destination = new Vector3(snap.position.x, snap.position.y, snap.position.z)
        void snapPoint
        await liftForSnap(obj, destination, snap.rotY, 0.46)
        obj.root.position.copyFrom(destination)
        obj.root.rotation.set(0, snap.rotY, 0)
        snap.onSnapped?.()
        obj.held = false
        finishRelease()
        setHandPose(0.04, 0.25, 0.5)
        camera.attachControl(canvas, true)
        return { onTarget: true, effect: snap.effect ? { ...snap.effect } : undefined }
      }
      followMode = 'follow'
      setHandPose(0.04, 0.22, 0.5)
      obj.held = false
      finishRelease()
      camera.attachControl(canvas, true)
      await settleRelease(obj)
      await wait(0.1)
      return { onTarget: false }
    },

    resetHands() {
      carryMode = false
      camera.attachControl(canvas, true)
      if (heldId) {
        const obj = objects[heldId]
        if (obj) {
          const start = obj.root.position.clone()
          carryTarget.copyFrom(NEUTRAL_HOLD)
          void addTween(0.4, easeInOutCubic, (t) => {
            obj.root.position.set(
              start.x + (NEUTRAL_HOLD.x - start.x) * t,
              start.y + (obj.carryY - start.y) * t,
              start.z + (NEUTRAL_HOLD.z - start.z) * t,
            )
          })
          followMode = 'follow'
          setHandPose(0.55, 1, 0.4)
        }
        return
      }
      followMode = 'rest'
      setHandPose(0, 0, 0.52)
    },

    resetBench() {
      cancelAllTweens()
      carryMode = false
      camera.attachControl(canvas, true)
      runtime.reset()
      for (const id of Object.keys(objects)) {
        const obj = objects[id]
        obj.held = false
        const start = startPose[id]
        obj.root.parent = null
        obj.root.rotationQuaternion = null
        obj.root.position.copyFrom(start.pos)
        obj.root.rotation.set(0, start.rotY, 0)
      }
      heldId = null
      followMode = 'rest'
      setHandPose(0, 0, 0.52)
      hands.pose = 0
      hands.cup = 0
      hands.spread = 0.52
      hands.snap(REST_X, REST_Y)
      overTarget = false
      lastOverNotified = false
      callbacks.onOverTarget(false)
      selectedId = null
      selectInternal(runtime.targetId, true)
      callbacks.onSelect(runtime.targetId)
    },

    select(id) {
      if (id !== null && !objects[id]) return
      if (heldId) return
      selectInternal(id, true)
    },

    isOverTarget(id) {
      if (!heldId || heldId !== id) return false
      return overNow()
    },

    setTargetVisible(visible) {
      targetVisible = visible
    },

    setIndicator(indicator) {
      runtime.setIndicator?.(indicator)
    },

    setBurner(on) {
      runtime.setBurner?.(on)
    },

    setPhysics(opts) {
      runtime.setPhysics?.(opts)
    },

    setMicroscope(opts) {
      runtime.setMicroscope?.({
        lamp: opts.lamp,
        objective: opts.objective,
        focus: opts.focus,
        slidePlaced: opts.slidePlaced,
      })
    },
  }

  /* ------------------------------------------------------------------ */
  /* per-frame update                                                    */
  /* ------------------------------------------------------------------ */
  const tmpAnchor = new Vector3()
  let timeScale = 1

  const updateHands = (dt: number, now: number): void => {
    let tx = REST_X
    let ty = REST_Y + Math.sin(now * 1.5) * 0.012
    let rate = 5.2
    const focusId = heldId ?? selectedId
    const focusObj = followMode === 'follow' && focusId ? objects[focusId] : null
    if (focusObj) {
      anchorWorld(focusObj, tmpAnchor)
      const w = engine.getRenderWidth()
      const h = engine.getRenderHeight()
      if (w > 0 && h > 0) {
        const halfH = Math.tan(camera.fov / 2) * HAND_DIST
        const halfW = halfH * (w / h)
        const projected = Vector3.Project(tmpAnchor, Matrix.Identity(), scene.getTransformMatrix(), camera.viewport.toGlobal(w, h))
        const ndcX = (projected.x / w) * 2 - 1
        const ndcY = 1 - (projected.y / h) * 2
        tx = clamp(ndcX * halfW, -0.66 * halfW, 0.66 * halfW)
        ty = clamp(ndcY * halfH - GRIP_Y, -0.22, 1.32)
        rate = 7.5
      }
    }
    hands.tick(dt, tx, ty, rate)
    // when resting keep both hands centred; when gripping bring them inward
    if (!focusObj) {
      hands.spread = damp(hands.spread, handExtraSpread, 9, dt)
    }
  }

  const updateRings = (now: number): void => {
    // selection ring
    const sel = selectedId ? objects[selectedId] : null
    if (sel) {
      sel.root.computeWorldMatrix(true)
      const p = sel.root.getAbsolutePosition()
      const radius = Math.max(0.42, sel.placeRadius * 1.06)
      selectRing.setEnabled(!sel.held || sel.id === 'beaker' ? true : true)
      selectRing.position.set(p.x, 0.035, p.z)
      selectRing.scaling.set(radius, 1, radius + 0.0)
      selectRing.rotation.y = now * 0.35
      const pulse = 0.72 + 0.24 * Math.sin(now * 3.4)
      ringMat.alpha = pulse
      ringMat.emissiveColor.copyFrom(accent.scale(0.9 + 0.25 * Math.sin(now * 3.4 + 0.6)))
    } else {
      selectRing.setEnabled(false)
    }

    // target ring
    const active = targetVisible
    targetGroup.setEnabled(active)
    if (active) {
      const target = runtime.targetPoint()
      targetGroup.position.set(target.x, 0.055, target.z)
      const pulse = 1 + 0.045 * Math.sin(now * 3.1)
      targetGroup.scaling.set(targetRingRadius * pulse, 1, targetRingRadius * pulse)
      targetGroup.rotation.y = now * 0.6
      for (let i = 0; i < pips.length; i += 1) {
        const angle = now * 1.1 + (i / pips.length) * Math.PI * 2
        const r = 1.2
        pips[i].position.set(Math.cos(angle) * r, 0.06, Math.sin(angle) * r)
        const s = 1 + 0.25 * Math.sin(now * 4 + i * 2)
        pips[i].scaling.setAll(s)
      }
      const hot = overTarget
      const col = hot ? okGreen : gold
      targetMat.emissiveColor.set(
        col.r * (0.85 + 0.25 * Math.sin(now * 4.2)),
        col.g * (0.85 + 0.25 * Math.sin(now * 4.2)),
        col.b * (0.85 + 0.25 * Math.sin(now * 4.2)),
      )
      targetMat.alpha = hot ? 1 : 0.78 + 0.2 * Math.sin(now * 3.1)
    }
  }

  const updateHeld = (dt: number): void => {
    if (!heldId) return
    const obj = objects[heldId]
    if (!obj) return
    if (carryMode) {
      obj.root.position.x = damp(obj.root.position.x, carryTarget.x, 11, dt)
      obj.root.position.z = damp(obj.root.position.z, carryTarget.z, 11, dt)
      obj.root.position.y = damp(obj.root.position.y, obj.carryY, 9, dt)
    } else {
      obj.root.position.y = damp(obj.root.position.y, obj.carryY, 7, dt)
    }
    obj.root.rotation.x = damp(obj.root.rotation.x, 0, 6, dt)
    obj.root.rotation.z = damp(obj.root.rotation.z, 0, 6, dt)
  }

  const updateTweens = (dt: number): void => {
    for (let i = tweens.length - 1; i >= 0; i -= 1) {
      const tween = tweens[i]
      if (tween.done) {
        tweens.splice(i, 1)
        continue
      }
      tween.elapsed += dt
      const raw = clamp(tween.elapsed / tween.duration, 0, 1)
      tween.update(tween.ease(raw))
      if (raw >= 1) {
        tween.done = true
        tweens.splice(i, 1)
        tween.resolve()
      }
    }
  }

  const updateOverTarget = (): void => {
    const over = overNow()
    if (over !== overTarget) {
      overTarget = over
    }
    if (overTarget !== lastOverNotified) {
      lastOverNotified = overTarget
      callbacks.onOverTarget(overTarget)
    }
  }

  /* ------------------------------------------------------------------ */
  /* pointer events                                                      */
  /* ------------------------------------------------------------------ */
  const pointerObserver = scene.onPointerObservable.add((info) => {
    const event = info.event as PointerEvent
    if (info.type === PointerEventTypes.POINTERDOWN) {
      pointerDownX = event.clientX
      pointerDownY = event.clientY
      pointerDownTime = performance.now()
      if (carryMode && heldId) {
        applyCarryFromPointer()
      }
    } else if (info.type === PointerEventTypes.POINTERMOVE) {
      if (carryMode && heldId) {
        applyCarryFromPointer()
        return
      }
      if (event.buttons === 0) {
        moveCounter += 1
        if (moveCounter % 3 === 0) hoverDirty = true
      }
    } else if (info.type === PointerEventTypes.POINTERUP) {
      const moved = Math.hypot(event.clientX - pointerDownX, event.clientY - pointerDownY)
      if (moved < 8 && performance.now() - pointerDownTime < 600 && !carryMode) {
        const pick = scene.pick(scene.pointerX, scene.pointerY, hoverPredicate)
        const meta2 = pick?.hit ? (pick.pickedMesh?.metadata as { objectId?: string } | null) : null
        if (meta2?.objectId && !heldId) {
          selectInternal(meta2.objectId, true)
        }
      }
    }
  })

  const pointerLeave = (): void => {
    if (!carryMode) canvas.style.cursor = 'default'
  }
  canvas.addEventListener('pointerleave', pointerLeave)

  scene.onBeforeRenderObservable.add(() => {
    if (disposed) return
    const dt = Math.min(0.1, engine.getDeltaTime() / 1000) * timeScale
    const now = performance.now() / 1000

    // hover cursor
    if (hoverDirty && !carryMode && !heldId) {
      hoverDirty = false
      const pick = scene.pick(scene.pointerX, scene.pointerY, hoverPredicate)
      canvas.style.cursor = pick?.hit ? 'pointer' : 'grab'
    } else if (!carryMode && !heldId) {
      canvas.style.cursor = 'grab'
    }

    updateTweens(dt)
    updateHeld(dt)
    runtime.update(dt, now)
    updateOverTarget()

    // keep the held object's carry plane height in sync
    if (heldId) {
      const obj = objects[heldId]
      if (obj) carryTarget.y = obj.carryY
    }

    updateHands(dt, now)
    updateRings(now)
  })

  /* ------------------------------------------------------------------ */
  /* render loop, resize, lifecycle                                      */
  /* ------------------------------------------------------------------ */
  const resize = (): void => {
    if (!disposed) engine.resize()
  }
  window.addEventListener('resize', resize)
  let resizeObserver: ResizeObserver | null = null
  if (typeof ResizeObserver !== 'undefined') {
    resizeObserver = new ResizeObserver(resize)
    resizeObserver.observe(canvas)
  }

  engine.runRenderLoop(() => {
    if (disposed) return
    scene.render()
  })

  // Expose a small debug hook (used by automated checks; harmless in production).
  const handle: LabSceneHandle = {
    api,
    __debug: { scene, camera, objects, runtime, timeScale },
    dispose() {
      if (disposed) return
      disposed = true
      window.clearTimeout(readyDelay)
      cancelAllTweens()
      window.removeEventListener('resize', resize)
      resizeObserver?.disconnect()
      canvas.removeEventListener('pointerleave', pointerLeave)
      scene.onPointerObservable.remove(pointerObserver)
      engine.stopRenderLoop()
      try {
        camera.detachControl()
      } catch {
        /* noop */
      }
      scene.dispose()
      engine.dispose()
    },
  }

  // Signal ready once glassware resolved and hands are either loaded or taking too long
  // (on slow devices the hands pop in when their rig finishes loading instead of blocking the bench).
  hands.snap(REST_X, REST_Y)
  let readySent = false
  let readyDelay = 0
  const signalReady = (): void => {
    if (disposed || readySent) return
    readySent = true
    setHandPose(0, 0, 0.52)
    // wait two frames so the first rendered frame is stable before hiding the loader
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (!disposed) callbacks.onReady()
    }))
  }
  void Promise.allSettled([...ctx.pendingAssets, hands.loaded]).then(() => signalReady())
  void Promise.allSettled([...ctx.pendingAssets]).then(() => {
    if (disposed || readySent) return
    readyDelay = window.setTimeout(signalReady, 3200)
  })

  return handle
}
