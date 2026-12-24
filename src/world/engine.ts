import * as THREE from 'three'
import type { EraTheme } from '../content/themes'
import { DongHo } from './dongho'
import { buildEnvironment, growGrass } from './environment'
import { Kit } from './kit'
import { getQuality, markSlow, type Quality } from './quality'
import { polish, version, type Polished } from './refine'
import type { Npc, WorldAnimation, WorldSpec } from './types'

export type Phase = 'intro' | 'walk' | 'talk' | 'finale' | 'end'

export interface EngineState {
  phase: Phase
  /** Nhân vật đang đứng gần, có thể nói chuyện. */
  near: string | null
  met: string[]
  talking: string | null
}

export interface Options {
  /** 'poster' và 'finale' chỉ dùng để chụp ảnh kiểm tra. */
  still?: 'poster' | 'finale' | null
  onChange: (s: EngineState) => void
}

export const TALK = 3.4
const SPEED = 6.4
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2)
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches

export class WorldEngine {
  readonly state: EngineState = { phase: 'intro', near: null, met: [], talking: null }
  protected renderer: THREE.WebGLRenderer
  protected scene = new THREE.Scene()
  protected camera = new THREE.PerspectiveCamera(52, 1, 0.1, 900)
  protected kit: Kit
  protected env: ReturnType<typeof buildEnvironment>
  protected anim: WorldAnimation | undefined
  protected player: THREE.Group
  protected npcs = new Map<string, { spec: Npc; body: THREE.Group; mark: THREE.Group }>()
  protected beam: THREE.Mesh
  protected level = 0
  private slow = 0
  readonly quality: Quality
  /** Các bậc giảm độ nét khi máy chậm. */
  private ratios: number[]
  private polished: Polished[] = []
  private grass: ((t: number) => void) | null = null
  /** Lối vẽ Đông Hồ, nếu cảnh có chọn. */
  protected print: DongHo | null = null
  protected counted = 0
  protected since = 0
  protected keys = new Set<string>()
  protected goal: THREE.Vector3 | null = null
  protected goalNpc: string | null = null
  protected stuck = 0
  protected yaw = 0
  protected pitch = 0.3
  protected dist = 8.5
  protected look = new THREE.Vector3()
  protected t = 0
  protected phaseT = 0
  protected f = 0
  protected raf = 0
  protected last = 0
  protected drag: { x: number; y: number; moved: number } | null = null
  protected ro: ResizeObserver
  protected off: (() => void)[] = []
  protected frames = 0

  constructor(
    protected canvas: HTMLCanvasElement,
    protected spec: WorldSpec,
    theme: EraTheme,
    protected opts: Options,
  ) {
    const q = (this.quality = opts.still ? 'dep' : getQuality())
    this.ratios = (q === 'dep' ? [opts.still ? 2 : 1.75, 1.25, 1, 0.8] : [1.25, 1, 0.75]).map((r) => Math.min(devicePixelRatio, r)).filter((r, i, a) => r !== a[i - 1])
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: q === 'dep' || devicePixelRatio < 1.5, powerPreference: 'high-performance' })
    this.renderer.setPixelRatio(this.ratios[0]!)
    this.renderer.shadowMap.enabled = q === 'dep' && !spec.style
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.toneMappingExposure = 1.05

    if (spec.style === 'dong-ho') this.print = new DongHo(this.renderer, spec, q)

    this.kit = new Kit(spec, theme, q)
    this.scene.add(this.kit.root)
    this.env = buildEnvironment(this.scene, spec, theme, this.kit, this.renderer)
    this.anim = spec.build(this.kit, THREE) ?? undefined

    for (const n of spec.npcs) {
      const body = this.kit.person(n.at[0], n.at[1], n.look, { rot: n.rot ?? 0, pose: n.pose })
      body.position.y = this.kit.standY(n.at[0], n.at[1])
      const mark = this.marker(theme)
      mark.position.set(n.at[0], body.position.y + 2.7, n.at[1])
      this.scene.add(mark)
      this.npcs.set(n.id, { spec: n, body, mark })
    }

    // Người du hành: trang phục trung tính, hợp mọi thời kỳ.
    this.player = this.kit.person(spec.spawn[0], spec.spawn[1], spec.player ?? { top: theme.giay, bottom: '#4a4238', hat: 'non', hold: 'none' }, { rot: Math.PI })
    this.player.position.y = this.kit.standY(...spec.spawn)

    // Cột sáng chỉ đường, tắt dần lên cao: pha cộng nên màu đen là trong suốt.
    const shaft = new THREE.CylinderGeometry(0.22, 0.6, 14, 20, 6, true).translate(0, 7, 0)
    const at = shaft.attributes.position!
    const glow = new Float32Array(at.count * 3)
    for (let i = 0; i < at.count; i++) glow.fill((1 - at.getY(i) / 14) ** 2, i * 3, i * 3 + 3)
    shaft.setAttribute('color', new THREE.BufferAttribute(glow, 3))
    this.beam = new THREE.Mesh(
      shaft,
      new THREE.MeshBasicMaterial({ color: '#ffd77a', vertexColors: true, transparent: true, opacity: 0.32, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false }),
    )
    if (this.print) {
      // Pha cộng sẽ chìm trên nền giấy, nên cột chỉ đường là một dải son mảnh.
      shaft.deleteAttribute('color')
      shaft.scale(0.14, 0.42, 0.14)
      this.beam.material = new THREE.MeshBasicMaterial({ color: '#d0261f', transparent: true, opacity: 0.5, depthWrite: false })
    }
    this.scene.add(this.beam)

    this.bindInput()
    this.ro = new ResizeObserver(() => this.resize())
    this.ro.observe(canvas)
    this.resize()

    if (opts.still) {
      this.player.visible = opts.still === 'finale' ? false : false
      for (const n of this.npcs.values()) n.mark.visible = false
      this.beam.visible = false
    } else if (calm()) this.setPhase('walk')
    if (new.target === WorldEngine) this.finish()
    this.raf = requestAnimationFrame(this.loop)
  }

  /** Mức Đẹp: làm mịn hình khối và trồng cỏ, gọi khi cảnh đã có đủ đồ vật. */
  protected finish() {
    if (this.quality === 'dep') {
      this.polished = polish(this.scene)
      this.grass = growGrass(this.scene, this.spec, this.kit, this.renderer)
    }
    this.print?.paint(this.scene)
  }

  /** Máy yếu: giảm độ nét, rồi tắt bóng đổ, để đi lại vẫn mượt. */
  protected adapt() {
    if (this.opts.still || this.level > this.ratios.length - 1) return
    this.counted++
    const now = performance.now()
    if (now - this.since < 2500) return
    const fps = (this.counted * 1000) / (now - this.since)
    const measured = this.since > 0 && now - this.since < 4000
    this.since = now
    this.counted = 0
    // Chậm hai lần liền mới hạ, để không nhầm với lúc cảnh vừa mở.
    this.slow = measured && fps < 28 ? this.slow + 1 : 0
    if (this.slow < 2) return
    this.slow = 0
    const next = this.ratios[this.level + 1]
    if (next) this.renderer.setPixelRatio(next)
    else if (this.quality === 'dep') {
      markSlow()
      this.renderer.shadowMap.autoUpdate = false
      this.scene.traverse((o) => {
        if (o instanceof THREE.Light && 'castShadow' in o) o.castShadow = false
      })
    }
    this.level++
    this.resize()
  }

  protected marker(theme: EraTheme) {
    const g = new THREE.Group()
    const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.26), new THREE.MeshBasicMaterial({ color: '#ffd77a', fog: false }))
    const ring = new THREE.Mesh(new THREE.OctahedronGeometry(0.36), new THREE.MeshBasicMaterial({ color: theme.nhan, wireframe: true, fog: false }))
    g.add(gem, ring)
    return g
  }

  protected emit() {
    this.opts.onChange({ ...this.state, met: [...this.state.met] })
  }

  protected setPhase(phase: Phase) {
    this.state.phase = phase
    this.phaseT = 0
    this.goal = null
    this.emit()
  }

  protected nextNpc() {
    return this.spec.npcs.find((n) => !this.state.met.includes(n.id))
  }

  // Lệnh từ giao diện

  skipIntro() {
    if (this.state.phase === 'intro') this.setPhase('walk')
  }

  /** Tự đi tới nhân vật kế tiếp, để không cần điều khiển khéo. */
  walkToNext() {
    const n = this.nextNpc()
    if (!n || this.state.phase !== 'walk') return
    // Bấm dồn khi đang đi: giữ nguyên bộ đếm kẹt, nếu không sẽ kẹt mãi.
    if (this.goal && this.goalNpc === n.id) return
    this.goalNpc = n.id
    this.goal = new THREE.Vector3(n.at[0], 0, n.at[1])
    this.stuck = 0
  }

  talk() {
    const id = this.state.near
    if (!id || this.state.phase !== 'walk') return
    const { body } = this.npcs.get(id)!
    const p = this.player.position
    body.rotation.y = Math.atan2(p.x - body.position.x, p.z - body.position.z)
    this.player.rotation.y = body.rotation.y + Math.PI
    this.state.talking = id
    body.userData.clip = 'noi'
    this.setPhase('talk')
  }

  endTalk() {
    const id = this.state.talking
    if (!id) return
    if (!this.state.met.includes(id)) this.state.met.push(id)
    this.npcs.get(id)!.mark.visible = false
    delete this.npcs.get(id)!.body.userData.clip
    this.state.talking = null
    this.setPhase(this.state.met.length === this.spec.npcs.length && this.f === 0 ? 'finale' : 'walk')
  }

  replayFinale() {
    this.f = 0
    this.setPhase('finale')
  }

  finishFinale() {
    if (this.state.phase !== 'finale') return
    this.f = 1
    this.setPhase('end')
  }

  roam() {
    this.setPhase('walk')
  }

  press(key: string, on: boolean) {
    if (on) {
      this.keys.add(key)
      this.goal = null
      this.goalNpc = null
    } else this.keys.delete(key)
  }

  protected bindInput() {
    const MAP: Record<string, string> = { KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down', KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right' }
    const on = <K extends keyof WindowEventMap>(type: K, fn: (e: WindowEventMap[K]) => void) => {
      addEventListener(type, fn)
      this.off.push(() => removeEventListener(type, fn))
    }
    on('keydown', (e) => {
      const k = MAP[e.code]
      if (!k || !this.steerable()) return
      e.preventDefault()
      this.press(k, true)
    })
    on('keyup', (e) => MAP[e.code] && this.press(MAP[e.code]!, false))
    on('blur', () => this.keys.clear())

    const c = this.canvas
    c.onpointerdown = (e) => {
      c.setPointerCapture(e.pointerId)
      this.drag = { x: e.clientX, y: e.clientY, moved: 0 }
    }
    c.onpointermove = (e) => {
      if (!this.drag) return
      const dx = e.clientX - this.drag.x
      const dy = e.clientY - this.drag.y
      this.drag = { x: e.clientX, y: e.clientY, moved: this.drag.moved + Math.abs(dx) + Math.abs(dy) }
      this.yaw -= dx * 0.005
      this.pitch = Math.min(0.95, Math.max(0.06, this.pitch + dy * 0.004))
    }
    c.onpointerup = (e) => {
      if (this.drag && this.drag.moved < 8 && this.state.phase === 'walk') this.clickMove(e)
      this.drag = null
    }
    c.onpointercancel = () => (this.drag = null)
    c.onwheel = (e) => {
      e.preventDefault()
      this.dist = Math.min(16, Math.max(4.5, this.dist + e.deltaY * 0.008))
    }
  }

  protected clickMove(e: PointerEvent) {
    const r = this.canvas.getBoundingClientRect()
    const ray = new THREE.Raycaster()
    ray.setFromCamera(new THREE.Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), this.camera)
    // Chạm gần một nhân vật thì đi tới người đó.
    let best: { id: string; d: number } | null = null
    for (const [id, n] of this.npcs) {
      const d = ray.ray.distanceToPoint(n.body.position.clone().setY(n.body.position.y + 1.2))
      if (d < 1.1 && (!best || d < best.d)) best = { id, d }
    }
    this.stuck = 0
    if (best) {
      this.goalNpc = best.id
      this.goal = this.npcs.get(best.id)!.body.position.clone()
      return
    }
    const hit = ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0, 1, 0), -this.player.position.y), new THREE.Vector3())
    if (!hit) return
    this.goalNpc = null
    this.goal = hit
  }

  protected resize() {
    const { clientWidth: w, clientHeight: h } = this.canvas
    if (!w || !h) return
    this.renderer.setSize(w, h, false)
    this.camera.aspect = w / h
    // Màn dọc cần góc rộng hơn để không mất cảnh.
    this.camera.fov = w < h ? 68 : 52
    this.camera.updateProjectionMatrix()
    this.print?.resize()
  }

  protected move(dt: number) {
    const p = this.player.position
    let dx = 0
    let dz = 0
    if (this.keys.size) {
      const fx = -Math.sin(this.yaw)
      const fz = -Math.cos(this.yaw)
      const v = (this.keys.has('up') ? 1 : 0) - (this.keys.has('down') ? 1 : 0)
      const h = (this.keys.has('right') ? 1 : 0) - (this.keys.has('left') ? 1 : 0)
      dx = fx * v - fz * h
      dz = fz * v + fx * h
    } else if (this.goal) {
      dx = this.goal.x - p.x
      dz = this.goal.z - p.z
      if (Math.hypot(dx, dz) < (this.goalNpc ? TALK - 0.9 : 0.3)) {
        const arrived = this.goalNpc
        this.goal = null
        this.goalNpc = null
        if (arrived) {
          this.arrived(arrived)
        }
        return
      }
    }
    const len = Math.hypot(dx, dz)
    const legs = (this.player.userData.legs ?? []) as THREE.Object3D[]
    const arms = (this.player.userData.arms ?? []) as THREE.Object3D[]
    const swing = len > 0.01 ? Math.sin(this.t * 10) * 0.65 : 0
    legs.forEach((l, i) => (l.rotation.x = i ? -swing : swing))
    arms.forEach((a, i) => (a.rotation.x = i ? swing * 0.7 : -swing * 0.7))
    if (len < 0.01) return

    const step = Math.min(SPEED * dt, this.goal ? len : Infinity)
    const heading = Math.atan2(dx, dz)
    const before = p.clone()
    // Đi thẳng, nếu vướng thì lách dần sang hai bên.
    for (const turn of [0, 0.6, -0.6, 1.2, -1.2]) {
      const x = p.x + Math.sin(heading + turn) * step
      const z = p.z + Math.cos(heading + turn) * step
      if (this.free(x, z)) {
        p.x = x
        p.z = z
        break
      }
      if (this.keys.size && Math.abs(turn) >= 0.6 && turn < 0) break
    }
    p.y += (this.kit.standY(p.x, p.z) - p.y) * Math.min(1, dt * 12)
    const turnTo = Math.atan2(Math.sin(heading - this.player.rotation.y), Math.cos(heading - this.player.rotation.y))
    this.player.rotation.y += turnTo * Math.min(1, dt * 10)

    if (this.goal) {
      // Camera từ từ quay theo hướng tự đi.
      const want = Math.atan2(-dx, -dz)
      const d = Math.atan2(Math.sin(want - this.yaw), Math.cos(want - this.yaw))
      if (!this.drag) this.yaw += d * Math.min(1, dt * 1.6)
      this.stuck = before.distanceTo(p) < step * 0.35 ? this.stuck + dt : Math.max(0, this.stuck - dt * 0.5)
      if (this.stuck > 0.9) this.hopToGoal()
    }
  }

  protected steerable() {
    return this.state.phase === 'walk'
  }

  protected arrived(id: string) {
    this.state.near = id
    this.talk()
  }

  /** Bị kẹt khi tự đi: đưa thẳng tới chỗ trống cạnh đích thay vì đứng yên. */
  protected hopToGoal() {
    const g = this.goal!
    this.stuck = 0
    for (let r = 1.8; r < 5; r += 0.6)
      for (let a = 0; a < 6.28; a += 0.5) {
        const x = g.x + Math.sin(a) * r
        const z = g.z + Math.cos(a) * r
        if (this.free(x, z)) {
          this.player.position.set(x, this.kit.standY(x, z), z)
          return
        }
      }
    this.goal = null
  }

  protected free(x: number, z: number) {
    const b = this.spec.bounds ?? 45
    if (Math.abs(x) > b || Math.abs(z) > b) return false
    if (this.kit.standY(x, z) < (this.spec.terrain?.minY ?? -0.45)) return false
    for (const n of this.npcs.values()) if (n.body.visible && Math.hypot(x - n.body.position.x, z - n.body.position.z) < 0.9) return false
    const p = this.player.position
    return !this.kit.blockers.some((c) => {
      const d = Math.hypot(x - c.x, z - c.z)
      // Lỡ đứng trong vật cản thì vẫn cho đi ra.
      return d < c.r + 0.35 && d < Math.hypot(p.x - c.x, p.z - c.z)
    })
  }

  protected loop = (now: number) => {
    this.raf = requestAnimationFrame(this.loop)
    const dt = Math.min(0.05, (now - (this.last || now)) / 1000)
    this.last = now
    if (this.paused) return
    // Cờ, buồm tự uốn mỗi khung hình thì trả lại hình cũ để còn cử động.
    if (this.frames % 30 === 0) for (const p of this.polished) if (p.mesh.geometry !== p.old && version(p.old) !== p.seen) p.mesh.geometry = p.old
    this.grass?.(this.t)
    this.t += dt
    this.phaseT += dt
    this.frame(dt)
    if (++this.frames === 5) Object.assign(window, { __khung: true, __ve: this.renderer.info })
    if (this.t > 2.4 && this.frames > 20) (window as unknown as { __sanSang?: boolean }).__sanSang = true
  }

  /** Dừng cảnh khi người chơi đang đọc. */
  paused = false

  protected frame(dt: number) {
    const { phase } = this.state

    if (this.opts.still) this.f = this.opts.still === 'finale' ? Math.min(1, this.t / 1.5) : 0
    else if (phase === 'finale') {
      this.f = Math.min(1, this.phaseT / this.spec.finale.seconds)
      if (this.f >= 1) this.setPhase('end')
    } else if (phase === 'walk') {
      this.move(dt)
      this.updateNear()
    } else if (phase === 'intro' && this.phaseT > 5.2) this.setPhase('walk')

    for (const fn of this.kit.ticks) fn(this.t, dt)
    this.anim?.(this.t, dt, this.f)

    const target = this.nextNpc()
    this.beam.visible = !this.opts.still && !!target && phase === 'walk'
    if (target) this.beam.position.set(target.at[0], this.npcs.get(target.id)!.body.position.y, target.at[1])
    for (const n of this.npcs.values()) {
      n.mark.visible = !this.opts.still && phase === 'walk' && !this.state.met.includes(n.spec.id)
      n.mark.rotation.y = this.t * 1.6
      n.mark.position.y = n.body.position.y + 2.7 + Math.sin(this.t * 2.2) * 0.12
    }
    const cinematic = this.opts.still || phase === 'finale' || phase === 'end'
    this.player.visible = !cinematic

    this.adapt()
    this.updateCamera(dt)
    this.env(this.t, dt, cinematic ? this.look : this.player.position)
    this.draw()
  }

  protected draw() {
    if (this.print) this.print.render(this.scene, this.camera, this.t, this.kit.hour)
    else this.renderer.render(this.scene, this.camera)
  }

  protected updateNear() {
    let near: string | null = null
    let best = TALK
    for (const [id, n] of this.npcs) {
      const d = Math.hypot(n.body.position.x - this.player.position.x, n.body.position.z - this.player.position.z)
      if (d < best) {
        best = d
        near = id
      }
    }
    if (near !== this.state.near) {
      this.state.near = near
      this.emit()
    }
  }

  protected updateCamera(dt: number) {
    const { finale, poster } = this.spec
    const cam = this.camera.position
    const v = (a: readonly [number, number, number]) => new THREE.Vector3(...a)

    if (this.opts.still === 'poster') {
      cam.copy(v(poster.from))
      this.look.copy(v(poster.look))
    } else if (this.opts.still === 'finale' || this.state.phase === 'finale' || this.state.phase === 'end') {
      const drift = this.state.phase === 'end' ? Math.sin(this.phaseT * 0.12) * 1.5 : 0
      cam.copy(v(finale.from).lerp(v(finale.to), ease(this.f)))
      cam.x += drift
      this.look.copy(v(finale.look))
    } else {
      const p = this.player.position
      let want: THREE.Vector3
      let look: THREE.Vector3
      if (this.state.phase === 'talk' && this.state.talking) {
        // Góc máy điện ảnh qua vai người chơi.
        const n = this.npcs.get(this.state.talking)!.body.position
        const dir = n.clone().sub(p).setY(0).normalize()
        const side = new THREE.Vector3(-dir.z, 0, dir.x)
        want = p.clone().addScaledVector(dir, -1.7).addScaledVector(side, 1.25).setY(p.y + 2.05)
        look = n.clone().setY(n.y + 1.3).addScaledVector(side, -0.25)
      } else {
        ;({ want, look } = this.behind())
      }
      want.y = Math.max(want.y, this.kit.height(want.x, want.z) + 0.5)
      if (this.state.phase === 'intro') {
        const k = ease(Math.min(1, Math.max(0, (this.phaseT - 1.4) / 3.6)))
        cam.copy(v(poster.from).lerp(want, k))
        this.look.copy(v(poster.look).lerp(look, k))
      } else {
        const k = 1 - Math.exp(-dt * 6)
        cam.lerp(want, k)
        this.look.lerp(look, k)
      }
    }
    this.camera.lookAt(this.look)
  }

  /** Góc máy đi theo sau người chơi. */
  protected behind() {
    const p = this.player.position
    const cp = Math.cos(this.pitch) * this.dist
    return {
      want: new THREE.Vector3(p.x + Math.sin(this.yaw) * cp, p.y + 1.4 + Math.sin(this.pitch) * this.dist, p.z + Math.cos(this.yaw) * cp),
      look: new THREE.Vector3(p.x, p.y + 1.9, p.z),
    }
  }

  dispose() {
    cancelAnimationFrame(this.raf)
    this.ro.disconnect()
    this.off.forEach((f) => f())
    this.scene.traverse((o) => {
      const m = o as THREE.Mesh
      m.geometry?.dispose()
      const mats = m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []
      mats.forEach((x) => x.dispose())
    })
    this.print?.dispose()
    this.renderer.dispose()
  }
}
