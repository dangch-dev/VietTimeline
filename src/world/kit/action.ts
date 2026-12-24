import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { clone as cloneRig } from 'three/addons/utils/SkeletonUtils.js'
import type { Kit } from '../kit'
import type { Look } from '../types'
import { model } from '../models'

export interface BoatOpts {
  kind?: 'sampan' | 'longboat' | 'junk' | 'warship' | 'steamer' | 'cargo'
  rot?: number
  s?: number
  /** Màu buồm. */
  sail?: string
  /** Số người trên thuyền. */
  crew?: number
}
export interface StakesOpts { w?: number; d?: number; n?: number; h?: number }
export interface FlagOpts { color?: string; h?: number; star?: boolean }
export interface PropOpts { rot?: number; s?: number }
export interface AnimalOpts { kind?: 'elephant' | 'horse' | 'buffalo'; rot?: number; s?: number; rider?: Look }
interface PuffOpts { s?: number; y?: number }

/** Bản sao của WATER_Y trong kit.ts, tránh import vòng. */
const WATER = -0.6
const WOOD = '#7a5638'
const WOOD_DARK = '#4e3727'
const WOOD_LIGHT = '#a98458'
const IRON = '#3b3f42'
const SKIN = '#c08a62'

type V3 = [number, number, number]

const paint = new WeakMap<Kit, THREE.MeshStandardMaterial>()
function paintMat(kit: Kit) {
  let m = paint.get(kit)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, side: THREE.DoubleSide })
    paint.set(kit, m)
  }
  return m
}

/** Gom nhiều khối màu thành một mesh duy nhất. */
class Bag {
  private parts: THREE.BufferGeometry[] = []
  get empty() { return this.parts.length === 0 }

  geo(g: THREE.BufferGeometry, color: string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 = [1, 1, 1]) {
    const src = g.index ? g.toNonIndexed() : g
    const out = new THREE.BufferGeometry()
    out.setAttribute('position', src.getAttribute('position').clone())
    out.applyMatrix4(
      new THREE.Matrix4().compose(new THREE.Vector3(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r)), new THREE.Vector3(...s)),
    )
    const c = new THREE.Color(color)
    const n = out.getAttribute('position').count
    const col = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) c.toArray(col, i * 3)
    out.setAttribute('color', new THREE.BufferAttribute(col, 3))
    this.parts.push(out)
    return this
  }
  /** Hộp, tâm ở p. */
  box(w: number, h: number, d: number, color: string, p: V3, r?: V3) {
    return this.geo(new THREE.BoxGeometry(w, h, d), color, p, r)
  }
  cyl(rt: number, rb: number, h: number, color: string, p: V3, r?: V3, seg = 8) {
    return this.geo(new THREE.CylinderGeometry(rt, rb, h, seg), color, p, r)
  }
  ball(rx: number, ry: number, rz: number, color: string, p: V3, r?: V3, detail = 1) {
    return this.geo(new THREE.IcosahedronGeometry(1, detail), color, p, r, [rx, ry, rz])
  }
  /** Thanh nối hai điểm. */
  beam(a: V3, b: V3, ra: number, color: string, rb = ra, seg = 6) {
    const va = new THREE.Vector3(...a)
    const dir = new THREE.Vector3(...b).sub(va)
    const e = new THREE.Euler().setFromQuaternion(
      new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.clone().normalize()),
    )
    const mid = va.addScaledVector(dir, 0.5)
    return this.cyl(rb, ra, dir.length(), color, [mid.x, mid.y, mid.z], [e.x, e.y, e.z], seg)
  }
  /** Ống cong qua các điểm, thon dần. */
  curve(pts: V3[], ra: number, rb: number, color: string, seg = 6) {
    const n = pts.length - 1
    for (let i = 0; i < n; i++) {
      const r0 = ra + ((rb - ra) * i) / n
      const r1 = ra + ((rb - ra) * (i + 1)) / n
      this.beam(pts[i]!, pts[i + 1]!, r0, color, r1, seg)
      if (i) this.ball(r0, r0, r0, color, pts[i]!, undefined, 0)
    }
    return this
  }
  quads(q: V3[][], color: string) {
    const v: number[] = []
    for (const [a, b, c, d] of q as [V3, V3, V3, V3][]) v.push(...a, ...b, ...c, ...a, ...c, ...d)
    return this.geo(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(v, 3)), color)
  }
  mesh(kit: Kit): THREE.Mesh {
    const g = mergeGeometries(this.parts)!
    g.computeVertexNormals()
    for (const p of this.parts) p.dispose()
    const m = new THREE.Mesh(g, paintMat(kit))
    m.castShadow = m.receiveShadow = true
    return m
  }
}

function outer(kit: Kit, x: number, z: number, y: number, o: PropOpts): THREE.Group {
  const g = new THREE.Group()
  g.position.set(x, y, z)
  g.rotation.y = o.rot ?? 0
  g.scale.setScalar(o.s ?? 1)
  kit.root.add(g)
  return g
}

/** Vùng chặn đi theo vật khi cảnh di chuyển nó. */
function solid(kit: Kit, g: THREE.Group, r: number) {
  kit.block(g.position.x, g.position.z, r)
  const b = kit.blockers[kit.blockers.length - 1]
  if (!b) return
  kit.onTick(() => {
    b.x = g.position.x
    b.z = g.position.z
    b.r = g.visible ? r : 0
  })
}

const shown = (o: THREE.Object3D | null): boolean => {
  for (; o; o = o.parent) if (!o.visible) return false
  return true
}

// ───────── Người nhỏ ─────────

interface Fig { top?: string; bottom?: string; hat?: Look['hat']; sit?: boolean; row?: boolean }
function figure(b: Bag, [x, y, z]: V3, o: Fig = {}) {
  const top = o.top ?? '#6d4a35'
  const bottom = o.bottom ?? '#3a322c'
  let h = y
  if (o.sit) {
    for (const k of [-0.13, 0.13]) b.beam([x + k, y + 0.12, z], [x + k * 1.6, y + 0.1, z + 0.45], 0.1, bottom)
  } else {
    for (const k of [-0.11, 0.11]) b.beam([x + k, y, z], [x + k * 0.8, y + 0.75, z], 0.08, bottom, 0.11)
    h += 0.7
  }
  b.cyl(0.21, 0.17, 0.62, top, [x, h + 0.33, z], [o.row ? 0.18 : 0, 0, 0], 7)
  for (const k of [-1, 1]) {
    b.beam([x + 0.21 * k, h + 0.57, z], [x + 0.27 * k, h + (o.row ? 0.35 : 0.08), z + (o.row ? 0.42 : 0.1)], 0.06, o.row ? SKIN : top)
  }
  b.ball(0.15, 0.18, 0.16, SKIN, [x, h + 0.83, z + (o.row ? 0.06 : 0)])
  const hy = h + 0.98
  if (o.hat === 'feather') {
    b.cyl(0.165, 0.165, 0.08, '#b98a44', [x, hy - 0.08, z])
    for (const k of [-0.5, -0.17, 0.17, 0.5]) b.box(0.05, 0.42, 0.02, '#e2d3b0', [x + k * 0.3, hy + 0.12, z], [0, 0, -k * 0.8])
  } else if (o.hat === 'helmet' || o.hat === 'pith' || o.hat === 'mu-coi') {
    b.cyl(0.08, 0.2, 0.16, o.hat === 'helmet' ? '#7f6a45' : '#5e6642', [x, hy, z], undefined, 8)
    if (o.hat !== 'helmet') b.cyl(0.27, 0.27, 0.03, '#5e6642', [x, hy - 0.07, z])
  } else if (o.hat === 'turban' || o.hat === 'cap' || o.hat === 'crown') {
    b.cyl(0.15, 0.18, 0.13, o.hat === 'crown' ? '#c99a3a' : '#2f2a2a', [x, hy - 0.03, z])
  } else if (o.hat !== 'none') {
    b.cyl(0.01, 0.36, 0.24, '#d9c48e', [x, hy + 0.03, z], undefined, 10)
  }
}

// ───────── Thuyền ─────────

interface HullShape {
  L: number; W: number; free: number; draft: number
  bowRise: number; sternRise: number; bowW: number; sternW: number
  full?: number; curve?: number; drop?: number; n?: number
  side: string; band: string; deck: string; keel?: string
}
interface Station { z: number; w: number; t: number; b: number }

function hull(b: Bag, o: HullShape) {
  const n = o.n ?? 14
  const full = o.full ?? 2.4
  const curve = o.curve ?? 2.4
  const drop = o.drop ?? 0.35
  const at = (z: number): Station => {
    const t = (2 * z) / o.L
    const a = Math.min(1, Math.abs(t))
    const bow = t > 0
    return {
      z,
      w: (o.W + ((bow ? o.bowW : o.sternW) - o.W) * a ** full) / 2,
      t: o.free + (bow ? o.bowRise : o.sternRise) * a ** curve,
      b: -o.draft + (o.draft + (bow ? o.bowRise : o.sternRise) * 0.35) * a ** 5,
    }
  }
  const st = Array.from({ length: n + 1 }, (_, i) => at(-o.L / 2 + (o.L * i) / n))
  const ring = (s: Station, k: number): V3[] => {
    const h = s.t - s.b
    const q = Math.min(0.32 * h, drop)
    return [
      [k * s.w * 0.86, s.t - drop * 0.95, s.z],
      [k * s.w * 0.9, s.t, s.z],
      [k * s.w, s.t, s.z],
      [k * s.w * 0.98, s.t - q, s.z],
      [k * s.w * 0.86, s.b + h * 0.42, s.z],
      [k * s.w * 0.5, s.b + h * 0.1, s.z],
      [0, s.b, s.z],
    ]
  }
  const colors = [o.deck, o.band, o.band, o.side, o.keel ?? o.side, o.keel ?? o.side]
  colors.forEach((c, j) => {
    const q: V3[][] = []
    for (const k of [-1, 1]) {
      for (let i = 0; i < n; i++) {
        const a = ring(st[i]!, k)
        const d = ring(st[i + 1]!, k)
        q.push([a[j]!, a[j + 1]!, d[j + 1]!, d[j]!])
      }
    }
    b.quads(q, c)
  })
  const deck: V3[][] = []
  for (let i = 0; i < n; i++) {
    deck.push([ring(st[i]!, -1)[0]!, ring(st[i]!, 1)[0]!, ring(st[i + 1]!, 1)[0]!, ring(st[i + 1]!, -1)[0]!])
  }
  b.quads(deck, o.deck)
  for (const s of [st[0]!, st[n]!]) {
    const l = ring(s, -1)
    const r = ring(s, 1)
    b.quads([2, 3, 4, 5].map((j) => [l[j]!, r[j]!, r[j + 1]!, l[j + 1]!]), o.side)
  }
  return { at, deckY: (z: number) => at(z).t - drop * 0.95 }
}

/** Buồm cánh dơi có nẹp tre, cột buồm ở (0, y, z). */
function battenSail(b: Bag, y: number, z: number, h: number, w: number, color: string, yaw: number) {
  b.beam([0, y - 0.5, z], [0, y + h * 1.08, z], h * 0.017, WOOD_DARK, h * 0.009)
  const rows = 6
  const cols = 5
  const cy = Math.cos(yaw)
  const sy = Math.sin(yaw)
  const p = (i: number, j: number, off = 0): V3 => {
    const v = i / rows
    const u = j / cols
    const lead = w * (0.3 - 0.12 * v)
    const trail = -w * (0.66 + 0.16 * Math.sin(v * Math.PI) - 0.34 * v ** 2.2)
    const along = lead + (trail - lead) * u
    const belly = Math.sin(u * Math.PI) * w * 0.09 + h * 0.022 + off
    const yy = y + h * (0.12 + 0.76 * v) + u * h * (0.02 + 0.16 * v * v)
    return [belly * cy + along * sy, yy, z + along * cy - belly * sy]
  }
  const dark = `#${new THREE.Color(color).multiplyScalar(0.8).getHexString()}`
  for (let i = 0; i < rows; i++) {
    const q: V3[][] = []
    for (let j = 0; j < cols; j++) q.push([p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j)])
    b.quads(q, i % 2 ? dark : color)
  }
  for (let i = 0; i <= rows; i++) for (let j = 0; j < cols; j++) b.beam(p(i, j, 0.03), p(i, j + 1, 0.03), h * 0.006, WOOD_DARK, h * 0.006, 4)
}

/** Mui thuyền cong. */
function awning(b: Bag, w: number, h: number, len: number, y: number, z: number, color: string) {
  const g = new THREE.CylinderGeometry(1, 1, len, 10, 1, true, -Math.PI / 2, Math.PI)
  g.rotateX(-Math.PI / 2)
  b.geo(g, color, [0, y, z], [0, 0, 0], [w / 2, h, 1])
  for (const k of [-0.5, 0, 0.5]) {
    const t = new THREE.TorusGeometry(1, 0.045, 4, 10, Math.PI)
    b.geo(t, WOOD_DARK, [0, y, z + k * len], [0, 0, 0], [w / 2, h, 1])
  }
}

/** Thuyền buồm dựng bằng Blender, đổi màu vải theo cảnh. Trả về null khi chưa tải được file. */
function junkModel(sail: string): THREE.Object3D | null {
  const src = model('boat-junk')
  if (!src) return null
  const ship = src.scene.clone()
  ship.traverse((c) => {
    if (!(c instanceof THREE.Mesh) || (c.material as THREE.Material).name !== 'Buom') return
    const cloth = (c.material as THREE.MeshStandardMaterial).clone()
    cloth.color.set(sail)
    c.material = cloth
  })
  return ship
}

export function boat(kit: Kit, x: number, z: number, o: BoatOpts = {}): THREE.Group {
  const kind = o.kind ?? 'sampan'
  const g = outer(kit, x, z, WATER, o)
  const inner = new THREE.Group()
  g.add(inner)
  const b = new Bag()
  const phase = kit.rand() * 20
  const accent = kit.theme.nhan
  const crewN = o.crew
  let bob = 0.07
  let roll = 0.035
  let rate = 1

  const place = (n: number, spots: V3[], fig: (i: number) => Fig) => {
    for (let i = 0; i < Math.min(n, spots.length); i++) figure(b, spots[i]!, fig(i))
  }

  if (kind === 'sampan') {
    const h = hull(b, { L: 6, W: 1.4, free: 0.36, draft: 0.25, bowRise: 0.5, sternRise: 0.42, bowW: 0.35, sternW: 0.5, side: WOOD, band: WOOD_LIGHT, deck: '#8f6d49', drop: 0.26 })
    awning(b, 1.25, 0.85, 1.9, 0.34, -0.2, '#b49a63')
    b.box(1.2, 0.06, 0.3, WOOD_LIGHT, [0, 0.36, 1.5])
    const n = crewN ?? 1
    place(n, [[0, h.deckY(-2.1), -2.1], [0, h.deckY(1.7), 1.7], [0, h.deckY(2.3), 2.3]], (i) => ({ sit: i > 0, top: i ? '#8a6f55' : '#5a4636' }))
    if (n) b.beam([0.35, 1.5, -1.95], [1.1, -0.5, -3.1], 0.03, WOOD_LIGHT).box(0.2, 0.7, 0.04, WOOD_LIGHT, [1.12, -0.5, -3.1], [-0.5, 0, 0.3])
    if (o.sail) battenSail(b, 0.3, 1.3, 4, 2.2, o.sail, 0.5)
  } else if (kind === 'longboat') {
    const h = hull(b, { L: 14, W: 1.7, free: 0.5, draft: 0.35, bowRise: 0.95, sternRise: 0.9, bowW: 0.24, sternW: 0.24, full: 2.8, curve: 3.4, side: '#6b452c', band: '#c29a55', deck: '#8a6846', drop: 0.36, n: 18 })
    // Mũi thuyền hình chim
    b.curve([[0, 0.6, 5.9], [0, 1.1, 6.95], [0, 1.7, 7.4], [0, 2.4, 7.6], [0, 3, 7.5]], 0.34, 0.2, '#6b452c')
    b.ball(0.25, 0.28, 0.42, '#6b452c', [0, 3.15, 7.62])
    b.geo(new THREE.ConeGeometry(0.15, 1.05, 5), '#c29a55', [0, 3.05, 8.38], [Math.PI / 2 + 0.12, 0, 0])
    for (const k of [-1, 1]) b.ball(0.05, 0.1, 0.1, '#f0e2bd', [0.23 * k, 3.22, 7.72])
    b.curve([[0, 3.35, 7.5], [0, 3.72, 7.15], [0, 3.8, 6.7]], 0.1, 0.03, '#c29a55')
    // Đuôi lông chim
    b.curve([[0, 0.6, -5.9], [0, 1.1, -6.8], [0, 1.6, -7.2], [0, 2.2, -7.4]], 0.32, 0.18, '#6b452c')
    for (const k of [-2, -1, 0, 1, 2]) {
      b.box(0.05, 1.3 - Math.abs(k) * 0.1, 0.24, k % 2 ? '#c29a55' : '#e2d3b0', [0, 2.75 - Math.abs(k) * 0.05, -7.5 + k * 0.24], [k * 0.26, 0, 0])
    }
    for (let i = -5; i <= 5; i++) b.box(1.45, 0.06, 0.24, WOOD_LIGHT, [0, 0.42, i * 0.95 - 0.1])
    const n = Math.min(crewN ?? 12, 24)
    const pairs = Math.ceil(n / 2)
    const oars = [new Bag(), new Bag()]
    for (let i = 0; i < n; i++) {
      const row = Math.floor(i / 2)
      const k = i % 2 ? 1 : -1
      const pz = pairs > 1 ? 4.4 - (row * 8.8) / (pairs - 1) : 0
      figure(b, [0.36 * k, 0.45, pz], { sit: true, row: true, hat: 'feather', top: '#a56f4b', bottom: row % 2 ? accent : '#6d3b2a' })
      const oar = oars[i % 2]!
      oar.beam([-0.45 * k, 0.55, 0.1 + pz], [1.35 * k, -0.75, pz + 0.1], 0.03, WOOD_LIGHT)
      oar.box(0.05, 0.75, 0.22, '#c29a55', [1.4 * k, -0.82, pz + 0.1], [0, 0, 0.95 * k])
    }
    // Người đánh trống giữ nhịp ở đuôi
    if (n) {
      figure(b, [0, h.deckY(-5.4), -5.5], { hat: 'feather', top: '#a56f4b', bottom: accent })
      b.cyl(0.3, 0.26, 0.4, '#8a6a34', [0, h.deckY(-4.9) + 0.25, -4.95], undefined, 12)
    }
    oars.forEach((bag, i) => {
      if (n <= i) return
      const k = i ? 1 : -1
      const m = bag.mesh(kit)
      const pivot = new THREE.Group()
      pivot.position.set(0.8 * k, 0.55, 0)
      pivot.add(m)
      inner.add(pivot)
      kit.onTick((t) => {
        if (!g.visible) return
        const a = t * 3 + phase
        pivot.position.z = Math.sin(a) * 0.4
        pivot.rotation.z = (Math.cos(a) * 0.16 + 0.04) * k
      })
    })
  } else if (kind === 'junk') {
    const sail = o.sail ?? '#b0683f'
    const ship = junkModel(sail)
    if (ship) inner.add(ship)
    // Có mô hình thì chỉ lấy độ cao sàn để đặt người.
    const old = ship ? new Bag() : b
    const h = hull(old, { L: 14, W: 4, free: 1.1, draft: 0.7, bowRise: 1.1, sternRise: 1.5, bowW: 1.5, sternW: 2.6, full: 2.8, side: WOOD, band: '#a23f2c', deck: '#9a7750', drop: 0.5 })
    battenSail(old, 0.7, 1, 10, 5.6, sail, 0.6)
    battenSail(old, 1.2, 5, 6.4, 3.4, sail, 0.75)
    old.box(2.7, 1.3, 2.6, WOOD_LIGHT, [0, 1.75, -4])
    awning(old, 3.1, 0.7, 3, 2.35, -4, '#8d7647')
    for (const k of [-1, 1]) old.ball(0.06, 0.26, 0.26, '#efe6cd', [1.28 * k, 1.35, 6.1]).ball(0.09, 0.12, 0.12, '#231d1a', [1.31 * k, 1.35, 6.1])
    old.box(0.12, 1.9, 0.9, WOOD_DARK, [0, 0, -7.1])
    place(crewN ?? 3, [[1, h.deckY(0), -0.4], [-1.1, h.deckY(3), 3], [0, h.deckY(-6), -6], [-1.1, h.deckY(-1), -1.2], [1, h.deckY(4), 4.2], [0.8, h.deckY(2), 2]], (i) => ({ top: i % 2 ? '#7d6a52' : '#4e4a44' }))
  } else if (kind === 'warship') {
    const h = hull(b, { L: 24, W: 6, free: 1.9, draft: 1.1, bowRise: 1.7, sternRise: 1.3, bowW: 1.9, sternW: 4.2, full: 3, side: '#5d3f2b', band: accent, deck: '#94714b', keel: '#40302a', drop: 0.7, n: 18 })
    const sail = o.sail ?? '#c4a26a'
    battenSail(b, 1.4, 1, 15, 8, sail, 0.6)
    battenSail(b, 2, 7.6, 10.5, 5.6, sail, 0.75)
    battenSail(b, 4, -7, 9.5, 5, sail, 0.5)
    // Lầu đuôi cao
    b.box(4.2, 2, 5.4, '#7a5236', [0, 2.6, -8.7])
    b.box(4.8, 0.2, 6, WOOD_LIGHT, [0, 3.7, -8.8])
    b.box(3.4, 1.5, 2.6, '#7a5236', [0, 4.5, -10.1])
    b.geo(new THREE.CylinderGeometry(0.62, 1, 0.9, 4, 1).rotateY(Math.PI / 4), '#5a3a2e', [0, 5.65, -10.1], [0, 0, 0], [3.1, 1, 2.5])
    for (const k of [-1, 1]) {
      for (let i = 0; i < 6; i++) b.beam([2.3 * k, 3.7, -6 - i * 1.1], [2.3 * k, 4.4, -6 - i * 1.1], 0.06, WOOD_DARK)
      b.box(0.1, 0.1, 5.8, accent, [2.3 * k, 4.4, -8.75])
      // Khiên và súng dọc mạn
      for (let i = 0; i < 6; i++) {
        const zz = -4.6 + i * 1.9
        const s = h.at(zz)
        b.cyl(0.42, 0.42, 0.1, i % 2 ? accent : kit.theme.nhan2, [(s.w + 0.06) * k, s.t - 0.25, zz], [0, 0, Math.PI / 2], 10)
        b.cyl(0.09, 0.13, 0.9, '#3a3630', [(s.w * 0.97 + 0.15) * k, s.t - 1.15, zz + 0.95], [0, 0, (-Math.PI / 2) * k], 7)
      }
      b.ball(0.09, 0.42, 0.42, '#efe6cd', [1.72 * k, 2.5, 10.7]).ball(0.12, 0.18, 0.18, '#231d1a', [1.76 * k, 2.5, 10.75])
    }
    b.box(0.2, 3, 1.4, WOOD_DARK, [0, 0, -12.2])
    const spots: V3[] = []
    for (let i = 0; i < 12; i++) {
      const zz = i < 9 ? -4 + ((i * 5) % 9) * 1.35 : -6.6 - (i - 9) * 0.7
      spots.push([i % 2 ? 1.6 : -1.6, i < 9 ? h.deckY(zz) : 3.8, zz])
    }
    place(crewN ?? 8, spots, (i) => ({ hat: 'helmet', top: i % 3 ? '#7c3b2c' : '#8a6a3c', bottom: '#3a322c' }))
    bob = 0.1
    roll = 0.022
    rate = 0.75
  } else if (kind === 'steamer') {
    const h = hull(b, { L: 30, W: 5.6, free: 2.1, draft: 1.4, bowRise: 1, sternRise: 0.5, bowW: 0.3, sternW: 2.8, full: 3.2, side: '#2f3133', band: '#ddd4bd', deck: '#a88a62', keel: '#6d2f27', drop: 0.6, n: 18 })
    b.box(3.4, 1.7, 8, '#ddd4bd', [0, 2.4, -1.4]).box(3.9, 0.16, 8.6, '#8a7352', [0, 3.3, -1.4])
    b.box(2.6, 1.3, 2.2, '#ddd4bd', [0, 4, 1.3]).box(3, 0.14, 2.6, '#8a7352', [0, 4.7, 1.3])
    for (const k of [-1, 1]) for (let i = 0; i < 6; i++) b.box(0.06, 0.55, 0.6, '#39454b', [1.72 * k, 2.55, -4.6 + i * 1.3])
    b.cyl(0.75, 0.85, 4.6, '#26282a', [0, 5.4, -2.2], [-0.07, 0, 0], 12).cyl(0.82, 0.82, 0.8, accent, [0, 6.6, -2.28], [-0.07, 0, 0], 12)
    // Guồng nước hai bên
    for (const k of [-1, 1]) {
      b.cyl(1.9, 1.9, 1.1, '#26282a', [3.3 * k, 1.1, -0.6], [0, 0, Math.PI / 2], 16).cyl(1.45, 1.45, 1.16, '#ddd4bd', [3.3 * k, 1.1, -0.6], [0, 0, Math.PI / 2], 16)
      b.cyl(0.4, 0.4, 1.24, accent, [3.3 * k, 1.1, -0.6], [0, 0, Math.PI / 2], 10)
      for (let i = 0; i < 3; i++) b.cyl(0.13, 0.18, 1.3, '#1f2123', [(h.at(5 + i * 2).w + 0.2) * k, 1.55, 5 + i * 2], [0, 0, (-Math.PI / 2) * k])
    }
    for (const [mz, mh] of [[8, 13], [-8.5, 12]] as const) {
      b.beam([0, 1.5, mz], [0, mh, mz - 0.4], 0.19, WOOD, 0.08)
      for (const f of [0.55, 0.78]) {
        const y = mh * f
        const w = 4 - f * 2
        b.beam([-w, y, mz], [w, y, mz], 0.08, WOOD_DARK)
        if (o.sail) b.box(w * 1.8, mh * 0.2, 0.06, o.sail, [0, y - mh * 0.1, mz + 0.15])
        else b.cyl(0.17, 0.17, w * 1.8, '#e3dac2', [0, y + 0.18, mz], [0, 0, Math.PI / 2], 6)
      }
      for (const k of [-1, 1]) {
        b.beam([2.3 * k, 2, mz - 1.2], [0, mh * 0.8, mz - 0.3], 0.03, '#2b2723', 0.03, 3)
        b.beam([2.3 * k, 2, mz + 1.2], [0, mh * 0.8, mz - 0.3], 0.03, '#2b2723', 0.03, 3)
      }
    }
    b.beam([0, 2.8, 14.4], [0, 4.4, 18.6], 0.16, WOOD, 0.07)
    b.beam([0, 4.4, 18.6], [0, 12.4, 7.7], 0.03, '#2b2723', 0.03, 3)
    place(crewN ?? 4, [[1.4, h.deckY(5), 4.6], [-1.3, h.deckY(9), 9.4], [0, 3.4, -4.4], [1.5, h.deckY(-8), -9.6], [-1.5, h.deckY(5), 6], [0.8, 3.4, -5]], () => ({ hat: 'cap', top: '#2f4257', bottom: '#d7cfba' }))
    makeSmoke(kit, inner, 1, [0, 7.8, -2.4], '#4a4744')
    bob = 0.08
    roll = 0.014
    rate = 0.6
  } else {
    const h = hull(b, { L: 45, W: 8, free: 3, draft: 1.8, bowRise: 1.6, sternRise: 0.2, bowW: 0.6, sternW: 6.6, full: 8, curve: 6, side: '#2f5168', band: '#e2e0d8', deck: '#7d8485', keel: '#8a3b30', drop: 0.7, n: 20 })
    b.box(6.6, 7.4, 4.4, '#e6e3da', [0, 5.8, -17.4]).box(8.2, 1.4, 3, '#e6e3da', [0, 10, -16.8]).box(8.24, 0.6, 3.04, '#2b3b45', [0, 10.1, -16.8])
    for (let f = 0; f < 3; f++) b.box(6.64, 0.5, 4.44, '#5c7079', [0, 4.2 + f * 1.8, -17.4])
    b.box(2, 3, 1.8, accent, [0, 10.5, -19.2]).beam([0, 10.5, -16.8], [0, 14, -16.8], 0.12, '#e6e3da', 0.06)
    const cols = ['#a5483a', '#3f6d86', '#c08a3e', '#5b7d5c', '#d5d0c3', accent, '#5a6470']
    for (let bay = 0; bay < 5; bay++) {
      const bz = -11.4 + bay * 6.3
      for (let c = 0; c < 3; c++) {
        const tall = bay === 4 ? 2 : 2 + Math.floor(kit.rand() * 2.99)
        for (let r = 0; r < tall; r++) b.box(2.28, 2.2, 6, cols[Math.floor(kit.rand() * cols.length)]!, [(c - 1) * 2.36, 2.4 + 1.1 + r * 2.26, bz])
      }
    }
    b.beam([0, 3.6, 20], [0, 8, 20], 0.14, '#e6e3da')
    place(crewN ?? 0, [[2.4, h.deckY(18.5), 18], [-2, h.deckY(18.5), 18.3], [0, 3, -21]], () => ({ hat: 'helmet', top: '#d0722f', bottom: '#33424e' }))
    bob = 0.05
    roll = 0.007
    rate = 0.45
  }
  if (!b.empty) inner.add(b.mesh(kit))
  kit.onTick((t) => {
    if (!g.visible) return
    const a = t * rate + phase
    inner.position.y = Math.sin(a * 1.3) * bob
    inner.rotation.z = Math.sin(a) * roll
    inner.rotation.x = Math.sin(a * 0.83 + 1) * roll * 0.45
  })
  return g
}

export function stakes(kit: Kit, x: number, z: number, o: StakesOpts = {}): THREE.Group {
  const { w = 14, d = 6, n = 40, h = 3.4 } = o
  const g = new THREE.Group()
  const base = kit.height(x, z)
  g.position.set(x, base, z)
  kit.root.add(g)
  const b = new Bag()
  b.cyl(0.13, 0.17, 0.82, '#ffffff', [0, 0.41, 0], undefined, 7).cyl(0.005, 0.13, 0.18, '#ffe2b4', [0, 0.91, 0], undefined, 7)
  const proto = b.mesh(kit)
  const m = new THREE.InstancedMesh(proto.geometry, proto.material, n)
  m.castShadow = m.receiveShadow = true
  const cols = Math.max(1, Math.round(Math.sqrt((n * w) / d)))
  const rows = Math.ceil(n / cols)
  const mt = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const c = new THREE.Color()
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / cols)
    const px = (((i % cols) + 0.5 + (r % 2 ? 0.25 : -0.25) + (kit.rand() - 0.5) * 0.5) / cols - 0.5) * w
    const pz = ((r + 0.5 + (kit.rand() - 0.5) * 0.6) / rows - 0.5) * d
    // Cọc nghiêng về +z, ngược hướng thuyền xuôi
    q.setFromEuler(new THREE.Euler(0.3 + kit.rand() * 0.2, kit.rand() * 0.6 - 0.3, (kit.rand() - 0.5) * 0.2))
    const t = 0.85 + kit.rand() * 0.4
    mt.compose(new THREE.Vector3(px, kit.height(x + px, z + pz) - base - 0.2, pz), q, new THREE.Vector3(t, h * (0.88 + kit.rand() * 0.24), t))
    m.setMatrixAt(i, mt)
    m.setColorAt(i, c.set(WOOD).multiplyScalar(0.75 + kit.rand() * 0.5))
  }
  g.add(m)
  return g
}

// ───────── Cờ ─────────

const starTex = new Map<string, THREE.CanvasTexture>()
function starTexture(color: string) {
  let t = starTex.get(color)
  if (!t) {
    const cv = document.createElement('canvas')
    cv.width = 768
    cv.height = 512
    const c = cv.getContext('2d')!
    c.fillStyle = color
    c.fillRect(0, 0, 768, 512)
    // Từ tâm tới đỉnh sao bằng 1/5 chiều dài cờ
    const R = 768 / 5
    c.fillStyle = '#FFFF00'
    c.beginPath()
    for (let i = 0; i < 10; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const r = i % 2 ? R * 0.381966 : R
      c.lineTo(384 + Math.cos(a) * r, 256 + Math.sin(a) * r)
    }
    c.fill()
    t = new THREE.CanvasTexture(cv)
    t.colorSpace = THREE.SRGBColorSpace
    t.anisotropy = 8
    starTex.set(color, t)
  }
  return t
}

export function flag(kit: Kit, x: number, z: number, o: FlagOpts = {}): THREE.Group {
  const h = o.h ?? 6
  const color = o.color ?? (o.star ? '#DA251D' : kit.theme.nhan)
  const g = outer(kit, x, z, Math.max(kit.standY(x, z), WATER), {})
  const w = Math.max(1.2, h * 0.36)
  const fh = (w * 2) / 3
  const r = Math.max(0.035, h * 0.009)
  const pole = new Bag()
  pole.cyl(r * 0.7, r, h, '#8b7350', [0, h / 2, 0]).ball(r * 1.9, r * 1.9, r * 1.9, '#d3a94a', [0, h + r, 0])
  g.add(pole.mesh(kit))
  const nx = 18
  const geo = new THREE.PlaneGeometry(w, fh, nx, 6).translate(w / 2, 0, 0)
  const tex = o.star ? starTexture(color) : null
  const mat = tex
    ? new THREE.MeshStandardMaterial({ map: tex, emissiveMap: tex, emissive: '#ffffff', emissiveIntensity: 0.3, side: THREE.DoubleSide, roughness: 0.8, toneMapped: false })
    : new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.12, side: THREE.DoubleSide, roughness: 0.8 })
  const cloth = new THREE.Mesh(geo, mat)
  cloth.position.set(r, h - fh / 2 - r * 2, 0)
  cloth.castShadow = true
  cloth.frustumCulled = false
  g.add(cloth)
  const pos = geo.getAttribute('position') as THREE.BufferAttribute
  const rest = (pos.array as Float32Array).slice()
  const ph = kit.rand() * 20
  const wave = (t: number) => {
    for (let i = 0; i < pos.count; i++) {
      const px = rest[i * 3]!
      const py = rest[i * 3 + 1]!
      const u = Math.max(0, px / w)
      const a = u * 6.5 - t * 4.2 + ph
      pos.setXYZ(i, px * (0.97 - 0.03 * u), py - u * u * fh * 0.1 + Math.sin(a * 0.8 + 1) * u * fh * 0.03, (Math.sin(a + py / fh) * 0.075 + Math.sin(a * 0.47) * 0.05) * w * Math.sqrt(u))
    }
    pos.needsUpdate = true
    geo.computeVertexNormals()
  }
  wave(0)
  kit.onTick((t) => {
    if (g.visible) wave(t)
  })
  return g
}

// ───────── Lửa, khói ─────────

const lights = new WeakMap<Kit, number>()
const flameGeo = () => {
  // Hình giọt nhọn đầu, gốc ở đáy
  const g = new THREE.LatheGeometry([[0, 0], [0.34, 0.12], [0.46, 0.32], [0.3, 0.62], [0.1, 0.88], [0, 1]].map(([a, b]) => new THREE.Vector2(a, b)), 6)
  return g
}

export function fire(kit: Kit, x: number, z: number, o: PuffOpts = {}): THREE.Group {
  const g = outer(kit, x, z, Math.max(kit.standY(x, z), WATER) + (o.y ?? 0), { s: o.s })
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const sc = new THREE.Vector3()
  const layers = ([['#d8481c', 8, 0.55, 1.95, 0.62, 0.72], ['#f58a22', 7, 0.36, 1.4, 0.5, 0.85], ['#ffdc70', 5, 0.2, 0.9, 0.36, 0.95]] as const).map(([color, n, rad, h, w, op], order) => {
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true, opacity: op, depthWrite: false })
    const im = new THREE.InstancedMesh(flameGeo(), mat, n)
    im.frustumCulled = false
    im.renderOrder = 4 + order // lõi sáng vẽ đè lên lớp ngoài
    g.add(im)
    const seeds = Array.from({ length: n }, (_, i) => ({ a: (i / n) * Math.PI * 2 + kit.rand(), r: i ? rad * (0.6 + kit.rand() * 0.5) : 0, k: kit.rand() * 9, h: i ? 0.55 + kit.rand() * 0.4 : 1 }))
    return { im, seeds, h, w }
  })
  const N = 16
  const sparks = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.045), new THREE.MeshBasicMaterial({ color: '#ffb03a' }), N)
  sparks.userData.net = 'hat'
  sparks.frustumCulled = false
  g.add(sparks)
  const sp = Array.from({ length: N }, () => ({ k: kit.rand(), a: kit.rand() * 6.28, v: 0.35 + kit.rand() * 0.4 }))
  const draw = (t: number) => {
    for (const l of layers) {
      l.seeds.forEach((s, i) => {
        const f = 0.8 + 0.2 * Math.sin(t * 7 + s.k * 5) + 0.12 * Math.sin(t * 13.7 + s.k)
        p.set(Math.cos(s.a) * s.r, 0, Math.sin(s.a) * s.r)
        q.setFromEuler(e.set(Math.sin(t * 3.1 + s.k) * 0.14 - p.z * 0.35, t * 0.6 + s.k, Math.cos(t * 2.7 + s.k * 2) * 0.14 + p.x * 0.35))
        l.im.setMatrixAt(i, m.compose(p, q, sc.set(l.w * (1.15 - f * 0.15), l.h * s.h * f, l.w * (1.15 - f * 0.15))))
      })
      l.im.instanceMatrix.needsUpdate = true
    }
    sp.forEach((s, i) => {
      const u = (t * s.v + s.k) % 1
      const r = 0.25 + u * 0.55
      p.set(Math.cos(s.a + u * 3) * r, 0.7 + u * 3.2, Math.sin(s.a + u * 3) * r)
      sparks.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(t * 5, s.a, t * 3)), sc.setScalar(1.3 * (1 - u) + 0.05)))
    })
    sparks.instanceMatrix.needsUpdate = true
  }
  draw(0)
  const used = lights.get(kit) ?? 0
  let light: THREE.PointLight | null = null
  if (used < 3) {
    lights.set(kit, used + 1)
    // Luôn hiện, chỉ đổi cường độ: đổi số đèn sẽ phải biên dịch lại shader.
    light = new THREE.PointLight('#ff8a3c', 0, 16, 1.8)
    kit.root.add(light)
  }
  kit.onTick((t) => {
    const on = shown(g)
    if (light) {
      light.intensity = on ? (22 + Math.sin(t * 11) * 4 + Math.sin(t * 17.3) * 3) * g.scale.x : 0
      if (on) {
        g.getWorldPosition(light.position)
        light.position.y += 1.4 * g.scale.x
        kit.root.worldToLocal(light.position)
      }
    }
    if (on) draw(t)
  })
  return g
}

function makeSmoke(kit: Kit, parent: THREE.Object3D, s: number, at: V3, color = '#5b5753') {
  const N = 16
  const mat = new THREE.MeshLambertMaterial({ transparent: true, opacity: 0.55, depthWrite: false })
  // Mờ dần ở rìa để cụm khói mềm, không lộ hình cầu
  mat.onBeforeCompile = (sh) => {
    sh.fragmentShader = sh.fragmentShader.replace(
      '#include <opaque_fragment>',
      '#include <opaque_fragment>\ngl_FragColor.a *= pow(abs(dot(normalize(vNormal), normalize(vViewPosition))), 2.0);',
    )
  }
  const im = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), mat, N)
  im.position.set(...at)
  im.scale.setScalar(s)
  im.frustumCulled = false
  im.renderOrder = 3
  parent.add(im)
  const seeds = Array.from({ length: N }, (_, i) => ({ k: (i + kit.rand() * 0.6) / N, a: kit.rand() * 6.28, r: 0.75 + kit.rand() * 0.5 }))
  const m = new THREE.Matrix4()
  const q = new THREE.Quaternion()
  const e = new THREE.Euler()
  const p = new THREE.Vector3()
  const sc = new THREE.Vector3()
  const c = new THREE.Color()
  const dark = new THREE.Color(color)
  const pale = new THREE.Color(color).lerp(new THREE.Color('#d8d3ca'), 0.6)
  const draw = (t: number) => {
    seeds.forEach((d, i) => {
      const u = (t * 0.085 + d.k) % 1
      p.set(u * u * 3.4 + Math.sin(d.a + u * 4) * 0.5 * u, u * 8.5, Math.cos(d.a + u * 3) * 0.6 * u)
      const size = (0.4 + u * 1.7) * d.r * Math.min(1, u * 9) * (u > 0.7 ? 1 - ((u - 0.7) / 0.3) ** 1.6 : 1)
      im.setMatrixAt(i, m.compose(p, q.setFromEuler(e.set(d.a, t * 0.15 + d.a, 0)), sc.set(size, size * 0.88, size)))
      im.setColorAt(i, c.lerpColors(dark, pale, Math.min(1, u * 1.4)))
    })
    im.instanceMatrix.needsUpdate = true
    if (im.instanceColor) im.instanceColor.needsUpdate = true
  }
  draw(0)
  kit.onTick((t) => {
    if (shown(im)) draw(t)
  })
}

export function smoke(kit: Kit, x: number, z: number, o: PuffOpts = {}): THREE.Group {
  const g = outer(kit, x, z, Math.max(kit.standY(x, z), WATER) + (o.y ?? 0), { s: o.s })
  makeSmoke(kit, g, 1, [0, 0, 0])
  return g
}

// ───────── Khí tài, xe cộ ─────────

function wheel(b: Bag, x: number, y: number, z: number, r: number, thick: number, tire: string, spokes: string, n = 10) {
  b.geo(new THREE.TorusGeometry(r - thick / 2, thick / 2, 5, 18).rotateY(Math.PI / 2), tire, [x, y, z])
  b.cyl(thick * 0.9, thick * 0.9, thick * 1.6, spokes, [x, y, z], [0, 0, Math.PI / 2])
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    b.beam([x, y, z], [x, y + Math.cos(a) * (r - thick * 0.6), z + Math.sin(a) * (r - thick * 0.6)], thick * 0.2, spokes, thick * 0.2, 4)
  }
}
function tire(b: Bag, x: number, z: number, r: number, w: number) {
  b.cyl(r, r, w, '#26272a', [x, r, z], [0, 0, Math.PI / 2], 14).cyl(r * 0.5, r * 0.5, w * 1.08, '#6a6f5c', [x, r, z], [0, 0, Math.PI / 2], 8)
}

export function cannon(kit: Kit, x: number, z: number, o: PropOpts = {}): THREE.Group {
  const g = outer(kit, x, z, kit.standY(x, z), o)
  const b = new Bag()
  const green = '#5d6547'
  for (const k of [-1, 1]) {
    wheel(b, 0.82 * k, 0.62, 0, 0.62, 0.13, '#3a322b', '#7b6a4b')
    b.beam([0.2 * k, 0.68, 0], [0.62 * k, 0.12, -2.7], 0.1, green, 0.08).box(0.35, 0.3, 0.12, IRON, [0.62 * k, 0.14, -2.75])
    b.box(0.6, 0.95, 0.06, green, [0.42 * k, 1.08, 0.3], [-0.16, 0, 0])
  }
  b.beam([-0.8, 0.62, 0], [0.8, 0.62, 0], 0.08, IRON)
  b.box(0.34, 0.34, 1.3, green, [0, 0.88, 0], [-0.16, 0, 0])
  b.beam([0, 1.0, -0.75], [0, 1.6, 2.7], 0.16, IRON, 0.09, 10).beam([0, 1.55, 2.45], [0, 1.64, 2.95], 0.13, IRON, 0.13, 10)
  b.box(0.34, 0.36, 0.45, IRON, [0, 1.0, -0.75], [-0.16, 0, 0])
  g.add(b.mesh(kit))
  solid(kit, g, 1.4 * g.scale.x)
  return g
}

export function truck(kit: Kit, x: number, z: number, o: PropOpts = {}): THREE.Group {
  const g = outer(kit, x, z, kit.standY(x, z), o)
  const b = new Bag()
  const green = '#5a6646'
  const dark = '#454f38'
  b.box(0.9, 0.22, 6.2, '#2f3230', [0, 0.78, 0])
  b.box(1.25, 0.85, 1.6, green, [0, 1.3, 2.3]).box(1.1, 0.12, 1.55, dark, [0, 1.78, 2.28])
  b.box(1.0, 0.62, 0.06, '#2b2d2b', [0, 1.27, 3.12])
  for (let i = -3; i <= 3; i++) b.box(0.05, 0.6, 0.05, green, [i * 0.14, 1.27, 3.16])
  b.box(2.1, 0.2, 0.18, '#363a35', [0, 0.72, 3.3])
  b.box(1.95, 0.95, 1.35, green, [0, 1.4, 0.95])
  b.box(1.85, 0.62, 1.15, '#7f959b', [0, 2.12, 0.88]).box(2.0, 0.14, 1.45, green, [0, 2.48, 0.88])
  for (const k of [-1, 1]) {
    for (const zz of [1.48, 0.28]) b.box(0.12, 0.7, 0.12, green, [0.92 * k, 2.12, zz])
    b.box(0.46, 0.1, 1.35, dark, [0.88 * k, 1.12, 2.25]).box(0.4, 0.08, 1.1, dark, [0.92 * k, 0.72, 0.95])
    b.cyl(0.15, 0.15, 0.14, '#e8dcb0', [0.78 * k, 1.4, 3.05], [Math.PI / 2, 0, 0])
    tire(b, 0.88 * k, 2.25, 0.5, 0.32)
    tire(b, 0.88 * k, -1.1, 0.5, 0.42)
    tire(b, 0.88 * k, -2.25, 0.5, 0.42)
    b.box(0.08, 0.6, 3.5, WOOD, [1.08 * k, 1.42, -1.65])
  }
  b.box(2.2, 0.12, 3.5, WOOD_DARK, [0, 1.1, -1.65]).box(2.2, 0.6, 0.08, WOOD, [0, 1.42, -3.4])
  awning(b, 2.2, 1.05, 3.5, 1.7, -1.65, '#7a7a55')
  g.add(b.mesh(kit))
  solid(kit, g, 2.2 * g.scale.x)
  return g
}

export function tank(kit: Kit, x: number, z: number, o: PropOpts = {}): THREE.Group {
  const g = outer(kit, x, z, kit.standY(x, z), o)
  const b = new Bag()
  const green = '#59653f'
  const dark = '#465032'
  const slab = (w: number, x0: number, prof: [number, number][], color: string) => {
    const sh = new THREE.Shape(prof.map(([pz, py]) => new THREE.Vector2(-pz, py)))
    b.geo(new THREE.ExtrudeGeometry(sh, { depth: w, bevelEnabled: false }).translate(0, 0, -w / 2).rotateY(Math.PI / 2), color, [x0, 0, 0])
  }
  slab(2, 0, [[-3, 0.6], [-3, 1.35], [2.1, 1.35], [3.15, 0.85], [2.6, 0.45], [-2.6, 0.45]], green)
  for (const k of [-1, 1]) {
    slab(0.58, 1.3 * k, [[-2.5, 0], [2.3, 0], [3.1, 0.55], [2.95, 0.92], [-2.95, 0.92], [-3.1, 0.6]], '#2d2e2b')
    for (let i = 0; i < 5; i++) b.cyl(0.4, 0.4, 0.1, dark, [1.61 * k, 0.45, 1.9 - i * 0.98], [0, 0, Math.PI / 2], 12).cyl(0.14, 0.14, 0.14, '#7d8562', [1.62 * k, 0.45, 1.9 - i * 0.98], [0, 0, Math.PI / 2])
    b.box(0.76, 0.07, 6, green, [1.32 * k, 1.12, 0]).box(0.5, 0.24, 1.5, dark, [1.35 * k, 1.27, -1.6])
    b.cyl(0.26, 0.26, 1.1, dark, [0.65 * k, 1.35, -3.15], [0, 0, Math.PI / 2], 10)
    b.cyl(0.13, 0.13, 0.1, '#e8dcb0', [0.75 * k, 1.28, 2.55], [Math.PI / 2, 0, 0])
  }
  // Tháp pháo bán cầu dẹt
  b.geo(new THREE.SphereGeometry(1, 12, 5, 0, Math.PI * 2, 0, Math.PI / 2), green, [0, 1.33, 0.15], [0, 0, 0], [1.25, 0.88, 1.42])
  b.cyl(0.33, 0.36, 0.22, dark, [0.45, 2.15, -0.2], undefined, 10).cyl(0.33, 0.36, 0.18, dark, [-0.45, 2.13, -0.2], undefined, 10)
  b.box(0.5, 0.4, 0.4, dark, [0, 1.72, 1.4])
  b.beam([0, 1.72, 1.4], [0, 1.98, 6], 0.12, green, 0.085, 10).beam([0, 1.94, 5.4], [0, 1.99, 6.1], 0.14, dark, 0.14, 10)
  b.beam([-0.8, 1.9, -0.6], [-0.85, 4, -0.9], 0.018, '#2b2d2b', 0.01, 3)
  b.beam([0.45, 2.2, 0.1], [0.45, 2.5, 0.1], 0.05, IRON).beam([0.45, 2.48, -0.25], [0.45, 2.56, 0.95], 0.05, IRON)
  g.add(b.mesh(kit))
  solid(kit, g, 2.5 * g.scale.x)
  return g
}

/** Máy bay ném bom cánh xuôi sau, mũi hướng +z, dài khoảng 26 m. */
export function plane(kit: Kit, x: number, z: number, o: PropOpts & { y?: number } = {}): THREE.Group {
  const g = outer(kit, x, z, Math.max(kit.height(x, z), WATER) + (o.y ?? 30), o)
  const b = new Bag()
  const body = '#6f7675'
  const dark = '#4d5453'
  const F = Math.PI / 2
  b.cyl(1.05, 1.05, 14, body, [0, 0, 2], [F, 0, 0], 10)
  b.cyl(0.3, 1.05, 7.6, body, [0, 0.12, -8.8], [-F, 0, 0], 10)
  b.ball(1.05, 1.05, 2.9, body, [0, 0, 9]).box(1.25, 0.42, 1.1, '#273239', [0, 0.74, 9.8], [0.35, 0, 0])
  const fin = (pts: V3[], thick: number, axis: 0 | 1, color: string) => {
    const off = (p: V3, s: number): V3 => (axis ? [p[0], p[1] + s * thick, p[2]] : [p[0] + s * thick, p[1], p[2]])
    const u = pts.map((p) => off(p, 0.5))
    const d = pts.map((p) => off(p, -0.5))
    b.quads([u, d, ...pts.map((_, i) => [u[i]!, u[(i + 1) % 4]!, d[(i + 1) % 4]!, d[i]!])], color)
  }
  for (const k of [-1, 1]) {
    fin([[0.6 * k, 0.7, 6.2], [14 * k, 0.1, -4.2], [14 * k, 0.1, -5.8], [0.6 * k, 0.7, 1]], 0.24, 1, body)
    fin([[0.2 * k, 0.5, -9], [4.6 * k, 0.6, -12], [4.6 * k, 0.6, -13], [0.2 * k, 0.5, -12]], 0.14, 1, body)
    for (const wx of [4.8, 8.8]) {
      const wz = 6.6 - wx * 0.74
      b.box(0.14, 0.7, 1.8, dark, [wx * k, 0, wz - 0.4])
      for (const e of [-0.42, 0.42]) b.cyl(0.42, 0.3, 2.7, dark, [wx * k + e, -0.55, wz + 0.6], [F, 0, 0], 8).cyl(0.3, 0.3, 0.05, '#17191a', [wx * k + e, -0.55, wz + 1.97], [F, 0, 0], 8)
    }
  }
  fin([[0, 0.7, -7.6], [0, 5, -11.6], [0, 5, -13.2], [0, 0.4, -12.2]], 0.18, 0, dark)
  g.add(b.mesh(kit))
  return g
}

/** Xe đạp thồ. */
export function bicycle(kit: Kit, x: number, z: number, o: PropOpts = {}): THREE.Group {
  const g = outer(kit, x, z, kit.standY(x, z), o)
  const b = new Bag()
  const fr = '#38403c'
  wheel(b, 0, 0.36, 0.62, 0.36, 0.06, '#252525', '#a9a596', 12)
  wheel(b, 0, 0.36, -0.58, 0.36, 0.06, '#252525', '#a9a596', 12)
  const f = (a: V3, c: V3, r = 0.025) => b.beam(a, c, r, fr)
  f([0, 0.36, 0.62], [0, 1.0, 0.4]); f([0, 0.85, 0.44], [0, 0.32, -0.08]); f([0, 0.9, 0.42], [0, 0.85, -0.22])
  f([0, 0.32, -0.08], [0, 0.95, -0.25]); f([0, 0.32, -0.08], [0, 0.36, -0.58]); f([0, 0.82, -0.22], [0, 0.36, -0.58])
  f([-0.3, 1.04, 0.36], [0.3, 1.04, 0.36])
  b.box(0.16, 0.07, 0.26, '#4a3324', [0, 0.99, -0.27]).box(0.3, 0.04, 0.7, WOOD, [0, 0.8, -0.6])
  // Hàng thồ hai bên và trên yên, cây tre nối ghi đông
  for (const k of [-1, 1]) {
    b.ball(0.23, 0.4, 0.5, '#b49b6c', [0.28 * k, 0.66, -0.28]).ball(0.19, 0.27, 0.3, '#8c8a5d', [0.24 * k, 0.72, 0.32])
    b.cyl(0.02, 0.02, 0.95, WOOD_DARK, [0.51 * k, 0.66, -0.28], [Math.PI / 2, 0, 0], 4)
  }
  b.ball(0.36, 0.24, 0.52, '#a08656', [0, 1.13, -0.42]).ball(0.28, 0.18, 0.38, '#7b8054', [0, 1.42, -0.46])
  for (const zz of [-0.62, -0.25]) b.box(0.6, 0.62, 0.035, WOOD_DARK, [0, 1.12, zz])
  b.beam([0.28, 1.04, 0.36], [0.95, 1.18, 0.1], 0.028, '#c2a566').beam([0, 0.95, -0.25], [0.12, 1.85, -0.5], 0.028, '#c2a566')
  b.beam([0.05, 0.4, -0.15], [0.42, 0, -0.1], 0.025, WOOD)
  g.add(b.mesh(kit))
  return g
}

// ───────── Con vật ─────────

/** Thân voi dựng bằng Blender (scripts/blender/voi.py), tự đi khi cảnh di chuyển nhóm. */
function riggedElephant(kit: Kit, g: THREE.Group, src: NonNullable<ReturnType<typeof model>>, deco: THREE.Mesh, neck: V3) {
  const fig = cloneRig(src.scene)
  g.add(fig)
  fig.traverse((n) => {
    if (!(n instanceof THREE.Mesh)) return
    n.frustumCulled = false
    n.userData.net = 'voi'
  })
  deco.position.set(neck[0], neck[1] + 0.05, neck[2] + 0.03)
  g.add(deco)
  g.updateMatrixWorld(true)
  fig.getObjectByName('head')?.attach(deco)
  const mixer = new THREE.AnimationMixer(fig)
  const act = (name: string) => {
    const c = src.animations.find((a) => a.name === name)
    return c ? mixer.clipAction(c).play() : null
  }
  const idle = act('dung')
  const walk = act('di')
  walk?.setEffectiveWeight(0)
  mixer.update(kit.rand() * 4)
  const last = g.position.clone()
  let gait = 0
  let still = 1
  kit.onTick((_, dt) => {
    const v = Math.hypot(g.position.x - last.x, g.position.z - last.z)
    last.copy(g.position)
    if (!g.visible) return
    still = v > 1e-4 ? 0 : still + dt
    gait += ((still < 0.12 ? 1 : 0) - gait) * Math.min(1, dt * 6)
    idle?.setEffectiveWeight(1 - gait)
    walk?.setEffectiveWeight(gait)
    // Một vòng bước dài khoảng 1,8 m trong 1,6 giây.
    if (v > 1e-4 && dt > 0) walk?.setEffectiveTimeScale(Math.min(2.2, Math.max(0.6, v / dt / g.scale.x / 1.1)))
    mixer.update(dt)
  })
}

export function animal(kit: Kit, x: number, z: number, o: AnimalOpts = {}): THREE.Group {
  const kind = o.kind ?? 'buffalo'
  const g = outer(kit, x, z, kit.standY(x, z), o)
  const body = new Bag()
  const head = new Bag()
  /** Có mô hình Blender thì phần da voi dựng bằng code bị bỏ, chỉ giữ bành, vải và người cưỡi. */
  const rig = kind === 'elephant' ? model('voi') : undefined
  const deco = rig ? new Bag() : head
  const accent = kit.theme.nhan
  const gold = '#c99a3a'
  const legAt: [number, number, number][] = [] // x, y khớp, z
  let leg: (b: Bag) => void
  let neck: V3
  let radius: number
  const rider = (y: number, rz: number) => {
    const l = o.rider
    if (!l) return
    figure(body, [0, y, rz], { sit: true, row: true, top: l.top ?? '#7c3b2c', bottom: l.bottom ?? '#3a322c', hat: l.hat ?? 'helmet' })
    if (l.hold === 'spear' || l.hold === 'staff' || l.hold === 'flag') {
      body.beam([0.32, y - 0.4, rz + 0.4], [0.36, y + 2.1, rz + 0.5], 0.025, WOOD_DARK)
      if (l.hold === 'flag') body.box(0.03, 0.5, 0.75, accent, [0.36, y + 1.8, rz + 0.1])
      else if (l.hold === 'spear') body.geo(new THREE.ConeGeometry(0.06, 0.3, 4), '#b9bcb8', [0.365, y + 2.25, rz + 0.51])
    } else if (l.hold === 'sword') body.beam([0.3, y + 0.4, rz + 0.45], [0.42, y + 1.35, rz + 0.75], 0.03, '#c3c6c2', 0.012, 4)
  }

  if (kind === 'elephant') {
    const c = '#77736e'
    if (!rig) body.ball(0.98, 1.0, 1.55, c, [0, 2.05, -0.2]).ball(0.86, 0.9, 0.85, c, [0, 1.95, -1.15]).ball(0.82, 0.92, 0.8, c, [0, 2.05, 0.95])
    if (!rig) body.curve([[0, 2.2, -1.9], [0, 1.6, -2.1], [0, 1.0, -2.05]], 0.07, 0.03, c)
    // Bành voi
    body.geo(new THREE.CylinderGeometry(1, 1, 1.5, 12, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2), accent, [0, 2.0, -0.35], [0, 0, 0], [1.05, 1.1, 1])
    for (const k of [-1, 1]) body.box(0.06, 0.6, 1.5, accent, [1.04 * k, 1.72, -0.35]).box(0.1, 0.1, 1.54, gold, [1.05 * k, 1.42, -0.35])
    body.box(1.5, 0.14, 1.5, WOOD_DARK, [0, 3.08, -0.35])
    for (const k of [-1, 1]) {
      body.box(0.07, 0.42, 1.5, WOOD, [0.72 * k, 3.34, -0.35]).box(0.1, 0.08, 1.56, gold, [0.72 * k, 3.57, -0.35])
      body.box(1.5, 0.42, 0.07, WOOD, [0, 3.34, -0.35 + 0.72 * k])
    }
    head.ball(0.66, 0.74, 0.66, c, [0, 0.25, 0.3]).ball(0.42, 0.34, 0.4, c, [0, 0.72, 0.25])
    head.curve([[0, 0.05, 0.8], [0, -0.45, 1.12], [0, -1.0, 1.2], [0, -1.5, 1.2], [0, -1.78, 1.42]], 0.27, 0.1, c, 8)
    for (const k of [-1, 1]) {
      head.curve([[0.32 * k, -0.15, 0.75], [0.42 * k, -0.45, 1.15], [0.42 * k, -0.45, 1.6], [0.36 * k, -0.25, 1.95]], 0.095, 0.025, '#eee3c8')
      head.ball(0.08, 0.6, 0.46, '#6b6662', [0.76 * k, 0.1, -0.02], [0, 0.45 * k, 0.12 * k])
      head.ball(0.045, 0.06, 0.06, '#1d1a18', [0.55 * k, 0.28, 0.68])
    }
    deco.geo(new THREE.ConeGeometry(0.42, 0.75, 3), accent, [0, 0.42, 0.86], [Math.PI - 0.28, Math.PI, 0], [1, 1, 0.3]).ball(0.09, 0.09, 0.06, gold, [0, 0.55, 0.98])
    neck = [0, 2.3, 1.45]
    for (const lx of [-0.52, 0.52]) legAt.push([lx, 1.5, 0.95], [lx, 1.5, -1.2])
    leg = (b) => b.cyl(0.33, 0.27, 1.5, c, [0, -0.75, 0], undefined, 8).cyl(0.29, 0.31, 0.16, '#5d5955', [0, -1.42, 0], undefined, 8)
    rider(3.15, -0.35)
    radius = 1.9
  } else if (kind === 'horse') {
    const c = '#7a4e33'
    const mane = '#2e2320'
    body.ball(0.36, 0.42, 0.78, c, [0, 1.28, 0]).ball(0.36, 0.42, 0.42, c, [0, 1.32, -0.52]).ball(0.33, 0.43, 0.4, c, [0, 1.3, 0.5])
    body.curve([[0, 1.5, -0.88], [0, 1.25, -1.12], [0, 0.7, -1.15]], 0.09, 0.04, mane)
    if (o.rider) body.box(0.76, 0.5, 0.6, accent, [0, 1.42, -0.02]).box(0.42, 0.12, 0.52, WOOD_DARK, [0, 1.74, -0.02])
    head.curve([[0, -0.15, -0.1], [0, 0.32, 0.22], [0, 0.72, 0.42]], 0.28, 0.16, c, 7)
    head.ball(0.15, 0.19, 0.22, c, [0, 0.78, 0.5]).beam([0, 0.76, 0.55], [0, 0.5, 0.95], 0.15, c, 0.09).ball(0.1, 0.1, 0.1, '#4d3225', [0, 0.49, 0.95])
    head.curve([[0, 0.15, -0.14], [0, 0.58, 0.12], [0, 0.95, 0.38]], 0.09, 0.05, mane, 4)
    for (const k of [-1, 1]) head.geo(new THREE.ConeGeometry(0.05, 0.18, 4), c, [0.09 * k, 1.0, 0.42]).ball(0.025, 0.035, 0.035, '#15110f', [0.14 * k, 0.8, 0.6])
    neck = [0, 1.45, 0.68]
    for (const lx of [-0.2, 0.2]) legAt.push([lx, 1.1, 0.55], [lx, 1.1, -0.6])
    leg = (b) => b.cyl(0.13, 0.07, 0.55, c, [0, -0.27, 0]).cyl(0.065, 0.055, 0.5, c, [0, -0.75, 0]).cyl(0.07, 0.085, 0.12, mane, [0, -1.04, 0])
    rider(1.72, -0.02)
    radius = 1
  } else {
    const c = '#4f4a47'
    body.ball(0.55, 0.56, 1.02, c, [0, 1.05, 0]).ball(0.52, 0.54, 0.5, c, [0, 1.08, -0.62]).ball(0.5, 0.58, 0.52, c, [0, 1.12, 0.58])
    body.curve([[0, 1.3, -1.08], [0, 0.95, -1.2], [0, 0.5, -1.18]], 0.05, 0.03, c).ball(0.06, 0.12, 0.06, '#2b2725', [0, 0.42, -1.18])
    head.beam([0, -0.05, -0.2], [0, 0.0, 0.25], 0.32, c, 0.24, 8).ball(0.24, 0.27, 0.26, c, [0, 0.03, 0.32])
    head.beam([0, 0, 0.35], [0, -0.28, 0.78], 0.22, c, 0.14, 7).ball(0.15, 0.11, 0.1, '#332f2d', [0, -0.3, 0.8])
    for (const k of [-1, 1]) {
      head.curve([[0.14 * k, 0.18, 0.25], [0.5 * k, 0.24, 0.12], [0.8 * k, 0.4, -0.12], [0.82 * k, 0.62, -0.4]], 0.085, 0.02, '#2a2624')
      head.ball(0.17, 0.05, 0.08, c, [0.36 * k, 0.05, 0.2], [0, 0, -0.3 * k]).ball(0.03, 0.04, 0.04, '#12100f', [0.2 * k, 0.04, 0.5])
    }
    neck = [0, 1.2, 1.05]
    for (const lx of [-0.3, 0.3]) legAt.push([lx, 0.8, 0.62], [lx, 0.8, -0.68])
    leg = (b) => b.cyl(0.17, 0.1, 0.5, c, [0, -0.25, 0]).cyl(0.09, 0.09, 0.26, '#6b655f', [0, -0.6, 0]).cyl(0.1, 0.12, 0.1, '#2a2624', [0, -0.75, 0])
    rider(1.55, 0)
    radius = 1.1
  }
  g.add(body.mesh(kit))
  if (rig) {
    solid(kit, g, radius * g.scale.x)
    riggedElephant(kit, g, rig, deco.mesh(kit), neck)
    return g
  }
  const headM = head.mesh(kit)
  headM.position.set(...neck)
  g.add(headM)
  const lb = new Bag()
  leg(lb)
  const legM = lb.mesh(kit)
  const legs = legAt.map((p, i) => {
    const m = i ? legM.clone() : legM
    m.position.set(...p)
    g.add(m)
    return m
  })
  solid(kit, g, radius * g.scale.x)
  // Chân tự bước khi cảnh di chuyển con vật
  const ph = kit.rand() * 9
  const last = g.position.clone()
  let gait = 0
  let step = 0
  kit.onTick((t, dt) => {
    if (!g.visible) return
    const v = Math.hypot(g.position.x - last.x, g.position.z - last.z)
    last.copy(g.position)
    gait += ((v > 1e-4 ? 1 : 0) - gait) * Math.min(1, dt * 6)
    step += (Math.min(v, 1) / (g.scale.x * legAt[0]![1])) * 2.4
    legs.forEach((m, i) => {
      m.rotation.x = Math.sin(step + (i === 0 || i === 3 ? 0 : Math.PI)) * 0.42 * gait
    })
    headM.rotation.x = Math.sin(t * 0.9 + ph) * 0.06 + Math.sin(step * 2) * 0.05 * gait
    headM.rotation.y = Math.sin(t * 0.43 + ph) * 0.12
  })
  return g
}
