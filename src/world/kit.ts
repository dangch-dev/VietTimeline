import * as THREE from 'three'
import type { EraTheme } from '../content/themes'
import * as action from './kit/action'
import * as buildings from './kit/buildings'
import * as nature from './kit/nature'
import { dress } from './models'
import * as people from './kit/people'
import type { Quality } from './quality'
import type { Look, WorldSpec, XZ } from './types'

export const WATER_Y = -0.6

type Tick = (t: number, dt: number) => void
interface Deck { x: number; z: number; w: number; d: number; y: number; rot: number }

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}

function distToPath(x: number, z: number, path: XZ[]): number {
  let best = Infinity
  for (let i = 1; i < path.length; i++) {
    const [ax, az] = path[i - 1]!
    const [bx, bz] = path[i]!
    const dx = bx - ax
    const dz = bz - az
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)))
    best = Math.min(best, Math.hypot(x - ax - t * dx, z - az - t * dz))
  }
  return best
}

/** Độ cao mặt đất từ mô tả địa hình: đồi cộng lên, sông và biển khoét xuống. */
export function groundHeight(spec: WorldSpec, x: number, z: number): number {
  const t = spec.terrain
  let y = 0
  for (const h of t?.hills ?? []) y += h.h * smooth(1 - Math.hypot(x - h.at[0], z - h.at[1]) / h.r)
  for (const r of t?.rivers ?? []) {
    const k = smooth((r.width / 2 + 3 - distToPath(x, z, r.path)) / 5)
    y = y * (1 - k) - 2.6 * k
  }
  if (t?.seaBeyondZ !== undefined) {
    const k = smooth((t.seaBeyondZ + 4 - z) / 8)
    y = y * (1 - k) - 3 * k
  }
  return t?.shape ? t.shape(x, z, y) : y
}

/** Bộ đồ dựng cảnh. Xem KIT_API.md. */
export class Kit {
  readonly root = new THREE.Group()
  readonly ticks: Tick[] = []
  readonly blockers: { x: number; z: number; r: number }[] = []
  readonly decks: Deck[] = []
  private mats = new Map<string, THREE.MeshStandardMaterial>()
  /** Nước dâng thêm so với mức thường, mét. */
  tide = 0
  /** 0 là spec.time, 1 là spec.timeTo. */
  hour = 0
  private seed = 7

  constructor(
    readonly spec: WorldSpec,
    readonly theme: EraTheme,
    readonly quality: Quality = 'dep',
  ) {}

  /** Số ngẫu nhiên cố định 0–1, để mỗi lần vào cảnh đều giống nhau. */
  rand(): number {
    this.seed = (this.seed * 16807) % 2147483647
    return this.seed / 2147483647
  }

  height(x: number, z: number): number {
    return groundHeight(this.spec, x, z)
  }

  /** Độ cao chỗ đứng: mặt sàn nếu có, nếu không là mặt đất. */
  standY(x: number, z: number): number {
    for (const d of this.decks) {
      const c = Math.cos(-d.rot)
      const s = Math.sin(-d.rot)
      const lx = (x - d.x) * c + (z - d.z) * s
      const lz = -(x - d.x) * s + (z - d.z) * c
      if (Math.abs(lx) <= d.w / 2 && Math.abs(lz) <= d.d / 2) return d.y
    }
    return this.height(x, z)
  }

  mat(color: string, opts: { emissive?: string; opacity?: number } = {}): THREE.MeshStandardMaterial {
    const key = `${color}|${opts.emissive ?? ''}|${opts.opacity ?? 1}`
    let m = this.mats.get(key)
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, flatShading: this.quality === 'nhe', roughness: 0.9, side: THREE.DoubleSide })
      if (opts.emissive) {
        m.emissive.set(opts.emissive)
        m.emissiveIntensity = 1.6
      }
      if (opts.opacity !== undefined) {
        m.transparent = true
        m.opacity = opts.opacity
      }
      this.mats.set(key, m)
    }
    return m
  }

  private shadow(m: THREE.Mesh) {
    m.castShadow = true
    m.receiveShadow = true
    return m
  }

  box(w: number, h: number, d: number, color: string): THREE.Mesh {
    return this.shadow(new THREE.Mesh(new THREE.BoxGeometry(w, h, d).translate(0, h / 2, 0), this.mat(color)))
  }
  cyl(rTop: number, rBottom: number, h: number, color: string, seg = 8): THREE.Mesh {
    return this.shadow(new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBottom, h, seg).translate(0, h / 2, 0), this.mat(color)))
  }
  cone(r: number, h: number, color: string, seg = 6): THREE.Mesh {
    return this.shadow(new THREE.Mesh(new THREE.ConeGeometry(r, h, seg).translate(0, h / 2, 0), this.mat(color)))
  }

  add<T extends THREE.Object3D>(obj: T, x = 0, z = 0, y = 0): T {
    obj.position.set(x, this.height(x, z) + y, z)
    this.root.add(obj)
    return obj
  }

  /** Đăng ký chuyển động nền, chạy mỗi khung hình. */
  onTick(fn: Tick) {
    this.ticks.push(fn)
  }

  block(x: number, z: number, r: number) {
    this.blockers.push({ x, z, r })
  }

  deck(x: number, z: number, w: number, d: number, y: number, rot = 0) {
    this.decks.push({ x, z, w, d, y, rot })
  }

  // Thiên nhiên
  tree = (x: number, z: number, o: nature.TreeOpts = {}) => nature.tree(this, x, z, o)
  forest = (kind: nature.TreeKind, area: Area, n: number, o: { s?: number } = {}) => nature.forest(this, kind, area, n, o)
  karst = (x: number, z: number, o: { s?: number } = {}) => nature.karst(this, x, z, o)
  range = (o: nature.RangeOpts) => nature.range(this, o)
  rock = (x: number, z: number, o: { s?: number } = {}) => nature.rock(this, x, z, o)
  field = (x: number, z: number, w: number, d: number) => nature.field(this, x, z, w, d)
  path = (points: XZ[], width: number, color?: string) => nature.path(this, points, width, color)

  // Công trình
  house = (x: number, z: number, o: buildings.HouseOpts = {}) => dress(buildings.house(this, x, z, o), `house-${o.kind ?? 'tile'}`)
  gate = (x: number, z: number, o: buildings.GateOpts = {}) => dress(buildings.gate(this, x, z, o), `gate-${o.kind ?? 'citadel'}`)
  wall = (from: XZ, to: XZ, o: buildings.WallOpts = {}) => buildings.wall(this, from, to, o)
  tower = (x: number, z: number, o: buildings.TowerOpts = {}) => dress(buildings.tower(this, x, z, o), `tower-${o.kind ?? 'watch'}`)
  bridge = (from: XZ, to: XZ, o: buildings.BridgeOpts = {}) => buildings.bridge(this, from, to, o)
  stall = (x: number, z: number, o: { rot?: number; color?: string } = {}) => buildings.stall(this, x, z, o)
  stele = (x: number, z: number, o: { s?: number; rot?: number } = {}) => buildings.stele(this, x, z, o)
  drum = (x: number, z: number, o: { s?: number } = {}) => buildings.drum(this, x, z, o)
  lantern = (x: number, z: number, o: { h?: number; color?: string } = {}) => buildings.lantern(this, x, z, o)
  crates = (x: number, z: number, n = 4) => buildings.crates(this, x, z, n)

  // Sông nước, chiến trận
  boat = (x: number, z: number, o: action.BoatOpts = {}) => action.boat(this, x, z, o)
  stakes = (x: number, z: number, o: action.StakesOpts = {}) => action.stakes(this, x, z, o)
  flag = (x: number, z: number, o: action.FlagOpts = {}) => action.flag(this, x, z, o)
  fire = (x: number, z: number, o: { s?: number; y?: number } = {}) => action.fire(this, x, z, o)
  smoke = (x: number, z: number, o: { s?: number; y?: number } = {}) => action.smoke(this, x, z, o)
  cannon = (x: number, z: number, o: action.PropOpts = {}) => action.cannon(this, x, z, o)
  truck = (x: number, z: number, o: action.PropOpts = {}) => action.truck(this, x, z, o)
  tank = (x: number, z: number, o: action.PropOpts = {}) => action.tank(this, x, z, o)
  plane = (x: number, z: number, o: action.PropOpts & { y?: number } = {}) => action.plane(this, x, z, o)
  bicycle = (x: number, z: number, o: action.PropOpts = {}) => action.bicycle(this, x, z, o)
  animal = (x: number, z: number, o: action.AnimalOpts = {}) => action.animal(this, x, z, o)

  // Người
  person = (x: number, z: number, look: Look = {}, o: people.PersonOpts = {}) => people.person(this, x, z, look, o)
  crowd = (area: Area, n: number, look: Look = {}, o: people.CrowdOpts = {}) => people.crowd(this, area, n, look, o)
}

export interface Area { x: number; z: number; w: number; d: number }
