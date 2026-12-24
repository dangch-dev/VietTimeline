import * as THREE from 'three'

/**
 * Làm mịn hình khối ít mặt: tính lại pháp tuyến theo góc gấp (cạnh vuông vẫn sắc, chỗ tròn thì liền),
 * rồi chia nhỏ các tam giác nằm trên mặt cong và đẩy điểm giữa ra đúng cung tròn.
 * Hai mặt kề nhau dùng chung một điểm giữa nên không bị hở.
 */
interface Opts {
  /** Số lần chia, 0 là chỉ làm mịn pháp tuyến. */
  levels?: number
  /** Không vượt quá số tam giác này. */
  max?: number
  /** Gấp quá góc này (độ) thì coi là cạnh sắc. */
  crease?: number
}

const EDGE = 0x4000000

export function refine(src: THREE.BufferGeometry, { levels = 2, max = 60000, crease = 71 }: Opts = {}): THREE.BufferGeometry {
  const g = src.index ? src.toNonIndexed() : src
  const pos = g.getAttribute('position')
  let nt = Math.floor(pos.count / 3)
  if (!nt) return src

  // Gộp đỉnh trùng vị trí
  src.boundingSphere ?? src.computeBoundingSphere()
  const grid = 1 / Math.max(1e-6, (src.boundingSphere?.radius || 1) * 1e-5)
  const P: number[] = []
  const at = new Map<string, number>()
  let V = new Int32Array(nt * 3)
  for (let i = 0; i < nt * 3; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const key = `${Math.round(x * grid)},${Math.round(y * grid)},${Math.round(z * grid)}`
    let id = at.get(key)
    if (id === undefined) {
      id = P.length / 3
      at.set(key, id)
      P.push(x, y, z)
    }
    V[i] = id
  }

  // Các thuộc tính khác đi theo từng góc tam giác
  const names = ['color', 'uv', 'skinIndex', 'skinWeight'].filter((n) => g.getAttribute(n))
  const size = names.map((n) => g.getAttribute(n)!.itemSize)
  const off = size.map((_, i) => size.slice(0, i).reduce((a, b) => a + b, 0))
  const K = size.reduce((a, b) => a + b, 0)
  let A = new Float32Array(nt * 3 * K)
  names.forEach((n, j) => {
    const a = g.getAttribute(n)!
    for (let i = 0; i < nt * 3; i++) for (let c = 0; c < size[j]!; c++) A[i * K + off[j]! + c] = a.getComponent(i, c)
  })

  // Pháp tuyến từng góc: gộp các mặt quanh đỉnh nếu không gấp quá mạnh
  const F = new Float64Array(nt * 4)
  for (let t = 0; t < nt; t++) {
    const a = V[t * 3]! * 3, b = V[t * 3 + 1]! * 3, c = V[t * 3 + 2]! * 3
    const ux = P[b]! - P[a]!, uy = P[b + 1]! - P[a + 1]!, uz = P[b + 2]! - P[a + 2]!
    const vx = P[c]! - P[a]!, vy = P[c + 1]! - P[a + 1]!, vz = P[c + 2]! - P[a + 2]!
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx
    const l = Math.hypot(x, y, z)
    if (l > 0) F.set([x / l, y / l, z / l, l], t * 4)
  }
  const head = new Int32Array(P.length / 3).fill(-1)
  const next = new Int32Array(nt * 3)
  for (let i = 0; i < nt * 3; i++) {
    next[i] = head[V[i]!]!
    head[V[i]!] = i
  }
  const cos = Math.cos((crease * Math.PI) / 180)
  let N = new Float32Array(nt * 9)
  const ci = names.indexOf('color')
  const tint = ci >= 0 ? new Float32Array(nt * 9) : null
  const blend = !!src.userData.blend
  for (let i = 0; i < nt * 3; i++) {
    const f = Math.floor(i / 3) * 4
    let x = 0, y = 0, z = 0
    let r = 0, gr = 0, b = 0, w = 0
    for (let j = head[V[i]!]!; j >= 0; j = next[j]!) {
      const h = Math.floor(j / 3) * 4
      if (F[f]! * F[h]! + F[f + 1]! * F[h + 1]! + F[f + 2]! * F[h + 2]! < cos) continue
      x += F[h]! * F[h + 3]!
      y += F[h + 1]! * F[h + 3]!
      z += F[h + 2]! * F[h + 3]!
      if (!tint) continue
      // Màu gần giống nhau thì hòa vào nhau, khác hẳn thì giữ ranh giới.
      const p = i * K + off[ci]!, q = j * K + off[ci]!
      const d = Math.abs(A[p]! - A[q]!) + Math.abs(A[p + 1]! - A[q + 1]!) + Math.abs(A[p + 2]! - A[q + 2]!)
      if (!blend && d > 0.1) continue
      r += A[q]!; gr += A[q + 1]!; b += A[q + 2]!; w++
    }
    const l = Math.hypot(x, y, z)
    if (l > 0) N.set([x / l, y / l, z / l], i * 3)
    else N.set([F[f]!, F[f + 1]! || 1, F[f + 2]!], i * 3)
    if (tint) {
      const p = i * K + off[ci]!
      if (w) tint.set([r / w, gr / w, b / w], i * 3)
      else tint.set([A[p]!, A[p + 1]!, A[p + 2]!], i * 3)
    }
  }
  if (tint) for (let i = 0; i < nt * 3; i++) for (let c = 0; c < 3; c++) A[i * K + off[ci]! + c] = tint[i * 3 + c]!

  const si = names.indexOf('skinIndex')
  const sw = names.indexOf('skinWeight')
  /** Trung bình thuộc tính của hai góc; xương thì gộp bốn xương nặng nhất. */
  const half = (from: Float32Array, a: number, b: number, out: Float32Array, o: number) => {
    for (let c = 0; c < K; c++) out[o + c] = (from[a + c]! + from[b + c]!) / 2
    if (si < 0 || sw < 0) return
    const m = new Map<number, number>()
    for (const q of [a, b]) for (let c = 0; c < 4; c++) {
      const bone = from[q + off[si]! + c]!
      m.set(bone, (m.get(bone) ?? 0) + from[q + off[sw]! + c]! / 2)
    }
    const top = [...m].sort((p, q) => q[1] - p[1]).slice(0, 4)
    const sum = top.reduce((s, p) => s + p[1], 0) || 1
    for (let c = 0; c < 4; c++) {
      out[o + off[si]! + c] = top[c]?.[0] ?? 0
      out[o + off[sw]! + c] = (top[c]?.[1] ?? 0) / sum
    }
  }

  for (let lv = 0; lv < levels; lv++) {
    // Mỗi cạnh nhớ tối đa hai pháp tuyến ở mỗi đầu: cạnh gấp thì cong theo cả hai mặt.
    const ids = new Map<number, number>()
    const E: number[] = [] // lo, hi, rồi 4 chỉ số góc: lo1 lo2 hi1 hi2
    const edgeOf = new Int32Array(nt * 3)
    for (let t = 0; t < nt; t++) for (let k = 0; k < 3; k++) {
      const i = t * 3 + k, j = t * 3 + ((k + 1) % 3)
      const flip = V[i]! > V[j]!
      const [l, h] = flip ? [j, i] : [i, j]
      const key = V[l]! * EDGE + V[h]!
      let e = ids.get(key)
      if (e === undefined) {
        e = E.length / 6
        ids.set(key, e)
        E.push(V[l]!, V[h]!, l, -1, h, -1)
      } else if (E[e * 6 + 3]! < 0) {
        E[e * 6 + 3] = l
        E[e * 6 + 5] = h
      }
      edgeOf[i] = e
    }
    const ne = E.length / 6
    const mid = new Int32Array(ne).fill(-1)
    const Q = P.length
    const tangent = (ex: number, ey: number, ez: number, len: number, a: number, b: number): [number, number, number] => {
      let nx = N[a * 3]!, ny = N[a * 3 + 1]!, nz = N[a * 3 + 2]!
      let d = ex * nx + ey * ny + ez * nz
      let x = ex - d * nx, y = ey - d * ny, z = ez - d * nz
      if (b >= 0) {
        const mx = N[b * 3]!, my = N[b * 3 + 1]!, mz = N[b * 3 + 2]!
        const c = nx * mx + ny * my + nz * mz
        nx = mx - c * nx; ny = my - c * ny; nz = mz - c * nz
        const s = Math.hypot(nx, ny, nz)
        if (s > 0.2) {
          nx /= s; ny /= s; nz /= s
          d = x * nx + y * ny + z * nz
          x -= d * nx; y -= d * ny; z -= d * nz
        }
      }
      const s = Math.hypot(x, y, z)
      // Gần như dựng đứng so với mặt phẳng tiếp xúc: coi là thẳng.
      return s < len * 0.5 ? [ex, ey, ez] : [(x / s) * len, (y / s) * len, (z / s) * len]
    }
    let splits = 0
    for (let e = 0; e < ne; e++) {
      const o = e * 6
      const a = E[o]! * 3, b = E[o + 1]! * 3
      const ex = P[b]! - P[a]!, ey = P[b + 1]! - P[a + 1]!, ez = P[b + 2]! - P[a + 2]!
      const len = Math.hypot(ex, ey, ez)
      if (len * grid < 40) continue
      const s = tangent(ex, ey, ez, len, E[o + 2]!, E[o + 3]!)
      const u = tangent(ex, ey, ez, len, E[o + 4]!, E[o + 5]!)
      const dx = (s[0] - u[0]) / 8, dy = (s[1] - u[1]) / 8, dz = (s[2] - u[2]) / 8
      const d = Math.hypot(dx, dy, dz)
      if (d < len * 0.022 || d < 0.003) continue
      const k = Math.min(1, (len * 0.16) / d)
      mid[e] = P.length / 3
      P.push((P[a]! + P[b]!) / 2 + dx * k, (P[a + 1]! + P[b + 1]!) / 2 + dy * k, (P[a + 2]! + P[b + 2]!) / 2 + dz * k)
      splits++
    }
    let total = nt
    for (let i = 0; i < nt * 3; i++) if (mid[edgeOf[i]!]! >= 0) total++
    if (!splits || total > max) {
      P.length = Q
      break
    }
    const V2 = new Int32Array(total * 3)
    const N2 = new Float32Array(total * 9)
    const A2 = new Float32Array(total * 3 * K)
    // Sáu góc tạm của một tam giác: 3 đỉnh và 3 điểm giữa
    const tv = new Int32Array(6)
    const tn = new Float32Array(18)
    const ta = new Float32Array(6 * K)
    let w = 0
    const put = (a: number, b: number, c: number) => {
      for (const q of [a, b, c]) {
        V2[w] = tv[q]!
        for (let j = 0; j < 3; j++) N2[w * 3 + j] = tn[q * 3 + j]!
        for (let j = 0; j < K; j++) A2[w * K + j] = ta[q * K + j]!
        w++
      }
    }
    for (let t = 0; t < nt; t++) {
      const i = t * 3
      const m = [mid[edgeOf[i]!]!, mid[edgeOf[i + 1]!]!, mid[edgeOf[i + 2]!]!]
      for (let k = 0; k < 3; k++) {
        tv[k] = V[i + k]!
        for (let j = 0; j < 3; j++) tn[k * 3 + j] = N[(i + k) * 3 + j]!
        for (let j = 0; j < K; j++) ta[k * K + j] = A[(i + k) * K + j]!
      }
      for (let k = 0; k < 3; k++) {
        if (m[k]! < 0) continue
        const b = (k + 1) % 3
        tv[3 + k] = m[k]!
        const p = tv[k]! * 3, q = tv[b]! * 3
        const ex = P[q]! - P[p]!, ey = P[q + 1]! - P[p + 1]!, ez = P[q + 2]! - P[p + 2]!
        let x = tn[k * 3]! + tn[b * 3]!, y = tn[k * 3 + 1]! + tn[b * 3 + 1]!, z = tn[k * 3 + 2]! + tn[b * 3 + 2]!
        const v = (2 * (ex * x + ey * y + ez * z)) / (ex * ex + ey * ey + ez * ez || 1)
        x -= v * ex; y -= v * ey; z -= v * ez
        const l = Math.hypot(x, y, z) || 1
        tn[9 + k * 3] = x / l; tn[10 + k * 3] = y / l; tn[11 + k * 3] = z / l
        if (K) half(ta, k * K, b * K, ta, (3 + k) * K)
      }
      const n = m.filter((q) => q >= 0).length
      if (n === 0) put(0, 1, 2)
      else if (n === 3) {
        put(0, 3, 5); put(3, 1, 4); put(5, 4, 2); put(3, 4, 5)
      } else if (n === 1) {
        const k = m.findIndex((q) => q >= 0)
        const b = (k + 1) % 3, c = (k + 2) % 3
        put(k, 3 + k, c); put(3 + k, b, c)
      } else {
        const k = m.findIndex((q) => q < 0) // cạnh k → k+1 không chia
        const b = (k + 1) % 3, c = (k + 2) % 3
        put(c, 3 + c, 3 + b); put(k, b, 3 + b); put(k, 3 + b, 3 + c)
      }
    }
    V = V2
    N = N2
    A = A2
    nt = total
  }

  // Gộp lại các góc giống hệt nhau để máy vẽ nhẹ hơn
  const index = new Uint32Array(nt * 3)
  const seen = new Map<string, number>()
  const from: number[] = []
  for (let i = 0; i < nt * 3; i++) {
    let key = `${V[i]},${Math.round(N[i * 3]! * 60)},${Math.round(N[i * 3 + 1]! * 60)},${Math.round(N[i * 3 + 2]! * 60)}`
    for (let c = 0; c < K; c++) key += `,${Math.round(A[i * K + c]! * 200)}`
    let id = seen.get(key)
    if (id === undefined) {
      id = from.length
      seen.set(key, id)
      from.push(i)
    }
    index[i] = id
  }
  const out = new THREE.BufferGeometry()
  const op = new Float32Array(from.length * 3)
  const on = new Float32Array(from.length * 3)
  from.forEach((i, k) => {
    for (let c = 0; c < 3; c++) {
      op[k * 3 + c] = P[V[i]! * 3 + c]!
      on[k * 3 + c] = N[i * 3 + c]!
    }
  })
  out.setAttribute('position', new THREE.BufferAttribute(op, 3))
  out.setAttribute('normal', new THREE.BufferAttribute(on, 3))
  names.forEach((n, j) => {
    const s = size[j]!
    const a = n === 'skinIndex' ? new Uint16Array(from.length * s) : new Float32Array(from.length * s)
    from.forEach((i, k) => {
      for (let c = 0; c < s; c++) a[k * s + c] = A[i * K + off[j]! + c]!
    })
    out.setAttribute(n, new THREE.BufferAttribute(a, s))
  })
  out.setIndex(new THREE.BufferAttribute(index, 1))
  out.userData = { ...src.userData, min: true }
  return out
}

/** Mô hình Blender dùng chung giữa các cảnh nên chỉ làm mịn một lần. */
const shared = new WeakMap<THREE.BufferGeometry, THREE.BufferGeometry>()

export interface Polished { mesh: THREE.Mesh; old: THREE.BufferGeometry; seen: number }

/** Làm mịn mọi vật trong cảnh. Trả về danh sách để trả lại hình cũ cho vật tự đổi dáng (cờ, buồm). */
export function polish(root: THREE.Object3D): Polished[] {
  const done = new Map<THREE.BufferGeometry, THREE.BufferGeometry>()
  const list: Polished[] = []
  root.traverse((o) => {
    if (!(o instanceof THREE.Mesh)) return
    const mats: THREE.Material[] = Array.isArray(o.material) ? o.material : [o.material]
    const lit = mats.some((m) => m instanceof THREE.MeshStandardMaterial)
    for (const m of mats) if (m instanceof THREE.MeshStandardMaterial && m.flatShading) {
      m.flatShading = false
      m.needsUpdate = true
    }
    const old = o.geometry as THREE.BufferGeometry
    if (!lit || old.userData.min || Array.isArray(o.material)) return
    // Vải phẳng do cảnh tự uốn mỗi khung hình
    if (/^(Plane|Shape|Circle|Ring)Geometry$/.test(old.type) || version(old) > 0) {
      if (!old.getAttribute('normal')) old.computeVertexNormals()
      return
    }
    let neu = done.get(old) ?? shared.get(old)
    if (!neu) {
      const n = o instanceof THREE.InstancedMesh ? o.count : 1
      const skinned = o instanceof THREE.SkinnedMesh
      const far = !!old.userData.far
      neu = refine(old, { levels: far ? 0 : skinned ? 1 : 2, max: n > 1 ? 130000 / n : 40000, crease: skinned ? 80 : 71 })
      if (old.userData.shared) {
        neu.dispose = () => {}
        shared.set(old, neu)
      } else done.set(old, neu)
    }
    o.geometry = neu
    list.push({ mesh: o, old, seen: version(old) })
  })
  return list
}

/** Số lần cảnh đã sửa hình này; tăng lên nghĩa là vật tự đổi dáng. */
export const version = (g: THREE.BufferGeometry) => (g.getAttribute('position') as THREE.BufferAttribute).version
