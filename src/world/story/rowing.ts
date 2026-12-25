import * as THREE from 'three'
import type { Kit } from '../kit'
import type { Act } from '../kit/rigged'

/**
 * cheo: đứng chèo hai mái, mỗi tay một mái. dam: ngồi chèo một mái dầm, đổi bên khi rẽ. sao: đứng mũi thuyền cầm sào dò đáy.
 */
export type RowKind = 'cheo' | 'dam' | 'sao'

/** Thuyền đang chạy thế nào. */
export interface Drive {
  /** Mái chèo khua nhanh chậm, 1 là chèo thường, âm là chèo lùi. */
  pace: number
  /** Rẽ: 1 là rẽ sang phải của người chèo, -1 là sang trái, 0 là đi thẳng. */
  turn: number
  /** Chỗ sào cần dò, trong hệ của thuyền: dương là bên trái. */
  probe?: number
}

const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const UP = V(0, 1, 0)

/** Vòng sóng loang ở chỗ mái chèo chạm nước và vệt nước sau đuôi. */
export class Ripples {
  private rings: { m: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; life: number; max: number; size: number }[] = []
  private i = 0
  constructor(kit: Kit) {
    for (let i = 0; i < 28; i++) {
      const m = new THREE.Mesh(new THREE.RingGeometry(0.72, 1, 20).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }))
      m.userData.net = 'hat'
      m.visible = false
      kit.root.add(m)
      this.rings.push({ m, life: 0, max: 1, size: 1 })
    }
  }
  add(x: number, y: number, z: number, size: number, seconds: number) {
    const r = this.rings[this.i++ % this.rings.length]!
    r.life = r.max = seconds
    r.size = size
    r.m.position.set(x, y, z)
    r.m.visible = true
  }
  update(dt: number) {
    for (const r of this.rings) {
      if (r.life <= 0) continue
      r.life -= dt
      const k = 1 - r.life / r.max
      r.m.scale.setScalar(r.size * (0.25 + k * 0.75))
      r.m.material.opacity = 0.75 * (1 - k)
      r.m.visible = r.life > 0
    }
  }
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}
/** Mặt nước trong hệ tọa độ của thuyền. */
const WATER = -0.6

/**
 * Một người chèo. Mái bên nào khua là theo đúng hướng rẽ: rẽ trái thì mái phải đẩy mạnh, mái trái ghìm nước; rẽ phải thì ngược lại.
 */
export class Rower {
  private phase = Math.random() * 3
  private effort = { l: 1, r: 1 }
  private act: Act = {}
  private oars: { pivot: THREE.Group; grip: THREE.Object3D; blade: THREE.Object3D; k: 1 | -1; wet: boolean }[] = []
  private paddle: THREE.Group | null = null
  private tip = new THREE.Object3D()
  /** Mái dầm đang ở bên nào: 1 là bên trái người chèo. */
  private side = 1
  private want = 1
  private strokes = 0
  private wet = false
  private pole = 0
  private parts: THREE.Object3D[] = []

  constructor(
    kit: Kit,
    readonly kind: RowKind,
    private who: THREE.Group,
    readonly boat: THREE.Object3D,
    private seat: [number, number, number],
    private ripples: Ripples,
    private onStroke: () => void,
  ) {
    const child = ((who.userData.fig as THREE.Object3D | undefined)?.scale.x ?? 1) < 0.9
    who.userData.act = this.act
    who.userData.sit = true
    if (kind === 'dam') who.userData.clip = 'ngoi'
    if (kind === 'cheo') {
      const s = child ? 0.7 : 1
      for (const k of [1, -1] as const) {
        const pivot = new THREE.Group()
        // Cọc chèo trên mạn thuyền
        const pin = V(0.7 * k, 0.1, seat[2] + 0.35)
        pivot.position.copy(pin)
        const hand = V(0.24 * k, seat[1] + 1.12 * s, seat[2] + 0.42).sub(pin)
        const out = hand.clone().multiplyScalar(-1).normalize()
        const reach = (pin.y - (WATER - 0.22)) / -out.y
        const shaft = kit.cyl(0.03, 0.026, hand.length() + reach, '#c29a55', 7)
        shaft.position.copy(hand)
        shaft.quaternion.setFromUnitVectors(UP, out)
        const blade = kit.box(0.05, 0.7, 0.2, '#a97b43')
        blade.position.copy(out).multiplyScalar(reach - 0.5)
        blade.quaternion.copy(shaft.quaternion)
        const grip = new THREE.Object3D()
        grip.position.copy(hand)
        const tip = new THREE.Object3D()
        tip.position.copy(out).multiplyScalar(reach)
        pivot.add(shaft, blade, grip, tip)
        const post = kit.cyl(0.03, 0.035, 0.42, '#6b4a32', 6)
        post.position.copy(pin).setY(pin.y - 0.34)
        boat.add(pivot, post)
        this.parts.push(pivot, post)
        this.oars.push({ pivot, grip, blade: tip, k, wet: false })
      }
      this.act.L = this.oars[0]!.grip
      this.act.R = this.oars[1]!.grip
    } else {
      const g = new THREE.Group()
      const long = kind === 'sao' ? 3.4 : 1.35
      g.add(kit.cyl(kind === 'sao' ? 0.028 : 0.022, 0.026, long, '#c29a55', 7))
      if (kind === 'dam') {
        const blade = kit.box(0.2, 0.46, 0.035, '#a97b43')
        g.add(blade)
        const knob = kit.box(0.16, 0.04, 0.04, '#a97b43')
        knob.position.y = long
        g.add(knob)
      }
      this.tip.position.y = 0
      g.add(this.tip)
      boat.add(g)
      this.parts.push(g)
      this.paddle = g
    }
  }

  dispose() {
    for (const p of this.parts) p.removeFromParent()
    delete this.who.userData.act
    delete this.who.userData.sit
    if (this.who.userData.clip === 'ngoi') delete this.who.userData.clip
  }

  private splash(o: THREE.Object3D, size: number) {
    const p = o.getWorldPosition(V(0, 0, 0))
    this.ripples.add(p.x, WATER + this.boat.position.y + 0.06, p.z, size, 0.9)
  }

  update(dt: number, d: Drive) {
    // Buông mái để làm việc khác thì cất mái đi.
    const off = !!this.who.userData.job
    if (this.paddle) this.paddle.visible = !off
    if (!off) this.who.userData.act = this.act
    const go = Math.min(1.7, Math.abs(d.pace))
    this.phase += dt * 4.6 * d.pace * (go > 0.05 ? 1 : 0)
    if (this.kind === 'cheo') this.scull(dt, d, go)
    else if (this.kind === 'dam') this.dip(dt, d, go)
    else this.probe(dt, d)
  }

  /** Hai mái: đẩy tay ra trước thì lưỡi chèo quạt nước ra sau. */
  private scull(dt: number, d: Drive, go: number) {
    const soft = Math.min(1, dt * 6)
    // Bên trái người chèo khua mạnh khi rẽ phải, và ngược lại.
    this.effort.l += ((go < 0.05 ? 0 : Math.max(0, 1 + d.turn * (d.turn > 0 ? 0.35 : 1))) - this.effort.l) * soft
    this.effort.r += ((go < 0.05 ? 0 : Math.max(0, 1 - d.turn * (d.turn < 0 ? 0.35 : 1))) - this.effort.r) * soft
    const drive = Math.sin(this.phase)
    for (const o of this.oars) {
      const e = o.k > 0 ? this.effort.l : this.effort.r
      const yaw = -Math.cos(this.phase) * 0.42 * e
      const lift = Math.max(0, -drive) * 0.3 * Math.min(1, e)
      o.pivot.rotation.set(0, o.k * yaw, o.k * lift)
      const wet = drive > 0 && e > 0.3
      if (wet && !o.wet) {
        this.splash(o.blade, 0.8 * e)
        if (o.k > 0 || e > 1.1) this.onStroke()
      }
      o.wet = wet
    }
    this.act.bend = { x: 0.14 - Math.cos(this.phase) * 0.12 * Math.min(1, go), y: (this.effort.r - this.effort.l) * 0.14 }
  }

  /** Một mái dầm: rẽ trái thì chèo bên phải, rẽ phải thì chèo bên trái, đi thẳng thì vài nhịp đổi bên. */
  private dip(dt: number, d: Drive, go: number) {
    if (Math.abs(d.turn) > 0.25) this.want = Math.sign(d.turn)
    this.side += Math.sign(this.want - this.side) * Math.min(Math.abs(this.want - this.side), dt * 5)
    const crossing = 1 - Math.abs(this.side)
    const c = Math.cos(this.phase)
    const s = Math.sin(this.phase)
    const lift = Math.max(go < 0.05 ? 0.35 : Math.max(0, -s) * 0.42, smooth(crossing * 1.4) * 0.95)
    const [x, y, z] = this.seat
    const low = V(x + this.side * 0.78, WATER - 0.2 + lift, z + 0.42 + c * 0.42 * Math.min(1, go))
    const top = V(x + this.side * 0.2, y + 0.98, z + 0.36 + c * 0.14)
    const dir = top.clone().sub(low).normalize()
    const g = this.paddle!
    g.position.copy(low)
    g.quaternion.setFromUnitVectors(UP, dir)
    this.boat.updateWorldMatrix(true, true)
    const fig = (this.who.userData.fig as THREE.Object3D | undefined) ?? this.who
    fig.updateWorldMatrix(true, false)
    const hold = (k: number) => fig.worldToLocal(g.localToWorld(V(0, k, 0)))
    // Tay phía ngoài nắm thấp, tay phía trong nắm đầu cán.
    const out = (this.side + 1) / 2
    this.act.L = hold(1.3 - 0.52 * out)
    this.act.R = hold(0.78 + 0.52 * out)
    this.act.bend = { x: 0.16 + c * 0.14 * Math.min(1, go), y: this.side * 0.22, z: -this.side * 0.08 }
    const wet = s > 0 && go > 0.05 && crossing < 0.2
    if (wet && !this.wet) {
      this.splash(this.tip, 0.7)
      this.onStroke()
      if (Math.abs(d.turn) < 0.25 && ++this.strokes % 4 === 0) this.want = -this.want
    }
    this.wet = wet
  }

  /** Cầm sào ở mũi: chọc xuống phía có đá, không có đá thì dò hai bên. */
  private probe(dt: number, d: Drive) {
    const [x, y, z] = this.seat
    const to = d.probe ? Math.sign(d.probe) : Math.sin(this.phase * 0.16) > 0 ? 1 : -1
    this.pole += (to - this.pole) * Math.min(1, dt * 3.5)
    const jab = Math.max(0, Math.sin(this.phase * (d.probe ? 0.9 : 0.45)))
    const top = V(x + this.pole * 0.32, y + 1.55, z + 0.18)
    const low = V(x + this.pole * 1.15, WATER - 0.75 + (1 - jab) * 0.7, z + 0.95)
    const g = this.paddle!
    g.position.copy(low)
    g.quaternion.setFromUnitVectors(UP, top.clone().sub(low).normalize())
    this.boat.updateWorldMatrix(true, true)
    const fig = (this.who.userData.fig as THREE.Object3D | undefined) ?? this.who
    fig.updateWorldMatrix(true, false)
    const body = this.seat
    const hold = (h: number) => {
      // Điểm trên sào ở độ cao h so với chân người.
      const dir = top.clone().sub(low).normalize()
      return fig.worldToLocal(this.boat.localToWorld(low.clone().addScaledVector(dir, (body[1] + h - low.y) / dir.y)))
    }
    const out = (this.pole + 1) / 2
    this.act.L = hold(0.98 - 0.22 * out)
    this.act.R = hold(0.76 + 0.22 * out)
    this.act.bend = { x: 0.12 + jab * 0.08, y: this.pole * 0.3 }
    const wet = jab > 0.3
    if (wet && !this.wet) this.splash(this.tip, d.probe ? 1 : 0.6)
    this.wet = wet
  }
}
