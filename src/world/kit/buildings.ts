import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Kit } from '../kit'
import type { XZ } from '../types'

export interface HouseOpts { kind?: 'stilt' | 'thatch' | 'tile' | 'shop' | 'french' | 'block'; rot?: number; s?: number }
export interface GateOpts { kind?: 'citadel' | 'three-arch' | 'ngo-mon' | 'village' | 'van-mieu'; rot?: number; s?: number }
export interface WallOpts { kind?: 'earth' | 'stone' | 'bamboo' | 'brick'; h?: number }
export interface TowerOpts { kind?: 'cham' | 'pagoda' | 'flag' | 'watch' | 'modern' | 'crane'; s?: number; rot?: number }
export interface BridgeOpts { width?: number; kind?: 'wood' | 'covered' | 'steel' }

const C = {
  wood: '#6d4932', woodDark: '#4a3226', woodLight: '#94694a', red: '#8c3a2b', bamboo: '#a8975a',
  thatch: '#b1935a', thatchDark: '#8f7444', tile: '#a65a40', tileDark: '#77402f', yin: '#85604c',
  stone: '#a59d8d', stoneDark: '#837b6d', stoneLight: '#c1b9a7', brick: '#a4614a', brickDark: '#7f4838',
  earth: '#a58560', plaster: '#e2d5b8', ochre: '#d6a94f', ochreLight: '#ead09a', imperial: '#d9a53c',
  green: '#4f7f63', shutter: '#4d7568', dark: '#2b2521', concrete: '#c3bcad', concreteDark: '#969084',
  glass: '#6f98a8', glassDark: '#4e7383', steel: '#6d7472', steelDark: '#505756', bronze: '#8c7040', bronzeLight: '#b8975a',
  gold: '#d9b45c', crane: '#d08a35', glow: '#ffcf82',
}

interface RoofOpts { tw?: number; td?: number; lift?: number; ridge?: string; ribs?: number; horns?: boolean }
interface Opening { x: number; w: number; h: number; square?: boolean }

/** Gom hình theo màu rồi gộp, nên mỗi công trình chỉ còn vài mesh. Màu bắt đầu bằng "*" là phát sáng. */
class Builder {
  readonly group = new THREE.Group()
  private parts = new Map<string, THREE.BufferGeometry[]>()
  constructor(private kit: Kit, private x: number, private z: number, private rot = 0, private s = 1) {}

  geo(g: THREE.BufferGeometry, c: string, x = 0, y = 0, z = 0) {
    const n = g.index ? g.toNonIndexed() : g
    n.deleteAttribute('uv')
    n.translate(x, y, z)
    const list = this.parts.get(c)
    if (list) list.push(n)
    else this.parts.set(c, [n])
  }
  box(w: number, h: number, d: number, c: string, x = 0, y = 0, z = 0) {
    this.geo(new THREE.BoxGeometry(w, h, d), c, x, y + h / 2, z)
  }
  /** Khối chữ nhật thót dần lên trên. */
  taper(w: number, h: number, d: number, k: number, c: string, x = 0, y = 0, z = 0) {
    const g = new THREE.BoxGeometry(w, h, d)
    batter(g, -h / 2, h, k)
    this.geo(g, c, x, y + h / 2, z)
  }
  cyl(rt: number, rb: number, h: number, c: string, x = 0, y = 0, z = 0, seg = 8, ry = 0) {
    this.geo(new THREE.CylinderGeometry(rt, rb, h, seg).rotateY(ry), c, x, y + h / 2, z)
  }
  bar(a: number[], b: number[], t: number, c: string) {
    const p = new THREE.Vector3(...(a as [number, number, number]))
    const v = new THREE.Vector3(...(b as [number, number, number])).sub(p)
    const g = new THREE.BoxGeometry(t, v.length(), t)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v.clone().normalize()))
    p.addScaledVector(v, 0.5)
    this.geo(g, c, p.x, p.y, p.z)
  }
  /** Mặt cong: u chạy -1..1, v chạy 0..1. */
  sheet(nu: number, nv: number, c: string, f: (u: number, v: number, i: number) => [number, number, number], x = 0, y = 0, z = 0) {
    const pos: number[] = []
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const p = (a: number, b: number) => f((a / nu) * 2 - 1, b / nv, a)
      const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)] as const
      pos.push(...q[0], ...q[1], ...q[2], ...q[0], ...q[2], ...q[3])
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    g.computeVertexNormals()
    this.geo(g, c, x, y, z)
  }
  /** Mái bốn phía, đầu đao cong lên. tw, td là cạnh chữ nhật ở đỉnh mái. */
  hip(w: number, d: number, h: number, c: string, x: number, y: number, z: number, o: RoofOpts = {}) {
    const { td = 0, lift = 0.6, ridge = C.tileDark } = o
    const tw = o.tw ?? Math.max(0, w - d * 0.8)
    const pt = (cx: number, cz: number, ex: number, ez: number, u: number, v: number, bump: number): [number, number, number] => {
      const k = 1 + 0.05 * u ** 4 * v
      return [(cx + (ex - cx) * v) * k, h * (1 - v) ** 1.45 + lift * u ** 4 * v * v + bump, (cz + (ez - cz) * v) * k]
    }
    for (const sg of [1, -1]) {
      const nx = Math.max(6, 2 * Math.round(w / (o.ribs ?? 0.9)))
      const nz = Math.max(6, 2 * Math.round(d / (o.ribs ?? 0.9)))
      const rib = (i: number, n: number) => (i % 2 && i !== n ? 0.07 : 0)
      const front = (u: number, v: number, i: number) => pt((u * tw) / 2, (sg * td) / 2, (u * w) / 2, (sg * d) / 2, u, v, rib(i, nx))
      const side = (u: number, v: number, i: number) => pt((sg * tw) / 2, (u * td) / 2, (sg * w) / 2, (u * d) / 2, u, v, rib(i, nz))
      this.sheet(nx, 4, c, front, x, y, z)
      this.sheet(nz, 4, c, side, x, y, z)
      // Diềm mái
      this.sheet(nx, 1, ridge, (u, v) => { const p = pt(0, 0, (u * w) / 2, (sg * d) / 2, u, 1, 0); p[1] -= v * 0.17; return p }, x, y, z)
      this.sheet(nz, 1, ridge, (u, v) => { const p = pt(0, 0, (sg * w) / 2, (u * d) / 2, u, 1, 0); p[1] -= v * 0.17; return p }, x, y, z)
      for (const su of [1, -1]) {
        let prev = pt((su * tw) / 2, (sg * td) / 2, (su * w) / 2, (sg * d) / 2, 1, 0, 0.06)
        for (let j = 1; j <= 4; j++) {
          const q = pt((su * tw) / 2, (sg * td) / 2, (su * w) / 2, (sg * d) / 2, 1, j / 4, 0.06)
          this.bar(prev.map((n, i) => n + [x, y, z][i]!), q.map((n, i) => n + [x, y, z][i]!), 0.17, ridge)
          prev = q
        }
      }
    }
    if (tw > 0.3 && td === 0) {
      this.box(tw + 0.2, 0.32, 0.28, ridge, x, y + h - 0.08, z)
      if (o.horns !== false) for (const sg of [1, -1]) this.bar([x + (sg * tw) / 2, y + h, z], [x + sg * (tw / 2 + 0.3), y + h + 0.6, z], 0.2, ridge)
    }
  }
  /** Mái hai dốc, sống mái dọc trục x. sag > 0: sống mái võng, hai đầu vút lên như mũi thuyền. */
  gable(w: number, d: number, h: number, c: string, x: number, y: number, z: number, o: { sag?: number; over?: number; lift?: number; ridge?: string; ribs?: number; nu?: number } = {}) {
    const { sag = 0, over = 0, lift = 0.15, ridge = C.tileDark, ribs = 0.8 } = o
    const nu = o.nu ?? 2 * Math.round(w / ribs)
    const f = (sg: number, u: number, v: number, i: number): [number, number, number] => [
      (u * w) / 2 + u * over * (1 - v),
      h * (1 - v) ** 1.2 + sag * Math.abs(u) ** 2.4 * (1 - v * 0.75) + lift * u ** 4 * v + (i % 2 ? 0.06 : 0),
      (sg * v * d) / 2,
    ]
    for (const sg of [1, -1]) {
      this.sheet(nu, 4, c, (u, v, i) => f(sg, u, v, i), x, y, z)
      this.sheet(nu, 1, ridge, (u, v) => { const p = f(sg, u, 1, 0); p[1] -= v * 0.16; return p }, x, y, z)
      // Bờ chảy ở hai đầu hồi
      for (const su of [1, -1]) for (let j = 0; j < 4; j++) {
        const a = f(sg, su, j / 4, 0)
        const b = f(sg, su, (j + 1) / 4, 0)
        this.bar([a[0] + x, a[1] + y, a[2] + z], [b[0] + x, b[1] + y, b[2] + z], 0.17, ridge)
      }
    }
    for (let i = 0; i < 8; i++) {
      const a = f(1, i / 4 - 1, 0, 0)
      const b = f(1, (i + 1) / 4 - 1, 0, 0)
      this.bar([a[0] + x, a[1] + y + 0.06, z], [b[0] + x, b[1] + y + 0.06, z], 0.24, ridge)
    }
  }
  /** Tam giác đầu hồi. */
  pediment(d: number, h: number, c: string, x: number, y: number, z = 0) {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, d / 2, 0, 0, -d / 2, 0, h, 0], 3))
    g.computeVertexNormals()
    this.geo(g, c, x, y, z)
  }
  /** Khối xây có vòm cửa xuyên qua theo trục z; phần đặc tự chặn người chơi. */
  arches(w: number, h: number, d: number, open: Opening[], c: string, x = 0, y = 0, z = 0, o: { k?: number; trim?: string; solid?: boolean } = {}) {
    const sh = new THREE.Shape()
    sh.moveTo(-w / 2, 0)
    const list = [...open].sort((a, b) => a.x - b.x)
    let left = -w / 2
    for (const q of list) {
      const r = q.w / 2
      const spring = q.square ? q.h : q.h - r
      sh.lineTo(q.x - r, 0)
      sh.lineTo(q.x - r, spring)
      if (q.square) sh.lineTo(q.x + r, spring)
      else sh.absarc(q.x, spring, r, Math.PI, 0, true)
      sh.lineTo(q.x + r, 0)
      if (o.solid !== false) this.fill(x + left, x + q.x - r, z - d / 2, z + d / 2)
      left = q.x + r
      if (o.trim && !q.square) for (const sg of [1, -1]) {
        const ring = new THREE.Shape()
        ring.absarc(0, 0, r + 0.35, 0, Math.PI, false)
        ring.absarc(0, 0, r, Math.PI, 0, true)
        const rg = new THREE.ExtrudeGeometry(ring, { depth: 0.16, bevelEnabled: false, curveSegments: 8 })
        this.geo(rg, o.trim, x + q.x, y + spring, z + sg * (d / 2) * (1 - (o.k ?? 0) * 0.5) - 0.08)
      }
    }
    if (o.solid !== false) this.fill(x + left, x + w / 2, z - d / 2, z + d / 2)
    sh.lineTo(w / 2, 0)
    sh.lineTo(w / 2, h)
    sh.lineTo(-w / 2, h)
    sh.closePath()
    const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, curveSegments: 8 }).translate(0, 0, -d / 2)
    if (o.k) batter(g, 0, h, o.k, true)
    this.geo(g, c, x, y, z)
  }
  /** Lan can lỗ châu mai quanh hình chữ nhật. */
  merlons(w: number, d: number, y: number, c: string, x = 0, z = 0) {
    for (const sg of [1, -1]) {
      this.box(w, 0.45, 0.35, c, x, y, z + (sg * d) / 2)
      this.box(0.35, 0.45, d, c, x + (sg * w) / 2, y, z)
      const n = Math.max(2, Math.round(w / 1.5))
      for (let i = 0; i <= n; i++) this.box(0.75, 0.45, 0.36, c, x - w / 2 + (i * w) / n, y + 0.45, z + (sg * d) / 2)
      const m = Math.max(2, Math.round(d / 1.5))
      for (let i = 1; i < m; i++) this.box(0.36, 0.45, 0.75, c, x + (sg * w) / 2, y + 0.45, z - d / 2 + (i * d) / m)
    }
  }
  columns(w: number, d: number, nx: number, nz: number, h: number, r: number, c: string, y: number, x = 0, z = 0) {
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue
      this.cyl(r, r * 1.1, h, c, x - w / 2 + (i * w) / (nx - 1), y, z - d / 2 + (j * d) / (nz - 1), 7)
    }
  }
  world(lx: number, lz: number): XZ {
    const c = Math.cos(this.rot) * this.s
    const n = Math.sin(this.rot) * this.s
    return [this.x + lx * c + lz * n, this.z - lx * n + lz * c]
  }
  block(lx: number, lz: number, r: number) {
    const [x, z] = this.world(lx, lz)
    this.kit.block(x, z, r * this.s)
  }
  /** Phủ kín hình chữ nhật bằng các vòng chặn. */
  fill(x0: number, x1: number, z0: number, z1: number) {
    const w = x1 - x0
    const d = z1 - z0
    const r = Math.min(w, d) / 2
    if (r <= 0.05) return
    const rr = Math.min(r, 1.6)
    const nx = Math.max(1, Math.ceil((w - 2 * rr) / (rr * 1.3)) + 1)
    const nz = Math.max(1, Math.ceil((d - 2 * rr) / (rr * 1.3)) + 1)
    for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
      if (i > 0 && i < nx - 1 && j > 0 && j < nz - 1) continue
      this.block(nx === 1 ? (x0 + x1) / 2 : x0 + rr + (i * (w - 2 * rr)) / (nx - 1), nz === 1 ? (z0 + z1) / 2 : z0 + rr + (j * (d - 2 * rr)) / (nz - 1), rr)
    }
  }
  done(y = 0): THREE.Group {
    for (const [key, list] of this.parts) {
      const glow = key.startsWith('*')
      const c = glow ? key.slice(1) : key
      const g = mergeGeometries(list)
      const m = new THREE.Mesh(g, this.kit.mat(c, glow ? { emissive: c } : {}))
      m.castShadow = !glow
      m.receiveShadow = !glow
      this.group.add(m)
    }
    this.group.rotation.y = this.rot
    this.group.scale.setScalar(this.s)
    return this.kit.add(this.group, this.x, this.z, y)
  }
}

/** Thu nhỏ dần theo chiều cao. onlyZ: chỉ thót theo z để vòm cửa không méo. */
function batter(g: THREE.BufferGeometry, y0: number, h: number, k: number, onlyZ = false) {
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const f = 1 - (k * (p.getY(i) - y0)) / h
    if (!onlyZ) p.setX(i, p.getX(i) * f)
    p.setZ(i, p.getZ(i) * f)
  }
}

export function house(kit: Kit, x: number, z: number, o: HouseOpts = {}): THREE.Group {
  const b = new Builder(kit, x, z, o.rot, o.s)
  switch (o.kind ?? 'tile') {
    case 'stilt': {
      const W = 8
      for (const px of [-3.4, 0, 3.4]) for (const pz of [-1.9, 1.9]) b.cyl(0.17, 0.2, 5, C.woodDark, px, -0.8, pz, 6)
      b.box(W + 0.6, 0.22, 5, C.wood, 0, 1.9)
      b.box(W - 1.2, 1.9, 3.7, C.woodLight, 0, 2.12)
      for (let i = -3; i <= 3; i++) if (i) b.box(0.12, 1.9, 3.82, C.wood, i * 1.05, 2.12)
      b.box(1.1, 1.6, 0.1, C.dark, 0, 2.12, 1.88)
      for (const sg of [1, -1]) b.box(W + 0.4, 0.1, 0.1, C.bamboo, 0, 2.75, sg * 2.4)
      // Mái cong hình thuyền
      b.gable(W, 5.8, 3, C.thatch, 0, 3.75, 0, { sag: 1.7, over: 1.9, lift: 0.35, ridge: C.thatchDark, nu: 16 })
      for (const sg of [1, -1]) {
        b.pediment(3.7, 2.9, C.wood, sg * 3.4, 4)
        b.bar([sg * 5.8, 8.3, 0], [sg * 6.7, 9.2, 0], 0.16, C.woodDark)
      }
      // Thang
      for (const sg of [1, -1]) b.bar([sg * 0.45, 0, 4], [sg * 0.45, 2.1, 2.4], 0.12, C.wood)
      for (let i = 1; i < 6; i++) b.box(0.9, 0.08, 0.14, C.woodLight, 0, i * 0.35, 4 - i * 0.27)
      b.fill(-3.9, 3.9, -2.3, 2.3)
      break
    }
    case 'thatch': {
      b.box(7, 1, 4.8, C.earth, 0, -0.75)
      b.box(6, 2.2, 3.6, '#c2a077', 0, 0.25)
      for (const px of [-2.9, -1, 1, 2.9]) b.cyl(0.1, 0.11, 2.3, C.bamboo, px, 0.2, 2.25, 6)
      b.box(1.1, 1.8, 0.12, C.woodDark, 0, 0.25, 1.8)
      for (const sg of [1, -1]) b.box(1, 0.8, 0.12, C.bamboo, sg * 1.9, 1.1, 1.8)
      b.hip(8, 5.9, 2.7, C.thatch, 0, 2.15, 0, { tw: 4.2, lift: -0.1, ridge: C.thatchDark, ribs: 1.1 })
      b.fill(-3.1, 3.1, -1.9, 2.1)
      break
    }
    case 'tile': {
      b.box(9.6, 1.2, 6.2, C.stone, 0, -0.8)
      b.box(2.4, 0.2, 0.7, C.stoneLight, 0, 0, 3.4)
      b.box(8.4, 2.7, 4, C.plaster, 0, 0.4, -0.5)
      for (let i = 0; i < 6; i++) b.cyl(0.14, 0.16, 2.8, C.red, -4 + i * 1.6, 0.4, 2.4, 7)
      b.box(8.4, 0.22, 0.2, C.red, 0, 2.95, 2.4)
      for (const px of [-3.2, -1.6, 0, 1.6, 3.2]) {
        b.box(1.36, 2.3, 0.1, C.wood, px, 0.4, 1.52)
        b.box(0.06, 2.3, 0.14, C.woodDark, px, 0.4, 1.53)
        b.box(1.2, 0.5, 0.13, C.woodLight, px, 1.95, 1.53)
      }
      b.hip(11, 7.6, 2.8, C.tile, 0, 3, 0, { tw: 5.4, lift: 0.75 })
      b.fill(-4.4, 4.4, -2.6, 2.7)
      break
    }
    case 'shop': {
      b.box(6, 0.9, 7, C.stone, 0, -0.7)
      b.box(5.6, 5.2, 6.4, C.ochre, 0, 0.2)
      b.box(5, 2.3, 0.14, C.wood, 0, 0.2, 3.22)
      for (let i = 0; i <= 8; i++) b.box(0.07, 2.3, 0.2, C.woodDark, -2.5 + i * 0.625, 0.2, 3.24)
      b.box(1.3, 2.1, 0.18, C.dark, 0, 0.2, 3.25)
      b.sheet(12, 2, C.yin, (u, v, i) => [u * 3, -v * 0.65 + (i % 2 ? 0.06 : 0), v * 1.3], 0, 3.2, 3.2)
      b.box(2.4, 0.5, 0.1, kit.theme.nhan, 0, 2.6, 3.42)
      b.box(5.2, 0.12, 0.9, C.woodDark, 0, 3.4, 3.5)
      for (let i = 0; i <= 8; i++) b.box(0.07, 0.7, 0.07, C.wood, -2.5 + i * 0.625, 3.5, 3.9)
      b.box(5.2, 0.08, 0.1, C.wood, 0, 4.2, 3.9)
      for (const px of [-1.6, 0, 1.6]) {
        b.box(1, 1.5, 0.1, C.shutter, px, 3.55, 3.22)
        b.box(0.06, 1.5, 0.14, C.dark, px, 3.55, 3.23)
      }
      b.gable(6.2, 8.4, 2, C.yin, 0, 5.2, 0, { ribs: 0.6 })
      for (const sg of [1, -1]) {
        b.pediment(6.4, 1.8, C.ochre, sg * 2.8, 5.4)
        b.bar([sg * 1.9, 3.2, 4.3], [sg * 1.9, 2.95, 4.3], 0.04, C.dark)
        b.geo(new THREE.SphereGeometry(0.27, 8, 6), '*#e0603a', sg * 1.9, 2.7, 4.3)
      }
      b.fill(-2.8, 2.8, -3.2, 3.3)
      break
    }
    case 'french': {
      b.box(11.4, 1.3, 8, C.stone, 0, -0.6)
      b.box(10.6, 6.2, 7, C.ochre, 0, 0.7)
      b.box(3.6, 6.1, 1, C.ochreLight, 0, 0.7, 3.6)
      for (const y of [3.7, 6.7]) b.box(11, 0.25, 7.5, C.ochreLight, 0, y)
      for (const px of [-5.2, 5.2]) b.box(0.5, 6.2, 7.2, C.ochreLight, px, 0.7)
      for (const px of [-4.1, -2.6, 2.6, 4.1]) for (const y of [1.3, 4.3]) {
        b.box(1.2, 2, 0.12, C.ochreLight, px, y - 0.1, 3.52)
        b.box(0.98, 1.75, 0.16, C.shutter, px, y, 3.54)
        b.box(0.05, 1.75, 0.2, C.dark, px, y, 3.54)
      }
      for (const sg of [1, -1]) for (const pz of [-2, 0, 2]) for (const y of [1.3, 4.3]) b.box(0.16, 1.75, 1, C.shutter, sg * 5.45, y, pz)
      b.arches(3.4, 3, 0.3, [{ x: 0, w: 1.6, h: 2.6 }], C.ochreLight, 0, 0.7, 4.2, { solid: false })
      b.box(1.6, 2.6, 0.1, C.woodDark, 0, 0.7, 4.12)
      b.box(1.2, 1.9, 0.14, C.shutter, 0, 4.3, 4.12)
      b.box(3.4, 0.15, 1.1, C.ochreLight, 0, 3.95, 4.6)
      for (let i = 0; i <= 6; i++) b.box(0.08, 0.7, 0.08, C.dark, -1.5 + i * 0.5, 4.1, 5.05)
      b.box(3.1, 0.07, 0.09, C.dark, 0, 4.8, 5.05)
      for (let i = 0; i < 4; i++) b.box(2.8, 0.18, 0.4, C.stoneLight, 0, i * 0.18, 5.5 - i * 0.35)
      b.hip(12, 9.6, 2.5, C.tile, 0, 6.95, 0, { tw: 6, lift: 0, horns: false })
      b.box(0.7, 1.6, 0.7, C.brick, 3, 8.2, -1)
      b.fill(-5.3, 5.3, -3.5, 4.1)
      break
    }
    case 'block': {
      const W = 16
      b.box(W + 0.6, 1, 8.4, C.concreteDark, 0, -0.7)
      b.box(W, 15, 7.4, C.concrete, 0, 0.3)
      for (let f = 0; f < 5; f++) {
        const y = 0.3 + f * 3
        b.box(W + 0.3, 0.22, 8.4, C.concreteDark, 0, y + 2.85, 0.3)
        for (let i = 0; i < 6; i++) {
          const px = -6.65 + i * 2.66
          b.box(2, 1.9, 0.1, (f * 5 + i * 3) % 7 === 0 ? `*${C.glow}` : C.glassDark, px, y + 0.7, 3.72)
          b.box(0.12, 1.9, 0.16, C.concrete, px, y + 0.7, 3.74)
          if (f) b.box(2.3, 0.9, 0.12, [C.ochreLight, C.green, C.concreteDark, C.ochre][(f * 3 + i * 5) % 4]!, px, y, 4.42)
          if (f && (i + f) % 3 === 0) b.box(1.5, 0.75, 0.05, i % 2 ? kit.theme.nhan : C.plaster, px, y + 1.1, 4.46)
          b.box(1.2, 1.2, 0.1, C.glassDark, px, y + 1, -3.72)
        }
      }
      for (let i = 0; i <= 6; i++) b.box(0.18, 15, 8.2, C.concrete, -8 + i * 2.66, 0.3, 0.3)
      b.box(2, 2.3, 0.3, C.shutter, 0, 0.3, 4.3)
      b.box(3, 2, 3, C.concreteDark, -4, 15.3, -1)
      b.cyl(1, 1, 1.6, C.steel, 4, 15.3, -1, 10)
      b.fill(-8, 8, -3.8, 4.4)
      break
    }
  }
  return b.done()
}

/** Lầu gỗ hai tầng mái trên mặt thành. */
function pavilion(b: Builder, w: number, d: number, y: number, c1: string, c2: string, ridge: string) {
  b.box(w + 0.6, 0.35, d + 0.6, C.stoneLight, 0, y)
  b.box(w - 1.6, 2.7, d - 1.6, C.red, 0, y + 0.35)
  b.columns(w, d, Math.round(w / 2) + 1, 3, 2.7, 0.16, C.woodDark, y + 0.35)
  for (const sg of [1, -1]) for (let i = 0; i < Math.round(w / 2) - 1; i++) b.box(1.2, 1.9, 0.1, C.woodLight, -w / 2 + 2 + i * 2, y + 0.45, sg * (d / 2 - 0.78))
  b.hip(w + 2.6, d + 2.6, 1.6, c1, 0, y + 2.9, 0, { tw: w - 1.6, td: d - 1.6, lift: 0.75, ridge })
  b.box(w - 1.8, 1.7, d - 1.8, C.red, 0, y + 4.2)
  b.box(w - 2.4, 0.7, d - 1.7, C.gold, 0, y + 4.85)
  b.hip(w + 0.8, d + 0.8, 2.3, c2, 0, y + 5.7, 0, { tw: Math.max(2, w - d * 0.7), lift: 0.8, ridge })
}

export function gate(kit: Kit, x: number, z: number, o: GateOpts = {}): THREE.Group {
  const b = new Builder(kit, x, z, o.rot, o.s)
  switch (o.kind ?? 'citadel') {
    case 'citadel':
      b.arches(17, 5.4, 7, [{ x: 0, w: 4.4, h: 4.2 }], C.brick, 0, 0, 0, { k: 0.12, trim: C.stoneLight })
      for (const sg of [1, -1]) {
        b.box(6.45, 1.1, 7.3, C.stone, sg * 5.45, -0.5)
        b.box(1.2, 5.6, 7.3, C.stone, sg * 8.2, -0.2)
      }
      b.box(17.4, 0.35, 6.6, C.stoneLight, 0, 5.4)
      b.merlons(17, 6.2, 5.75, C.brickDark)
      pavilion(b, 8, 4.2, 5.75, C.tile, C.tile, C.tileDark)
      break
    case 'three-arch': {
      const open = [{ x: -8, w: 4.4, h: 5 }, { x: 0, w: 5.6, h: 6.2 }, { x: 8, w: 4.4, h: 5 }]
      b.arches(26, 8, 8, open, C.stone, 0, 0, 0, { k: 0.1, trim: C.stoneLight })
      // Mạch đá phiến lớn
      for (const sg of [1, -1]) {
        for (const [y, h] of [[1.3, 0.1], [2.7, 0.1], [4.1, 0.1]] as const) for (const [a, e] of [[-13, -10.25], [-5.75, -2.85], [2.85, 5.75], [10.25, 13]] as const)
          b.box(e - a, h, 0.12, C.stoneDark, (a + e) / 2, y, sg * (4 * (1 - 0.1 * y / 8)))
        for (const px of [-12, -11, -4.8, -3.7, 3.9, 4.9, 11.2, 12.2]) b.box(0.1, 1.3, 0.12, C.stoneDark, px, (Math.abs(px * 7) | 0) % 2 ? 0 : 1.4, sg * 3.97)
      }
      b.box(26.3, 0.5, 7.5, C.stoneLight, 0, 7.9)
      for (const sg of [1, -1]) b.box(26, 0.7, 0.6, C.stoneDark, 0, 8.4, sg * 3.3)
      for (const [px, w] of [[-9, 3], [-3, 2], [5, 4], [11, 2]] as const) b.box(w, 0.3, 1.6, '#75845a', px, 8.38, 0.8)
      break
    }
    case 'ngo-mon': {
      b.arches(17, 5.6, 7, [{ x: 0, w: 4.4, h: 4.3 }, { x: -5, w: 2.8, h: 3.7 }, { x: 5, w: 2.8, h: 3.7 }], C.brick, 0, 0, 0, { trim: C.stoneLight })
      for (const sg of [1, -1]) {
        b.arches(5, 5.6, 15, [{ x: 0, w: 2.6, h: 3.5 }], C.brick, sg * 11, 0, 4, { trim: C.stoneLight, solid: false })
        b.box(2.6, 3.5, 0.2, C.dark, sg * 11, 0, 7)
        b.fill(sg * 11 - 2.5, sg * 11 + 2.5, -3.5, 11.5)
        b.box(5.4, 0.35, 15.4, C.stoneLight, sg * 11, 5.6, 4)
        b.merlons(5, 15, 5.95, C.stoneLight, sg * 11, 4)
        // Lầu cánh
        b.columns(3.4, 9, 2, 5, 2.6, 0.13, C.red, 5.95, sg * 11, 3.5)
        b.box(2.2, 2.5, 7.6, C.red, sg * 11, 5.95, 3.5)
        b.hip(5.2, 11, 1.8, C.green, sg * 11, 8.45, 3.5, { tw: 0.3, td: 6.5, lift: 0.6, ridge: C.imperial })
        b.box(0.35, 0.3, 6.7, C.imperial, sg * 11, 10.15, 3.5)
        b.columns(2.4, 2.4, 2, 2, 1.6, 0.12, C.red, 9.4, sg * 11, 9)
        b.box(1.7, 1.6, 1.7, C.gold, sg * 11, 9.4, 9)
        b.hip(3.9, 3.9, 1.5, C.green, sg * 11, 10.9, 9, { tw: 0, lift: 0.5, ridge: C.imperial })
      }
      b.box(17, 0.35, 7.4, C.stoneLight, 0, 5.6)
      b.merlons(16.8, 7, 5.95, C.stoneLight)
      pavilion(b, 11, 4.6, 5.95, C.green, C.imperial, C.imperial)
      break
    }
    case 'village':
      b.arches(6.4, 4.6, 1.5, [{ x: 0, w: 3.8, h: 3.7 }], C.plaster, 0, 0, 0, { trim: C.brick })
      for (const sg of [1, -1]) {
        b.box(1, 5.2, 1.9, C.brick, sg * 3.1, -0.4)
        b.box(1.25, 0.25, 2.1, C.stoneLight, sg * 3.1, 4.8)
        b.hip(1.4, 1.4, 0.9, C.tile, sg * 3.1, 5.05, 0, { tw: 0, lift: 0.2 })
        b.box(4, 2.2, 0.6, C.brick, sg * 5.5, -0.4)
        b.box(4.2, 0.2, 0.85, C.tileDark, sg * 5.5, 1.8)
        b.fill(sg * 5.5 - 2, sg * 5.5 + 2, -0.4, 0.4)
      }
      b.box(3.2, 0.7, 1.6, kit.theme.nhan, 0, 3.8)
      b.box(3.6, 1, 1.2, C.plaster, 0, 4.6)
      b.hip(5.4, 2.7, 1.3, C.tile, 0, 5.5, 0, { tw: 3, lift: 0.5 })
      break
    case 'van-mieu':
      b.arches(8, 4.8, 5, [{ x: 0, w: 4, h: 3.8 }], C.plaster, 0, 0, 0, { trim: C.brick })
      b.box(8.5, 0.3, 5.5, C.brick, 0, 4.7)
      b.merlons(8, 5, 5, C.stoneLight)
      b.arches(5, 2.9, 3, [{ x: 0, w: 1.7, h: 2.2 }], C.plaster, 0, 5, 0, { trim: C.brick, solid: false })
      b.hip(7.2, 5, 1.1, C.tile, 0, 7.7, 0, { tw: 4.4, td: 2.4, lift: 0.7 })
      b.box(4.2, 0.9, 2.2, C.red, 0, 8.5)
      b.hip(6, 3.9, 1.7, C.tile, 0, 9.3, 0, { tw: 3.2, lift: 0.7 })
      for (const sg of [1, -1]) {
        for (const pz of [2.6, -2.6]) b.box(0.6, 5, 0.6, C.brick, sg * 3.8, -0.3, pz)
        b.arches(4.6, 3.6, 1.4, [{ x: 0, w: 2, h: 2.6 }], C.plaster, sg * 6.4, 0, 0, { trim: C.brick })
        b.hip(5.4, 2.6, 1.2, C.tile, sg * 6.4, 3.6, 0, { tw: 3, lift: 0.45 })
        b.box(0.8, 5, 0.8, C.stoneLight, sg * 9.2, -0.3)
        b.cyl(0, 0.5, 0.9, C.brick, sg * 9.2, 4.7, 0, 4, Math.PI / 4)
        b.fill(sg * 9.2 - 0.6, sg * 9.2 + 0.6, -0.6, 0.6)
      }
      break
  }
  return b.done()
}

export function wall(kit: Kit, from: XZ, to: XZ, o: WallOpts = {}): THREE.Group {
  const kind = o.kind ?? 'stone'
  const h = o.h ?? { earth: 2.6, stone: 4, bamboo: 2.4, brick: 3 }[kind]
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const L = Math.hypot(dx, dz) || 0.1
  const cx = (from[0] + to[0]) / 2
  const cz = (from[1] + to[1]) / 2
  const b = new Builder(kit, cx, cz, Math.atan2(-dz, dx))
  const base = kit.height(cx, cz)
  const thick = { earth: Math.max(2, h), stone: 1.8, bamboo: 0.4, brick: 0.7 }[kind]
  const n = Math.max(1, Math.round(L / 3))
  const w = L / n
  for (let i = 0; i < n; i++) {
    const lx = -L / 2 + (i + 0.5) * w
    const y = kit.height(...b.world(lx, 0)) - base
    if (kind === 'earth') {
      const g = new THREE.BoxGeometry(w + 0.15, h + 0.6, thick)
      batter(g, -(h + 0.6) / 2, h + 0.6, 0.5, true)
      b.geo(g, C.earth, lx, y + h / 2 - 0.3 + (i % 2) * 0.08)
      b.box(w + 0.1, 0.16, thick * 0.5, '#83895a', lx, y + h)
    } else if (kind === 'bamboo') {
      const m = Math.max(2, Math.round(w / 0.32))
      for (let k = 0; k < m; k++) {
        const v = ((i * 7 + k * 5) % 6) * 0.07
        const px = lx - w / 2 + ((k + 0.5) * w) / m
        b.cyl(0.09, 0.11, h + v + 0.4, k % 3 ? C.bamboo : '#8b8450', px, y - 0.4, 0, 5)
        b.cyl(0, 0.09, 0.35, C.woodLight, px, y + h + v, 0, 5)
      }
      for (const k of [0.3, 0.75]) b.box(w + 0.05, 0.12, 0.3, C.wood, lx, y + h * k)
    } else {
      const [body, foot, cap] = kind === 'stone' ? [C.stone, C.stoneDark, C.stoneLight] : [C.brick, C.brickDark, C.stoneLight]
      const g = new THREE.BoxGeometry(w + 0.02, h + 0.6, thick)
      batter(g, -(h + 0.6) / 2, h + 0.6, 0.15, true)
      b.geo(g, body, lx, y + h / 2 - 0.3)
      b.box(w + 0.02, 1, thick + 0.12, foot, lx, y - 0.6)
      b.box(w + 0.02, 0.2, thick + 0.1, cap, lx, y + h)
      if (kind === 'stone') {
        for (const k of [-0.25, 0.25]) for (const sg of [1, -1]) b.box(w * 0.3, 0.6, 0.4, body, lx + k * w, y + h + 0.2, sg * (thick / 2 - 0.2))
        for (let k = 0; k < 3; k++) for (const sg of [1, -1]) b.box(0.9, 0.45, 0.1, k % 2 ? foot : cap, lx - w / 2 + 0.6 + ((i * 3 + k * 4) % 5) * 0.45, y + 0.8 + k * (h - 1.4) / 3, sg * (thick / 2) * (1 - 0.13 * (k + 1) / 3))
      } else b.box(0.45, h + 0.5, thick + 0.25, foot, lx - w / 2, y - 0.2)
    }
  }
  const r = Math.max(0.6, thick / 2)
  const m = Math.max(1, Math.ceil(L / r))
  for (let i = 0; i <= m; i++) b.block(-L / 2 + (i * L) / m, 0, r)
  return b.done()
}

export function tower(kit: Kit, x: number, z: number, o: TowerOpts = {}): THREE.Group {
  const b = new Builder(kit, x, z, o.rot, o.s)
  switch (o.kind ?? 'watch') {
    case 'cham': {
      b.box(7.6, 1.2, 7.6, C.brickDark, 0, -0.4)
      b.box(6.8, 0.4, 6.8, C.stone, 0, 0.8)
      let y = 1.2
      let w = 5.6
      let h = 4.6
      for (let t = 0; t < 4; t++) {
        b.taper(w, h, w, 0.05, C.brick, 0, y)
        const pil = w * 0.12
        for (const k of [-0.46, -0.2, 0.2, 0.46]) for (const sg of [1, -1]) {
          b.box(pil, h, 0.3, C.brickDark, k * w, y, (sg * w) / 2)
          b.box(0.3, h, pil, C.brickDark, (sg * w) / 2, y, k * w)
        }
        // Cửa giả hình mũi giáo
        for (const [sx, sz] of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
          const e = w / 2 + 0.12
          const dw = w * 0.3
          b.box(sx ? 0.5 : dw, h * 0.6, sx ? dw : 0.5, C.brick, sx * e, y, sz * e)
          const p = new THREE.ConeGeometry(dw * 0.72, h * 0.35, 4).rotateY(Math.PI / 4)
          p.scale(sx ? 0.5 : 1, 1, sx ? 1 : 0.5)
          b.geo(p, C.brickDark, sx * e, y + h * 0.775, sz * e)
          b.box(sx ? 0.1 : dw * 0.55, h * 0.48, sx ? dw * 0.55 : 0.1, t ? C.brickDark : C.dark, sx * (e + 0.25), y, sz * (e + 0.25))
        }
        y += h
        b.box(w + 0.5, 0.22, w + 0.5, C.brickDark, 0, y)
        b.box(w + 0.8, 0.22, w + 0.8, C.stone, 0, y + 0.22)
        y += 0.44
        for (const sx of [1, -1]) for (const sz of [1, -1]) {
          b.box(w * 0.13, h * 0.2, w * 0.13, C.brick, sx * w * 0.47, y, sz * w * 0.47)
          b.cyl(0, w * 0.1, h * 0.25, C.brickDark, sx * w * 0.47, y + h * 0.2, sz * w * 0.47, 4, Math.PI / 4)
        }
        w *= 0.72
        h *= t ? 0.72 : 0.5
      }
      b.cyl(0.45, 0.8, 0.6, C.stone, 0, y, 0, 8)
      b.cyl(0, 0.6, 1.5, C.stoneLight, 0, y + 0.6, 0, 8)
      b.fill(-3.3, 3.3, -3.3, 3.3)
      break
    }
    case 'pagoda': {
      b.box(7, 1.2, 7, C.stone, 0, -0.5)
      let y = 0.7
      for (let t = 0; t < 7; t++) {
        const w = 4.4 - t * 0.42
        const h = 2.3 - t * 0.14
        b.box(w, h, w, C.brick, 0, y)
        for (const sg of [1, -1]) {
          b.box(w * 0.32, h * 0.62, w + 0.1, t ? C.dark : C.red, 0, y + 0.15)
          b.box(w + 0.1, h * 0.62, w * 0.32, C.dark, 0, y + 0.15)
          for (const sz of [1, -1]) b.box(0.3, h, 0.3, C.stoneLight, (sg * w) / 2, y, (sz * w) / 2)
        }
        y += h
        b.hip(w + 1.7, w + 1.7, t === 6 ? 1.5 : 0.7, C.tile, 0, y - 0.1, 0, { tw: t === 6 ? 0 : w - 0.5, td: t === 6 ? 0 : w - 0.5, lift: 0.4 })
        y += t === 6 ? 1.3 : 0.4
      }
      b.cyl(0.28, 0.4, 0.4, C.stoneLight, 0, y)
      b.cyl(0, 0.24, 1.6, C.gold, 0, y + 0.4)
      b.fill(-3, 3, -3, 3)
      break
    }
    case 'flag': {
      let y = -0.4
      for (const [w, h] of [[13, 3], [9.8, 3], [7, 3.4]] as const) {
        b.taper(w, h, w, 0.06, C.brick, 0, y)
        y += h
        b.box(w * 0.96, 0.25, w * 0.96, C.stoneLight, 0, y - 0.1)
        b.merlons(w * 0.93, w * 0.93, y + 0.1, C.brickDark)
      }
      b.box(1.8, 2.3, 0.3, C.dark, 0, 2.7, 4.75)
      b.box(1.5, 2.1, 0.3, C.dark, 0, 5.7, 3.35)
      for (let i = 0; i < 8; i++) b.box(2.4, 2.6 - i * 0.33, 0.45, C.stone, 0, 0, 6.6 + i * 0.4)
      b.cyl(1.45, 2.1, 7, C.brick, 0, y, 0, 8)
      for (let i = 0; i < 4; i++) b.cyl(1.62 - i * 0.0, 1.62, 0.12, C.brickDark, 0, y + 6.6, 0, 8)
      for (let i = 0; i < 3; i++) b.box(0.4, 0.55, 3.9 - i * 0.3, C.dark, 0, y + 1 + i * 1.8)
      b.cyl(1.9, 1.7, 0.4, C.stoneLight, 0, y + 7, 0, 8)
      b.cyl(1.4, 1.4, 1.7, C.brick, 0, y + 7.4, 0, 8)
      b.box(0.7, 1.2, 2.75, C.dark, 0, y + 7.5)
      b.cyl(0.5, 2, 0.9, C.tileDark, 0, y + 9.1, 0, 8)
      b.cyl(0.07, 0.12, 8, C.stoneLight, 0, y + 9.8, 0, 6)
      b.group.userData.mastTop = y + 17.6
      b.fill(-6.4, 6.4, -6.4, 6.4)
      b.fill(-1.2, 1.2, 6.4, 9.4)
      break
    }
    case 'watch': {
      const H = 5.4
      for (const sx of [1, -1]) for (const sz of [1, -1]) b.bar([sx * 1.7, -0.5, sz * 1.7], [sx * 1.2, H + 2.6, sz * 1.2], 0.24, C.woodDark)
      for (const sg of [1, -1]) for (const [y0, y1] of [[0.4, 2.7], [2.7, 5]] as const) {
        const a = 1.65 - y0 * 0.06
        const e = 1.65 - y1 * 0.06
        b.bar([-a, y0, sg * a], [e, y1, sg * e], 0.12, C.wood)
        b.bar([a, y0, sg * a], [-e, y1, sg * e], 0.12, C.wood)
        b.bar([sg * a, y0, -a], [sg * e, y1, e], 0.12, C.wood)
        b.bar([-e, y1, sg * e], [e, y1, sg * e], 0.14, C.wood)
        b.bar([sg * e, y1, -e], [sg * e, y1, e], 0.14, C.wood)
      }
      b.box(3.8, 0.2, 3.8, C.woodLight, 0, H)
      for (const sg of [1, -1]) {
        b.box(3.7, 0.7, 0.1, C.bamboo, 0, H + 0.3, sg * 1.8)
        b.box(0.1, 0.7, 3.7, C.bamboo, sg * 1.8, H + 0.3, 0)
        b.bar([sg * 0.3, 0, 2.9], [sg * 0.3, H + 0.3, 1.9], 0.1, C.wood)
      }
      for (let i = 1; i < 13; i++) b.box(0.6, 0.07, 0.09, C.woodLight, 0, i * 0.42, 2.9 - i * 0.075)
      b.hip(4.8, 4.8, 1.9, C.thatch, 0, H + 2.4, 0, { tw: 0, lift: 0.1, ridge: C.thatchDark })
      b.fill(-1.9, 1.9, -1.9, 1.9)
      break
    }
    case 'modern': {
      const H = 36
      b.box(11, 3.6, 11, C.concrete, 0, -0.4)
      b.box(10, 2.2, 11.2, C.glassDark, 0, 0.5)
      b.box(11.6, 0.3, 12.4, C.stoneLight, 0, 3.2)
      b.box(8, H, 8, C.glass, 0, 3.4)
      b.box(5, H + 4, 5, C.glassDark, 0.8, 3.4, -0.8)
      for (let i = 0; i <= 5; i++) for (const sg of [1, -1]) {
        b.box(0.14, H, 0.2, C.stoneLight, -4 + i * 1.6, 3.4, sg * 4.05)
        b.box(0.2, H, 0.14, C.stoneLight, sg * 4.05, 3.4, -4 + i * 1.6)
      }
      for (let f = 1; f < 15; f++) {
        const y = 3.4 + f * 2.4
        b.box(8.16, 0.2, 8.16, C.concreteDark, 0, y)
        for (let i = 0; i < 5; i++) {
          if ((f * 7 + i * 11) % 6 === 0) b.box(1.3, 1.5, 0.06, `*${C.glow}`, -3.2 + i * 1.6, y + 0.45, 4.04)
          if ((f * 5 + i * 7) % 6 === 0) for (const sg of [1, -1]) b.box(0.06, 1.5, 1.3, `*${C.glow}`, sg * 4.04, y + 0.45, -3.2 + i * 1.6)
        }
      }
      b.cyl(0.05, 0.14, 7, C.stoneLight, 0.8, H + 7.4, -0.8, 6)
      b.fill(-5.5, 5.5, -5.5, 5.5)
      break
    }
    case 'crane': {
      const H = 20
      for (const sx of [1, -1]) for (const sz of [1, -1]) {
        b.bar([sx * 3, -0.3, sz * 3], [sx * 1.2, 7, sz * 1.2], 0.45, C.crane)
        b.box(1.2, 0.6, 1.6, C.steelDark, sx * 3, 0, sz * 3)
        b.block(sx * 3, sz * 3, 0.9)
        b.box(0.24, H - 7, 0.24, C.crane, sx * 1.1, 7, sz * 1.1)
      }
      b.box(3.2, 0.5, 3.2, C.crane, 0, 6.8)
      for (let i = 0; i < 6; i++) for (const sg of [1, -1]) {
        const y0 = 7.3 + i * 2.05
        const k = i % 2 ? 1 : -1
        b.bar([-1.1 * k, y0, sg * 1.1], [1.1 * k, y0 + 2.05, sg * 1.1], 0.13, C.crane)
        b.bar([sg * 1.1, y0, -1.1 * k], [sg * 1.1, y0 + 2.05, 1.1 * k], 0.13, C.crane)
      }
      b.box(3.2, 0.5, 3.2, C.steelDark, 0, H - 0.4)
      b.box(1.8, 2, 2, C.plaster, 1.6, H, 1.5)
      b.box(1.86, 0.9, 1.6, C.glassDark, 1.6, H + 0.8, 1.75)
      // Cần dài theo +x
      const A = 20
      for (const sz of [0.7, -0.7]) b.bar([-8, H + 0.6, sz], [A, H + 0.6, sz], 0.2, C.crane)
      b.bar([0, H + 2.2, 0], [A, H + 1.2, 0], 0.18, C.crane)
      for (let i = 0; i < 10; i++) for (const sz of [0.7, -0.7]) b.bar([i * 2, H + 0.6, sz], [i * 2 + 1, H + 2.1 - i * 0.09, 0], 0.09, C.crane)
      b.bar([0, H, 0], [0, H + 6, 0], 0.4, C.crane)
      b.bar([0, H + 6, 0], [15, H + 1.5, 0], 0.08, C.dark)
      b.bar([0, H + 6, 0], [-7.5, H + 0.8, 0], 0.08, C.dark)
      b.box(2.6, 2.2, 1.8, C.concreteDark, -7, H - 1)
      b.box(1.2, 0.4, 1.6, C.steelDark, 14, H + 0.2)
      b.bar([14, H, 0], [14, 9, 0], 0.07, C.dark)
      b.box(0.5, 0.8, 0.5, C.steelDark, 14, 8.3)
      break
    }
  }
  return b.done()
}

export function bridge(kit: Kit, from: XZ, to: XZ, o: BridgeOpts = {}): THREE.Group {
  const kind = o.kind ?? 'wood'
  const W = o.width ?? (kind === 'steel' ? 5 : 4)
  const dx = to[0] - from[0]
  const dz = to[1] - from[1]
  const L = Math.hypot(dx, dz) || 1
  const cx = (from[0] + to[0]) / 2
  const cz = (from[1] + to[1]) / 2
  const rot = Math.atan2(-dz, dx)
  const h0 = kit.height(...from)
  const h1 = kit.height(...to)
  const Y = Math.max(0.6, h0 + 0.15, h1 + 0.15)
  const b = new Builder(kit, cx, cz, rot)
  kit.deck(cx, cz, L, W, Y, rot)
  const plank = kind === 'steel' ? C.concreteDark : C.woodLight
  // Bậc lên hai đầu, nối với bờ
  for (const [sg, h] of [[-1, h0], [1, h1]] as const) {
    const n = Math.max(1, Math.min(6, Math.ceil((Y - h) / 0.2) - 1))
    for (let i = 0; i < n; i++) {
      const y = Y - ((i + 1) * (Y - h)) / (n + 1)
      const lx = sg * (L / 2 + 0.25 + i * 0.5)
      b.box(0.5, y - h + 0.6, W, kind === 'steel' ? C.concrete : C.stone, lx, h - 0.6)
      kit.deck(...b.world(lx, 0), 0.5, W, y, rot)
    }
    b.box(1, Y - h + 1.4, W + 0.6, C.stone, sg * (L / 2 - 0.5), h - 1.6)
  }
  const planks = Math.min(60, Math.round(L / 0.55))
  b.box(L, 0.14, W - 0.1, C.woodDark, 0, Y - 0.24)
  for (let i = 0; i < planks; i++) b.box(L / planks - 0.05, 0.12, W, i % 3 === 1 && kind !== 'steel' ? C.wood : plank, -L / 2 + ((i + 0.5) * L) / planks, Y - 0.12)
  const bays = Math.max(2, Math.round(L / (kind === 'steel' ? 9 : 3)))
  const bay = L / bays
  const e = W / 2 - 0.1
  if (kind !== 'steel') {
    const pier = kind === 'covered' ? C.stone : C.wood
    for (let i = 1; i < bays; i++) for (const sg of [1, -1]) {
      const px = -L / 2 + i * bay
      if (kind === 'covered') b.box(0.9, Y + 2.7, 0.9, pier, px, -3, sg * (e - 0.4))
      else b.cyl(0.15, 0.18, Y + 2.7, pier, px, -3, sg * (e - 0.1), 6)
    }
    // Dầm cong hai bên cho dáng cầu vồng
    for (const sg of [1, -1]) b.sheet(20, 1, C.wood, (u, v) => [(u * L) / 2, Y - 0.1 - v * (0.3 + 0.9 * u * u), sg * (W / 2 + 0.02)])
  }
  if (kind === 'wood') {
    for (const sg of [1, -1]) {
      const rail = (u: number) => Y + 0.95 + 0.5 * (1 - u * u)
      for (let i = 0; i <= bays; i++) {
        const u = (i / bays) * 2 - 1
        b.box(0.16, rail(u) - Y + 0.15, 0.16, C.red, (u * L) / 2, Y, sg * e)
        if (i === bays) break
        const v = ((i + 1) / bays) * 2 - 1
        b.bar([(u * L) / 2, rail(u), sg * e], [(v * L) / 2, rail(v), sg * e], 0.12, C.red)
        b.bar([(u * L) / 2, Y + 0.45, sg * e], [(v * L) / 2, Y + 0.45, sg * e], 0.09, C.red)
      }
    }
  } else if (kind === 'covered') {
    const H = 3.1
    for (const sg of [1, -1]) {
      for (let i = 0; i <= bays; i++) b.cyl(0.14, 0.16, H, C.red, -L / 2 + 0.2 + (i * (L - 0.4)) / bays, Y, sg * e, 7)
      b.box(L, 0.8, 0.1, C.wood, 0, Y, sg * e)
      b.box(L, 0.1, 0.24, C.red, 0, Y + 0.8, sg * e)
      b.box(L, 0.25, 0.16, C.red, 0, Y + H - 0.25, sg * e)
      for (const sx of [-1, 1]) {
        // Tường đầu cầu trát vữa hồng, chừa lối đi
        b.box(0.5, H + 0.1, 0.5, '#c98d78', sx * (L / 2 - 0.25), Y, sg * (W / 2))
        b.gable(3.4, W + 1.5, 1.35, C.yin, sx * (L / 2 - 1.4), Y + H, 0, { ribs: 0.6, lift: 0.3 })
      }
    }
    b.gable(Math.max(3, L - 4.4), W + 2.1, 1.9, C.yin, 0, Y + H + 0.25, 0, { ribs: 0.6, lift: 0.45, sag: 0.35 })
    for (const sx of [-1, 1]) b.box(0.12, 0.6, W * 0.45, C.woodDark, sx * (L / 2 + 0.05), Y + H - 0.55)
  } else {
    for (let i = 0; i <= bays; i++) {
      const px = -L / 2 + i * bay
      if (i > 0 && i < bays) {
        b.taper(1.5, Y + 2.8, W + 1.2, 0.12, C.stone, px, -3.2)
        b.box(1.7, 0.3, W + 1.4, C.stoneLight, px, Y - 0.5)
      }
      if (i === bays) break
      // Mỗi nhịp là một giàn, đỉnh cao xen kẽ như cầu Long Biên
      const H = i % 2 ? 3.6 : 5.2
      const q = [[0, 0.3], [0.25, H * 0.75], [0.5, H], [0.75, H * 0.75], [1, 0.3]] as const
      for (const sg of [1, -1]) {
        const zz = sg * (W / 2 + 0.05)
        b.box(bay, 0.35, 0.22, C.steelDark, px + bay / 2, Y - 0.2, zz)
        b.box(bay, 0.08, 0.08, C.steel, px + bay / 2, Y + 1, zz)
        for (let k = 0; k < 4; k++) {
          const [a, ya] = q[k]!
          const [c, yc] = q[k + 1]!
          b.bar([px + a * bay, Y + ya, zz], [px + c * bay, Y + yc, zz], 0.24, C.steel)
          b.box(0.15, ya, 0.15, C.steel, px + a * bay, Y, zz)
          b.bar(k < 2 ? [px + a * bay, Y + ya, zz] : [px + a * bay, Y, zz], k < 2 ? [px + c * bay, Y, zz] : [px + c * bay, Y + yc, zz], 0.13, C.steel)
        }
      }
      b.box(0.2, 0.2, W, C.steel, px + bay / 2, Y + H - 0.1)
      if (H > 4) for (const k of [0.25, 0.75]) b.box(0.18, 0.18, W, C.steel, px + k * bay, Y + H * 0.75 - 0.1)
    }
  }
  return b.done(-kit.height(cx, cz))
}

export function stall(kit: Kit, x: number, z: number, o: { rot?: number; color?: string } = {}): THREE.Group {
  const b = new Builder(kit, x, z, o.rot)
  const c = o.color ?? kit.theme.nhan
  b.box(2.6, 0.12, 1.2, C.woodLight, 0, 0.8, 0.2)
  b.box(2.5, 0.55, 0.08, C.wood, 0, 0.25, 0.75)
  for (const sx of [1, -1]) {
    b.cyl(0.06, 0.07, 2.3, C.bamboo, sx * 1.35, 0, 0.9, 5)
    b.cyl(0.06, 0.07, 2.8, C.bamboo, sx * 1.35, 0, -0.8, 5)
  }
  for (let i = 0; i < 6; i++) b.sheet(1, 3, i % 2 ? C.plaster : c, (u, v) => [-1.35 + i * 0.54 + u * 0.27, 2.85 - v * 0.65 - Math.sin(v * Math.PI) * 0.12, -1 + v * 2.3])
  for (let i = 0; i < 6; i++) b.sheet(1, 1, i % 2 ? C.plaster : c, (u, v) => [-1.35 + i * 0.54 + u * 0.27, 2.2 - v * 0.25, 1.3])
  const goods = ['#c98f3a', '#7f9a4c', '#b5523a', '#d8b765']
  for (let i = 0; i < 4; i++) {
    b.cyl(0.27, 0.2, 0.18, C.bamboo, -0.95 + i * 0.63, 0.92, 0.25, 8)
    for (let k = 0; k < 4; k++) b.geo(new THREE.IcosahedronGeometry(0.11, 0), goods[i]!, -0.95 + i * 0.63 + Math.cos(k * 1.6) * 0.12, 1.14 + (k === 3 ? 0.08 : 0), 0.25 + Math.sin(k * 1.6) * 0.12)
  }
  b.cyl(0.38, 0.28, 0.5, C.bamboo, 1.7, 0, 1.1, 8)
  b.cyl(0.2, 0.36, 0.14, C.plaster, 1.7, 0.46, 1.1, 8)
  b.fill(-1.4, 1.4, -0.7, 0.9)
  return b.done()
}

export function stele(kit: Kit, x: number, z: number, o: { s?: number; rot?: number } = {}): THREE.Group {
  const b = new Builder(kit, x, z, o.rot, o.s)
  b.box(1.9, 0.4, 2.5, C.stoneLight, 0, -0.2)
  // Rùa quay đầu về +z
  const shell = new THREE.SphereGeometry(1, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2)
  shell.scale(0.8, 0.5, 1)
  b.geo(shell, C.stoneDark, 0, 0.3)
  b.cyl(0.8, 0.75, 0.14, C.stone, 0, 0.2, 0, 10)
  b.geo(new THREE.DodecahedronGeometry(0.26, 0).scale(0.85, 0.8, 1.2), C.stoneDark, 0, 0.62, 1.18)
  b.bar([0, 0.4, 0.8], [0, 0.6, 1.1], 0.26, C.stoneDark)
  for (const sx of [1, -1]) for (const pz of [0.65, -0.65]) b.box(0.32, 0.2, 0.42, C.stoneDark, sx * 0.72, 0.2, pz)
  // Bia trán cong
  const sh = new THREE.Shape()
  sh.moveTo(-0.58, 0); sh.lineTo(-0.58, 1.75); sh.absarc(0, 1.75, 0.58, Math.PI, 0, true); sh.lineTo(0.58, 0); sh.closePath()
  b.geo(new THREE.ExtrudeGeometry(sh, { depth: 0.24, bevelEnabled: false, curveSegments: 6 }), C.stone, 0, 0.65, -0.12)
  for (let i = 0; i < 6; i++) b.box(0.05, 1.3 - (i % 3) * 0.12, 0.03, C.stoneDark, -0.38 + i * 0.152, 0.95, 0.125)
  b.geo(new THREE.CylinderGeometry(0.22, 0.22, 0.05, 10).rotateX(Math.PI / 2), C.stoneLight, 0, 2.62, 0.13)
  b.block(0, 0, 1.1)
  return b.done()
}

export function drum(kit: Kit, x: number, z: number, o: { s?: number } = {}): THREE.Group {
  const b = new Builder(kit, x, z, 0, o.s)
  b.cyl(1.35, 1.45, 0.4, C.stone, 0, -0.1, 0, 12)
  const prof = [[0.98, 0], [0.92, 0.12], [0.72, 0.55], [0.72, 0.8], [0.98, 1.0], [1.04, 1.25], [0.98, 1.38], [1.12, 1.42], [1.12, 1.5], [0, 1.5]]
  b.geo(new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 28), C.bronze, 0, 0.3)
  for (const [r, y] of [[0.75, 0.6], [0.75, 0.76], [0.98, 1.02], [1.06, 1.25]] as const) b.geo(new THREE.TorusGeometry(r, 0.02, 4, 28).rotateX(Math.PI / 2), C.bronzeLight, 0, 0.3 + y)
  for (const [r0, r1] of [[0.38, 0.42], [0.55, 0.62], [0.72, 0.75], [0.86, 0.93], [1.04, 1.1]] as const) b.geo(new THREE.RingGeometry(r0, r1, 32).rotateX(-Math.PI / 2), C.bronzeLight, 0, 1.815)
  // Chim bay quanh mặt trống
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6
    b.geo(new THREE.CircleGeometry(0.07, 3).scale(1.5, 0.6, 1).rotateX(-Math.PI / 2).rotateY(-a - Math.PI / 2), C.gold, Math.cos(a) * 0.805, 1.82, Math.sin(a) * 0.805)
  }
  const star = new THREE.Shape()
  for (let i = 0; i < 28; i++) {
    const r = i % 2 ? 0.12 : 0.34
    const a = (i * Math.PI) / 14
    if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r)
    else star.moveTo(r, 0)
  }
  b.geo(new THREE.ShapeGeometry(star).rotateX(-Math.PI / 2), C.gold, 0, 1.825)
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2
    b.geo(new THREE.TorusGeometry(0.17, 0.035, 5, 8, Math.PI).rotateZ(-Math.PI / 2).rotateY(-a), C.bronzeLight, Math.cos(a) * 0.78, 1.12, Math.sin(a) * 0.78)
  }
  b.block(0, 0, 1.4)
  return b.done()
}

const lights = new WeakMap<Kit, number>()

export function lantern(kit: Kit, x: number, z: number, o: { h?: number; color?: string } = {}): THREE.Group {
  const h = o.h ?? 2.8
  const c = o.color ?? '#e8683c'
  const b = new Builder(kit, x, z)
  b.cyl(0.2, 0.26, 0.25, C.stone, 0, -0.05)
  b.cyl(0.05, 0.07, h, C.woodDark, 0, 0, 0, 6)
  b.bar([0, h - 0.1, 0], [0.62, h + 0.08, 0], 0.07, C.woodDark)
  b.bar([0, h - 0.5, 0], [0.35, h, 0], 0.05, C.woodDark)
  b.bar([0.55, h + 0.05, 0], [0.55, h - 0.2, 0], 0.03, C.dark)
  b.geo(new THREE.SphereGeometry(0.28, 10, 6).scale(1, 1.1, 1), `*${c}`, 0.55, h - 0.5)
  b.cyl(0.13, 0.13, 0.07, C.gold, 0.55, h - 0.23)
  b.cyl(0.13, 0.13, 0.07, C.gold, 0.55, h - 0.84)
  b.cyl(0.02, 0.06, 0.3, C.red, 0.55, h - 1.14, 0, 5)
  const used = lights.get(kit) ?? 0
  if (used < 4 && (kit.spec.time === 'night' || kit.spec.time === 'dusk')) {
    lights.set(kit, used + 1)
    const l = new THREE.PointLight(c, 14, 11, 1.8)
    l.position.set(0.55, h - 0.5, 0.4)
    b.group.add(l)
  }
  b.block(0, 0, 0.25)
  return b.done()
}

export function crates(kit: Kit, x: number, z: number, n = 4): THREE.Group {
  const b = new Builder(kit, x, z, (Math.abs(x * 3 + z) % 6) / 6)
  // Xếp dần: tầng dưới rộng, tầng trên ít thùng hơn
  const low = Math.max(1, Math.ceil(n * 0.7))
  const cols = Math.ceil(Math.sqrt(low))
  for (let i = 0; i < n; i++) {
    const up = i >= low
    const k = up ? i - low : i
    const px = ((k % cols) - (cols - 1) / 2) * 1.02 + (up ? 0.1 : 0)
    const pz = (Math.floor(k / cols) - (Math.ceil(low / cols) - 1) / 2) * 1.02
    const s = 0.9 - (i % 3) * 0.06
    const y = up ? 0.9 : 0
    b.box(s, s, s, i % 2 ? C.woodLight : '#a87f56', px, y, pz)
    for (const sg of [1, -1]) {
      for (const t of [0, s - 0.1]) {
        b.box(s + 0.06, 0.11, 0.05, C.wood, px, y + t, pz + (sg * s) / 2)
        b.box(0.05, 0.11, s + 0.06, C.wood, px + (sg * s) / 2, y + t, pz)
      }
      b.bar([px - s / 2, y + 0.08, pz + (sg * s) / 2], [px + s / 2, y + s - 0.08, pz + (sg * s) / 2], 0.08, C.wood)
    }
    if (!up) b.block(px, pz, 0.55)
  }
  return b.done()
}
