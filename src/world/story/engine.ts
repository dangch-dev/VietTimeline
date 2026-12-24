import * as THREE from 'three'
import type { EraTheme } from '../../content/themes'
import { TALK, WorldEngine, ease } from '../engine'
import type { Cue } from '../sound'
import type { WorldSpec, XZ } from '../types'
import { type Cam, type Chapter, type Line, type Option, type Seat, type Shot, type Stage, type Step, type StepOf, type Values } from './types'

export interface Hud {
  /** 0–1 */
  progress?: number
  gap?: { value: number; near: number; far: number; max: number }
  level?: number
  signs?: { text: string; on: boolean }[]
  /** Nhịp thứ mấy, để vòng tròn chạy lại. */
  beat?: number
  carrying?: boolean
  action?: string
}

export interface StoryState {
  mode: 'film' | 'walk' | 'talk' | 'choose' | 'reply' | 'game' | 'panel' | 'done'
  index: number
  step: Step | null
  line: Line | null
  speaker: string
  /** Nơi hoặc người cần tới, và đã ở gần chưa. */
  target: string
  near: boolean
  caption: string
  note: Line | null
  noteName: string
  canHelp: boolean
  hud: Hud
}

interface Options {
  /** Hồi thứ mấy, tính từ 0. */
  index?: number
  onChange: (s: StoryState) => void
  onSound: (c: Cue) => void
  photo?: (Cam & { v: Values; hide?: string[]; show?: string[] }) | null
}

const flat = (a: THREE.Vector3, x: number, z: number) => Math.hypot(a.x - x, a.z - z)
const vec = (a: readonly [number, number, number]) => new THREE.Vector3(...a)

function worldOf(eventId: string, ch: Chapter, stage: Stage): WorldSpec {
  const at: [number, number, number] = [ch.world.spawn[0], 6, ch.world.spawn[1] + 12]
  return {
    ...ch.world,
    eventId,
    goal: '',
    player: ch.player,
    npcs: ch.people.map((p) => ({ ...p, lines: [] })),
    build(kit, three) {
      stage.kit = kit
      const update = ch.build(kit, three, stage)
      return (t, dt) => update(t, dt, stage.v)
    },
    finale: { title: '', line: '', from: at, to: at, look: [0, 2, 0], seconds: 1 },
    poster: { from: at, look: [0, 2, 0] },
  }
}

/** Chạy một hồi: phim, đi lại, trò chuyện và việc của em, theo danh sách bước. */
export class StoryEngine extends WorldEngine {
  private ready = false
  private stage: Stage
  private goals: Values = {}
  private rates: Values = {}
  private s: StoryState = {
    mode: 'film', index: -1, step: null, line: null, speaker: '', target: '', near: false,
    caption: '', note: null, noteName: '', canHelp: false, hud: {},
  }
  private lineAt = 0
  private shots: Shot[] = []
  private shotAt = 0
  private shotT = 0
  private afterFilm: () => void = () => {}
  private picked: Option | null = null
  private waiting: Step | null = null
  private walks = new Map<string, XZ>()
  private seats = new Map<THREE.Object3D, Seat>()
  private bird: THREE.Group
  private wings: THREE.Object3D[] = []
  private fails = 0
  private noteT = 0
  private hudT = 0
  // Việc đang làm
  private load: THREE.Group
  private pole: THREE.Mesh
  private done = new Set<number>()
  private trip = 0
  private speed = 0
  private gameT = 0
  private hits = 0
  private beatDone = -1
  private gap = 0
  private probes: THREE.Mesh[] = []

  constructor(canvas: HTMLCanvasElement, eventId: string, private chapter: Chapter, theme: EraTheme, private o: Options) {
    const stage = { v: { ...chapter.start, ...o.photo?.v }, props: {}, people: new Map() } as unknown as Stage
    super(canvas, worldOf(eventId, chapter, stage), theme, { still: o.photo ? 'poster' : null, onChange: () => {} })
    this.stage = stage
    stage.player = this.player
    for (const [id, n] of this.npcs) stage.people.set(id, n.body)
    for (const p of chapter.people) if (p.hidden) stage.people.get(p.id)!.visible = false
    this.yaw = chapter.yaw ?? 0

    this.bird = this.buildBird(theme)
    this.load = new THREE.Group()
    const basket = this.kit.cyl(0.36, 0.26, 0.36, '#a9854d', 10)
    const rice = this.kit.cone(0.32, 0.16, '#e3c06a', 10)
    rice.position.y = 0.34
    this.load.add(basket, rice)
    this.load.visible = false
    this.pole = this.kit.box(0.07, 0.07, 1.9, '#8a6a42')
    this.pole.visible = false
    this.scene.add(this.load, this.pole)

    chapter.ready?.(stage, THREE)
    this.ready = true
    this.state.phase = 'talk'
    if (o.photo) {
      for (const id of o.photo.show ?? []) stage.people.get(id)!.visible = true
      for (const id of o.photo.hide ?? []) stage.people.get(id)!.visible = false
      this.player.visible = false
      this.bird.visible = false
      this.beam.visible = false
    } else this.next()
  }

  private buildBird(theme: EraTheme) {
    const g = new THREE.Group()
    const gold = '#c9973f'
    const body = this.kit.cone(0.13, 0.62, gold, 6)
    body.rotation.x = -Math.PI / 2
    const neck = this.kit.cyl(0.035, 0.06, 0.36, gold, 5)
    neck.position.set(0, 0.02, 0.02)
    neck.rotation.x = 0.7
    const beak = this.kit.cone(0.035, 0.42, theme.nhan, 5)
    beak.position.set(0, 0.29, 0.24)
    beak.rotation.x = Math.PI / 2
    const crest = this.kit.cone(0.03, 0.26, gold, 4)
    crest.position.set(0, 0.32, 0.22)
    crest.rotation.x = -1.1
    g.add(body, neck, beak, crest)
    for (const k of [-1, 1]) {
      const pivot = new THREE.Group()
      const w = this.kit.box(0.72, 0.025, 0.26, '#e0b45c')
      w.position.x = 0.38 * k
      pivot.add(w)
      pivot.position.y = 0.05
      g.add(pivot)
      this.wings.push(pivot)
    }
    g.scale.setScalar(0.8)
    this.scene.add(g)
    return g
  }

  // ---------------------------------------------------------------- trạng thái

  protected override emit() {
    if (this.ready) this.tell({})
  }

  private tell(p: Partial<StoryState>) {
    this.s = { ...this.s, ...p }
    this.o.onChange(this.s)
  }

  private nameOf(who: string) {
    return who === 'chim' ? 'Chim Lạc' : who === 'em' ? 'Em' : (this.npcs.get(who)?.spec.name ?? '')
  }

  /** Trạng thái cho kiểm thử tự động. */
  debug() {
    return { ...this.s, chapter: this.o.index, v: this.stage.v, player: this.player.position.toArray(), gameT: this.gameT, gap: this.gap, boat: this.boat()?.position.toArray() }
  }

  private set(values: Values | undefined, seconds = 1.5) {
    for (const [k, to] of Object.entries(values ?? {})) {
      this.goals[k] = to
      this.rates[k] = seconds > 0 ? Math.abs(to - (this.stage.v[k] ?? 0)) / seconds : Infinity
      if (seconds <= 0) this.stage.v[k] = to
    }
  }

  setValue(name: string, value: number) {
    this.set({ [name]: value }, 0.6)
  }

  private sound(c?: Cue) {
    if (c) this.o.onSound(c)
  }

  private toast(line: Line) {
    this.noteT = 5
    this.tell({ note: line, noteName: this.nameOf(line.who) })
  }

  // ---------------------------------------------------------------- chuyển bước

  next() {
    const { steps } = this.chapter
    let i = this.s.index + 1
    this.clearGame()
    const step = steps[i]
    if (!step) return this.tell({ mode: 'done', index: i, step: null, line: null, caption: '' })
    this.fails = 0
    this.tell({ index: i, step, line: null, caption: '', note: null, canHelp: false, hud: {}, near: false, target: '' })

    this.set(step.set, step.tween)
    for (const id of step.show ?? []) this.stage.people.get(id)!.visible = true
    for (const id of step.hide ?? []) this.stage.people.get(id)!.visible = false
    for (const [id, seat] of Object.entries(step.board ?? {})) this.seat(id, seat)
    for (const [id, p] of Object.entries(step.put ?? {})) {
      const b = this.bodyOf(id)
      this.walks.delete(id)
      b.position.set(p.at[0], this.kit.standY(...p.at), p.at[1])
      if (p.rot !== undefined) b.rotation.y = p.rot
    }
    for (const [id, at] of Object.entries(step.go ?? {})) this.walks.set(id, at)
    if (step.yaw !== undefined) this.yaw = step.yaw
    this.sound(step.sound)

    const at = step.at && this.spot(step.at)
    if (at && flat(this.player.position, at[0], at[1]) > TALK) {
      this.waiting = step
      this.state.phase = 'walk'
      this.phaseT = 0
      this.tell({ mode: 'walk', target: typeof step.at === 'string' ? this.nameOf(step.at) : (step.atLabel ?? '') })
    } else this.begin(step)
  }

  private bodyOf(id: string) {
    return id === 'em' ? this.player : this.stage.people.get(id)!
  }

  private seat(id: string, seat: Seat | null) {
    const b = this.bodyOf(id)
    if (seat) {
      this.seats.set(b, seat)
      if (seat.kneel) b.userData.clip = 'quy'
    } else {
      this.seats.delete(b)
      delete b.userData.clip
      b.rotation.set(0, b.rotation.y, 0)
    }
  }

  private spot(at: string | XZ): XZ {
    if (typeof at !== 'string') return at
    const p = this.stage.people.get(at)!.position
    return this.walks.get(at) ?? [p.x, p.z]
  }

  private begin(step: Step) {
    this.waiting = null
    this.goal = null
    this.keys.clear()
    this.gameT = 0
    this.phaseT = 0
    this.state.phase = 'talk'
    this.tell({ target: '', near: false })
    switch (step.kind) {
      case 'film':
        return this.play(step.shots, () => this.next())
      case 'talk':
        this.lineAt = 0
        return this.say(step.lines[0]!, 'talk')
      case 'choose':
        return this.tell({ mode: 'choose' })
      case 'panel':
        return this.tell({ mode: 'panel' })
      case 'errand':
        this.state.phase = 'walk'
        this.done.clear()
        this.trip = 0
        return this.tell({ mode: 'game', hud: { progress: 0 } })
      case 'steer':
        return this.startSteer(step)
      case 'rhythm':
        this.hits = 0
        this.beatDone = -1
        return this.tell({ mode: 'game', hud: { progress: 0, beat: 0 } })
      case 'watch':
        this.set({ [step.value]: 1 }, 0)
        return this.tell({ mode: 'game', hud: { level: 1, signs: step.signs.map((g) => ({ text: g.text, on: false })) } })
    }
  }

  private say(line: Line, mode: 'talk' | 'reply') {
    for (const [id, n] of this.npcs) if (n.body.userData.clip === 'noi' && id !== line.who) delete n.body.userData.clip
    const who = this.stage.people.get(line.who)
    if (who) {
      if (!this.seats.has(who) && !who.userData.still) {
        const p = this.player.position
        who.rotation.y = Math.atan2(p.x - who.position.x, p.z - who.position.z)
        if (this.player.visible && !this.seats.has(this.player)) this.player.rotation.y = who.rotation.y + Math.PI
      }
      if (!who.userData.clip && !who.userData.still) who.userData.clip = 'noi'
    }
    this.set(line.set, 0.8)
    this.phaseT = 0
    this.tell({ mode, line, speaker: this.nameOf(line.who) })
  }

  /** Nút "Nghe tiếp". */
  advance() {
    const { step, mode } = this.s
    if (mode === 'reply') {
      const right = this.picked?.right
      this.hush()
      if (right) return this.next()
      // Trở lại lúc trước khi chọn để thử lại.
      this.set(step?.set, 1)
      return this.tell({ mode: 'choose', line: null })
    }
    if (mode !== 'talk' || step?.kind !== 'talk') return
    const line = step.lines[++this.lineAt]
    if (line) return this.say(line, 'talk')
    this.hush()
    this.next()
  }

  private hush() {
    for (const n of this.npcs.values()) if (n.body.userData.clip === 'noi') delete n.body.userData.clip
  }

  /** Xem trước một lựa chọn: máy quay nhìn về phía đó. */
  glance(i: number | null) {
    const { step } = this.s
    this.peek = step?.kind === 'choose' && i !== null ? (step.options[i]?.look ?? null) : null
  }
  private peek: Cam | null = null

  pick(i: number) {
    const { step, mode } = this.s
    if (step?.kind !== 'choose' || mode !== 'choose') return
    const o = step.options[i]!
    this.picked = o
    const answer = () => {
      this.sound(o.right ? 'dung' : 'sai')
      this.say(o.reply, 'reply')
    }
    if (o.film) this.play(o.film, answer)
    else answer()
  }

  private play(shots: Shot[], after: () => void) {
    this.shots = shots
    this.afterFilm = after
    this.shotAt = -1
    this.nextShot()
  }

  private nextShot() {
    const shot = this.shots[++this.shotAt]
    if (!shot) return this.afterFilm()
    this.shotT = 0
    this.set(shot.set, shot.seconds * 0.85)
    this.sound(shot.sound)
    this.tell({ mode: 'film', caption: shot.caption ?? '', line: shot.line ?? null, speaker: shot.line ? this.nameOf(shot.line.who) : '' })
  }

  skipFilm() {
    if (this.s.mode !== 'film') return
    for (const s of this.shots.slice(this.shotAt)) this.set(s.set, 0)
    this.shotAt = this.shots.length
    this.afterFilm()
  }

  // ---------------------------------------------------------------- việc của em

  private clearGame() {
    this.load.visible = false
    this.pole.visible = false
    for (const p of this.probes) this.scene.remove(p)
    this.probes = []
    this.peek = null
  }

  private boat() {
    const { step } = this.s
    return step?.kind === 'steer' ? this.stage.props[step.boat] : undefined
  }

  private startSteer(step: StepOf<'steer'>) {
    const b = this.stage.props[step.boat]!
    b.position.x = step.from[0]
    b.position.z = step.from[1]
    b.rotation.set(0, Math.PI, 0)
    this.speed = step.speed
    this.gap = step.chase?.gap ?? 0
    this.gameT = 0
    this.keys.clear()
    if (!this.probes.length)
      for (const r of step.rocks ?? []) {
        const m = new THREE.Mesh(
          new THREE.RingGeometry(r.r * 0.75, r.r * 1.25, 20).rotateX(-Math.PI / 2),
          new THREE.MeshBasicMaterial({ color: '#ffffff', transparent: true, opacity: 0, depthWrite: false }),
        )
        m.position.set(r.x, -0.6 + this.kit.tide + 0.22, r.z)
        this.scene.add(m)
        this.probes.push(m)
      }
    this.tell({ mode: 'game', hud: { progress: 0 } })
  }

  private fail(line: Line, reset: () => void) {
    this.fails++
    this.sound('sai')
    this.toast(line)
    if (this.fails >= 2) this.tell({ canHelp: true })
    reset()
  }

  /** Chim Lạc làm hộ, sau hai lần chưa được. */
  help() {
    const { step } = this.s
    if (step?.kind === 'watch') this.set({ [step.value]: (step.window[0] + step.window[1]) / 2 }, 0)
    if (step?.kind === 'rhythm') this.set({ [step.value]: 1 }, 1)
    if (step?.kind === 'steer') this.boat()!.position.z = step.toZ
    this.win()
  }

  private win() {
    this.sound('dung')
    this.next()
  }

  /** Nút chính, hoặc phím E / cách. */
  act() {
    const { mode, step, near } = this.s
    if (mode === 'talk' || mode === 'reply') return this.advance()
    if (mode === 'walk') {
      if (near && this.waiting) return this.begin(this.waiting)
      return this.guide()
    }
    if (mode !== 'game' || !step) return
    if (step.kind === 'errand') return near ? this.doErrand(step) : this.guide()
    if (step.kind === 'rhythm') return this.beat(step)
    if (step.kind === 'watch') {
      const k = this.stage.v[step.value]!
      const [lo, hi] = step.window
      if (k <= hi && k >= lo) {
        this.sound('trong')
        this.set({ [step.value]: k }, 0)
        return this.next()
      }
      this.fail(k > hi ? step.early : step.late, () => {
        this.gameT = 0
        this.set({ [step.value]: 1 }, 0)
      })
    }
  }

  /** Tự đi tới đích, để không cần điều khiển khéo. */
  guide() {
    const t = this.targetXZ()
    if (!t || this.state.phase !== 'walk' || this.goal) return
    this.goalNpc = 'dich'
    this.goal = new THREE.Vector3(t[0], 0, t[1])
    this.stuck = 0
  }

  protected override arrived() {
    this.updateNear()
    if (this.s.near) this.act()
  }

  private targetXZ(): XZ | null {
    if (this.waiting?.at) return this.spot(this.waiting.at)
    const { step, mode } = this.s
    if (mode !== 'game' || step?.kind !== 'errand') return null
    if (step.home && !this.load.visible) return step.home.at
    // Chỗ chưa làm nào gần nhất thì chỉ chỗ đó.
    let best: XZ | null = null
    let d = Infinity
    step.spots.forEach((p, i) => {
      const k = flat(this.player.position, p.at[0], p.at[1])
      if (!this.done.has(i) && k < d) [best, d] = [p.at, k]
    })
    return best
  }

  private doErrand(step: StepOf<'errand'>) {
    if (step.home && !this.load.visible) {
      this.load.visible = true
      this.sound('go')
      if (step.helper && this.trip === 0) {
        this.pole.visible = true
        this.walks.delete(step.helper.id)
      }
      return this.updateNear()
    }
    const t = this.targetXZ()!
    const i = step.spots.findIndex((p, k) => p.at === t && !this.done.has(k))
    const p = step.spots[i]!
    this.done.add(i)
    if (step.home) {
      const left = this.load.clone()
      left.position.set(p.at[0], this.kit.standY(...p.at), p.at[1])
      this.scene.add(left)
      this.load.visible = false
      if (step.helper && this.trip === 0) {
        this.pole.visible = false
        this.walks.set(step.helper.id, step.helper.then)
      }
    }
    this.trip++
    this.set(p.set, 2)
    this.sound('dung')
    if (p.line) this.toast(p.line)
    this.tell({ hud: { ...this.s.hud, progress: this.done.size / step.spots.length } })
    if (this.done.size === step.spots.length) return this.next()
    this.updateNear()
  }

  private beat(step: StepOf<'rhythm'>) {
    // Nhịp rơi vào cuối mỗi vòng, cho lệch một phần tư nhịp.
    const n = Math.round(this.gameT / step.period)
    const off = Math.abs(this.gameT - n * step.period)
    if (n < 1 || n === this.beatDone) return
    this.beatDone = n
    if (off < step.period * 0.24) {
      this.hits++
      this.sound('go')
      this.set({ [step.value]: this.hits / step.need }, 0.45)
      this.tell({ hud: { ...this.s.hud, progress: this.hits / step.need }, note: null })
      if (this.hits >= step.need) this.win()
    } else this.fail(step.miss, () => {})
  }

  private runGame(dt: number) {
    const { step, mode } = this.s
    if (mode !== 'game' || !step) return
    this.gameT += dt
    this.hudT += dt
    const report = this.hudT > 0.09
    if (report) this.hudT = 0
    if (step.kind === 'steer') this.sail(step, dt, report)
    else if (step.kind === 'rhythm') {
      const beat = Math.floor(this.gameT / step.period)
      if (beat !== this.s.hud.beat) this.tell({ hud: { ...this.s.hud, beat } })
    } else if (step.kind === 'watch') {
      const k = Math.max(0, 1 - this.gameT / step.seconds)
      this.set({ [step.value]: k }, 0)
      if (k <= 0)
        return this.fail(step.late, () => {
          this.gameT = 0
        })
      if (report) this.tell({ hud: { level: k, signs: step.signs.map((g) => ({ text: g.text, on: k < g.below })) } })
    } else if (step.kind === 'errand' && this.load.visible) {
      const p = this.player
      const f = new THREE.Vector3(Math.sin(p.rotation.y), 0, Math.cos(p.rotation.y))
      this.load.position.copy(p.position).addScaledVector(f, 0.42).setY(p.position.y + 0.62)
      const h = step.helper && this.trip === 0 ? this.stage.people.get(step.helper.id)! : null
      if (h) {
        // Hai anh em gánh chung: người giúp đi sau, giỏ treo giữa đòn.
        const to = p.position.clone().addScaledVector(f, -1.7)
        h.position.lerp(to.setY(this.kit.standY(to.x, to.z)), Math.min(1, dt * 7))
        h.rotation.y = p.rotation.y
        this.pole.position.copy(p.position).lerp(h.position, 0.5).setY(p.position.y + 1.12)
        this.pole.rotation.y = p.rotation.y
        this.load.position.copy(this.pole.position).setY(p.position.y + 0.55)
      }
    }
  }

  private sail(step: StepOf<'steer'>, dt: number, report: boolean) {
    const b = this.boat()!
    // Đang bị đuổi thì máy quay nhìn ngược lại, nên trái phải cũng đổi bên.
    const h = ((this.keys.has('right') ? 1 : 0) - (this.keys.has('left') ? 1 : 0)) * (step.chase ? -1 : 1)
    const v = (this.keys.has('up') ? 1 : 0) - (this.keys.has('down') ? 1 : 0)
    const off = step.lane ? Math.abs(b.position.x - step.lane.x(b.position.z)) > step.lane.half : false
    if (off && this.noteT <= 0) this.toast(step.lane!.off)
    const want = step.speed * (v > 0 ? 1.5 : v < 0 ? 0.35 : 1) * (off ? 0.55 : 1)
    this.speed += (want - this.speed) * Math.min(1, dt * 1.8)
    const turn = Math.PI - h * 0.5
    b.rotation.y += (turn - b.rotation.y) * Math.min(1, dt * 3)
    b.rotation.z = (b.rotation.y - Math.PI) * 0.16
    b.position.x += Math.sin(b.rotation.y) * Math.abs(this.speed) * 1.15 * dt
    b.position.x = Math.min(step.half, Math.max(-step.half, b.position.x))
    b.position.z -= this.speed * dt

    ;(step.rocks ?? []).forEach((r, i) => {
      const d = flat(b.position, r.x, r.z)
      const m = this.probes[i]!.material as THREE.MeshBasicMaterial
      m.opacity += ((d < 17 ? 0.85 : 0) - m.opacity) * Math.min(1, dt * 4)
      this.probes[i]!.scale.setScalar(1 + Math.sin(this.t * 3 + i) * 0.08)
      if (d < r.r + 0.8 && this.speed > 0) {
        this.speed = -step.speed * 1.3
        this.sound('go')
        if (step.bump) this.fail(step.bump, () => {})
      }
    })

    const c = step.chase
    if (c) {
      const e = this.stage.props[c.by]!
      const gap = this.gap
      // Gần thì địch hăng hái đuổi, xa quá thì địch bỏ cuộc.
      const foe = gap > c.far ? 0 : gap < c.near ? step.speed * 0.45 : step.speed * 1.04
      this.gap = Math.max(4, gap + (this.speed - foe) * dt)
      e.position.z = b.position.z + this.gap
      e.position.x += (b.position.x * 0.45 - e.position.x) * Math.min(1, dt * 0.5)
      if (this.noteT <= 0 && gap > c.far) this.toast(c.tooFar)
      if (this.noteT <= 0 && gap < c.near) this.toast(c.tooNear)
    }
    const progress = Math.min(1, (step.from[1] - b.position.z) / (step.from[1] - step.toZ))
    if (report) this.tell({ hud: { progress, gap: c && { value: this.gap, near: c.near, far: c.far, max: c.far * 1.5 } } })
    if (b.position.z <= step.toZ && (!c || this.gap < c.far)) return this.win()
    if (step.limit && step.late && this.gameT > step.limit) this.fail(step.late, () => this.startSteer(step))
  }

  // ---------------------------------------------------------------- mỗi khung hình

  protected override steerable() {
    return (this.s?.mode === 'game' && this.s.step?.kind === 'steer') || this.state.phase === 'walk'
  }

  protected override updateNear() {
    const t = this.targetXZ()
    const near = !!t && flat(this.player.position, t[0], t[1]) < TALK
    const { step } = this.s
    let target = this.s.target
    let action = ''
    if (step?.kind === 'errand' && !this.waiting && t) {
      const p = step.spots.find((x) => x.at === t)
      target = p ? p.label : (step.home?.label ?? '')
      action = p ? p.action : 'Nhấc giỏ thóc'
    }
    if (near !== this.s.near || target !== this.s.target || action !== (this.s.hud.action ?? ''))
      this.tell({ near, target, hud: { ...this.s.hud, action, carrying: this.load.visible } })
  }

  protected override frame(dt: number) {
    const { v } = this.stage
    for (const [k, to] of Object.entries(this.goals)) {
      const now = v[k] ?? 0
      const step = this.rates[k]! * dt
      v[k] = Math.abs(to - now) <= step ? to : now + Math.sign(to - now) * step
    }
    if (!this.o.photo) {
      if (this.noteT > 0 && (this.noteT -= dt) <= 0) this.tell({ note: null })
      if (this.state.phase === 'walk') {
        this.move(dt)
        if (this.state.phase === 'walk') this.updateNear()
      }
      if (this.s.mode === 'film') {
        this.shotT += dt
        if (this.shotT >= this.shots[this.shotAt]!.seconds) this.nextShot()
      }
      this.runGame(dt)
    }
    this.strollers(dt)
    for (const fn of this.kit.ticks) fn(this.t, dt)
    this.anim?.(this.t, dt, 0)
    for (const [b, s] of this.seats) {
      const on = this.stage.props[s.on]!
      on.updateWorldMatrix(true, false)
      b.position.copy(on.localToWorld(vec(s.seat)))
      b.rotation.set(0, on.rotation.y + (s.rot ?? 0), 0)
    }

    const t = this.targetXZ()
    this.beam.visible = !!t && this.state.phase === 'walk'
    if (t) this.beam.position.set(t[0], this.kit.standY(...t), t[1])
    const goal = this.waiting?.at
    for (const [id, n] of this.npcs) {
      n.mark.visible = this.state.phase === 'walk' && goal === id
      if (!n.mark.visible) continue
      n.mark.rotation.y = this.t * 1.6
      n.mark.position.copy(n.body.position).setY(n.body.position.y + 2.7 + Math.sin(this.t * 2.2) * 0.12)
    }

    this.adapt()
    this.updateCamera(dt)
    this.flyBird(dt)
    this.env(this.t, dt, this.state.phase === 'walk' ? this.player.position : this.look)
    this.renderer.render(this.scene, this.camera)
  }

  private strollers(dt: number) {
    for (const [id, to] of this.walks) {
      const b = this.bodyOf(id)
      const dx = to[0] - b.position.x
      const dz = to[1] - b.position.z
      const d = Math.hypot(dx, dz)
      if (d < 0.15) {
        this.walks.delete(id)
        continue
      }
      const s = Math.min(d, 3.6 * dt)
      const x = b.position.x + (dx / d) * s
      const z = b.position.z + (dz / d) * s
      b.position.set(x, this.kit.standY(x, z), z)
      b.rotation.y = Math.atan2(dx, dz)
    }
  }

  private flyBird(dt: number) {
    if (this.o.photo) return
    const chim = this.s.line?.who === 'chim'
    this.bird.visible = this.s.mode !== 'film' || chim
    const to = new THREE.Vector3()
    if (chim || this.state.phase !== 'walk') {
      // Đậu ở góc khung hình; khi nói thì bay ra trước máy quay.
      this.camera.getWorldDirection(to)
      const side = new THREE.Vector3(-to.z, 0, to.x).normalize()
      to.multiplyScalar(chim ? 4.4 : 6).addScaledVector(side, chim ? 0.9 : 3.4).add(this.camera.position)
      to.y += chim ? 0.25 : 1.6
    } else {
      to.copy(this.player.position)
      to.x += Math.sin(this.player.rotation.y + 0.9) * 1.7
      to.z += Math.cos(this.player.rotation.y + 0.9) * 1.7
      to.y += 2.3
    }
    to.y += Math.sin(this.t * 2.4) * 0.1
    const b = this.bird.position
    if (b.distanceTo(to) > 60) b.copy(to)
    const dx = to.x - b.x
    const dz = to.z - b.z
    b.lerp(to, Math.min(1, dt * 4))
    const face = chim ? Math.atan2(this.camera.position.x - b.x, this.camera.position.z - b.z) - 0.7 : Math.hypot(dx, dz) > 0.4 ? Math.atan2(dx, dz) : this.bird.rotation.y
    this.bird.rotation.y += Math.atan2(Math.sin(face - this.bird.rotation.y), Math.cos(face - this.bird.rotation.y)) * Math.min(1, dt * 5)
    this.wings.forEach((w, i) => (w.rotation.z = (i ? 1 : -1) * Math.sin(this.t * 9) * 0.55))
  }

  protected override updateCamera(dt: number) {
    const cam = this.camera.position
    const { photo } = this.o
    if (photo) {
      cam.copy(vec(photo.from))
      this.look.copy(vec(photo.look))
      return this.camera.lookAt(this.look)
    }
    const { mode, step, line } = this.s
    if (mode === 'film') {
      const s = this.shots[this.shotAt]!
      const k = ease(Math.min(1, this.shotT / s.seconds))
      cam.copy(vec(s.from).lerp(vec(s.to ?? s.from), k))
      this.look.copy(vec(s.look).lerp(vec(s.lookTo ?? s.look), k))
      return this.camera.lookAt(this.look)
    }
    let { want, look } = this.behind()
    let fast = 6
    const fixed = this.peek ?? line?.cam ?? (this.state.phase === 'walk' ? null : step?.cam)
    const who = line && this.stage.people.get(line.who)
    if (step?.kind === 'steer' && mode === 'game') {
      const b = this.boat()!.position
      const far = step.chase ? 15 : 12
      want = new THREE.Vector3(b.x * 0.8, b.y + (step.chase ? 8.5 : 6.5), b.z + far)
      look = new THREE.Vector3(b.x, b.y + 0.5, b.z - 7)
      if (step.chase) {
        // Nhìn chếch để thấy cả thuyền địch phía sau.
        want.set(b.x + 17, b.y + 11, b.z - 6)
        look.set(b.x * 0.7, b.y + 1, b.z + this.gap * 0.42)
      }
    } else if (fixed) {
      want = vec(fixed.from)
      look = vec(fixed.look)
      fast = 2.6
    } else if (who && !who.visible) {
      // Người nói ở ngoài khung hình: giữ nguyên góc nhìn.
    } else if (who) {
      const n = who.position
      const p = this.player.position
      const dir = n.clone().sub(p).setY(0)
      const d = dir.length()
      if (d < 0.1) dir.set(0, 0, 1)
      dir.normalize()
      const side = new THREE.Vector3(-dir.z, 0, dir.x)
      // Đứng xa thì máy quay tới gần người nói, đứng gần thì quay qua vai em.
      const base = d > 4.5 ? n.clone().addScaledVector(dir, -3.6) : p.clone().addScaledVector(dir, -1.7)
      want = base.addScaledVector(side, 1.25).setY(Math.max(p.y, n.y) + 2.05)
      look = n.clone().setY(n.y + 1.3).addScaledVector(side, -0.25)
    }
    want.y = Math.max(want.y, this.kit.height(want.x, want.z) + 0.5, -0.6 + this.kit.tide + 0.7)
    const k = 1 - Math.exp(-dt * fast)
    if (cam.distanceTo(want) > 70) {
      cam.copy(want)
      this.look.copy(look)
    } else {
      cam.lerp(want, k)
      this.look.lerp(look, k)
    }
    this.camera.lookAt(this.look)
  }
}
