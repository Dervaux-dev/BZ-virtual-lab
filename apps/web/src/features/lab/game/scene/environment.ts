import { DynamicTexture } from '@babylonjs/core/Materials/Textures/dynamicTexture'
import { Texture } from '@babylonjs/core/Materials/Textures/texture'
import { StandardMaterial } from '@babylonjs/core/Materials/standardMaterial'
import { DirectionalLight } from '@babylonjs/core/Lights/directionalLight'
import { HemisphericLight } from '@babylonjs/core/Lights/hemisphericLight'
import { PointLight } from '@babylonjs/core/Lights/pointLight'
import { Color3, Color4 } from '@babylonjs/core/Maths/math.color'
import { Vector3 } from '@babylonjs/core/Maths/math.vector'
import { MeshBuilder } from '@babylonjs/core/Meshes/meshBuilder'
import { Scene } from '@babylonjs/core/scene'
import { makeLabel, makeMat, type Ctx2D } from './util'

function drawWindow(ctx: Ctx2D, w: number, h: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, h)
  sky.addColorStop(0, '#bfe0f2')
  sky.addColorStop(0.45, '#7fb2d6')
  sky.addColorStop(1, '#3d6c94')
  ctx.fillStyle = sky
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = 'rgba(255,255,255,0.22)'
  for (const [x, y, rx, ry] of [[0.25, 0.3, 0.16, 0.05], [0.72, 0.42, 0.2, 0.06], [0.5, 0.62, 0.24, 0.05]]) {
    ctx.beginPath()
    ctx.ellipse(w * x, h * y, w * rx, h * ry, 0, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.fillStyle = 'rgba(28,58,86,0.55)'
  ctx.beginPath()
  ctx.moveTo(0, h)
  ctx.lineTo(0, h * 0.82)
  ctx.quadraticCurveTo(w * 0.25, h * 0.7, w * 0.5, h * 0.8)
  ctx.quadraticCurveTo(w * 0.75, h * 0.88, w, h * 0.76)
  ctx.lineTo(w, h)
  ctx.closePath()
  ctx.fill()
}

function drawPoster(ctx: Ctx2D, w: number, h: number, title: string, accent: string, lines: string[]): void {
  ctx.fillStyle = '#eff3f5'
  ctx.fillRect(0, 0, w, h)
  ctx.fillStyle = accent
  ctx.fillRect(0, 0, w, h * 0.2)
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#f8fafc'
  ctx.font = `800 ${Math.round(h * 0.095)}px "Segoe UI", sans-serif`
  ctx.fillText(title, w / 2, h * 0.1)
  ctx.textAlign = 'left'
  lines.forEach((line, index) => {
    const y = h * 0.32 + index * h * 0.14
    ctx.fillStyle = accent
    ctx.beginPath()
    ctx.arc(w * 0.09, y, h * 0.026, 0, Math.PI * 2)
    ctx.fill()
    ctx.fillStyle = '#1f2a3a'
    ctx.font = `600 ${Math.round(h * 0.062)}px "Segoe UI", sans-serif`
    ctx.fillText(line, w * 0.15, y)
  })
  ctx.strokeStyle = 'rgba(15,23,42,0.18)'
  ctx.lineWidth = 6
  ctx.strokeRect(3, 3, w - 6, h - 6)
}

function decorBottle(scene: Scene, name: string, x: number, y: number, z: number, hex: string, height = 0.52, width = 0.26): void {
  const mat = makeMat(scene, `${name}-mat`, hex, { emissiveScale: 0.28, specular: 0.55 })
  const body = MeshBuilder.CreateCylinder(`${name}-body`, { height, diameter: width, tessellation: 16 }, scene)
  body.position.set(x, y + height / 2, z)
  body.material = mat
  body.isPickable = false
  const cap = MeshBuilder.CreateCylinder(`${name}-cap`, { height: 0.1, diameter: width * 0.5, tessellation: 12 }, scene)
  cap.position.set(x, y + height + 0.05, z)
  cap.material = makeMat(scene, `${name}-cap-mat`, '#1a2330', { specular: 0.4 })
  cap.isPickable = false
  const band = MeshBuilder.CreateCylinder(`${name}-band`, { height: height * 0.34, diameter: width * 1.03, tessellation: 16 }, scene)
  band.position.set(x, y + height * 0.45, z)
  band.material = makeMat(scene, `${name}-band-mat`, '#e7ecef', { emissiveScale: 0.25 })
  band.isPickable = false
}

export function buildEnvironment(scene: Scene, isPhysics: boolean): void {
  scene.clearColor = new Color4(0.018, 0.03, 0.06, 1)
  scene.fogMode = Scene.FOGMODE_EXP2
  scene.fogColor = new Color3(0.025, 0.04, 0.075)
  scene.fogDensity = 0.011

  /* ---------------- lighting ---------------- */
  const hemi = new HemisphericLight('lab-hemi', new Vector3(0.1, 1, -0.2), scene)
  hemi.intensity = 0.62
  hemi.diffuse = new Color3(0.78, 0.86, 1)
  hemi.groundColor = new Color3(0.12, 0.15, 0.22)

  const key = new DirectionalLight('lab-key', new Vector3(0.32, -0.78, 0.55), scene)
  key.position.set(-4.5, 9, -6)
  key.intensity = 1.15
  key.diffuse = new Color3(1, 0.94, 0.86)
  key.specular = new Color3(0.55, 0.55, 0.55)

  const fill = new PointLight('lab-fill', new Vector3(4.8, 4.4, -4.6), scene)
  fill.intensity = 0.55
  fill.diffuse = new Color3(0.58, 0.78, 1)
  fill.range = 26

  const ceiling = new PointLight('lab-ceiling', new Vector3(-1.4, 6.2, 1.4), scene)
  ceiling.intensity = 0.38
  ceiling.diffuse = new Color3(1, 0.96, 0.9)
  ceiling.range = 22

  /* ---------------- bench ---------------- */
  const benchTexture = new DynamicTexture('bench-texture', { width: 512, height: 512 }, scene, true)
  const ctx = benchTexture.getContext() as unknown as Ctx2D
  ctx.fillStyle = isPhysics ? '#111c31' : '#4a585c'
  ctx.fillRect(0, 0, 512, 512)
  let seed = 1337
  const rand = (): number => {
    seed = (seed * 16807) % 2147483647
    return seed / 2147483647
  }
  for (let index = 0; index < 1500; index += 1) {
    const x = rand() * 512
    const y = rand() * 512
    const r = 0.6 + rand() * 2.2
    ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)'
    ctx.beginPath()
    ctx.arc(x, y, r, 0, Math.PI * 2)
    ctx.fill()
  }
  if (isPhysics) {
    ctx.strokeStyle = 'rgba(112,152,236,0.16)'
    ctx.lineWidth = 2
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath()
      ctx.moveTo(i, 0)
      ctx.lineTo(i, 512)
      ctx.stroke()
      ctx.beginPath()
      ctx.moveTo(0, i)
      ctx.lineTo(512, i)
      ctx.stroke()
    }
  }
  benchTexture.update(true)
  benchTexture.wrapU = Texture.WRAP_ADDRESSMODE
  benchTexture.wrapV = Texture.WRAP_ADDRESSMODE
  benchTexture.uScale = 8
  benchTexture.vScale = 3.4
  benchTexture.anisotropicFilteringLevel = 8

  const benchMat = new StandardMaterial('bench-top-mat', scene)
  benchMat.diffuseTexture = benchTexture
  benchMat.diffuseColor = Color3.White()
  benchMat.specularColor = isPhysics ? new Color3(0.3, 0.36, 0.48) : new Color3(0.26, 0.28, 0.3)
  benchMat.emissiveColor = isPhysics ? new Color3(0.012, 0.018, 0.035) : new Color3(0.02, 0.025, 0.028)

  const bench = MeshBuilder.CreateBox('bench-top', { width: 16.6, height: 0.26, depth: 6.9 }, scene)
  bench.position.set(0, -0.13, 0.3)
  bench.material = benchMat
  bench.isPickable = false

  const trimMat = makeMat(scene, 'bench-trim', '#8b98a3', { specular: 0.55, emissiveScale: 0.08 })
  const frontTrim = MeshBuilder.CreateBox('bench-front-trim', { width: 16.7, height: 0.07, depth: 0.1 }, scene)
  frontTrim.position.set(0, -0.035, -3.16)
  frontTrim.material = trimMat
  frontTrim.isPickable = false

  /* ---------------- under-bench cabinets ---------------- */
  const cabinetMat = makeMat(scene, 'cabinet-mat', '#14202b', { specular: 0.25, emissiveScale: 0.03 })
  const cabinet = MeshBuilder.CreateBox('bench-cabinet', { width: 13.6, height: 1.55, depth: 4.0 }, scene)
  cabinet.position.set(0, -1.05, 0.95)
  cabinet.material = cabinetMat
  cabinet.isPickable = false
  const drawerMat = makeMat(scene, 'cabinet-drawer', '#1d2d3b', { specular: 0.3, emissiveScale: 0.04 })
  const handleMat = makeMat(scene, 'cabinet-handle', '#93a1ab', { specular: 0.65, emissiveScale: 0.1 })
  for (const columnX of [-4.45, 0, 4.45]) {
    for (const [rowY, rowH] of [[-0.62, 0.62], [-1.44, 0.82]] as Array<[number, number]>) {
      const drawer = MeshBuilder.CreateBox(`cabinet-drawer-${columnX}-${rowY}`, { width: 3.75, height: rowH, depth: 0.06 }, scene)
      drawer.position.set(columnX, rowY, -1.07)
      drawer.material = drawerMat
      drawer.isPickable = false
      const handle = MeshBuilder.CreateBox(`cabinet-handle-${columnX}-${rowY}`, { width: 0.95, height: 0.06, depth: 0.08 }, scene)
      handle.position.set(columnX, rowY + rowH * 0.28, -1.12)
      handle.material = handleMat
      handle.isPickable = false
    }
  }

  /* ---------------- floor & room ---------------- */
  const floor = MeshBuilder.CreateGround('lab-floor', { width: 44, height: 44 }, scene)
  floor.position.y = -2.15
  floor.material = makeMat(scene, 'lab-floor-mat', '#0a111d', { specular: 0.18, emissiveScale: 0.02 })
  floor.isPickable = false

  const wallMat = makeMat(scene, 'lab-wall-mat', '#283443', { specular: 0.08, emissiveScale: 0.05 })
  const backWall = MeshBuilder.CreateBox('lab-back-wall', { width: 32, height: 12, depth: 0.3 }, scene)
  backWall.position.set(0, 3.4, 5.25)
  backWall.material = wallMat
  backWall.isPickable = false
  const wainscot = MeshBuilder.CreateBox('lab-wainscot', { width: 32, height: 1.15, depth: 0.12 }, scene)
  wainscot.position.set(0, -1.55, 5.06)
  wainscot.material = makeMat(scene, 'lab-wainscot-mat', '#1a2532', { specular: 0.15, emissiveScale: 0.03 })
  wainscot.isPickable = false

  /* ---------------- windows ---------------- */
  const windowMat = new StandardMaterial('lab-window-mat', scene)
  const windowTexture = new DynamicTexture('lab-window-tex', { width: 256, height: 256 }, scene, true)
  drawWindow(windowTexture.getContext() as unknown as Ctx2D, 256, 256)
  windowTexture.update(true)
  windowMat.diffuseTexture = windowTexture
  windowMat.emissiveTexture = windowTexture
  windowMat.emissiveColor = new Color3(0.86, 0.94, 1)
  windowMat.diffuseColor = new Color3(0.2, 0.2, 0.2)
  windowMat.specularColor = Color3.Black()
  const frameMat = makeMat(scene, 'lab-window-frame', '#d3dde2', { specular: 0.35, emissiveScale: 0.12 })
  for (const wx of [-7.2, 0, 7.2]) {
    const pane = MeshBuilder.CreateBox(`window-pane-${wx}`, { width: 5.0, height: 3.25, depth: 0.06 }, scene)
    pane.position.set(wx, 3.55, 5.04)
    pane.material = windowMat
    pane.isPickable = false
    for (const ox of [-2.56, 0, 2.56]) {
      const bar = MeshBuilder.CreateBox(`window-bar-x-${wx}-${ox}`, { width: 0.12, height: 3.45, depth: 0.14 }, scene)
      bar.position.set(wx + ox, 3.55, 4.99)
      bar.material = frameMat
      bar.isPickable = false
    }
    for (const oy of [-1.68, 0.2, 1.68]) {
      const bar = MeshBuilder.CreateBox(`window-bar-y-${wx}-${oy}`, { width: 5.24, height: 0.1, depth: 0.14 }, scene)
      bar.position.set(wx, 3.55 + oy, 4.99)
      bar.material = frameMat
      bar.isPickable = false
    }
  }
  const sill = MeshBuilder.CreateBox('window-sill', { width: 20.2, height: 0.14, depth: 0.55 }, scene)
  sill.position.set(0, 1.85, 4.92)
  sill.material = frameMat
  sill.isPickable = false

  /* ---------------- shelf & glassware decor ---------------- */
  const shelf = MeshBuilder.CreateBox('lab-shelf', { width: 12.5, height: 0.14, depth: 0.62 }, scene)
  shelf.position.set(0, 2.32, 4.86)
  shelf.material = makeMat(scene, 'lab-shelf-mat', '#3a4756', { specular: 0.25, emissiveScale: 0.05 })
  shelf.isPickable = false
  const shelfY = 2.39
  const shelfZ = 4.82
  decorBottle(scene, 'decor-bottle-1', -5.2, shelfY, shelfZ, '#b5762e', 0.56)
  decorBottle(scene, 'decor-bottle-2', -4.55, shelfY, shelfZ, '#3f7fd6', 0.48, 0.3)
  decorBottle(scene, 'decor-bottle-3', -3.9, shelfY, shelfZ, '#cfdfe6', 0.62, 0.22)
  decorBottle(scene, 'decor-bottle-4', -3.25, shelfY, shelfZ, '#3fa66a', 0.46, 0.3)
  decorBottle(scene, 'decor-bottle-5', 3.2, shelfY, shelfZ, '#c24d4d', 0.52)
  decorBottle(scene, 'decor-bottle-6', 3.85, shelfY, shelfZ, '#b5762e', 0.64, 0.22)
  decorBottle(scene, 'decor-bottle-7', 4.5, shelfY, shelfZ, '#4f8fd8', 0.46, 0.3)
  decorBottle(scene, 'decor-bottle-8', 5.15, shelfY, shelfZ, '#cfdfe6', 0.56)
  // a couple of decorative flasks on the shelf
  for (const [fx, hex] of [[-1.7, '#5aa7c9'], [1.6, '#b06ac9']] as Array<[number, string]>) {
    const body = MeshBuilder.CreateSphere(`shelf-flask-${fx}`, { diameter: 0.52, segments: 16 }, scene)
    body.position.set(fx, shelfY + 0.27, shelfZ - 0.05)
    body.scaling.y = 1.1
    body.material = makeMat(scene, `shelf-flask-mat-${fx}`, hex, { alpha: 0.62, specular: 0.8, emissiveScale: 0.2 })
    body.isPickable = false
    const neck = MeshBuilder.CreateCylinder(`shelf-flask-neck-${fx}`, { height: 0.34, diameter: 0.18, tessellation: 12 }, scene)
    neck.position.set(fx, shelfY + 0.62, shelfZ - 0.05)
    neck.material = makeMat(scene, `shelf-flask-neck-mat-${fx}`, '#bfe3ef', { alpha: 0.4, specular: 0.8 })
    neck.isPickable = false
  }

  /* ---------------- wall posters ---------------- */
  const posterA = makeLabel(
    scene,
    'poster-safety',
    2.5,
    1.85,
    (c, w, h) => drawPoster(c, w, h, 'LAB SAFETY', '#e2a63b', ['Wear goggles & coat', 'Handle acids carefully', 'Report every spill', 'Keep the bench tidy']),
    { texW: 512, texH: 384 },
  )
  posterA.plane.position.set(11.6, 3.35, 5.06)
  posterA.plane.rotation.y = Math.PI
  const posterB = makeLabel(
    scene,
    'poster-method',
    2.5,
    1.85,
    (c, w, h) => drawPoster(c, w, h, isPhysics ? 'OHM’S LAW' : 'THE METHOD', '#4c8ee0', isPhysics ? ['V = I × R', 'Series: I is shared', 'Add voltage → more I', 'Add resistance → less I'] : ['Observe carefully', 'Measure twice', 'Record results', 'Clean up after']),
    { texW: 512, texH: 384 },
  )
  posterB.plane.position.set(-11.6, 3.35, 5.06)
  posterB.plane.rotation.y = Math.PI

  /* ---------------- ceiling fixtures ---------------- */
  const lampMat = makeMat(scene, 'ceiling-lamp-mat', '#fff4dc', { disableLighting: true })
  for (const lx of [-5, 0, 5]) {
    const fixture = MeshBuilder.CreateBox(`ceiling-lamp-${lx}`, { width: 2.6, height: 0.1, depth: 0.62 }, scene)
    fixture.position.set(lx, 6.25, 0.9)
    fixture.material = lampMat
    fixture.isPickable = false
    const housing = MeshBuilder.CreateBox(`ceiling-lamp-housing-${lx}`, { width: 2.8, height: 0.14, depth: 0.78 }, scene)
    housing.position.set(lx, 6.36, 0.9)
    housing.material = makeMat(scene, `ceiling-lamp-housing-mat-${lx}`, '#1b2432', { specular: 0.3 })
    housing.isPickable = false
    const rod = MeshBuilder.CreateBox(`ceiling-lamp-rod-${lx}`, { width: 0.06, height: 1.4, depth: 0.06 }, scene)
    rod.position.set(lx, 7.1, 0.9)
    rod.material = housing.material
    rod.isPickable = false
  }
}
