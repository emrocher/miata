import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { Engine } from './engine'

export type Finition = 'brillant' | 'satine' | 'mat'
type Pose = { ax: number; ay: number; az: number; ayaw: number; bx: number; by: number; bz: number; byaw: number; d: number; ex: number; ey: number; eyaw: number }

const FINITIONS: Record<Finition, [number, number]> = { brillant: [0.2, 1], satine: [0.46, 0.4], mat: [0.74, 0] }
const OFF = 15

// Une pose par section : accueil, détails, configurateur, fin, moteur, photos
const E = 17
const WIDE: Pose[] = [
  { ax: 0, ay: -1.02, az: 0, ayaw: -0.62, bx: OFF, by: -1, bz: 2, byaw: 2.7, d: 9.8, ex: E, ey: 0, eyaw: -0.72 },
  { ax: -1.72, ay: -0.74, az: 3.1, ayaw: 3.14, bx: 1.62, by: -0.74, bz: 3.1, byaw: 2.45, d: 9.8, ex: E, ey: 0, eyaw: -0.72 },
  { ax: -1.95, ay: -0.62, az: 0, ayaw: 2.5, bx: OFF, by: -1, bz: 2, byaw: 2.45, d: 11, ex: E, ey: 0, eyaw: -0.72 },
  { ax: 0, ay: -0.74, az: 0, ayaw: 0.42, bx: OFF, by: -1, bz: 2, byaw: 2.45, d: 8.2, ex: E, ey: 0, eyaw: -0.72 },
  { ax: -E, ay: -0.74, az: 0, ayaw: 0.42, bx: OFF, by: -1, bz: 2, byaw: 2.45, d: 11, ex: -2.35, ey: -0.3, eyaw: -0.72 },
  { ax: -E, ay: -0.74, az: 0, ayaw: 0.42, bx: OFF, by: -1, bz: 2, byaw: 2.45, d: 11, ex: -E, ey: 0, eyaw: -0.72 },
]
const TALL: Pose[] = [
  { ax: 0, ay: -0.9, az: 0, ayaw: -0.62, bx: OFF, by: 2, bz: 0, byaw: 2.7, d: 19, ex: E, ey: 2.2, eyaw: -0.72 },
  { ax: 0, ay: 1.05, az: 0, ayaw: 3.14, bx: 0, by: -2.5, bz: 0, byaw: 2.45, d: 17, ex: E, ey: 2.2, eyaw: -0.72 },
  { ax: 0, ay: 1.3, az: 0, ayaw: 2.5, bx: OFF, by: -2, bz: 0, byaw: 2.45, d: 19, ex: E, ey: 2.2, eyaw: -0.72 },
  { ax: 0, ay: -0.65, az: 0, ayaw: 0.42, bx: OFF, by: -2, bz: 0, byaw: 2.45, d: 18, ex: E, ey: 2.2, eyaw: -0.72 },
  { ax: -E, ay: -0.65, az: 0, ayaw: 0.42, bx: OFF, by: -2, bz: 0, byaw: 2.45, d: 19, ex: 0, ey: 2.2, eyaw: -0.72 },
  { ax: -E, ay: -0.65, az: 0, ayaw: 0.42, bx: OFF, by: -2, bz: 0, byaw: 2.45, d: 19, ex: -E, ey: 2.2, eyaw: -0.72 },
]

function studio() {
  const env = new THREE.Scene()
  env.background = new THREE.Color('#100e10')
  const box = (c: string, i: number, w: number, h: number, p: [number, number, number]) => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(i), side: THREE.DoubleSide }))
    m.position.set(...p); m.lookAt(0, 0, 0); env.add(m)
  }
  box('#ffffff', 11, 12, 5, [0, 8, 1])     // grand plafond lumineux
  box('#fff4f0', 5, 1.4, 12, [-9, 2, 2])   // bande latérale
  box('#fff4f0', 5, 1.4, 12, [9, 2, 2])
  box('#fff4f0', 2.6, 14, 2, [0, 2, 10])   // ligne rose sur l'avant
  box('#fff4f0', 2.6, 14, 2, [0, 2, -10])  // ligne rose sur l'arrière
  box('#3a3436', 1.4, 18, 18, [0, -7, 0])    // rebond du sol
  return env
}

function radial(stops: [number, string][]) {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const x = c.getContext('2d')!, g = x.createRadialGradient(128, 128, 0, 128, 128, 128)
  stops.forEach(([p, col]) => g.addColorStop(p, col)); x.fillStyle = g; x.fillRect(0, 0, 256, 256)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t
const smooth = (t: number) => t * t * t * (t * (6 * t - 15) + 10)

export class Stage {
  private renderer: THREE.WebGLRenderer
  private scene = new THREE.Scene()
  private camera = new THREE.PerspectiveCamera(26, 1, 0.1, 100)
  private a = new THREE.Group()
  private b = new THREE.Group()
  private mixers: THREE.AnimationMixer[] = []
  private t0 = 0; private t1 = 1
  private paint?: THREE.MeshPhysicalMaterial
  private rim?: THREE.MeshPhysicalMaterial
  private lamp?: THREE.MeshPhysicalMaterial
  private glowGoal = new THREE.Color('#c0267a')
  private glowMat = new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(255,255,255,.72)'], [0.5, 'rgba(255,255,255,.18)'], [1, 'rgba(255,255,255,0)']]), color: this.glowGoal.clone(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })
  private cur: Pose = { ...WIDE[0] }
  private raf = 0; private last = 0; private ready = false
  private anchors: number[] = [0, 1, 2, 3]
  private intro = 0
  private lightsGoal = 1; private lights = 0
  private yaw = 0; private yawGoal = 0; private zone = 0
  private calm = matchMedia('(prefers-reduced-motion: reduce)').matches
  private ro: ResizeObserver
  private engine = new Engine()
  private eg = new THREE.Group()
  private theta = 0; private fast = false; private openGoal = 1; private open = 1; private stroke = -1
  onStroke?: (i: number) => void
  private sections: HTMLElement[]

  constructor(canvas: HTMLCanvasElement, sections: HTMLElement[]) {
    this.sections = sections
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    this.renderer.setClearColor(0, 0)
    this.renderer.toneMapping = THREE.NeutralToneMapping
    this.renderer.toneMappingExposure = 1
    const pm = new THREE.PMREMGenerator(this.renderer)
    this.scene.environment = pm.fromScene(studio(), 0.03).texture
    pm.dispose()
    const key = new THREE.DirectionalLight('#fff4fa', 1.1); key.position.set(-2, 6, 6); this.scene.add(key)
    this.engine.group.scale.setScalar(0.56); this.eg.add(this.engine.group); this.eg.visible = false
    this.scene.add(this.a, this.b, this.eg)
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(document.documentElement)
    addEventListener('scroll', this.wake, { passive: true })
    addEventListener('resize', this.wake)
    this.resize()
  }

  async load(onProgress: (p: number) => void) {
    const gltf = await new GLTFLoader().loadAsync('/models/miata.glb', (e) => { if (e.total) onProgress(e.loaded / e.total) })
    const car = gltf.scene
    const floor = car.getObjectByName('Plane'); floor?.parent?.remove(floor)
    car.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.isMesh) return
      const mat = m.material as THREE.MeshPhysicalMaterial
      if (mat.name === 'Material.002') this.paint = mat
      if (mat.name === 'Material.015') this.rim = mat
      if (mat.name === 'Material.009') this.lamp = mat
      if (mat.transmission) { mat.transmission = 0; mat.transparent = true; mat.opacity = mat.name === 'Material.008' ? 0.1 : 0.4; mat.roughness = 0.05 }
      mat.envMapIntensity = 1
    })
    if (this.rim) { this.rim.metalness = 0.9; this.rim.roughness = 0.32 }
    if (this.lamp) { this.lamp.emissive = new THREE.Color('#fff1da'); this.lamp.emissiveIntensity = 0 }

    // Normalise : 4 m de long, posée au sol, centrée
    const unit = new THREE.Group(); unit.add(car)
    let box = new THREE.Box3().setFromObject(car)
    const size = box.getSize(new THREE.Vector3())
    car.scale.multiplyScalar(4 / Math.max(size.x, size.z))
    box = new THREE.Box3().setFromObject(car)
    const c = box.getCenter(new THREE.Vector3())
    car.position.x -= c.x; car.position.z -= c.z; car.position.y -= box.min.y

    const glow = new THREE.Mesh(new THREE.PlaneGeometry(9, 6), this.glowMat)
    glow.rotation.x = -Math.PI / 2; glow.position.y = -0.01; unit.add(glow)
    const shade = new THREE.Mesh(new THREE.PlaneGeometry(2.45, 4.75), new THREE.MeshBasicMaterial({ map: radial([[0, 'rgba(0,0,0,.96)'], [0.72, 'rgba(0,0,0,.82)'], [1, 'rgba(0,0,0,0)']]), transparent: true, depthWrite: false }))
    shade.rotation.x = -Math.PI / 2; unit.position.y = 0; unit.add(shade)

    const copy = unit.clone(true)
    this.a.add(unit); this.b.add(copy)
    const clip = gltf.animations[0]
    if (clip) {
      const tr = clip.tracks[0], v = tr.values, n = tr.getValueSize()
      let best = 0, bi = 0
      for (let i = 0; i < tr.times.length; i++) {
        const dot = Math.abs(v[0] * v[i * n] + v[1] * v[i * n + 1] + v[2] * v[i * n + 2] + v[3] * v[i * n + 3])
        if (1 - dot > best) { best = 1 - dot; bi = i }
      }
      this.t0 = tr.times[0]; this.t1 = tr.times[bi]
      for (const root of [unit, copy]) { const mx = new THREE.AnimationMixer(root); mx.clipAction(clip).play(); mx.setTime(this.t0); this.mixers.push(mx) }
    }
    this.measure(); this.ready = true
    this.intro = this.calm ? 1 : 0
    this.last = performance.now(); this.wake()
  }

  private resize() {
    const w = innerWidth, h = innerHeight
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h; this.camera.updateProjectionMatrix()
    this.measure(); this.wake()
  }
  measure = () => {
    const vh = innerHeight
    const max = document.documentElement.scrollHeight - vh
    this.anchors = this.sections.map((s) => Math.max(0, Math.min(max, s.offsetHeight > vh + 4 ? s.offsetTop : s.offsetTop + s.offsetHeight / 2 - vh / 2)))
    this.anchors[0] = 0
  }

  wake = () => { if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(this.tick) } }

  setPaint(hex: string) { this.paint?.color.set(hex); this.engine.setAccent(hex); this.wake() }
  setGlow(c: string) { this.glowGoal.set(c); this.engine.setLine(new THREE.Color(c).lerp(new THREE.Color('#ffffff'), 0.45)); this.wake() }
  setEngineFast(f: boolean) { this.fast = f; this.wake() }
  setEngineOpen(o: boolean) { this.openGoal = o ? 1 : 0; this.wake() }
  seekStroke(i: number) { this.theta = i * Math.PI + 0.25; this.wake() }
  setRim(hex: string) { this.rim?.color.set(hex); this.wake() }
  setFinition(f: Finition) { if (this.paint) { [this.paint.roughness, this.paint.clearcoat] = FINITIONS[f]; this.wake() } }
  setLights(on: boolean) { this.lightsGoal = on ? 1 : 0; this.wake() }
  drag(dx: number) { this.yawGoal += dx * 0.009; this.wake() }

  private goal(): { p: Pose; zone: number } {
    const tall = innerWidth / innerHeight < 0.85, T = tall ? TALL : WIDE, y = scrollY, A = this.anchors
    let i = 0; while (i < A.length - 2 && y >= A[i + 1]) i++
    const span = A[i + 1] - A[i], u = smooth(Math.max(0, Math.min(1, span > 0 ? (y - A[i]) / span : 0)))
    const a = T[i], b = T[i + 1], p = {} as Pose
    for (const k of Object.keys(a) as (keyof Pose)[]) p[k] = lerp(a[k], b[k], u)
    return { p, zone: Math.round(i + u) }
  }

  private tick = (now: number) => {
    this.raf = 0
    if (!this.ready) { this.renderer.render(this.scene, this.camera); return }
    const dt = Math.min(0.05, (now - this.last) / 1000); this.last = now
    const { p, zone } = this.goal()
    if (zone !== this.zone) { this.zone = zone; this.yawGoal = 0 }
    const k = this.calm ? 1 : 1 - Math.exp(-dt * 7)
    let moving = false
    for (const key of Object.keys(p) as (keyof Pose)[]) {
      const d = p[key] - this.cur[key]; this.cur[key] += d * k
      if (Math.abs(d) > 0.0006) moving = true
    }
    const gm = this.glowMat.color, gg = this.glowGoal
    if (Math.abs(gm.r - gg.r) + Math.abs(gm.g - gg.g) + Math.abs(gm.b - gg.b) > 0.004) { gm.lerp(gg, this.calm ? 1 : 1 - Math.exp(-dt * 6)); moving = true } else gm.copy(gg)
    const dy = this.yawGoal - this.yaw; this.yaw += dy * (this.calm ? 1 : 1 - Math.exp(-dt * 11))
    if (Math.abs(dy) > 0.0006) moving = true
    if (this.intro < 1) { this.intro = Math.min(1, this.intro + dt / 1.7); moving = true }
    const e = 1 - Math.pow(1 - this.intro, 4)

    // Les phares se lèvent une fois la voiture arrivée
    const lg = this.intro < 0.8 ? 0 : this.lightsGoal
    const dl = lg - this.lights
    if (Math.abs(dl) > 0.001) { this.lights += Math.sign(dl) * Math.min(Math.abs(dl), dt * 1.5); moving = true }
    const lt = smooth(Math.max(0, Math.min(1, this.lights)))
    this.mixers.forEach((m) => m.setTime(lerp(this.t0, this.t1, lt)))
    if (this.lamp) this.lamp.emissiveIntensity = lt * lt * 2.6

    const c = this.cur
    this.a.position.set(c.ax - (1 - e) * 13, c.ay, c.az)
    this.a.rotation.y = c.ayaw + (zone === 4 ? 0 : this.yaw) - (1 - e) * 0.5
    this.a.visible = Math.abs(c.ax) < 12
    this.b.position.set(c.bx, c.by, c.bz)
    this.b.rotation.y = c.byaw
    this.b.visible = Math.abs(c.bx) < 12
    const on = Math.abs(c.ex) < 12
    this.eg.visible = on
    if (on) {
      this.eg.position.set(c.ex, c.ey, 0); this.eg.rotation.y = c.eyaw + (zone === 4 ? this.yaw : 0)
      if (!this.calm) { this.theta += dt * (this.fast ? 20 : 1.5); moving = true }
      const dg = this.openGoal - this.open
      if (Math.abs(dg) > 0.002) { this.open += dg * (this.calm ? 1 : 1 - Math.exp(-dt * 6)); moving = true } else this.open = this.openGoal
      this.engine.setOpen(this.open); this.engine.update(this.theta)
      const cyc = ((this.theta % (Math.PI * 4)) + Math.PI * 4) % (Math.PI * 4), st = Math.floor(cyc / Math.PI)
      if (st !== this.stroke) { this.stroke = st; this.onStroke?.(st) }
    }
    this.camera.position.set(0, 0.62, c.d)
    this.camera.lookAt(0, 0.04, 0)
    this.renderer.render(this.scene, this.camera)
    if (moving) this.raf = requestAnimationFrame(this.tick)
  }

  dispose() {
    cancelAnimationFrame(this.raf); this.ro.disconnect()
    removeEventListener('scroll', this.wake); removeEventListener('resize', this.wake)
    this.renderer.dispose()
  }
}
