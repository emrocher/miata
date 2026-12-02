import * as THREE from 'three'

/* Moteur 4 cylindres 16 soupapes modélisé pour ce site, à l'échelle 1 unité = 100 mm.
 * Il reprend l'architecture du B6 : alésage 78, course 83,6, double arbre, courroie, ordre 1-3-4-2. */
const N = 4, S = 0.92, R = 0.418, L = 1.33, DECK = 2.1, ROOF = 2.2, LEN = N * S + 0.26
const OFFSET = [0, 540, 180, 360].map((d) => (d * Math.PI) / 180)   // décalage du cycle : allumage 1-3-4-2
const PIN = [0, Math.PI, Math.PI, 0]
const TILT = 0.35, STEM = 1.05, LIFT = 0.09, CAMZ = 0.17 + Math.sin(TILT) * STEM, CAMY = ROOF + Math.cos(TILT) * STEM + 0.25
const IN_PEAK = 1.92, EX_PEAK = 10.65, WIDTH = 3.9

const axial = (r: number, len: number, seg = 24) => new THREE.CylinderGeometry(r, r, len, seg).rotateZ(Math.PI / 2)
const extrudeX = (sh: THREE.Shape, depth: number, bevel = 0) => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: bevel > 0, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 2, curveSegments: 18 }).translate(0, 0, -depth / 2).rotateY(Math.PI / 2)
function profile(pts: [number, number][]) { const s = new THREE.Shape(); pts.forEach(([z, y], i) => (i ? s.lineTo(z, y) : s.moveTo(z, y))); s.closePath(); return s }
function gear(r: number, teeth: number, h = 0.035) {
  const s = new THREE.Shape()
  for (let i = 0; i < teeth * 2; i++) { for (let k = 0; k < 2; k++) { const a = ((i + k * 0.9) / (teeth * 2)) * Math.PI * 2, q = i % 2 ? r : r + h; if (i + k === 0) s.moveTo(Math.cos(a) * q, Math.sin(a) * q); else s.lineTo(Math.cos(a) * q, Math.sin(a) * q) } }
  s.closePath(); return s
}
function hull(circles: [number, number, number][]) {
  const p: [number, number][] = []
  circles.forEach(([x, y, r]) => { for (let i = 0; i < 48; i++) { const a = (i / 48) * Math.PI * 2; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]) } })
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const cross = (o: number[], a: number[], b: number[]) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
  const up: [number, number][] = [], lo: [number, number][] = []
  for (const q of p) { while (lo.length > 1 && cross(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q) }
  for (const q of [...p].reverse()) { while (up.length > 1 && cross(up[up.length - 2], up[up.length - 1], q) <= 0) up.pop(); up.push(q) }
  return [...lo.slice(0, -1), ...up.slice(0, -1)]
}
const tube = (pts: [number, number, number][], r: number, m: THREE.Material) => new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => new THREE.Vector3(...p))), 36, r, 12), m)
const CYCLE = Math.PI * 4

export class Engine {
  group = new THREE.Group()
  private crank = new THREE.Group(); private cams: THREE.Group[] = []; private front: THREE.Group[] = []
  private pistons: THREE.Group[] = []; private rods: THREE.Group[] = []; private valves: { m: THREE.Group; d: THREE.Vector3; p: THREE.Vector3; ex: boolean; i: number }[] = []
  private gas: THREE.Mesh[] = []; private sparks: THREE.Mesh[] = []
  private shell = new THREE.MeshStandardMaterial({ color: '#8f9196', metalness: 0.65, roughness: 0.48, transparent: true })
  private cover = new THREE.MeshPhysicalMaterial({ color: '#e39fbc', roughness: 0.34, clearcoat: 0.6, metalness: 0.1, transparent: true })
  private lines = new THREE.LineBasicMaterial({ color: '#ffffff', transparent: true })
  private outer = new THREE.Group()

  constructor() {
    const steel = new THREE.MeshStandardMaterial({ color: '#c6c9cf', metalness: 0.95, roughness: 0.3 })
    const dark = new THREE.MeshStandardMaterial({ color: '#4c4f55', metalness: 0.85, roughness: 0.42 })
    const belt = new THREE.MeshStandardMaterial({ color: '#17171a', roughness: 0.8 })
    const piston = new THREE.MeshStandardMaterial({ color: '#dcdde0', metalness: 0.75, roughness: 0.38 })
    const pipe = new THREE.MeshStandardMaterial({ color: '#8d7259', metalness: 0.8, roughness: 0.46 })
    const body = new THREE.Group(); body.position.y = -1.3; this.group.add(body)
    const xi = (i: number) => ((N - 1) / 2 - i) * S   // cylindre 1 côté courroie

    // Vilebrequin
    body.add(this.crank)
    this.crank.add(new THREE.Mesh(axial(0.2, LEN + 0.5), steel))
    for (let i = 0; i < N; i++) {
      const u = new THREE.Group(); u.position.x = xi(i); u.rotation.x = PIN[i]
      const pin = new THREE.Mesh(axial(0.19, 0.3), steel); pin.position.y = R; u.add(pin)
      for (const sx of [-0.2, 0.2]) {
        const w = new THREE.Mesh(new THREE.BoxGeometry(0.13, R + 0.45, 0.52), steel); w.position.set(sx, R / 2 - 0.02, 0); u.add(w)
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.13, 28, 1, false, Math.PI / 2, Math.PI).rotateZ(Math.PI / 2), dark); c.position.x = sx; u.add(c)
      }
      this.crank.add(u)

      const rod = new THREE.Group(); rod.position.x = xi(i)
      const bar = new THREE.Mesh(new THREE.BoxGeometry(0.11, L, 0.17), steel); bar.position.y = L / 2; rod.add(bar)
      rod.add(new THREE.Mesh(axial(0.27, 0.17), steel))
      const small = new THREE.Mesh(axial(0.14, 0.15), steel); small.position.y = L; rod.add(small)
      body.add(rod); this.rods.push(rod)

      const p = new THREE.Group(); p.position.x = xi(i)
      const skirt = new THREE.Mesh(new THREE.CylinderGeometry(0.385, 0.385, 0.62, 32), piston); skirt.position.y = -0.01; p.add(skirt)
      for (const y of [0.25, 0.19, 0.13]) { const g = new THREE.Mesh(new THREE.CylinderGeometry(0.389, 0.389, 0.018, 32), dark); g.position.y = y; p.add(g) }
      p.add(new THREE.Mesh(axial(0.1, 0.8), steel))
      body.add(p); this.pistons.push(p)

      const gas = new THREE.Mesh(new THREE.CylinderGeometry(0.375, 0.375, 1, 28).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false }))
      gas.position.x = xi(i); body.add(gas); this.gas.push(gas)
      const spark = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), new THREE.MeshBasicMaterial({ color: '#fff0c0', toneMapped: false, transparent: true }))
      spark.position.set(xi(i), ROOF - 0.03, 0); body.add(spark); this.sparks.push(spark)
      const plug = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.5, 12), dark); plug.position.set(xi(i), ROOF + 0.72, 0); body.add(plug)
      const coil = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.14, 0.22), belt); coil.position.set(xi(i), 3.98, 0); this.outer.add(coil)

      // 2 admissions (côté -z) et 2 échappements (côté +z)
      for (const side of [-1, 1]) for (const dx of [-0.17, 0.17]) {
        const v = new THREE.Group(), d = new THREE.Vector3(0, Math.cos(TILT), side * Math.sin(TILT)), base = new THREE.Vector3(xi(i) + dx, ROOF, side * 0.17)
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, STEM, 8).translate(0, STEM / 2, 0), steel); v.add(stem)
        const head = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.05, 0.05, 20).translate(0, -0.005, 0), side < 0 ? steel : pipe); v.add(head)
        const spring = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.34, 12), dark); spring.position.y = STEM * 0.72; v.add(spring)
        v.position.copy(base); v.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d)
        body.add(v); this.valves.push({ m: v, d, p: base, ex: side > 0, i })
      }
    }

    // Arbres à cames : une came par soupape, tournent à demi-vitesse
    const egg = new THREE.Shape()
    for (let k = 0; k <= 48; k++) { const t = (k / 48) * Math.PI * 2, c = Math.max(0, Math.cos(t)), r = 0.14 + 0.1 * c * c * c; k ? egg.lineTo(Math.cos(t) * r, Math.sin(t) * r) : egg.moveTo(Math.cos(t) * r, Math.sin(t) * r) }
    const lobeGeo = extrudeX(egg, 0.13)
    for (const side of [-1, 1]) {
      const g = new THREE.Group(); g.position.set(0, CAMY, side * CAMZ)
      g.add(new THREE.Mesh(axial(0.095, LEN + 0.3), steel))
      for (let i = 0; i < N; i++) for (const dx of [-0.17, 0.17]) {
        const l = new THREE.Mesh(lobeGeo, steel); l.position.x = xi(i) + dx
        const peak = OFFSET[i] + (side < 0 ? IN_PEAK : EX_PEAK)
        l.rotation.x = -Math.PI / 2 - peak / 2; g.add(l)
      }
      body.add(g); this.cams.push(g)
    }

    // Distribution à l'avant, volant moteur à l'arrière
    const fx = LEN / 2 + 0.2
    const pulleys: [number, number, number][] = [[0, 0, 0.52], [-CAMZ, CAMY, 0.5], [CAMZ, CAMY, 0.5]]
    pulleys.forEach(([z, y, r], k) => {
      const g = new THREE.Group(); g.position.set(fx, y, z)
      g.add(new THREE.Mesh(extrudeX(gear(r, 28), 0.11), dark))
      g.add(new THREE.Mesh(axial(r * 0.5, 0.15), steel))
      for (let a = 0; a < 4; a++) { const h = new THREE.Mesh(axial(r * 0.13, 0.16, 12), belt); h.position.set(0, Math.cos((a * Math.PI) / 2) * r * 0.72, Math.sin((a * Math.PI) / 2) * r * 0.72); g.add(h) }
      body.add(g); this.front.push(g); void k
    })
    const outer = hull(pulleys.map(([z, y, r]) => [z, y, r + 0.06])), inner = hull(pulleys.map(([z, y, r]) => [z, y, r + 0.02]))
    const bs = profile(outer); bs.holes.push(new THREE.Path(inner.map(([x, y]) => new THREE.Vector2(x, y)).reverse()))
    const bm = new THREE.Mesh(extrudeX(bs, 0.1), belt); bm.position.x = fx; body.add(bm)
    const fly = new THREE.Group(); fly.position.x = -LEN / 2 - 0.16
    fly.add(new THREE.Mesh(extrudeX(gear(1.08, 64), 0.11), dark)); fly.add(new THREE.Mesh(axial(0.55, 0.14), steel)); this.crank.add(fly)

    // Enveloppe : bloc, carter, culasse (ouverte = translucide)
    const shellGeo = [
      extrudeX(profile([[-0.6, DECK], [0.6, DECK], [0.6, 0.6], [0.98, 0.05], [0.98, -0.38], [0.8, -0.42], [0.72, -1.12], [-0.72, -1.12], [-0.8, -0.42], [-0.98, -0.38], [-0.98, 0.05], [-0.6, 0.6]]), LEN),
      extrudeX(profile([[-0.74, DECK], [0.74, DECK], [0.82, 2.6], [0.98, 3.42], [-0.98, 3.42], [-0.82, 2.6]]), LEN),
    ]
    for (const g of shellGeo) {
      body.add(new THREE.Mesh(g, this.shell))
      body.add(new THREE.LineSegments(new THREE.EdgesGeometry(g, 24), this.lines))
    }
    const coverGeo = extrudeX(profile([[-0.98, 3.42], [0.98, 3.42], [0.92, 3.8], [0.62, 3.92], [-0.62, 3.92], [-0.92, 3.8]]), LEN)
    body.add(new THREE.Mesh(coverGeo, this.cover)); body.add(new THREE.LineSegments(new THREE.EdgesGeometry(coverGeo, 24), this.lines))
    body.add(this.outer)
    for (let i = 0; i < 7; i++) for (const sd of [-1, 1]) { const rib = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, 0.42), this.cover); rib.position.set((i - 3) * 0.5, 3.93, sd * 0.42); body.add(rib) }

    // Tubulures visibles moteur fermé
    const alloy = new THREE.MeshStandardMaterial({ color: '#b4b6bb', metalness: 0.8, roughness: 0.42 })
    const plen = new THREE.Mesh(axial(0.3, LEN - 0.3), alloy); plen.position.set(0, 3.15, -1.72); this.outer.add(plen)
    for (let i = 0; i < N; i++) {
      this.outer.add(tube([[xi(i), 2.72, -0.78], [xi(i), 2.86, -1.15], [xi(i), 3.15, -1.5]], 0.12, alloy))
      this.outer.add(tube([[xi(i), 2.55, 0.78], [xi(i) * 0.95, 2.35, 1.25], [xi(i) * 0.55, 1.55, 1.42], [xi(i) * 0.12, 0.72, 1.3], [0, 0.3, 1.26]], 0.1, pipe))
    }
    const collector = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.8, 18), pipe); collector.position.set(0, -0.05, 1.26); this.outer.add(collector)
    this.setOpen(1)
  }

  setAccent(hex: string) { this.cover.color.set(hex) }
  setLine(c: THREE.Color) { this.lines.color.copy(c) }
  setOpen(t: number) {
    this.shell.opacity = 1 - t * 0.9; this.cover.opacity = 1 - t * 0.84
    this.shell.depthWrite = this.cover.depthWrite = t < 0.5
    this.shell.side = this.cover.side = t > 0.5 ? THREE.DoubleSide : THREE.FrontSide
    this.lines.opacity = t * 0.55
    this.outer.visible = t < 0.55
  }

  update(theta: number) {
    this.crank.rotation.x = theta
    this.cams.forEach((c) => (c.rotation.x = theta / 2))
    this.front[0].rotation.x = theta; this.front[1].rotation.x = this.front[2].rotation.x = theta / 2
    for (let i = 0; i < N; i++) {
      const a = theta + PIN[i], py = R * Math.cos(a), pz = R * Math.sin(a), wy = py + Math.sqrt(L * L - pz * pz)
      this.pistons[i].position.y = wy
      this.rods[i].position.y = py; this.rods[i].position.z = pz
      this.rods[i].rotation.x = Math.atan2(-pz, wy - py)
      const al = (((theta - OFFSET[i]) % CYCLE) + CYCLE) % CYCLE
      const top = wy + 0.3, g = this.gas[i], m = g.material as THREE.MeshBasicMaterial
      g.position.y = top; g.scale.y = Math.max(0.01, ROOF - top)
      const pi = Math.PI
      if (al < pi) { m.color.set('#59c8ff'); m.opacity = 0.14 + 0.2 * (al / pi) }
      else if (al < 2 * pi) { const t = (al - pi) / pi; m.color.set('#59c8ff').lerp(new THREE.Color('#d9f0ff'), t); m.opacity = 0.34 + 0.3 * t }
      else if (al < 3 * pi) { const t = (al - 2 * pi) / pi; m.color.set('#ffd27a').lerp(new THREE.Color('#ff4d12'), Math.min(1, t * 1.8)); m.opacity = 0.92 - 0.55 * t }
      else { const t = (al - 3 * pi) / pi; m.color.set('#8a8583'); m.opacity = 0.4 - 0.26 * t }
      const sp = this.sparks[i], d = al - 2 * pi, on = d > -0.18 && d < 0.4
      sp.visible = on; if (on) sp.scale.setScalar(0.6 + 1.5 * (1 - Math.abs(d - 0.05) / 0.45))
    }
    for (const v of this.valves) {
      const al = (((theta - OFFSET[v.i]) % CYCLE) + CYCLE) % CYCLE, peak = v.ex ? EX_PEAK : IN_PEAK
      let d = Math.abs(al - peak); d = Math.min(d, CYCLE - d)
      const l = d < WIDTH / 2 ? LIFT * Math.pow(Math.cos((d / (WIDTH / 2)) * (Math.PI / 2)), 2) : 0
      v.m.position.copy(v.p).addScaledVector(v.d, -l)
    }
  }
}
