import * as THREE from 'three'
import type { EraTheme } from '../../content/themes'
import { TALK, WorldEngine, ease } from '../engine'
import type { Cue } from '../sound'
import type { WorldSpec, XZ } from '../types'
import { Carry, WAYS } from './carry'
import { Ripples, Rower } from './rowing'
import { Job, pose, type Work } from './work'
import { type Cam, type Chapter, type Line, type Option, type Seat, type Shot, type Stage, type Step, type StepOf, type Values, type Watcher } from './types'

export interface Hud {
  /** 0–1 */
  progress?: number
  gap?: { value: number; near: number; far: number; max: number }
  level?: number
  signs?: { text: string; on: boolean }[]
  /** Nhịp thứ mấy, để vòng tròn chạy lại. */
  beat?: number
  /** Bị lính canh để ý tới đâu, 0–1. */
  alert?: number
  /** Đang nấp kín. */
  hidden?: boolean
  /** Tên món đang mang trên người. */
  carrying?: string
  action?: string
  /** Đang cúi nhấc, đặt đồ: chưa bấm được gì. */
  busy?: boolean
  /** Việc tay chân đang làm. */
  work?: { word: string; hold: boolean; weak: boolean }
  /** Đang phất cờ, chưa bấm tiếp được. */
  waving?: boolean
  /** Tiếng ếch đã im bặt. */
  hush?: boolean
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
  /** Dòng nhỏ của cảnh phim. */
  filmNote: string
  note: Line | null
  noteName: string
  canHelp: boolean
  hud: Hud
  /** Thứ ở gần có thể chạm vào cho vui. */
  extra: string | null
  /** Đã khám phá mấy thứ. */
  found: number
}

interface Options {
  /** Hồi thứ mấy, tính từ 0. */
  index?: number
  onChange: (s: StoryState) => void
  onSound: (c: Cue) => void
  /** Những câu em đã chọn, giữ qua các hồi. */
  memory?: Record<string, string>
  onRemember?: (m: Record<string, string>) => void
  photo?: (Cam & { v: Values; hide?: string[]; show?: string[] }) | null
}

const flat = (a: THREE.Vector3, x: number, z: number) => Math.hypot(a.x - x, a.z - z)
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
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
    caption: '', filmNote: '', note: null, noteName: '', canHelp: false, hud: {}, extra: null, found: 0,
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
  private loads: Carry[] = []
  private job: Job | null = null
  private jobAt: THREE.Vector3 | null = null
  /** Máy quay đứng bên nào của em khi làm việc. */
  private jobSide = 1
  /** Bước lại gần rồi mới làm. */
  private closing: { at: XZ; reach: number; t: number; then: () => void } | null = null
  private rowers = new Map<THREE.Object3D, Rower>()
  private ripples: Ripples
  private wakes = new Map<THREE.Object3D, { x: number; z: number; t: number }>()
  private strokeT = 0
  private helm = 0
  private touched = new Set<number>()
  private gems: THREE.Mesh[] = []
  private done = new Set<number>()
  private trip = 0
  private speed = 0
  private gameT = 0
  private hits = 0
  private beatDone = -1
  private gap = 0
  private probes: THREE.Mesh[] = []
  // Lẻn qua lính canh
  private alert = 0
  private coverAt = -1
  private guards: { body: THREE.Object3D; w: Watcher; k: number; dir: number; wait: number; cone: THREE.Mesh }[] = []
  private hiding = false
  private callT = 0
  // Phất cờ chuyển lệnh
  private arrow: THREE.Mesh | null = null
  // Người chạy theo sau
  private trail: XZ[] = []
  /** Thuyền đang tự chèo tới chỗ kế tiếp. */
  private auto = false
  private lines: Line[] = []

  constructor(canvas: HTMLCanvasElement, eventId: string, private chapter: Chapter, theme: EraTheme, private o: Options) {
    const stage = { v: { ...chapter.start, ...o.photo?.v }, props: {}, people: new Map() } as unknown as Stage
    super(canvas, worldOf(eventId, chapter, stage), theme, { still: o.photo ? 'poster' : null, onChange: () => {} })
    this.stage = stage
    stage.player = this.player
    for (const [id, n] of this.npcs) stage.people.set(id, n.body)
    for (const p of chapter.people) if (p.hidden) stage.people.get(p.id)!.visible = false
    this.yaw = chapter.yaw ?? 0
    this.dist = 6.8
    // Em nhỏ người: nhìn thấp hơn để em đứng giữa khung hình, không bị nút che.
    this.eye = 0.85

    this.bird = this.buildBird(theme)
    this.ripples = new Ripples(this.kit)
    if (!o.photo)
      for (const _ of chapter.things ?? []) {
        const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.13), new THREE.MeshBasicMaterial({ color: '#ffd77a', fog: false }))
        this.scene.add(gem)
        this.gems.push(gem)
      }

    chapter.ready?.(stage, THREE)
    this.finish()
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
    const { step } = this.s
    return { ...this.s, chapter: this.o.index, v: this.stage.v, player: this.player.position.toArray(), gameT: this.gameT, gap: this.gap, alert: this.alert, hiding: this.hiding, memory: this.o.memory, guards: this.guards.map((g) => ({ x: g.body.position.x, z: g.body.position.z, dir: g.wait > 0 ? 0 : g.dir * Math.sign(g.w.walk[1][0] - g.w.walk[0][0]) })), charge: this.job?.charge, call: step?.kind === 'signal' ? step.order[this.trip] : undefined, working: !!this.job, boat: this.boat()?.position.toArray() }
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
    while (steps[i]?.if && !this.knows(steps[i]!.if)) i++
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
      if (id === 'em' && flat(b.position, ...p.at) > 18) this.cut = true
      b.position.set(p.at[0], this.kit.standY(...p.at), p.at[1])
      if (p.rot !== undefined) b.rotation.y = p.rot
    }
    for (const [id, at] of Object.entries(step.go ?? {})) this.walks.set(id, at)
    if (step.yaw !== undefined) this.yaw = step.yaw
    if (step.follow !== undefined) {
      this.mate = step.follow
      this.trail = []
      if (step.follow) this.walks.delete(step.follow)
    }
    this.sound(step.sound)

    const at = step.at && this.spot(step.at)
    if (at && flat(this.player.position, at[0], at[1]) > TALK) {
      this.waiting = step
      this.state.phase = 'walk'
      this.phaseT = 0
      this.tell({ mode: 'walk', target: typeof step.at === 'string' ? this.nameOf(step.at) : (step.atLabel ?? '') })
    } else this.begin(step)
  }

  /** 'uoc=an': em từng chọn câu ấy. '!uoc': chưa chọn lần nào. */
  private knows(cond?: string) {
    if (!cond) return true
    const m = this.o.memory ?? {}
    if (cond[0] === '!') return !(cond.slice(1) in m)
    const [k, v] = cond.split('=') as [string, string]
    return m[k] === v
  }

  /** Vừa đổi sang chỗ khác xa thì cắt cảnh thẳng, không lướt qua cả làng. */
  private cut = false

  private bodyOf(id: string) {
    return id === 'em' ? this.player : this.stage.people.get(id)!
  }

  private seat(id: string, seat: Seat | null) {
    const b = this.bodyOf(id)
    this.rowers.get(b)?.dispose()
    this.rowers.delete(b)
    if (seat) {
      this.seats.set(b, seat)
      if (seat.row) {
        const own = id === 'em' || this.stage.player.visible
        this.rowers.set(b, new Rower(this.kit, seat.row, b, this.stage.props[seat.on]!, seat.seat, this.ripples, () => own && this.stroke()))
      }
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
        this.lines = step.lines.filter((l) => this.knows(l.if))
        return this.lines[0] ? this.say(this.lines[0], 'talk') : this.next()
      case 'choose':
        return this.tell({ mode: 'choose' })
      case 'panel':
        return this.tell({ mode: 'panel' })
      case 'errand':
        this.state.phase = 'walk'
        this.done.clear()
        this.trip = 0
        this.layLoads(step)
        return this.tell({ mode: 'game', hud: { progress: 0 } })
      case 'work':
        this.tell({ mode: 'game', hud: { progress: 0 } })
        return this.startJob(step.work, step.aim ? vec(step.aim) : null, () => this.win(), step.who ? this.bodyOf(step.who) : this.player)
      case 'signal':
        return this.startSignal()
      case 'steer':
        return this.startSteer(step)
      case 'sneak':
        return this.startSneak(step)
      case 'row':
        return this.startRow(step)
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
    const line = this.lines[++this.lineAt]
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
    if (step.key && o.id) {
      this.o.memory = { ...this.o.memory, [step.key]: o.id }
      this.o.onRemember?.(this.o.memory)
    }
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
    this.tell({ mode: 'film', caption: shot.caption ?? '', filmNote: shot.note ?? '', line: shot.line ?? null, speaker: shot.line ? this.nameOf(shot.line.who) : '' })
  }

  skipFilm() {
    if (this.s.mode !== 'film') return
    for (const s of this.shots.slice(this.shotAt)) this.set(s.set, 0)
    this.shotAt = this.shots.length
    this.afterFilm()
  }

  // ---------------------------------------------------------------- việc của em

  private clearGame() {
    if (this.s.step?.kind === 'rhythm') for (const id of this.s.step.pull ?? []) delete this.bodyOf(id).userData.act
    this.job?.end()
    this.job = null
    this.closing = null
    this.loads = []
    this.ghost = null
    this.helm = 0
    for (const p of this.probes) this.scene.remove(p)
    this.probes = []
    this.peek = null
    this.auto = false
    for (const g of this.guards) this.scene.remove(g.cone)
    this.guards = []
    this.crouch(false)
    if (this.arrow) this.scene.remove(this.arrow)
    this.arrow = null
  }

  // ---------------------------------------------------------------- phất cờ chuyển lệnh

  private startSignal() {
    this.trip = 0
    this.arrow = new THREE.Mesh(new THREE.ConeGeometry(1.5, 3, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: '#ffcf3f', fog: false }))
    this.scene.add(this.arrow)
    this.tell({ mode: 'game', hud: { progress: 0 } })
  }

  /** 0 trái, 1 giữa, 2 phải. */
  send(i: number) {
    const { step, mode } = this.s
    if (step?.kind !== 'signal' || mode !== 'game' || this.job || this.trip >= step.order.length) return
    this.startJob({ tool: 'co', need: 1, word: '', side: i - 1 }, null, () => {
      this.tell({ hud: { ...this.s.hud, waving: false } })
      if (i !== step.order[this.trip]) return this.fail(step.miss, () => {})
      this.set({ [`${step.value}${i}`]: 1 }, 3)
      this.sound('dung')
      this.trip++
      this.tell({ note: null, hud: { progress: this.trip / step.order.length } })
      if (this.trip >= step.order.length) this.next()
    })
    this.tell({ hud: { ...this.s.hud, waving: true, work: undefined } })
    this.job!.press()
  }

  private boat() {
    const { step } = this.s
    return step?.kind === 'steer' || step?.kind === 'row' ? this.stage.props[step.boat] : undefined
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

  // ---------------------------------------------------------------- lẻn qua lính canh

  private startSneak(step: StepOf<'sneak'>) {
    this.state.phase = 'walk'
    this.coverAt = -1
    this.alert = 0
    for (const w of step.watchers) {
      const body = this.bodyOf(w.id)
      body.position.set(w.walk[0][0], this.kit.standY(...w.walk[0]), w.walk[0][1])
      const shape = new THREE.CircleGeometry(w.reach, 24, Math.PI / 2 - w.half, w.half * 2).rotateX(Math.PI / 2)
      const cone = new THREE.Mesh(shape, new THREE.MeshBasicMaterial({ color: '#ffcf5e', transparent: true, opacity: 0.62, depthWrite: false, side: THREE.DoubleSide, fog: false }))
      cone.renderOrder = 3
      this.scene.add(cone)
      this.guards.push({ body, w, k: 0, dir: 1, wait: 0, cone })
    }
    this.tell({ mode: 'game', hud: { alert: 0, hidden: false } })
    this.updateNear()
  }

  private crouch(on: boolean) {
    const u = this.player.userData
    if (on) u.clip = 'cui'
    else if (u.clip === 'cui') delete u.clip
  }

  private prowl(step: StepOf<'sneak'>, dt: number, report: boolean) {
    const p = this.player.position
    const inside = step.covers.findIndex((c) => flat(p, ...c.at) < c.r)
    if (inside > this.coverAt) {
      this.coverAt = inside
      this.sound('nuoc')
    }
    this.hiding = inside >= 0
    this.crouch(this.hiding && Math.hypot(this.vel.x, this.vel.z) < 0.4)
    let seen = 0
    let nearest = Infinity
    for (const g of this.guards) {
      const [a, b] = g.w.walk
      const len = Math.hypot(b[0] - a[0], b[1] - a[1])
      const m = g.body.position
      const base = Math.atan2((b[0] - a[0]) * g.dir, (b[1] - a[1]) * g.dir)
      if (g.wait > 0) {
        // Đứng lại, quay người nhìn quanh rồi mới đi ngược về.
        g.wait -= dt
        g.body.rotation.y += wrap(base - g.body.rotation.y) * Math.min(1, dt * 2.2)
      } else {
        g.k += (g.dir * g.w.pace * dt) / len
        g.body.rotation.y = base + Math.sin(this.gameT * 1.1 + len) * 0.22
        if (g.k >= 1 || g.k <= 0) {
          g.k = Math.max(0, Math.min(1, g.k))
          g.dir *= -1
          g.wait = 1.5
        }
      }
      const x = a[0] + (b[0] - a[0]) * g.k
      const z = a[1] + (b[1] - a[1]) * g.k
      m.set(x, this.kit.standY(x, z), z)
      g.cone.position.set(x, m.y + 0.12, z)
      g.cone.rotation.y = g.body.rotation.y
      const d = flat(p, x, z)
      nearest = Math.min(nearest, d)
      if (this.hiding || d > g.w.reach) continue
      const off = Math.abs(wrap(Math.atan2(p.x - x, p.z - z) - g.body.rotation.y))
      if (off < g.w.half || d < 1.5) seen = Math.max(seen, 1.1 + 1.7 * (1 - d / g.w.reach))
    }
    this.alert = Math.max(0, this.alert + (seen || -0.7) * dt)
    for (const g of this.guards) (g.cone.material as THREE.MeshBasicMaterial).color.set(seen ? '#ff6a3d' : '#ffcf5e')
    if (this.alert >= 1)
      return this.fail(step.seen, () => {
        const at = this.coverAt < 0 ? this.chapter.world.spawn : step.covers[this.coverAt]!.at
        p.set(at[0], this.kit.standY(...at), at[1])
        this.vel.x = this.vel.z = 0
        this.goal = null
        this.trail = []
        this.alert = 0
        this.keys.clear()
      })
    const hush = !!step.call && nearest < step.call.near
    if (step.call && !hush && (this.callT -= dt) <= 0) {
      this.callT = 1.1 + Math.sin(this.gameT * 3) * 0.4
      this.sound(step.call.cue)
    }
    if (report) this.tell({ hud: { ...this.s.hud, alert: this.alert, hidden: this.hiding, hush } })
  }

  /** Người đi cùng lần theo đúng lối em vừa đi, nên không vướng vật cản. */
  private tagAlong(dt: number) {
    if (!this.mate) return
    const b = this.bodyOf(this.mate)
    if (this.seats.has(b)) return
    const p = this.player.position
    const last = this.trail.at(-1)
    if (!last || flat(p, ...last) > 0.5) this.trail.push([p.x, p.z])
    const gap = flat(p, b.position.x, b.position.z)
    if (gap > 14) {
      const at = this.trail[Math.max(0, this.trail.length - 4)]!
      b.position.set(at[0], this.kit.standY(...at), at[1])
      this.trail = this.trail.slice(-3)
      return
    }
    while (this.trail.length > 1 && flat(b.position, ...this.trail[0]!) < 0.35) this.trail.shift()
    if (gap < 1.7) return
    const to = this.trail[0]!
    const d = flat(b.position, ...to)
    if (d < 0.01) return
    const s = Math.min(d, (gap > 3.2 ? 8 : 4.6) * dt)
    const x = b.position.x + ((to[0] - b.position.x) / d) * s
    const z = b.position.z + ((to[1] - b.position.z) / d) * s
    b.rotation.y += wrap(Math.atan2(to[0] - b.position.x, to[1] - b.position.z) - b.rotation.y) * Math.min(1, dt * 10)
    b.position.set(x, this.kit.standY(x, z), z)
  }

  // ---------------------------------------------------------------- tự lái thuyền

  private startRow(step: StepOf<'row'>) {
    const b = this.stage.props[step.boat]!
    b.position.x = step.from[0]
    b.position.z = step.from[1]
    b.rotation.set(0, step.rot, 0)
    this.speed = 0
    this.trip = 0
    this.keys.clear()
    this.tell({ mode: 'game', hud: { progress: 0 } })
  }

  private rowTo(step: StepOf<'row'>, dt: number) {
    const b = this.boat()!
    const p = b.position
    if (this.job) {
      this.speed *= 1 - Math.min(1, dt * 3)
      this.helm = 0
      return
    }
    const to = step.spots[this.trip]!.at
    const away = flat(p, ...to)
    let h = (this.keys.has('right') ? 1 : 0) - (this.keys.has('left') ? 1 : 0)
    let v = (this.keys.has('up') ? 1 : 0) - (this.keys.has('down') ? 1 : 0)
    if (h || v) this.auto = false
    if (this.auto) {
      // Nhắm vào đích, lệch ra khi có vật chắn trước mũi.
      let want = Math.atan2(to[0] - p.x, to[1] - p.z)
      for (const r of step.rocks ?? []) {
        const d = flat(p, r.x, r.z)
        const side = wrap(Math.atan2(r.x - p.x, r.z - p.z) - want)
        if (d < r.r + 7 && d < away && Math.abs(side) < 0.9) want -= (Math.sign(side) || 1) * (0.9 - Math.abs(side))
      }
      const off = wrap(want - b.rotation.y)
      h = Math.max(-1, Math.min(1, -off * 2.2))
      v = Math.abs(off) > 1 ? 0.25 : Math.min(1, away / 7)
    }
    this.helm = Math.abs(h) > 0.15 ? h : 0
    this.speed += ((v > 0 ? 6 * v : 2.4 * v) - this.speed) * Math.min(1, dt * (v ? 1.5 : 0.8))
    b.rotation.y -= h * dt * (0.55 + 0.09 * Math.abs(this.speed))
    b.rotation.z += (h * 0.06 * Math.min(1, Math.abs(this.speed) / 3) - b.rotation.z) * Math.min(1, dt * 4)
    let x = p.x + Math.sin(b.rotation.y) * this.speed * dt
    let z = p.z + Math.cos(b.rotation.y) * this.speed * dt
    for (const r of step.rocks ?? []) {
      const d = Math.hypot(x - r.x, z - r.z)
      if (d >= r.r + 1.4) continue
      if (Math.abs(this.speed) > 2) this.sound('go')
      this.speed *= 0.5
      x = r.x + ((x - r.x) / (d || 1)) * (r.r + 1.4)
      z = r.z + ((z - r.z) / (d || 1)) * (r.r + 1.4)
    }
    p.x = Math.min(step.area.x[1], Math.max(step.area.x[0], x))
    p.z = Math.min(step.area.z[1], Math.max(step.area.z[0], z))
    this.updateNear()
    if (this.auto && this.s.near) this.act()
  }

  private reach(step: StepOf<'row'>) {
    const i = this.trip
    const s = step.spots[i]!
    this.auto = false
    const after = () => {
      this.set(s.set, 1.2)
      this.sound('dung')
      if (s.line) this.toast(s.line)
      this.trip++
      this.tell({ near: false, target: '', hud: { progress: this.trip / step.spots.length } })
      if (this.trip >= step.spots.length) this.next()
    }
    if (!s.work) return after()
    this.player.rotation.y = Math.atan2(s.at[0] - this.player.position.x, s.at[1] - this.player.position.z)
    this.startJob(s.work, new THREE.Vector3(s.at[0], this.player.position.y, s.at[1]), after)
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
    if (step?.kind === 'signal') for (const i of step.order) this.set({ [`${step.value}${i}`]: 1 }, 3)
    if (step?.kind === 'sneak') this.player.position.set(step.to[0], this.kit.standY(...step.to), step.to[1])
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
    if (this.job) {
      if (this.job.charging) this.job.release()
      else this.job.press()
      return
    }
    if (step.kind === 'errand') return near ? this.doErrand(step) : this.guide()
    if (step.kind === 'sneak') return near && this.coverAt >= step.covers.length - 1 ? this.win() : this.guide()
    if (step.kind === 'row') return near ? this.reach(step) : void (this.auto = true)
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
    const { step } = this.s
    // Lẻn thì chạy hẳn vào giữa bụi, còn lại dừng cách đích một quãng.
    this.goTo(t[0], t[1], step?.kind === 'sneak' && !this.waiting && this.coverAt < step.covers.length - 1 ? null : 'dich')
  }

  protected override topSpeed(left: number) {
    const c = this.carrying
    if (this.s.step?.kind === 'sneak' && !this.waiting) return this.keys.has('run') ? 5.4 : 4.4
    return c ? c.way.speed * (this.keys.has('run') || left > 9 ? 1.2 : 1) : super.topSpeed(left)
  }

  protected override arrived() {
    this.updateNear()
    if (this.s.near) this.act()
  }

  private targetXZ(): XZ | null {
    if (this.waiting?.at) return this.spot(this.waiting.at)
    const { step, mode } = this.s
    if (mode === 'game' && step?.kind === 'sneak') return step.covers[this.coverAt + 1]?.at ?? step.to
    if (mode === 'game' && step?.kind === 'row') return step.spots[this.trip]?.at ?? null
    if (mode !== 'game' || step?.kind !== 'errand') return null
    if (step.home) {
      if (this.carrying) return step.spots[this.trip]!.at
      const p = this.loads[this.trip]?.body.position
      return p ? [p.x, p.z] : step.home.at
    }
    // Chỗ chưa làm nào gần nhất thì chỉ chỗ đó.
    let best: XZ | null = null
    let d = Infinity
    step.spots.forEach((p, i) => {
      const k = flat(this.player.position, p.at[0], p.at[1])
      if (!this.done.has(i) && k < d) [best, d] = [p.at, k]
    })
    return best
  }

  /** Món đang nằm gọn trên người. */
  private get carrying(): Carry | null {
    const c = this.loads[this.trip]
    return c?.held && !c.moving ? c : null
  }

  /** Bày sẵn mọi món phải mang ở nơi để đồ, quay đầu về phía sẽ đi. */
  private layLoads(step: StepOf<'errand'>) {
    if (!step.home) return
    const [x, z] = step.home.at
    step.spots.forEach((p, i) => {
      const kind = p.load ?? 'gio'
      const pair = !!WAYS[kind].pair && step.helper
      const c = new Carry(this.kit, kind, this.player, pair ? this.stage.people.get(step.helper!.id)! : null)
      const rot = Math.atan2(p.at[0] - x, p.at[1] - z)
      const a = i * 2.4 + 0.6
      const r = i ? 1.5 : 0
      c.lay(x + Math.sin(a) * r, z + Math.cos(a) * r, rot)
      this.loads.push(c)
      if (pair) this.walks.set(step.helper!.id, [x - Math.sin(rot) * 1.3, z - Math.cos(rot) * 1.3])
    })
  }

  /** Đi nốt mấy bước cuối cho sát, quay mặt vào việc rồi mới làm. */
  private close(at: XZ, reach: number, then: () => void) {
    this.state.phase = 'talk'
    this.goal = null
    this.vel.x = this.vel.z = 0
    this.closing = { at, reach, t: 0, then }
    this.tell({ hud: { ...this.s.hud, busy: true } })
  }

  private stepCloser(dt: number) {
    const c = this.closing
    if (!c) return
    c.t += dt
    const p = this.player.position
    const dx = c.at[0] - p.x
    const dz = c.at[1] - p.z
    const d = Math.hypot(dx, dz)
    const face = Math.atan2(dx, dz)
    const off = Math.atan2(Math.sin(face - this.player.rotation.y), Math.cos(face - this.player.rotation.y))
    if (d > 0.05) this.player.rotation.y += off * Math.min(1, dt * 12)
    const s = Math.min(3.4 * dt, Math.max(0, d - c.reach))
    const x = p.x + (dx / (d || 1)) * s
    const z = p.z + (dz / (d || 1)) * s
    const ok = s > 0.002 && this.free(x, z)
    if (ok) p.set(x, this.kit.standY(x, z), z)
    if ((ok || (Math.abs(off) > 0.12 && d > 0.05)) && c.t < 1.4) return
    this.closing = null
    c.then()
  }

  /** Bên nào không có người hay vật cản chắn máy quay. */
  private clearSide() {
    const p = this.player.position
    const a = this.player.rotation.y
    const block = (k: number) => {
      let n = 0
      for (let s = 0.3; s <= 1.15; s += 0.2) {
        const x = p.x + (Math.sin(a) * 1.7 - Math.cos(a) * 2.7 * k) * s
        const z = p.z + (Math.cos(a) * 1.7 + Math.sin(a) * 2.7 * k) * s
        for (const b of this.npcs.values()) if (b.body.visible && flat(b.body.position, x, z) < 1.1) n += 3
        for (const c of this.kit.blockers) if (Math.hypot(c.x - x, c.z - z) < c.r + 0.2) n++
      }
      return n
    }
    return block(-1) < block(1) ? -1 : 1
  }

  private startJob(work: Work, at: THREE.Vector3 | null, after: () => void, who: THREE.Group = this.player) {
    this.state.phase = 'talk'
    this.jobAt = at
    this.jobSide = this.clearSide()
    const { step } = this.s
    const from = work.value ? (this.stage.v[work.value] ?? 0) : 0
    const hud = (weak: boolean) => ({ ...this.s.hud, busy: false, progress: this.job!.progress, work: { word: work.word, hold: !!this.job!.style.hold, weak } })
    this.job = new Job(this.kit, work, who, at, (good) => {
      const job = this.job!
      this.sound(job.style.sound)
      if (work.value) this.set({ [work.value]: from + (1 - from) * job.progress }, 0.22)
      if (step?.kind !== 'signal') this.tell({ hud: hud(!good) })
      if (job.progress < 1) return
      // Để người chơi thấy trọn nhát cuối.
      setTimeout(() => {
        if (this.job !== job) return
        job.end()
        this.job = null
        this.tell({ hud: { ...this.s.hud, work: undefined } })
        after()
      }, 480)
    })
    this.tell({ hud: hud(false) })
  }

  /** Giữ rồi thả, cho việc cần lấy đà như nện vồ. */
  hold(on: boolean) {
    if (on) this.job?.press()
    else this.job?.release()
  }

  /** Đặt món đang mang xuống ngay chỗ đứng. */
  putDown() {
    const { step } = this.s
    const c = this.carrying
    if (step?.kind !== 'errand' || !c || this.state.phase !== 'walk') return
    this.state.phase = 'talk'
    this.goal = null
    this.tell({ hud: { ...this.s.hud, busy: true } })
    this.sound('go')
    c.drop(null, () => {
      this.ghost = null
      this.free2walk()
      if (step.home?.leave) this.toast(step.home.leave)
    })
  }

  private free2walk() {
    this.state.phase = 'walk'
    this.tell({ hud: { ...this.s.hud, busy: false } })
    this.updateNear()
  }

  private doErrand(step: StepOf<'errand'>) {
    if (this.closing || this.state.phase !== 'walk') return
    if (step.home && !this.carrying) {
      const c = this.loads[this.trip]!
      const g = c.body.position
      const pair = c.way.pair && step.helper
      // Khiêng hai người thì em đứng đầu trước, người kia đứng đầu sau.
      const r = c.body.rotation.y
      const at: XZ = pair ? [g.x + Math.sin(r) * 1.15, g.z + Math.cos(r) * 1.15] : [g.x, g.z]
      return this.close(at, pair ? 0.05 : 0.6, () => {
        if (pair) {
          const id = step.helper!.id
          const m = this.stage.people.get(id)!
          this.walks.delete(id)
          this.ghost = id
          m.position.set(g.x - Math.sin(r) * 1.15, 0, g.z - Math.cos(r) * 1.15)
          m.position.y = this.kit.standY(m.position.x, m.position.z)
          m.rotation.y = this.player.rotation.y = r
        }
        c.lift(() => {
          this.sound('go')
          this.free2walk()
        })
      })
    }
    const t = this.targetXZ()!
    const i = step.home ? this.trip : step.spots.findIndex((p, k) => p.at === t && !this.done.has(k))
    const p = step.spots[i]!
    const c = this.carrying
    const stand = () => {
      const { at, rot, aim = p.at } = p.stand!
      this.close(at, 0.04, () => {
        this.player.rotation.y = rot
        this.startJob(p.work!, new THREE.Vector3(aim[0], this.kit.standY(...at), aim[1]), () => this.finishSpot(step, i))
      })
    }
    if (p.stand && p.work && !c) return stand()
    const work = (at: THREE.Vector3) => (p.stand && p.work ? stand() : p.work ? this.close([at.x, at.z], 0.95, () => this.startJob(p.work!, at, () => this.finishSpot(step, i))) : this.finishSpot(step, i))
    this.close(p.at, 0.75, () => {
      if (!c) return work(new THREE.Vector3(p.at[0], this.kit.standY(...p.at), p.at[1]))
      c.drop(c.way.pair ? null : p.at, () => {
        this.sound('go')
        const g = c.body.position
        const at = new THREE.Vector3(g.x, this.kit.standY(g.x, g.z), g.z)
        if (!c.way.pair || !p.work) return work(at)
        // Bước sang bên, không đứng đè lên đòn hay cây gỗ.
        const r = c.body.rotation.y
        const side = [1, -1].find((k) => this.free(g.x + Math.cos(r) * 0.95 * k, g.z - Math.sin(r) * 0.95 * k)) ?? 1
        this.close([g.x + Math.cos(r) * 0.95 * side, g.z - Math.sin(r) * 0.95 * side], 0.05, () => work(at))
      })
    })
  }

  private finishSpot(step: StepOf<'errand'>, i: number) {
    const p = step.spots[i]!
    this.done.add(i)
    if (step.helper && p.load && WAYS[p.load].pair && !step.spots.some((x, k) => k > i && x.load && WAYS[x.load].pair)) this.walks.set(step.helper.id, step.helper.then)
    this.ghost = null
    this.trip++
    this.set(p.set, 2)
    this.sound('dung')
    if (p.gone && this.loads[i]) this.loads[i]!.body.visible = false
    if (p.line) this.toast(p.line)
    this.state.phase = 'walk'
    this.tell({ hud: { ...this.s.hud, busy: false, progress: this.done.size / step.spots.length } })
    if (step.find === i || this.done.size === step.spots.length) return this.next()
    this.updateNear()
  }

  private stroke() {
    if (this.strokeT > 0) return
    this.strokeT = 0.5
    this.sound('nuoc')
  }

  // ---------------------------------------------------------------- khám phá

  private thingAt(i: number): THREE.Vector3 | null {
    const { at } = this.chapter.things![i]!
    if (typeof at !== 'string') return new THREE.Vector3(at[0], this.kit.standY(...at), at[1])
    const b = this.stage.people.get(at)!
    return b.visible ? b.position : null
  }

  private nearThing() {
    const { things } = this.chapter
    let best = -1
    let d = 2.6
    things?.forEach((_, i) => {
      const p = this.touched.has(i) ? null : this.thingAt(i)
      const k = p ? flat(this.player.position, p.x, p.z) : Infinity
      if (k < d) [best, d] = [i, k]
    })
    return best
  }

  /** Chạm vào thứ ở gần. */
  touch() {
    const i = this.state.phase === 'walk' ? this.nearThing() : -1
    if (i < 0) return
    const t = this.chapter.things![i]!
    const p = this.thingAt(i)!
    this.touched.add(i)
    this.goal = null
    this.player.rotation.y = Math.atan2(p.x - this.player.position.x, p.z - this.player.position.z)
    this.sound(t.sound ?? 'dung')
    this.set(t.set, 0.8)
    this.toast(t.line)
    this.tell({ extra: null, found: this.touched.size })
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
    if (step.kind === 'row' && this.trip >= step.spots.length) return
    this.gameT += dt
    this.hudT += dt
    const report = this.hudT > 0.09
    if (report) this.hudT = 0
    if (step.kind === 'steer') this.sail(step, dt, report)
    else if (step.kind === 'sneak') this.prowl(step, dt, report)
    else if (step.kind === 'row') this.rowTo(step, dt)
    else if (step.kind === 'signal') {
      const at = step.marks[step.order[this.trip]!]
      if (this.arrow && at) this.arrow.position.set(at[0], at[1] + Math.sin(this.t * 4) * 0.7, at[2])
      if (this.arrow) this.arrow.rotation.y = this.t * 2
      const i = this.keys.has('left') ? 0 : this.keys.has('right') ? 2 : this.keys.has('up') ? 1 : -1
      if (i >= 0) {
        this.keys.clear()
        this.send(i)
      }
    }
    else if (step.kind === 'rhythm') {
      const beat = Math.floor(this.gameT / step.period)
      if (beat !== this.s.hud.beat) this.tell({ hud: { ...this.s.hud, beat } })
      // Rướn ra trước rồi ngả người kéo, căng nhất đúng lúc hai vòng chạm nhau.
      const f = this.gameT / step.period - beat
      const r = f < 0.55 ? f / 0.55 : 1 - (f - 0.55) / 0.45
      for (const id of step.pull ?? []) this.bodyOf(id).userData.act = pose('keo', r * r * (3 - 2 * r)).act
    } else if (step.kind === 'watch') {
      const k = Math.max(0, 1 - this.gameT / step.seconds)
      this.set({ [step.value]: k }, 0)
      if (k <= 0)
        return this.fail(step.late, () => {
          this.gameT = 0
        })
      if (report) this.tell({ hud: { level: k, signs: step.signs.map((g) => ({ text: g.text, on: k < g.below })) } })
    }
  }

  private sail(step: StepOf<'steer'>, dt: number, report: boolean) {
    const b = this.boat()!
    // Đang bị đuổi thì máy quay nhìn ngược lại, nên trái phải cũng đổi bên.
    const h = ((this.keys.has('right') ? 1 : 0) - (this.keys.has('left') ? 1 : 0)) * (step.chase ? -1 : 1)
    this.helm = h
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
    return (this.s?.mode === 'game' && (this.s.step?.kind === 'steer' || this.s.step?.kind === 'row' || this.s.step?.kind === 'signal')) || this.state.phase === 'walk'
  }

  protected override updateNear() {
    const t = this.targetXZ()
    const { step } = this.s
    const row = step?.kind === 'row' && !this.waiting
    const sneak = step?.kind === 'sneak' && !this.waiting
    const near = !!t && flat(row ? this.boat()!.position : this.player.position, t[0], t[1]) < (row ? 3.8 : TALK) && !(sneak && this.coverAt < step.covers.length - 1)
    let target = this.s.target
    let action = ''
    if (step?.kind === 'errand' && !this.waiting && t) {
      const p = step.spots.find((x) => x.at === t)
      const load = this.loads[this.trip]
      target = p ? p.label : (step.home?.label ?? '')
      action = p ? p.action : load ? `${load.way.verb} ${step.spots[this.trip]?.item ?? load.way.name}` : ''
    }
    if (row) {
      const s = step.spots[this.trip]
      target = s?.label ?? ''
      action = s?.action ?? ''
    } else if (sneak) {
      const last = this.coverAt >= step.covers.length - 1
      target = last ? step.label : 'chỗ nấp kế tiếp'
      action = step.action
    }
    const found = near || row || sneak ? -1 : this.nearThing()
    const extra = found < 0 ? null : this.chapter.things![found]!.action
    if (extra !== this.s.extra) this.tell({ extra })
    const c = this.carrying
    const carrying = c && step?.kind === 'errand' ? (step.spots[this.trip]?.item ?? c.way.name) : undefined
    if (near !== this.s.near || target !== this.s.target || action !== (this.s.hud.action ?? '') || carrying !== this.s.hud.carrying)
      this.tell({ near, target, hud: { ...this.s.hud, action, carrying } })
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
      this.stepCloser(dt)
      this.job?.update(dt)
      if (this.job?.work.raise) this.loads[this.trip]?.raise(this.job.progress, dt)
      for (const c of this.loads) if (c.held || c.moving) c.update(dt, this.t)
    }
    this.strollers(dt)
    if (this.state.phase === 'walk') this.tagAlong(dt)
    this.anim?.(this.t, dt, 0)
    for (const [b, s] of this.seats) {
      const on = this.stage.props[s.on]!
      on.updateWorldMatrix(true, false)
      b.position.copy(on.localToWorld(vec(s.seat)))
      b.rotation.set(0, on.rotation.y + (s.rot ?? 0), 0)
    }
    this.rowAll(dt)
    this.ripples.update(dt)
    // Xương tính sau cùng, để tay nắm đúng chỗ vật vừa dời tới.
    for (const fn of this.kit.ticks) fn(this.t, dt)
    this.gems.forEach((g, i) => {
      const p = this.touched.has(i) || this.state.phase !== 'walk' ? null : this.thingAt(i)
      g.visible = !!p && flat(this.player.position, p.x, p.z) < 16
      if (!p) return
      g.position.set(p.x, p.y + (typeof this.chapter.things![i]!.at === 'string' ? 2.2 : 1.7) + Math.sin(this.t * 2.4 + i) * 0.08, p.z)
      g.rotation.y = this.t * 1.8
    })

    const t = this.targetXZ()
    const rowing = this.s.mode === 'game' && this.s.step?.kind === 'row' && !this.job
    this.beam.visible = !!t && (this.state.phase === 'walk' || rowing)
    if (t) this.beam.position.set(t[0], rowing ? -0.6 + this.kit.tide : this.kit.standY(...t), t[1])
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
    this.draw()
  }

  /** Mỗi người chèo theo đúng đà và hướng rẽ của chiếc thuyền mình ngồi. */
  private rowAll(dt: number) {
    this.strokeT = Math.max(0, this.strokeT - dt)
    const mine = this.s.mode === 'game' ? this.boat() : undefined
    const { step } = this.s
    for (const r of this.rowers.values()) {
      const b = r.boat
      const w = this.wakes.get(b) ?? { x: b.position.x, z: b.position.z, t: 0 }
      this.wakes.set(b, w)
      const vx = dt > 0 ? (b.position.x - w.x) / dt : 0
      const vz = dt > 0 ? (b.position.z - w.z) / dt : 0
      let pace: number
      let turn: number
      let probe: number | undefined
      if (b === mine && step?.kind === 'steer') {
        pace = this.speed / step.speed
        turn = this.helm
        const rock = (step.rocks ?? []).find((k) => k.z < b.position.z + 1 && k.z > b.position.z - 17 && Math.abs(k.x - b.position.x) < 9)
        if (rock) probe = b.position.x - rock.x || 1
      } else if (b === mine && step?.kind === 'row') {
        // Quay tại chỗ vẫn phải khua mái.
        pace = this.speed / 5 || 0
        turn = this.helm
        if (turn && Math.abs(pace) < 0.4) pace = 0.4
      } else {
        const a = b.rotation.y
        pace = Math.hypot(vx, vz) > 30 ? 0 : (vx * Math.sin(a) + vz * Math.cos(a)) / 5.5
        const side = -vx * Math.cos(a) + vz * Math.sin(a)
        turn = Math.abs(side) > 0.6 && Math.abs(pace) < 6 ? Math.max(-1, Math.min(1, side / 2.5)) : 0
      }
      r.update(dt, { pace, turn, probe })
    }
    // Vệt nước sau đuôi thuyền
    for (const [b, w] of this.wakes) {
      const v = dt > 0 ? Math.hypot(b.position.x - w.x, b.position.z - w.z) / dt : 0
      w.x = b.position.x
      w.z = b.position.z
      w.t -= dt
      if (v < 1.2 || v > 30 || w.t > 0) continue
      w.t = 1.7 / v
      const a = b.rotation.y
      this.ripples.add(w.x - Math.sin(a) * 3, -0.54 + b.position.y, w.z - Math.cos(a) * 3, 1.2, 1.4)
    }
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
    const own = this.job?.work.cam
    if (own) {
      want = vec(own.from)
      look = vec(own.look)
      fast = 4
    } else if (this.job && !step?.cam && step?.kind !== 'signal') {
      // Nhìn chếch phía trước để thấy rõ tay làm và chỗ làm.
      const p = this.player.position
      const a = this.player.rotation.y
      const f = new THREE.Vector3(Math.sin(a), 0, Math.cos(a))
      const at = this.jobAt ?? p.clone().addScaledVector(f, 0.8)
      want = p.clone().addScaledVector(f, 1.7).add(new THREE.Vector3(-f.z, 0, f.x).multiplyScalar(2.7 * this.jobSide)).setY(p.y + 1.75)
      look = p.clone().lerp(at, 0.45).setY(p.y + 0.28)
      fast = 4
    }
    const fixed = own ? null : this.peek ?? line?.cam ?? (this.state.phase === 'walk' ? null : step?.cam)
    const who = line && this.stage.people.get(line.who)
    if (step?.kind === 'steer' && mode === 'game') {
      const b = this.boat()!.position
      want = new THREE.Vector3(b.x * 0.9, b.y + 4.6, b.z + 8.6)
      look = new THREE.Vector3(b.x, b.y - 0.6, b.z - 4)
      if (step.chase) {
        // Nhìn chếch để thấy cả thuyền địch phía sau.
        want.set(b.x + 8.5, b.y + 5.6, b.z - 7.5)
        look.set(b.x * 0.9 - 0.3, b.y - 0.7, b.z + this.gap * 0.22)
      }
    } else if (step?.kind === 'row' && mode === 'game' && !this.job) {
      const b = this.boat()!
      const f = new THREE.Vector3(Math.sin(b.rotation.y), 0, Math.cos(b.rotation.y))
      want = b.position.clone().addScaledVector(f, -9.6).setY(b.position.y + 4.6)
      look = b.position.clone().addScaledVector(f, 0.8).setY(b.position.y - 1.3)
      fast = 2.4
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
    if (this.cut || cam.distanceTo(want) > 70) {
      this.cut = false
      cam.copy(want)
      this.look.copy(look)
    } else {
      cam.lerp(want, k)
      this.look.lerp(look, k)
    }
    // Rung nhẹ khi nhát nện chạm xuống.
    const q = this.job?.shake ?? 0
    if (q > 0.001) cam.y += Math.sin(this.t * 70) * q * 0.5
    this.camera.lookAt(this.look)
  }
}
