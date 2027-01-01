import { AnimationGroup } from '@babylonjs/core/Animations/animationGroup'
import { SceneLoader } from '@babylonjs/core/Loading/sceneLoader'
import { Color3 } from '@babylonjs/core/Maths/math.color'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { TransformNode } from '@babylonjs/core/Meshes/transformNode'
import type { Camera } from '@babylonjs/core/Cameras/camera'
import type { Scene } from '@babylonjs/core/scene'
import { clamp, damp, type AnyMat } from './util'

export const HAND_DIST = 3.6
/** Palm centre relative to the hands rig (camera space). */
export const GRIP_Y = -0.96

const HAND_BASE_Y = -1.5
const HAND_SCALE = 4.45
const SKIN_TONE = new Color3(0.32, 0.165, 0.095)
const NAIL_TONE = new Color3(0.56, 0.4, 0.32)

export interface HandsRig {
  rig: TransformNode
  loaded: Promise<void>
  pose: number
  poseTarget: number
  cup: number
  cupTarget: number
  spread: number
  spreadTarget: number
  tick: (dt: number, targetX: number, targetY: number, rate: number) => void
  snap: (x: number, y: number) => void
}

export function createHands(scene: Scene, camera: Camera, liteMode = false): HandsRig {
  const rig = new TransformNode('first-person-hands', scene)
  rig.parent = camera
  rig.position.set(0, 0, HAND_DIST)

  const handNodes: Array<{ node: TransformNode; side: -1 | 1 }> = []
  const animations: AnimationGroup[] = []

  // Lite 3D skips the 8.7 MB rigged hand GLB and uses tiny low-poly grip pointers (0 MB download).
  const loadLiteHand = (side: -1 | 1): void => {
    const hand = new TransformNode(`first-person-hand-${side < 0 ? 'left' : 'right'}`, scene)
    hand.parent = rig
    hand.position.set(side * 0.52, GRIP_Y, 0)
    const pad = MeshBuilder.CreateSphere(
      `lite-grip-${side < 0 ? 'left' : 'right'}`,
      { diameter: 0.24, segments: 8 },
      scene,
    )
    pad.scaling.set(1.0, 0.45, 1.35)
    pad.isPickable = false
    pad.renderingGroupId = 1
    const mat = new StandardMaterial(`lite-grip-mat-${side < 0 ? 'left' : 'right'}`, scene)
    mat.diffuseColor = Color3.FromHexString('#38bdf8')
    mat.emissiveColor = Color3.FromHexString('#0ea5e9')
    mat.alpha = 0.7
    pad.material = mat
    pad.parent = hand
    handNodes.push({ node: hand, side })
  }

  const loadHand = async (side: -1 | 1): Promise<void> => {
    const result = await SceneLoader.ImportMeshAsync('', '/models/', 'rigged-human-hand.glb', scene)
    if (scene.isDisposed) {
      result.meshes.forEach((mesh) => mesh.dispose())
      return
    }
    const hand = new TransformNode(`first-person-hand-${side < 0 ? 'left' : 'right'}`, scene)
    hand.parent = rig
    hand.position.set(side * 0.52, HAND_BASE_Y, 0)
    hand.scaling.set(side < 0 ? -HAND_SCALE : HAND_SCALE, HAND_SCALE, HAND_SCALE)
    result.transformNodes.filter((node) => !node.parent).forEach((node) => { node.parent = hand })
    result.meshes.filter((mesh) => !mesh.parent).forEach((mesh) => { mesh.parent = hand })
    result.meshes.forEach((mesh) => {
      mesh.isPickable = false
      mesh.renderingGroupId = 1
      const material = mesh.material as AnyMat | null
      if (!material) return
      const name = material.name.toLowerCase()
      if (name.includes('skin')) {
        if (material.albedoColor) {
          material.albedoColor = SKIN_TONE
          if (material.metallic !== undefined) material.metallic = 0
          if (material.roughness !== undefined) material.roughness = 0.58
        } else if (material.diffuseColor) {
          material.diffuseColor = SKIN_TONE
          if (material.specularColor) material.specularColor = new Color3(0.16, 0.1, 0.08)
        }
      } else if (name.includes('nail plate')) {
        if (material.albedoColor) material.albedoColor = NAIL_TONE
      }
    })
    const animation = result.animationGroups.find((group) => group.name === 'hand_articulation') ?? result.animationGroups[0]
    if (animation) {
      animation.start(false)
      animation.pause()
      animation.goToFrame(animation.from)
      animations.push(animation)
    }
    handNodes.push({ node: hand, side })
  }

  const loaded = liteMode
    ? (() => {
        loadLiteHand(-1)
        loadLiteHand(1)
        return Promise.resolve()
      })()
    : Promise.all([loadHand(-1), loadHand(1)])
        .then(() => undefined)
        .catch((error: unknown) => {
          console.warn('[lab-game] could not load rigged hands', error)
        })

  const hands: HandsRig = {
    rig,
    loaded,
    pose: 0,
    poseTarget: 0,
    cup: 0,
    cupTarget: 0,
    spread: 0.52,
    spreadTarget: 0.52,
    tick(dt, targetX, targetY, rate) {
      rig.position.x = damp(rig.position.x, targetX, rate, dt)
      rig.position.y = damp(rig.position.y, targetY, rate, dt)
      hands.pose = damp(hands.pose, hands.poseTarget, 11, dt)
      hands.cup = damp(hands.cup, hands.cupTarget, 9, dt)
      hands.spread = damp(hands.spread, hands.spreadTarget, 9, dt)
      for (const { node, side } of handNodes) {
        node.position.x = side * hands.spread
        node.position.y = (liteMode ? GRIP_Y : HAND_BASE_Y) + hands.cup * 0.04
        node.rotation.z = side * hands.cup * 0.46
        node.rotation.x = -hands.cup * 0.1
      }
      const pose = clamp(hands.pose, 0, 1)
      for (const animation of animations) {
        const graspEnd = animation.from + (animation.to - animation.from) * 0.25
        animation.goToFrame(animation.from + (graspEnd - animation.from) * pose)
      }
    },
    snap(x, y) {
      rig.position.x = x
      rig.position.y = y
    },
  }
  return hands
}
