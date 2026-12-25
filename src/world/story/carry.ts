import * as THREE from 'three'
import type { Kit } from '../kit'
import type { Act } from '../kit/rigged'

/** Cách mang: ôm trước ngực, bưng, vác vai, gánh đòn, khiêng hai người. */
export type LoadKind = 'gio' | 'bat' | 'cui' | 'day' | 'bao' | 'ra' | 'ganh' | 'nuoc' | 'khieng' | 'coc' | 'cot'

interface Way {
  /** Tên trên nút. */
  name: string
  verb: string
  /** Mét mỗi giây. */
  speed: number
  /** Chỗ đặt tâm món đồ trên người, theo cỡ người lớn. */
  at: [number, number, number]
  L?: [number, number, number]
  R?: [number, number, number]
  bend?: { x?: number; y?: number; z?: number }
  /** Hai người khiêng, cách nhau chừng này mét. */
  pair?: number
}

const SHOULDER: [number, number, number] = [-0.18, 1.47, 0]
export const WAYS: Record<LoadKind, Way> = {
  gio: { name: 'giỏ thóc', verb: 'Ôm', speed: 4.4, at: [0, 0.92, 0.36], L: [0.29, 1.02, 0.34], R: [-0.29, 1.02, 0.34], bend: { x: -0.08 } },
  bat: { name: 'bát cơm', verb: 'Bưng', speed: 3.8, at: [0, 1.1, 0.4], L: [0.1, 1.08, 0.37], R: [-0.1, 1.08, 0.37] },
  cui: { name: 'bó củi', verb: 'Ôm', speed: 4.4, at: [0, 0.98, 0.32], L: [0.24, 0.98, 0.4], R: [-0.24, 0.98, 0.4], bend: { x: -0.08 } },
  day: { name: 'cuộn dây', verb: 'Vác', speed: 4.6, at: [-0.2, 1.28, 0], R: [-0.24, 1.2, 0.26] },
  bao: { name: 'bao thóc', verb: 'Vác', speed: 3.9, at: [-0.23, 1.5, -0.02], R: [-0.27, 1.62, 0.3], L: [-0.02, 1.38, 0.36], bend: { x: 0.16, z: 0.1 } },
  ra: { name: 'bó rạ', verb: 'Vác', speed: 4.4, at: [-0.27, 1.52, -0.05], R: [-0.3, 1.6, 0.34], bend: { x: 0.12, z: 0.08 } },
  ganh: { name: 'gánh thóc', verb: 'Gánh', speed: 4.2, at: SHOULDER, R: [-0.18, 1.5, 0.42], bend: { x: 0.08 } },
  nuoc: { name: 'gánh nước', verb: 'Gánh', speed: 4, at: SHOULDER, R: [-0.18, 1.5, 0.42], bend: { x: 0.08 } },
  khieng: { name: 'sọt thóc', verb: 'Khiêng', speed: 4, at: SHOULDER, R: [-0.18, 1.5, 0.36], bend: { x: 0.08 }, pair: 2.3 },
  coc: { name: 'cây cọc', verb: 'Khiêng', speed: 3.6, at: SHOULDER, R: [-0.2, 1.56, 0.34], L: [-0.02, 1.44, 0.3], bend: { x: 0.12 }, pair: 2.6 },
  cot: { name: 'cây cột', verb: 'Khiêng', speed: 3.6, at: SHOULDER, R: [-0.2, 1.56, 0.34], L: [-0.02, 1.44, 0.3], bend: { x: 0.12 }, pair: 2.6 },
}

const vec = (a: [number, number, number]) => new THREE.Vector3(...a)

function basket(kit: Kit, r: number, fill: string) {
  const g = new THREE.Group()
  const wall = kit.cyl(r, r * 0.72, r, '#a9854d', 12)
  const rim = kit.cyl(r * 1.05, r * 1.05, r * 0.14, '#8a6a42', 12)
  rim.position.y = r * 0.9
  const heap = kit.cone(r * 0.9, r * 0.5, fill, 12)
  heap.position.y = r * 0.95
  g.add(wall, rim, heap)
  return g
}

const SLACK = 0.2

/** Hai đầu đòn gánh: dây treo và thúng, đung đưa theo bước đi. */
function hung(kit: Kit, what: THREE.Object3D, z: number, drop: number) {
  const g = new THREE.Group()
  g.name = 'treo'
  g.position.set(0, -0.02, z)
  for (const [x, dz] of [[0.2, 0], [-0.2, 0], [0, 0.2], [0, -0.2]] as const) {
    const cord = kit.box(0.018, Math.hypot(drop, 0.2), 0.018, '#6b5230')
    cord.position.set(x, -drop, dz)
    cord.rotation.set(-Math.atan2(dz, drop), 0, Math.atan2(x, drop))
    g.add(cord)
  }
  g.add(what)
  // Đặt xuống thì dây chùng, đòn hạ sát miệng thúng.
  g.userData.slack = (k: number) => {
    const s = SLACK + (1 - SLACK) * k
    for (const c of g.children) {
      if (c === what) c.position.y = -drop * s - 0.22
      else {
        c.scale.y = s
        c.position.y = -drop * s
      }
    }
  }
  g.userData.slack(0)
  return g
}

/** Mô hình món đồ. Gốc là chỗ tay hoặc vai giữ. */
export function buildLoad(kit: Kit, kind: LoadKind): THREE.Group {
  const g = new THREE.Group()
  const lay = (m: THREE.Object3D, x: number, y: number, z: number, along: 'x' | 'z') => {
    m.rotation[along === 'z' ? 'x' : 'z'] = along === 'z' ? Math.PI / 2 : -Math.PI / 2
    m.position.set(x, y, z)
    g.add(m)
  }
  if (kind === 'gio') {
    const b = basket(kit, 0.32, '#e3c06a')
    b.position.y = -0.14
    g.add(b)
  } else if (kind === 'bat') {
    g.add(kit.cyl(0.15, 0.08, 0.1, '#efe7d4', 12))
    const rice = kit.cone(0.13, 0.08, '#fffaf0', 12)
    rice.position.y = 0.09
    g.add(rice)
  } else if (kind === 'cui') {
    for (let i = 0; i < 7; i++) lay(kit.cyl(0.045, 0.05, 0.86, i % 2 ? '#7a5636' : '#93693f', 7), -0.43, (i > 3 ? 0.12 : 0.03) + (i > 5 ? 0.09 : 0), [-0.14, -0.05, 0.04, 0.13, -0.09, 0.06, 0][i]!, 'x')
  } else if (kind === 'day') {
    for (let i = 0; i < 3; i++) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.27 - i * 0.015, 0.035, 7, 20), kit.mat(i % 2 ? '#b08c55' : '#c4a063'))
      ring.rotation.y = Math.PI / 2
      ring.position.x = (i - 1) * 0.06
      g.add(ring)
    }
  } else if (kind === 'bao') {
    const sack = new THREE.Mesh(new THREE.SphereGeometry(0.24, 14, 10).scale(0.95, 0.8, 1.75), kit.mat('#cdb27a'))
    const knot = kit.cone(0.1, 0.2, '#b89a60', 8)
    knot.rotation.x = -Math.PI / 2
    knot.position.z = -0.36
    const tie = kit.cyl(0.075, 0.075, 0.05, '#8a5a32', 8)
    tie.rotation.x = Math.PI / 2
    tie.position.z = -0.42
    sack.position.y = knot.position.y = tie.position.y = 0.12
    g.add(sack, knot, tie)
  } else if (kind === 'ra') {
    lay(kit.cyl(0.24, 0.17, 0.85, '#d9b85e', 10), 0, 0.14, 0, 'z')
    lay(kit.cyl(0.26, 0.17, 0.85, '#c9a548', 10), 0, 0.14, 0, 'z')
    g.children[1]!.rotation.x = -Math.PI / 2
    lay(kit.cyl(0.185, 0.185, 0.08, '#8a5a32', 10), 0, 0.14, -0.04, 'z')
  } else if (kind === 'ganh' || kind === 'nuoc') {
    lay(kit.cyl(0.028, 0.028, 1.9, '#9a7444', 7), 0, 0.02, -0.95, 'z')
    for (const k of [-1, 1]) {
      const b = kind === 'ganh' ? basket(kit, 0.29, '#e3c06a') : new THREE.Group().add(kit.cyl(0.22, 0.18, 0.32, '#7a5636', 12))
      if (kind === 'nuoc') {
        const water = kit.cyl(0.2, 0.2, 0.02, '#7fb0b8', 12)
        water.position.y = 0.29
        b.add(water)
      }
      g.add(hung(kit, b, 0.9 * k, 0.6))
    }
  } else if (kind === 'khieng') {
    lay(kit.cyl(0.035, 0.035, 2.9, '#9a7444', 7), 0, 0.02, -1.45, 'z')
    g.add(hung(kit, basket(kit, 0.44, '#e3c06a'), 0, 0.5))
  } else {
    lay(kit.cyl(0.13, 0.15, 3.6, '#75502f', 10), 0, 0.12, -1.8, 'z')
    // Cọc thì vót nhọn, cột nhà thì không.
    if (kind === 'coc') lay(kit.cone(0.13, 0.5, '#d9b483', 10), 0, 0.12, 1.8, 'z')
  }
  return g
}

const LIFT = 1
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

/** Một món đồ đang được mang: cúi nhấc, đi, cúi đặt. */
export class Carry {
  readonly body: THREE.Group
  readonly way: Way
  /** 0 nằm dưới đất, 1 nằm gọn trên người. */
  private k = 0
  private dir: 1 | -1 = 1
  private ground = new THREE.Vector3()
  private groundRot = 0
  private last = new THREE.Vector3()
  private swing = 0
  private swingV = 0
  private step = 0
  private up = 0
  private done: (() => void) | null = null
  readonly act: Act = { carry: true }
  readonly mateAct: Act = { carry: true }

  constructor(
    private kit: Kit,
    readonly kind: LoadKind,
    private who: THREE.Group,
    private mate: THREE.Group | null,
  ) {
    this.way = WAYS[kind]
    this.body = buildLoad(kit, kind)
    this.body.rotation.order = 'YXZ'
    kit.root.add(this.body)
  }

  /** Dựng cây gỗ đứng lên, chân đặt đúng chỗ vừa hạ. */
  raise(k: number, dt: number) {
    this.up += (k - this.up) * Math.min(1, dt * 7)
    this.body.rotation.x = (-Math.PI / 2) * this.up
    this.body.position.y = this.ground.y + 1.7 * this.up
  }

  /** Độ cao gốc món đồ khi nằm dưới đất. */
  private rest(x: number, z: number) {
    const { kind } = this
    const up = kind === 'ganh' || kind === 'nuoc' ? 0.6 * SLACK + 0.26 : kind === 'khieng' ? 0.5 * SLACK + 0.26 : kind === 'gio' ? 0.16 : kind === 'day' ? 0.05 : 0.04
    return this.kit.standY(x, z) + up * this.scale
  }

  get scale() {
    return this.way.pair ? 1 : 0.86
  }

  /** Để món đồ xuống đất, chưa ai cầm. */
  lay(x: number, z: number, rot = 0) {
    this.k = 0
    this.ground.set(x, this.rest(x, z), z)
    this.groundRot = rot
    this.body.position.copy(this.ground)
    this.body.rotation.set(0, rot, this.kind === 'day' ? Math.PI / 2 : 0)
    this.body.scale.setScalar(this.scale)
  }

  get moving() {
    return this.done !== null
  }
  get held() {
    return this.k >= 1
  }

  lift(after: () => void) {
    this.dir = 1
    this.done = after
    this.last.copy(this.who.position)
  }

  /** Cúi đặt xuống ngay trước mặt, hoặc đúng chỗ đã định. */
  drop(at: [number, number] | null, after: () => void) {
    const p = this.who.position
    const r = this.who.rotation.y
    const far = this.way.pair ? -this.way.pair / 2 : 0.62
    const [x, z] = at ?? [p.x + Math.sin(r) * far, p.z + Math.cos(r) * far]
    this.ground.set(x, this.rest(x, z), z)
    this.groundRot = r
    this.dir = -1
    this.done = after
  }

  release() {
    for (const b of [this.who, this.mate]) {
      if (!b) continue
      if (b.userData.act === this.act || b.userData.act === this.mateAct) delete b.userData.act
      if (b.userData.clip === 'cui') delete b.userData.clip
    }
  }

  update(dt: number, t: number) {
    const { who, mate, way, body } = this
    const fig = (who.userData.fig as THREE.Object3D | undefined) ?? who
    if (this.done) this.k = Math.min(1, Math.max(0, this.k + (this.dir * dt) / LIFT))
    const k = smooth((this.k - 0.3) / 0.7)

    // Bước đi làm quang gánh nhún và đung đưa.
    const dx = who.position.x - this.last.x
    const dz = who.position.z - this.last.z
    this.last.copy(who.position)
    const v = dt > 0 ? Math.min(6, Math.hypot(dx, dz) / dt) : 0
    this.step += v * dt * 3.4
    const pull = -this.swing * 22 - this.swingV * 2.6 - Math.min(v, 4) * 0.4 + Math.sin(this.step) * Math.min(v, 4) * 1.3
    this.swingV += pull * dt
    this.swing += this.swingV * dt
    for (const h of body.children)
      if (h.name === 'treo') {
        h.rotation.x = this.swing * k
        h.userData.slack(k)
      }
    const bob = Math.abs(Math.sin(this.step)) * Math.min(1, v / 3) * 0.035

    if (mate && way.pair) {
      // Người sau bám theo như có dây nối, nên qua khúc quanh vẫn tự nhiên.
      const back = mate.position.clone().sub(who.position).setY(0)
      const d = back.length()
      if (d < 0.2) back.set(-Math.sin(who.rotation.y), 0, -Math.cos(who.rotation.y))
      back.normalize()
      const gap = d > way.pair || d < way.pair * 0.7 ? d + (way.pair - d) * Math.min(1, dt * 9) : d
      const x = who.position.x + back.x * gap
      const z = who.position.z + back.z * gap
      mate.position.set(x, this.kit.standY(x, z), z)
      mate.rotation.y = Math.atan2(-back.x, -back.z)
    }

    fig.updateWorldMatrix(true, false)
    const to = fig.localToWorld(vec(way.at))
    let rot = who.rotation.y
    let tip = 0
    if (mate && way.pair) {
      const mf = (mate.userData.fig as THREE.Object3D | undefined) ?? mate
      mf.updateWorldMatrix(true, false)
      const b = mf.localToWorld(vec(way.at))
      const span = Math.hypot(to.x - b.x, to.z - b.z)
      rot = Math.atan2(to.x - b.x, to.z - b.z)
      tip = Math.atan2(b.y - to.y, span)
      to.lerp(b, 0.5)
    }
    to.y += bob
    const turn = Math.atan2(Math.sin(rot - this.groundRot), Math.cos(rot - this.groundRot))
    body.position.lerpVectors(this.ground, to, k)
    // Nhấc theo đường cong, không xuyên qua người.
    if (way.at[1] > 1.2 && !way.pair) {
      const out = Math.sin(k * Math.PI) * 0.35
      body.position.x += Math.sin(who.rotation.y) * out
      body.position.z += Math.cos(who.rotation.y) * out
    }
    body.rotation.set(tip * k, this.groundRot + turn * k, this.kind === 'day' ? (Math.PI / 2) * (1 - k) : Math.sin(t * 1.3) * 0.015 * k)

    const low = this.k < 0.45
    for (const [b, a] of [[who, this.act], [mate, this.mateAct]] as const) {
      if (!b) continue
      b.userData.act = a
      if (low) b.userData.clip = 'cui'
      else if (b.userData.clip === 'cui') delete b.userData.clip
      const reach = (side: 1 | -1, p?: [number, number, number]) => {
        const g = new THREE.Vector3(0.2 * side, 0.32, 0.52)
        return p ? g.lerp(vec(p), k) : k < 0.75 ? g.lerp(new THREE.Vector3(0.24 * side, 0.95, 0.28), k) : undefined
      }
      a.L = reach(1, way.L)
      a.R = reach(-1, way.R)
      a.bend = { x: (way.bend?.x ?? 0) * k, z: (way.bend?.z ?? 0) * k }
    }

    const end = this.dir > 0 ? this.k >= 1 : this.k <= 0
    if (this.done && end) {
      const f = this.done
      this.done = null
      if (this.dir < 0) this.release()
      f()
    }
  }
}
