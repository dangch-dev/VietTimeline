import * as THREE from 'three'
import type { Kit } from '../kit'
import type { Act } from '../kit/rigged'
import type { Cue } from '../sound'

/**
 * Việc tay chân. Mỗi lần bấm là một nhát thật của nhân vật.
 * vo: vồ nện cọc (giữ rồi thả), riu, cuoc, bua, dui: dùi trống, mo: dùi mõ, keo: kéo dây, day: đẩy, phu: vun lá/đất, quat: quạt bếp, non: phất nón, co: phất cờ lệnh
 */
export type Tool = 'vo' | 'riu' | 'cuoc' | 'bua' | 'dui' | 'mo' | 'keo' | 'day' | 'phu' | 'quat' | 'non' | 'co'

export interface Work {
  tool: Tool
  /** Số nhát. */
  need: number
  /** Chữ trên nút tròn: "Nện", "Vun lá". */
  word: string
  /** Con số của cảnh chạy từ giá trị đang có tới 1 theo tiến độ. */
  value?: string
  /** Gò lá, đất, đá lấp dần lên chỗ làm. */
  cover?: string
  /** Cây cột vừa khiêng tới dựng đứng dần theo tiến độ. */
  raise?: boolean
  /** Góc máy riêng, khi góc mặc định bị che. */
  cam?: { from: [number, number, number]; look: [number, number, number] }
  /** Phất cờ về phía nào: -1 trái, 0 thẳng trước, 1 phải. */
  side?: number
}

interface Style {
  sound: Cue
  /** Giây cho một nhát. */
  time: number
  hold?: boolean
  chips?: string
  low?: boolean
  shake?: number
}
export const TOOLS: Record<Tool, Style> = {
  vo: { sound: 'go', time: 0.5, hold: true, chips: '#8d7647', shake: 0.09 },
  riu: { sound: 'go', time: 0.62, chips: '#d9b483', shake: 0.03 },
  cuoc: { sound: 'go', time: 0.68, chips: '#8d7647' },
  bua: { sound: 'go', time: 0.5, chips: '#d9b483' },
  dui: { sound: 'trong', time: 0.42, shake: 0.05 },
  mo: { sound: 'go', time: 0.36 },
  keo: { sound: 'go', time: 0.8 },
  day: { sound: 'go', time: 0.8, chips: '#8d7647' },
  phu: { sound: 'nuoc', time: 0.6, chips: '#6f8a4a', low: true },
  quat: { sound: 'nuoc', time: 0.5, chips: '#f58a22', low: true },
  non: { sound: 'nuoc', time: 0.6 },
  co: { sound: 'trong', time: 0.9 },
}

const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}
const V = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
const mix = (a: THREE.Vector3, b: THREE.Vector3, k: number) => a.clone().lerp(b, k)
const UP = V(0, 1, 0)

/** Dụng cụ dựng dọc trục y, chỗ nắm ở gốc. */
function toolMesh(kit: Kit, tool: Tool): THREE.Group | null {
  const g = new THREE.Group()
  const shaft = (len: number, r = 0.022) => {
    const m = kit.cyl(r, r, len, '#93693f', 7)
    m.position.y = -0.18
    g.add(m)
  }
  if (tool === 'vo') {
    shaft(1.05, 0.028)
    const head = kit.cyl(0.13, 0.13, 0.44, '#6b4a32', 12)
    head.rotation.x = Math.PI / 2
    head.position.set(0, 0.84, -0.22)
    g.add(head)
  } else if (tool === 'riu' || tool === 'cuoc' || tool === 'bua') {
    shaft(tool === 'bua' ? 0.5 : 0.92)
    const head = tool === 'riu' ? kit.box(0.035, 0.2, 0.24, '#5d6468') : tool === 'cuoc' ? kit.box(0.2, 0.03, 0.26, '#5d6468') : kit.box(0.07, 0.08, 0.2, '#5d6468')
    head.position.set(0, tool === 'bua' ? 0.26 : tool === 'riu' ? 0.56 : 0.72, tool === 'bua' ? 0 : 0.1)
    g.add(head)
  } else if (tool === 'dui' || tool === 'mo') {
    shaft(0.5, 0.02)
    const knob = new THREE.Mesh(new THREE.SphereGeometry(tool === 'dui' ? 0.055 : 0.035, 10, 8), kit.mat('#d0261f'))
    knob.position.y = 0.34
    g.add(knob)
  } else if (tool === 'quat') {
    const leaf = kit.cyl(0.2, 0.2, 0.012, '#d9c48e', 14)
    leaf.rotation.x = Math.PI / 2
    leaf.position.set(0, 0.24, 0)
    shaft(0.3, 0.014)
    g.add(leaf)
  } else if (tool === 'non') {
    g.add(kit.cone(0.42, 0.25, '#dcc68e', 14))
  } else if (tool === 'co') {
    shaft(2, 0.026)
    const cloth = kit.box(0.72, 0.5, 0.02, '#c43720')
    cloth.position.set(0.37, 1.28, 0)
    g.add(cloth)
  } else return null
  return g
}

/** Tay, thân và dụng cụ ở một thời điểm của nhát. `r` 1 là giơ cao nhất, 0 là chạm. */
export function pose(tool: Tool, r: number, side = 1) {
  const act: Act = {}
  let dir: THREE.Vector3 | null = null
  if (tool === 'vo' || tool === 'riu' || tool === 'cuoc' || tool === 'bua') {
    const one = tool === 'bua'
    const lift = V(one ? -0.26 : -0.08, one ? 1.55 : 1.72, one ? 0.24 : 0.16)
    const hit = V(one ? -0.14 : -0.03, one ? 1.02 : tool === 'cuoc' ? 0.78 : 0.95, 0.5)
    const c = mix(hit, lift, r)
    act.R = c.clone()
    dir = mix(V(0, tool === 'cuoc' ? -0.5 : -0.12, 1), V(0, 0.75, -0.66), r).normalize()
    if (!one) act.L = c.clone().addScaledVector(dir, 0.2).add(V(0.05, 0, 0))
    act.bend = { x: 0.34 - 0.5 * r, y: one ? -0.1 * r : 0 }
  } else if (tool === 'dui' || tool === 'mo') {
    act.R = mix(V(-0.12, 1.28, 0.42), V(-0.3, 1.62, 0.16), r)
    dir = mix(V(0.1, 0.12, 1), V(-0.1, 1, -0.25), r).normalize()
    act.bend = { x: 0.1 - 0.12 * r, y: 0.12 - 0.3 * r }
  } else if (tool === 'keo') {
    const z = 0.2 + 0.42 * r
    act.L = V(0.05, 1, z + 0.12)
    act.R = V(-0.05, 0.98, z - 0.05)
    act.bend = { x: -0.34 + 0.5 * r }
  } else if (tool === 'day') {
    act.L = V(0.2, 0.98, 0.62 - 0.16 * r)
    act.R = V(-0.2, 0.98, 0.62 - 0.16 * r)
    act.bend = { x: 0.52 - 0.3 * r }
  } else if (tool === 'phu') {
    const a = mix(V(0.06, 0.24, 0.72), V(0.34, 0.42, 0.42), side > 0 ? r : 0.35)
    const b = mix(V(-0.06, 0.24, 0.72), V(-0.34, 0.42, 0.42), side < 0 ? r : 0.35)
    act.L = a
    act.R = b
    act.bend = { x: 0.16, y: side * 0.12 * r }
  } else if (tool === 'quat') {
    act.R = V(-0.16 + 0.36 * (1 - r), 0.5, 0.52)
    act.L = V(0.2, 0.42, 0.3)
    dir = V(0.35, 0.8, 0.5).normalize()
    act.bend = { y: 0.2 - 0.3 * r }
  } else if (tool === 'co') {
    // Giơ cao giữa đầu rồi ngả hẳn cán cờ về phía cần gọi.
    act.R = mix(V(-0.34 * side, 1.34, 0.46), V(-0.06, 1.5, 0.3), r)
    act.L = act.R.clone().add(V(0.02, -0.24, 0.04))
    dir = mix(V(-side, 0.42, side ? 0.35 : 1), V(0, 1, 0.05), r).normalize()
    act.bend = { x: side ? 0.05 : 0.2, z: 0.16 * side * (1 - r) }
  } else {
    act.R = V(-0.42 + 0.62 * r, 1.98 - 0.12 * Math.abs(r - 0.5), 0.16)
    dir = V(-0.5 + r, 1, 0).normalize()
    act.bend = { z: 0.12 - 0.24 * r }
  }
  return { act, dir }
}

/** Một việc đang làm. Máy truyện gọi `press`/`release`, và `update` mỗi khung hình. */
export class Job {
  hits = 0
  /** Lực đang lấy, 0–1, chỉ với việc giữ rồi thả. */
  charge = 0
  charging = false
  shake = 0
  readonly style: Style
  private u = 1
  private struck = true
  private queued = false
  private gain = 1
  private side = 1
  private t = 0
  private mesh: THREE.Group | null
  private bits: { m: THREE.Mesh; v: THREE.Vector3; life: number }[] = []
  private mound: THREE.Mesh | null = null

  constructor(
    kit: Kit,
    readonly work: Work,
    private who: THREE.Group,
    /** Chỗ nhát rơi xuống. */
    private at: THREE.Vector3 | null,
    private onHit: (good: boolean) => void,
  ) {
    this.style = TOOLS[work.tool]
    this.mesh = toolMesh(kit, work.tool)
    if (this.mesh) {
      this.mesh.scale.setScalar(this.size)
      kit.root.add(this.mesh)
    }
    if (this.style.chips)
      for (let i = 0; i < 10; i++) {
        const m = kit.box(0.07, 0.05, 0.07, this.style.chips)
        m.userData.net = 'hat'
        m.visible = false
        kit.root.add(m)
        this.bits.push({ m, v: new THREE.Vector3(), life: 0 })
      }
    if (work.cover && at) {
      this.mound = new THREE.Mesh(new THREE.SphereGeometry(1.2, 16, 7, 0, Math.PI * 2, 0, Math.PI / 2), kit.mat(work.cover))
      this.mound.position.copy(at)
      this.mound.scale.setScalar(0.01)
      kit.root.add(this.mound)
    }
    if (this.style.low) who.userData.clip = 'cui'
    who.userData.job = true
  }

  private get size() {
    return ((this.who.userData.fig as THREE.Object3D | undefined)?.scale.x ?? 1) < 0.9 ? 0.82 : 1
  }
  get progress() {
    return Math.min(1, this.hits / this.work.need)
  }

  press() {
    if (this.style.hold) {
      if (this.u >= 1) this.charging = true
      return
    }
    // Bấm dồn thì nhát sau nối ngay vào nhát trước.
    if (this.u < 1) this.queued = this.u > 0.45
    else this.swing(1)
  }

  release() {
    if (!this.charging) return
    this.charging = false
    this.swing(this.charge > 0.62 ? 1 : 0.5)
  }

  private swing(gain: number) {
    this.gain = gain
    this.u = this.style.hold ? 0.45 : 0
    this.struck = false
    this.queued = false
    this.side = this.work.side ?? -this.side
  }

  update(dt: number) {
    const { style, who } = this
    this.t += dt
    this.shake = Math.max(0, this.shake - dt * 0.5)
    if (this.charging) this.charge = Math.min(1, this.charge + dt / 0.75)
    if (this.u < 1) this.u = Math.min(1, this.u + dt / style.time)
    // Lấy đà tới 0.45, giáng xuống ở 0.62, rồi về thế nghỉ.
    let r: number
    if (style.hold) r = this.charging || this.u >= 1 ? 0.12 + 0.88 * smooth(this.charge) : this.charge * (1 - smooth((this.u - 0.45) / 0.17))
    else r = this.u >= 1 ? 0.3 + Math.sin(this.t * 2) * 0.04 : this.u < 0.45 ? 0.3 + 0.7 * smooth(this.u / 0.45) : this.u < 0.62 ? 1 - smooth((this.u - 0.45) / 0.17) : 0.3 * smooth((this.u - 0.62) / 0.38)
    if (!this.struck && this.u >= 0.6) {
      this.struck = true
      this.charge = 0
      this.hits += this.gain
      this.shake = style.shake ?? 0
      this.burst()
      this.onHit(this.gain >= 1)
    }
    if (this.u >= 1 && this.queued) this.swing(1)

    const p = pose(this.work.tool, r, this.side)
    who.userData.act = p.act
    const fig = (who.userData.fig as THREE.Object3D | undefined) ?? who
    fig.updateWorldMatrix(true, false)
    if (this.mesh && p.dir && p.act.R instanceof THREE.Vector3) {
      this.mesh.position.copy(fig.localToWorld(p.act.R.clone()))
      this.mesh.quaternion.copy(fig.getWorldQuaternion(new THREE.Quaternion())).multiply(new THREE.Quaternion().setFromUnitVectors(UP, p.dir))
    }
    if (this.mound) {
      const k = this.progress
      const s = this.mound.scale
      s.x += (0.35 + 0.65 * k - s.x) * Math.min(1, dt * 6)
      s.z = s.x
      s.y += (Math.max(0.01, k * 0.6) - s.y) * Math.min(1, dt * 6)
    }
    for (const b of this.bits) {
      if (b.life <= 0) continue
      b.life -= dt
      b.v.y -= 9 * dt
      b.m.position.addScaledVector(b.v, dt)
      b.m.rotation.x += dt * 9
      b.m.visible = b.life > 0
    }
  }

  private burst() {
    const from = this.at?.clone() ?? this.who.localToWorld(new THREE.Vector3(0, 0.7, 0.9))
    this.bits.forEach((b, i) => {
      const a = i * 0.63 + this.hits
      b.life = 0.45 + (i % 3) * 0.08
      b.m.visible = true
      b.m.position.copy(from).add(V(0, 0.25, 0))
      b.v.set(Math.sin(a) * 1.5, 1.8 + (i % 4) * 0.45, Math.cos(a) * 1.5)
    })
  }

  /** Dọn dụng cụ. Gò lấp thì ở lại trong cảnh. */
  end() {
    this.mesh?.removeFromParent()
    for (const b of this.bits) b.m.removeFromParent()
    delete this.who.userData.act
    delete this.who.userData.job
    if (this.who.userData.clip === 'cui') delete this.who.userData.clip
  }
}
