import * as THREE from 'three'
import { LOOKS } from '../looks'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import type { Area, Kit } from '../kit'
import type { XZ } from '../types'

export type TreeKind = 'broad' | 'palm' | 'bamboo' | 'pine' | 'banana'
export interface TreeOpts { kind?: TreeKind; s?: number }
export interface RangeOpts { z: number; n?: number; h?: number; color?: string; spread?: number }

// ---- Tiện ích dùng chung: gộp nhiều khối thành một lưới có màu theo đỉnh, mỗi vật chỉ tốn một lần vẽ ----

/** Tô một màu cho cả khối. `shade` làm phần dưới tối hơn phần trên. */
export function paint(geo: THREE.BufferGeometry, color: string | THREE.Color, shade = 0): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo
  g.deleteAttribute('uv')
  g.computeVertexNormals()
  const c = new THREE.Color(color)
  const pos = g.getAttribute('position')
  g.computeBoundingBox()
  const { min, max } = g.boundingBox!
  const out = new Float32Array(pos.count * 3)
  for (let i = 0; i < pos.count; i++) {
    const k = 1 - shade * (1 - (pos.getY(i) - min.y) / (max.y - min.y || 1))
    out.set([c.r * k, c.g * k, c.b * k], i * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(out, 3))
  return g
}

export function merge(geos: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(geos) ?? new THREE.BufferGeometry()
}

const vmats = new WeakMap<Kit, THREE.MeshStandardMaterial>()
/** Vật liệu dùng màu theo đỉnh, một cái cho mỗi cảnh. */
export function vertexMat(kit: Kit): THREE.MeshStandardMaterial {
  let m = vmats.get(kit)
  if (!m) {
    m = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.9, side: THREE.DoubleSide })
    vmats.set(kit, m)
  }
  return m
}

export function solid(kit: Kit, geo: THREE.BufferGeometry, cast = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, vertexMat(kit))
  m.castShadow = cast
  m.receiveShadow = true
  return m
}

const jitter = (c: string, r: number, amt = 0.05) => new THREE.Color(c).offsetHSL((r - 0.5) * amt * 0.5, 0, (r - 0.5) * amt)

/** Làm méo khối theo vị trí đỉnh, đỉnh trùng nhau vẫn khớp nhau. */
function lump(g: THREE.BufferGeometry, amt: number, seed: number) {
  const p = g.getAttribute('position')
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i)
    const k = 1 + amt * Math.sin(x * 3.1 + seed) * Math.cos(y * 2.7 + seed * 1.7) + amt * 0.7 * Math.sin(z * 4.3 + seed * 2.3)
    p.setXYZ(i, x * k, y * k, z * k)
  }
  return g
}

/** Thân cong ghép từ nhiều đoạn trụ. */
function limb(pts: THREE.Vector3[], r0: number, r1: number, seg: number, color: string, out: THREE.BufferGeometry[]) {
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1]!, b = pts[i]!
    const dir = b.clone().sub(a)
    const f = (k: number) => r0 + (r1 - r0) * (k / (pts.length - 1))
    const g = new THREE.CylinderGeometry(f(i), f(i - 1), dir.length() * 1.03, seg, 1, true)
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, dir.normalize()))
    const mid = a.clone().add(b).multiplyScalar(0.5)
    out.push(paint(g.translate(mid.x, mid.y, mid.z), color))
  }
}

/** Lá dài gập sống giữa, vươn ra theo +z rồi rủ xuống. */
function leaf(len: number, width: number, rise: number, droop: number, segs = 4): THREE.BufferGeometry {
  const v: number[] = []
  const at = (i: number) => {
    const t = i / segs
    return { z: len * t * (1 - 0.18 * t), y: rise * t - droop * t * t, w: width * Math.sin(Math.PI * Math.min(1, 0.12 + t * 0.88)) * 0.5 }
  }
  for (let i = 0; i < segs; i++) {
    const a = at(i), b = at(i + 1)
    for (const s of [1, -1]) {
      const A = [0, a.y, a.z], B = [0, b.y, b.z]
      const C = [s * b.w, b.y - b.w * 0.5, b.z], D = [s * a.w, a.y - a.w * 0.5, a.z]
      if (s > 0) v.push(...A, ...B, ...C, ...A, ...C, ...D)
      else v.push(...A, ...C, ...B, ...A, ...D, ...C)
    }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  return g
}

function treeGeo(kit: Kit, kind: TreeKind): THREE.BufferGeometry {
  const r = () => kit.rand()
  const out: THREE.BufferGeometry[] = []
  const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
  if (kind === 'broad') {
    const lean = (r() - 0.5) * 0.7
    limb([V(0, -0.3, 0), V(lean * 0.3, 1.3, 0), V(lean, 2.7, 0.1)], 0.34, 0.2, 7, '#6b5440', out)
    limb([V(lean * 0.6, 1.9, 0), V(lean + 1, 3.1, 0.4)], 0.14, 0.08, 5, '#6b5440', out)
    limb([V(lean * 0.6, 2, 0), V(lean - 0.9, 3.2, -0.4)], 0.13, 0.08, 5, '#6b5440', out)
    const blobs: [number, number, number, number][] = [[0, 4.5, 0, 1.55], [1.25, 3.6, 0.5, 1.1], [-1.2, 3.75, -0.4, 1.15], [0.2, 3.6, -1.2, 1.05], [-0.3, 3.5, 1.2, 1]]
    for (const [x, y, z, s] of blobs) {
      const g = lump(new THREE.IcosahedronGeometry(1, 1), 0.13, r() * 9)
      g.scale(s * (0.92 + r() * 0.2), s * 0.78, s * (0.92 + r() * 0.2)).rotateY(r() * 6)
      out.push(paint(g.translate(x + lean, y, z), jitter('#6b8a4e', r(), 0.09), 0.38))
    }
  } else if (kind === 'palm') {
    const bend = 0.7 + r() * 0.9
    const pts = [0, 0.2, 0.4, 0.6, 0.8, 1].map((t) => V(bend * t * t, 7 * t - 0.2, 0))
    limb(pts, 0.24, 0.13, 7, '#8d7a5f', out)
    const top = pts[5]!
    for (let i = 0; i < 11; i++) {
      const inner = i % 3 === 0
      const g = leaf(2.9 + r() * 0.5, 0.75, inner ? 1.9 : 1, inner ? 2.2 : 2.5, 5)
      g.rotateY((i / 11) * Math.PI * 2 + r() * 0.3).translate(top.x, top.y, top.z)
      out.push(paint(g, jitter(inner ? '#87a052' : '#64874a', r(), 0.07), 0.25))
    }
    for (let i = 0; i < 4; i++) out.push(paint(new THREE.IcosahedronGeometry(0.17, 0).translate(top.x + Math.cos(i * 1.6) * 0.24, top.y - 0.2, Math.sin(i * 1.6) * 0.24), '#8a7a42'))
  } else if (kind === 'bamboo') {
    for (let i = 0; i < 11; i++) {
      const a = i * 2.4 + r()
      const d = 0.12 + 0.17 * Math.sqrt(i)
      const h = 5.6 + r() * 2.8
      const sway = 0.7 + r() * 1.3
      const cx = Math.cos(a), cz = Math.sin(a)
      const pts = [0, 0.35, 0.65, 0.88, 1].map((t) => V(cx * (d + sway * t * t * t), h * (t - 0.1 * t * t * t) - 0.1, cz * (d + sway * t * t * t)))
      limb(pts, 0.065, 0.025, 5, i % 3 ? '#8c9c55' : '#a8a462', out)
      for (let k = 0; k < 9; k++) {
        const q = 0.42 + (k / 9) * 0.58
        const j = Math.min(3, Math.floor(q * 4))
        const p = pts[j]!.clone().lerp(pts[j + 1]!, q * 4 - j)
        const g = leaf(0.95 + r() * 0.6, 0.34, 0.25, 0.85, 2)
        out.push(paint(g.rotateY(r() * 6.28).translate(p.x, p.y, p.z), jitter('#7f9a50', r(), 0.12), 0.2))
      }
    }
  } else if (kind === 'pine') {
    limb([V(0, -0.3, 0), V(0.08, 3, 0), V(0, 6.4, 0)], 0.24, 0.07, 6, '#6e4f3a', out)
    for (let i = 0; i < 5; i++) {
      const g = lump(new THREE.ConeGeometry(1.95 - i * 0.34, 1.75, 9, 1, false), 0.05, r() * 9)
      g.rotateY(r() * 6).rotateX((r() - 0.5) * 0.08).translate(0, 2.4 + i * 1.12, 0)
      out.push(paint(g, jitter('#476a50', r(), 0.06), 0.4))
    }
  } else {
    for (let s = 0; s < 2; s++) {
      const ox = s * 0.75, oz = s * 0.35, k = s ? 0.62 : 1
      limb([V(ox, -0.2, oz), V(ox, 1.1 * k, oz), V(ox + 0.05, 2.1 * k, oz)], 0.17 * k, 0.1 * k, 7, '#96a062', out)
      for (let i = 0; i < 8; i++) {
        const up = i % 3 === 0
        const g = leaf((up ? 1.9 : 2.1) * k, 0.72 * k, (up ? 1.9 : 1.2) * k, (up ? 1.2 : 1.75) * k, 5)
        g.rotateY(i * 0.8 + r() * 0.4).translate(ox + 0.05, 2 * k, oz)
        out.push(paint(g, jitter(up ? '#94b05a' : '#729a4c', r(), 0.07), 0.25))
      }
    }
  }
  return merge(out)
}

const cache = new WeakMap<Kit, Map<TreeKind, THREE.BufferGeometry[]>>()
function variant(kit: Kit, kind: TreeKind, i: number): THREE.BufferGeometry {
  let m = cache.get(kit)
  if (!m) cache.set(kit, (m = new Map()))
  let list = m.get(kind)
  if (!list) m.set(kind, (list = [treeGeo(kit, kind), treeGeo(kit, kind)]))
  return list[i % 2]!
}

const trunkR: Record<TreeKind, number> = { broad: 0.6, palm: 0.4, bamboo: 0.85, pine: 0.5, banana: 0.45 }

export function tree(kit: Kit, x: number, z: number, o: TreeOpts = {}): THREE.Group {
  const kind = o.kind ?? 'broad'
  const g = new THREE.Group()
  const m = solid(kit, variant(kit, kind, Math.floor(kit.rand() * 2)))
  const s = (o.s ?? 1) * (0.92 + kit.rand() * 0.16)
  m.scale.set(s, s * (0.95 + kit.rand() * 0.1), s)
  m.rotation.y = kit.rand() * Math.PI * 2
  g.add(m)
  const ph = kit.rand() * 6
  const amp = kind === 'bamboo' || kind === 'palm' ? 0.016 : 0.006
  kit.onTick((t) => {
    m.rotation.z = Math.sin(t * 0.9 + ph) * amp
    m.rotation.x = Math.sin(t * 0.7 + ph * 2) * amp * 0.6
  })
  kit.block(x, z, trunkR[kind] * (o.s ?? 1))
  return kit.add(g, x, z)
}

export function forest(kit: Kit, kind: TreeKind, area: Area, n: number, o: { s?: number } = {}): THREE.Group {
  const g = new THREE.Group()
  g.position.set(area.x, 0, area.z)
  kit.root.add(g)
  const spots: THREE.Matrix4[][] = [[], []]
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < n; i++) {
    const dx = (kit.rand() - 0.5) * area.w
    const dz = (kit.rand() - 0.5) * area.d
    const s = (o.s ?? 1) * (0.72 + kit.rand() * 0.56)
    q.setFromAxisAngle(up, kit.rand() * Math.PI * 2)
    const y = kit.height(area.x + dx, area.z + dz)
    if (y < -0.3) continue
    spots[i % 2]!.push(new THREE.Matrix4().compose(new THREE.Vector3(dx, y, dz), q, new THREE.Vector3(s, s * (0.9 + kit.rand() * 0.2), s)))
  }
  spots.forEach((list, v) => {
    if (!list.length) return
    const m = new THREE.InstancedMesh(variant(kit, kind, v), vertexMat(kit), list.length)
    list.forEach((mat, i) => {
      m.setMatrixAt(i, mat)
      const k = 0.82 + kit.rand() * 0.3
      m.setColorAt(i, new THREE.Color(k * (0.96 + kit.rand() * 0.12), k, k * 0.95))
    })
    m.castShadow = true
    m.receiveShadow = true
    if (kit.quality === 'nhe') m.count = Math.ceil(list.length * 0.6)
    g.add(m)
  })
  return g
}

/** Một cột đá vôi: vách dựng đứng nhiều khía, đỉnh tròn phủ cây. */
function pillar(kit: Kit, r: number, h: number, seg = 20, rings = 9): THREE.BufferGeometry {
  const pts: THREE.Vector3[][] = []
  const lobes = Array.from({ length: seg }, (_, i) => (i % 2 ? 0.86 : 1.02) + kit.rand() * 0.14)
  const lx = (kit.rand() - 0.5) * r * 0.5
  const lz = (kit.rand() - 0.5) * r * 0.5
  const ph = kit.rand() * 6
  for (let j = 0; j <= rings; j++) {
    const t = j / rings
    const prof = t < 0.7 ? 1.08 - 0.3 * t + 0.07 * Math.sin(t * 15 + ph) : 0.87 * Math.sqrt(Math.max(0, 1 - ((t - 0.7) / 0.302) ** 2)) + 0.02
    pts.push(lobes.map((l, i) => {
      const a = (i / seg) * Math.PI * 2
      const rr = r * prof * (l + (kit.rand() - 0.5) * 0.09)
      return new THREE.Vector3(Math.cos(a) * rr + lx * t, -3 + (h + 3) * t + (kit.rand() - 0.5) * h * 0.035, Math.sin(a) * rr + lz * t)
    }))
  }
  const v: number[] = []
  const c: number[] = []
  const rock = ['#979a92', '#a3a59b', '#8c908a', '#aaaa9e'].map((k) => new THREE.Color(k))
  const green = ['#5f7d4c', '#587648', '#69874e'].map((k) => new THREE.Color(k))
  const n = new THREE.Vector3()
  const tri = (a: THREE.Vector3, b: THREE.Vector3, d: THREE.Vector3, col: number) => {
    n.copy(b).sub(a).cross(d.clone().sub(a)).normalize()
    const hgt = (a.y + 3) / (h + 3)
    const lush = n.y > 0.36 || hgt > 0.86 || Math.sin(col * 0.9 + ph) + Math.sin(hgt * 17 + ph * 2) > 1.45
    const k = lush ? green[Math.floor(kit.rand() * 3)]! : rock[(col * 7 + (kit.rand() < 0.25 ? 1 : 0)) % 4]!
    const f = 0.8 + hgt * 0.24
    for (const p of [a, b, d]) {
      v.push(p.x, p.y, p.z)
      c.push(k.r * f, k.g * f, k.b * f)
    }
  }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < seg; i++) {
      const k = (i + 1) % seg
      const a = pts[j]![i]!, b = pts[j]![k]!, d = pts[j + 1]![i]!, e = pts[j + 1]![k]!
      tri(a, d, b, i)
      tri(b, d, e, i)
    }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
  g.computeVertexNormals()
  return g
}

export function karst(kit: Kit, x: number, z: number, o: { s?: number } = {}): THREE.Group {
  const s = o.s ?? 1
  const out = [pillar(kit, 5.4, 20 + kit.rand() * 4)]
  const a = kit.rand() * 6.28
  const extra = 1 + Math.floor(kit.rand() * 2)
  for (let i = 0; i < extra; i++) {
    const b = a + i * 2.3
    out.push(pillar(kit, 3.3 - i * 0.5, 13 - i * 4 + kit.rand() * 3, 11, 8).translate(Math.cos(b) * 5, 0, Math.sin(b) * 5))
  }
  for (let i = 0; i < 9; i++) {
    const b = kit.rand() * 6.28
    const d = kit.rand() * 3.2
    const g = lump(new THREE.IcosahedronGeometry(0.8 + kit.rand() * 0.7, 1), 0.15, i).scale(1.2, 0.8, 1.2)
    out.push(paint(g.translate(Math.cos(b) * d, 20.6 - d * 0.75, Math.sin(b) * d), jitter('#58784a', kit.rand(), 0.08), 0.35))
  }
  const g = new THREE.Group()
  const m = solid(kit, merge(out))
  m.geometry.userData.blend = true
  m.scale.setScalar(s)
  g.add(m)
  kit.block(x, z, 7 * s)
  return kit.add(g, x, z)
}

export function range(kit: Kit, o: RangeOpts): THREE.Group {
  const n = o.n ?? 9
  const h = o.h ?? 34
  const spread = o.spread ?? 280
  const base = new THREE.Color(o.color ?? '#7f9690')
  const mist = new THREE.Color(kit.theme.nen).lerp(new THREE.Color('#dfe6e2'), 0.6)
  const g = new THREE.Group()
  g.position.set(0, -3, o.z)
  kit.root.add(g)
  const LAYERS = 3
  // Tranh vẽ: mỗi dãy một màu, dãy sau nhạt hơn.
  const [cool, warm, fade] = LOOKS[kit.spec.style ?? 'dong-ho'].hills.map((h) => new THREE.Color(h)) as [THREE.Color, THREE.Color, THREE.Color]
  const flatTone = base.b > base.r * 1.12 ? cool : warm
  for (let l = 0; l < LAYERS; l++) {
    const peaks = Array.from({ length: n }, (_, i) => ({
      x: ((i + 0.5 + (kit.rand() - 0.5) * 0.8) / n - 0.5) * spread,
      h: h * (0.5 + kit.rand() * 0.5) * (0.62 + l * 0.22),
      r: (spread / n) * (0.75 + kit.rand() * 0.6),
      z: (kit.rand() - 0.5) * 8,
    }))
    const nx = 84
    const nz = 7
    const geo = new THREE.PlaneGeometry(spread * 1.15, 44, nx, nz).rotateX(-Math.PI / 2)
    const p = geo.getAttribute('position')
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const z = p.getZ(i)
      let y = 0
      for (const k of peaks) {
        const d = Math.hypot((x - k.x) / k.r, (z - k.z) / 23)
        y = Math.max(y, k.h * Math.max(0, 1 - d) ** 0.85)
      }
      const rough = Math.min(1, y / 8)
      p.setY(i, y + (kit.rand() - 0.5) * h * 0.09 * rough)
      p.setX(i, x + (kit.rand() - 0.5) * 2)
    }
    const flat = paint(geo, '#ffffff')
    const fp = flat.getAttribute('position')
    const col = flat.getAttribute('color')
    const tone = base.clone().lerp(mist, l * 0.27)
    const c = new THREE.Color()
    for (let i = 0; i < fp.count; i++) {
      const k = Math.min(1, fp.getY(i) / (h * 0.55))
      c.copy(mist).lerp(tone, 0.25 + 0.75 * k)
      if (kit.spec.style) c.copy(flatTone).lerp(fade, 0.18 + l * 0.2)
      col.setXYZ(i, c.r, c.g, c.b)
    }
    const m = solid(kit, flat, false)
    m.geometry.userData = { blend: true, far: true }
    m.receiveShadow = false
    m.userData.net = 'nui'
    m.position.z = -l * 26
    g.add(m)
  }
  return g
}

export function rock(kit: Kit, x: number, z: number, o: { s?: number } = {}): THREE.Group {
  const s = o.s ?? 1
  const out: THREE.BufferGeometry[] = []
  const n = 2 + Math.floor(kit.rand() * 2)
  for (let i = 0; i < n; i++) {
    const k = i ? 0.3 + kit.rand() * 0.25 : 0.8
    const a = kit.rand() * 6.28
    const g = lump(new THREE.IcosahedronGeometry(k, 1), 0.2, kit.rand() * 9).scale(1.15, 0.85, 0.95).rotateY(a)
    out.push(paint(g.translate(i ? Math.cos(a) * 0.95 : 0, k * 0.45, i ? Math.sin(a) * 0.95 : 0), jitter('#8d8f86', kit.rand(), 0.1), 0.3))
  }
  const g = new THREE.Group()
  const m = solid(kit, merge(out))
  m.scale.setScalar(s)
  g.add(m)
  kit.block(x, z, 0.95 * s)
  return kit.add(g, x, z)
}

export function field(kit: Kit, x: number, z: number, w: number, d: number): THREE.Group {
  const g = new THREE.Group()
  g.position.set(x, 0, z)
  kit.root.add(g)
  const nx = Math.max(1, Math.round(w / 9))
  const nz = Math.max(1, Math.round(d / 7))
  const cw = w / nx
  const cd = d / nz
  const parts: THREE.BufferGeometry[] = []
  const tufts: { m: THREE.Matrix4; c: THREE.Color }[] = []
  const step = Math.max(0.62, Math.sqrt((w * d) / 3600))
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  for (let i = 0; i < nx; i++)
    for (let j = 0; j < nz; j++) {
      const cx = (i + 0.5) * cw - w / 2
      const cz = (j + 0.5) * cd - d / 2
      const y = Math.max(kit.height(x + cx, z + cz), kit.height(x + cx - cw / 3, z + cz), kit.height(x + cx + cw / 3, z + cz))
      if (kit.height(x + cx, z + cz) < -0.3) continue
      parts.push(paint(new THREE.BoxGeometry(cw, 0.6, cd).translate(cx, y - 0.24, cz), jitter('#8c9a78', kit.rand(), 0.06)))
      for (const e of [-1, 1]) {
        parts.push(paint(new THREE.BoxGeometry(cw + 0.5, 0.8, 0.5).translate(cx, y - 0.18, cz + (e * cd) / 2), '#8b7a56'))
        parts.push(paint(new THREE.BoxGeometry(0.5, 0.8, cd + 0.5).translate(cx + (e * cw) / 2, y - 0.181, cz), '#8f7e59'))
      }
      const ripe = kit.rand()
      const tone = new THREE.Color('#88a94e').lerp(new THREE.Color('#c9b45a'), ripe > 0.72 ? 0.8 : ripe * 0.35)
      for (let a = -cw / 2 + 0.6; a < cw / 2 - 0.4; a += step)
        for (let b = -cd / 2 + 0.6; b < cd / 2 - 0.4; b += step) {
          const s = 0.8 + kit.rand() * 0.45
          q.setFromAxisAngle(up, kit.rand() * 6.28)
          tufts.push({
            m: new THREE.Matrix4().compose(new THREE.Vector3(cx + a + (kit.rand() - 0.5) * 0.15, y + 0.04, cz + b + (kit.rand() - 0.5) * 0.15), q, new THREE.Vector3(s, s, s)),
            c: tone.clone().multiplyScalar(0.88 + kit.rand() * 0.24),
          })
        }
    }
  if (!parts.length) return g
  const soil = solid(kit, merge(parts), false)
  soil.userData.net = 'san'
  g.add(soil)
  const blades = Array.from({ length: 6 }, (_, i) => leaf(0.3, 0.075, 0.78, 0.22, 2).rotateY(i * 1.05))
  // Mức nhẹ: một nửa số khóm, mỗi khóm to hơn.
  if (kit.quality === 'nhe') {
    const half = tufts.filter((_, i) => i % 2 === 0)
    for (const t of half) t.m.scale(new THREE.Vector3(1.35, 1, 1.35))
    tufts.splice(0, tufts.length, ...half)
  }
  const rice = new THREE.InstancedMesh(paint(merge(blades), '#ffffff', 0.4), vertexMat(kit), tufts.length)
  rice.userData.net = 'hat'
  tufts.forEach((t, i) => {
    rice.setMatrixAt(i, t.m)
    rice.setColorAt(i, t.c)
  })
  rice.receiveShadow = true
  g.add(rice)
  return g
}

export function path(kit: Kit, points: XZ[], width: number, color = '#b59d76'): THREE.Group {
  const g = new THREE.Group()
  kit.root.add(g)
  if (points.length < 2) return g
  const curve = new THREE.CatmullRomCurve3(points.map(([x, z]) => new THREE.Vector3(x, 0, z)), false, 'centripetal')
  const n = Math.max(2, Math.ceil(curve.getLength() / 0.9))
  const at = curve.getSpacedPoints(n)
  const across = Math.max(4, Math.ceil(width / 0.9))
  const v: number[] = []
  const idx: number[] = []
  at.forEach((p, i) => {
    const a = at[Math.max(0, i - 1)]!, b = at[Math.min(n, i + 1)]!
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1
    const px = -(b.z - a.z) / l, pz = (b.x - a.x) / l
    // Mức Đẹp: mép đường uốn nhẹ thay vì răng cưa.
    const rough = kit.quality === 'dep' ? 0.1 : 0.35
    const e0 = (kit.rand() - 0.5) * rough, e1 = (kit.rand() - 0.5) * rough
    for (let k = 0; k <= across; k++) {
      const off = (k / across - 0.5) * width + (k === 0 ? e0 : k === across ? e1 : 0)
      const x = p.x + px * off, z = p.z + pz * off
      v.push(x, kit.height(x, z) + (k === 0 || k === across ? 0.03 : 0.075), z)
      if (i < n && k < across) {
        const q = i * (across + 1) + k
        idx.push(q, q + 1, q + across + 1, q + 1, q + across + 2, q + across + 1)
      }
    }
  })
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  geo.setIndex(idx)
  const flat = paint(geo, '#ffffff')
  const col = flat.getAttribute('color')
  for (let i = 0; i < col.count; i += 3) {
    const c = jitter(color, kit.rand(), kit.spec.style ? 0 : 0.045)
    for (let k = 0; k < 3; k++) col.setXYZ(i + k, c.r, c.g, c.b)
  }
  flat.userData = { blend: true, far: true }
  const road = solid(kit, flat, false)
  road.userData.net = 'san'
  g.add(road)
  return g
}
