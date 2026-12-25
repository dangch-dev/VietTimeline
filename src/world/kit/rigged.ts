import * as THREE from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { Kit } from '../kit'
import { themes } from '../../content/themes'
import { model } from '../models'
import type { Look } from '../types'
import type { PersonOpts, Pose } from './people'

const CLIP: Record<Pose, string> = { stand: 'dung', walk: 'dung', cheer: 'reo', fight: 'danh', kneel: 'quy' }
const SKIN = ['#c99a70', '#bd8a60', '#d3a67c']

const v = () => new THREE.Vector3()
const [A, B, D, E1, P, T, AX] = [v(), v(), v(), v(), v(), v(), v()]
const [Q, QP, QS] = [new THREE.Quaternion(), new THREE.Quaternion(), new THREE.Quaternion()]

/**
 * Việc đang làm, đặt vào `userData.act` của một người. Tọa độ theo người lớn, gốc ở bàn chân, mặt nhìn về +z, bên trái là +x.
 * Cảnh chỉ khai tay ở đâu, thân nghiêng thế nào; xương tự vươn theo.
 */
export interface Act {
  /** Chỗ hai bàn tay nắm: điểm theo thân người, hoặc một vật trong cảnh. */
  L?: THREE.Vector3 | THREE.Object3D
  R?: THREE.Vector3 | THREE.Object3D
  /** Nghiêng thân, radian: x ra trước, y xoay sang trái, z ngả sang bên. */
  bend?: { x?: number; y?: number; z?: number }
  /** Đang mang đồ: không chạy, chỉ bước. */
  carry?: boolean
}

interface Gear {
  /** Mũ, tọa độ gốc ở tâm đầu của người dựng bằng code. */
  hat: THREE.Object3D | null
  item: THREE.Object3D | null
}

/**
 * Người dựng bằng Blender, có xương. Quần áo đổi màu theo nhân vật,
 * tự chuyển sang dáng đi khi vị trí thay đổi. Trả về null nếu chưa có mô hình.
 */
export function riggedPerson(kit: Kit, look: Look, o: PersonOpts, gear: Gear): THREE.Group | null {
  const src = model('nguoi')
  if (!src) return null
  const g = new THREE.Group()
  const fig = clone(src.scene) as THREE.Group
  g.add(fig)
  const pose = o.pose ?? 'stand'
  const top = look.top ?? '#7a5236'
  const colors: Record<string, string> = {
    Da: SKIN[Math.floor(kit.rand() * 3)]!,
    Toc: '#241d1a',
    Ao: top,
    Quan: look.bottom ?? '#3f352d',
    Vien: `#${new THREE.Color(top).multiplyScalar(0.55).getHexString()}`,
    Giay: '#4a382b',
    Mat: '#1d1714',
  }
  const old = kit.spec.style ? look.old : undefined
  const smooth = (part: string) => {
    const name = !old ? part : part === 'Da' ? (old === 'ong' ? 'DaOng' : 'DaBa') : part === 'Toc' ? 'TocBac' : part
    const key = `nguoi|${name}|${colors[name] ?? '#888888'}`
    let m = kit.root.userData[key] as THREE.MeshStandardMaterial | undefined
    if (!m) kit.root.userData[key] = m = new THREE.MeshStandardMaterial({ name, color: colors[name] ?? '#888888', roughness: 0.85, side: THREE.DoubleSide })
    return m
  }
  const bones: Record<string, THREE.Object3D> = {}
  fig.traverse((n) => {
    bones[n.name] ??= n
    if (n instanceof THREE.Mesh) {
      n.material = Array.isArray(n.material) ? n.material.map((m: THREE.Material) => smooth(m.name)) : smooth((n.material as THREE.Material).name)
      n.frustumCulled = false
    }
  })
  // Tranh Đông Hồ vẽ mắt thẳng lên mặt.
  if (kit.spec.style) fig.traverse((n) => n instanceof THREE.Mesh && n.material === smooth('Mat') && (n.visible = false))
  // Từ 1945: sơ mi, áo dài, không còn cổ chéo, thắt lưng vải và vạt áo.
  const today = kit.theme === themes['hien-dai']
  if (today) fig.traverse((n) => n instanceof THREE.Mesh && n.material === smooth('Vien') && (n.visible = false))
  if (bones.AoDai) bones.AoDai.visible = !!look.robe
  if (bones.VatNgan) bones.VatNgan.visible = !look.robe && !today

  fig.updateMatrixWorld(true)
  if (gear.hat && bones.head) {
    // Mũ được dựng cho đầu cao 1,55 m; đặt lại cho khớp rồi gắn vào xương đầu.
    gear.hat.position.set(0, 1.55, 0.01)
    gear.hat.updateMatrixWorld(true)
    bones.head.attach(gear.hat)
  }
  if (look.child) {
    fig.scale.setScalar(0.7)
    bones.head?.scale.setScalar(1.18)
  }

  const mixer = new THREE.AnimationMixer(fig)
  const actions = new Map(src.animations.map((c) => [c.name, mixer.clipAction(c)]))
  let now = ''
  const play = (name: string, fade = 0.25) => {
    if (name === now) return
    const next = actions.get(name)
    if (!next) return
    actions.get(now)?.fadeOut(fade)
    next.reset().fadeIn(now ? fade : 0).play()
    now = name
  }
  const rest = CLIP[pose]
  play(rest)
  mixer.update(kit.rand() * 3)

  // Đồ cầm tay: tay vươn tới chỗ cầm, đồ vật luôn giữ thẳng theo thân người.
  const two = look.hold === 'scroll' || look.hold === 'basket' || look.hold === 'oar'
  const item = gear.item
  if (item) g.add(item)
  const grips: [side: 'L' | 'R', at: THREE.Vector3][] = !item
    ? []
    : two
      ? [['R', new THREE.Vector3(-0.15, 1.02, 0.3)], ['L', new THREE.Vector3(0.15, 1.02, 0.3)]]
      : [['R', new THREE.Vector3(-0.27, look.hold === 'sword' ? 0.95 : 1.08, 0.24)]]

  // Góc xương do cử động gốc đặt ra, trả lại trước khi tính khung hình sau.
  const kept = new Map<THREE.Object3D, THREE.Quaternion>()
  const keep = (b: THREE.Object3D) => kept.has(b) || kept.set(b, b.quaternion.clone())

  /** Xoay một xương quanh trục của thân người. */
  const turn = (bone: THREE.Object3D | undefined, axis: 'x' | 'y' | 'z', angle: number) => {
    if (!bone || Math.abs(angle) < 0.002) return
    keep(bone)
    AX.set(axis === 'x' ? 1 : 0, axis === 'y' ? 1 : 0, axis === 'z' ? 1 : 0).transformDirection(fig.matrixWorld)
    Q.setFromAxisAngle(AX, angle)
    bone.parent!.getWorldQuaternion(QP)
    bone.getWorldQuaternion(QS)
    bone.quaternion.copy(QP.invert().multiply(Q.multiply(QS)))
    bone.updateMatrixWorld(true)
  }
  const bent = { x: 0, y: 0, z: 0 }
  const grip = { L: { w: 0, at: v() }, R: { w: 0, at: v() } }

  const aim = (bone: THREE.Object3D, tip: THREE.Object3D, to: THREE.Vector3) => {
    keep(bone)
    bone.getWorldPosition(A)
    tip.getWorldPosition(B).sub(A).normalize()
    Q.setFromUnitVectors(B, T.copy(to).sub(A).normalize())
    bone.parent!.getWorldQuaternion(QP)
    bone.getWorldQuaternion(QS)
    bone.quaternion.copy(QP.invert().multiply(Q.multiply(QS)))
    bone.updateMatrixWorld(true)
  }
  const reach = (side: 'L' | 'R', at: THREE.Vector3) => {
    const up = bones[`upperArm${side}`], fore = bones[`foreArm${side}`], hand = bones[`hand${side}`]
    if (!up || !fore || !hand) return
    P.copy(at)
    const s = up.getWorldPosition(v()), e = fore.getWorldPosition(v()), h = hand.getWorldPosition(v())
    const a = s.distanceTo(e), b = e.distanceTo(h)
    const d = Math.min(s.distanceTo(P), (a + b) * 0.995)
    D.copy(P).sub(s).normalize()
    // Khuỷu tay chùng xuống và hơi ra sau.
    AX.set(side === 'L' ? 0.35 : -0.35, -1, -0.45).transformDirection(fig.matrixWorld)
    AX.addScaledVector(D, -AX.dot(D)).normalize()
    const along = (a * a - b * b + d * d) / (2 * d)
    E1.copy(s).addScaledVector(D, along).addScaledVector(AX, Math.sqrt(Math.max(0, a * a - along * along)))
    aim(up, fore, E1)
    aim(fore, hand, P)
  }

  g.userData.fig = fig
  let px = NaN, pz = 0, still = 1, pace = 0
  kit.onTick((_, dt) => {
    const moved = Math.hypot(g.position.x - px, g.position.z - pz)
    px = g.position.x
    pz = g.position.z
    const walking = moved > 0.004 && moved < 2
    still = walking ? 0 : still + dt
    const act = g.userData.act as Act | undefined
    const wish = (g.userData.clip as string | undefined) ?? rest
    const speed = dt > 0 ? moved / dt / (g.scale.x * fig.scale.x) : 0
    if (walking) pace += (speed - pace) * Math.min(1, dt * 10)
    // Chạy và đi có ngưỡng khác nhau để không nhấp nháy giữa hai dáng.
    const run = !act?.carry && actions.has('chay') && pace > (now === 'chay' ? 4.6 : 5.4)
    play(g.userData.sit ? wish : still < 0.12 ? (run ? 'chay' : 'di') : wish)
    actions.get('di')?.setEffectiveTimeScale(walking ? Math.min(2.4, Math.max(0.7, pace / 1.6)) : 1)
    actions.get('chay')?.setEffectiveTimeScale(Math.min(1.9, Math.max(0.9, pace / 4.6)))
    for (const [b, q] of kept) b.quaternion.copy(q)
    kept.clear()
    mixer.update(dt)
    const soft = Math.min(1, dt * 14)
    let busy = false
    for (const k of ['x', 'y', 'z'] as const) {
      bent[k] += ((act?.bend?.[k] ?? 0) - bent[k]) * soft
      busy ||= Math.abs(bent[k]) > 0.002
    }
    busy ||= !!act || grip.L.w > 0.01 || grip.R.w > 0.01
    if (!busy && !item) return
    g.updateMatrixWorld(true)
    if (busy) {
      for (const k of ['x', 'y', 'z'] as const) {
        turn(bones.spine, k, bent[k] * 0.6)
        turn(bones.chest, k, bent[k] * 0.4)
      }
      // Mắt vẫn nhìn về phía trước khi cúi.
      turn(bones.head, 'x', -bent.x * 0.45)
      for (const side of ['L', 'R'] as const) {
        const to = act?.[side]
        const s = grip[side]
        s.w += ((to ? 1 : 0) - s.w) * Math.min(1, dt * 9)
        if (to instanceof THREE.Vector3) s.at.copy(to)
        else if (to) fig.worldToLocal(to.getWorldPosition(s.at))
        if (s.w < 0.01) continue
        const hand = bones[`hand${side}`]
        if (hand) reach(side, hand.getWorldPosition(v()).lerp(T.copy(s.at).applyMatrix4(fig.matrixWorld), s.w))
      }
    }
    if (item) item.visible = !act?.L && !act?.R
    if (!item || !item.visible) return
    const free = now === 'reo' || now === 'danh'
    if (!free) for (const [side, at] of grips) reach(side, v().copy(at).applyMatrix4(fig.matrixWorld))
    const hand = bones.handR
    if (!hand) return
    hand.getWorldPosition(P)
    if (two) {
      if (bones.handL) P.add(bones.handL.getWorldPosition(T)).multiplyScalar(0.5)
    }
    item.position.copy(g.worldToLocal(P))
    if (two) item.position.z += 0.05
    if (two && look.hold !== 'oar') item.position.y += 0.04
    const long = look.hold === 'spear' || look.hold === 'staff' || look.hold === 'rifle'
    item.rotation.set(now === 'danh' && long ? 1.42 : look.hold === 'sword' ? (now === 'danh' ? 0.5 : 0.95) : look.hold === 'oar' ? 0.25 : 0.03, 0, look.hold === 'oar' ? -0.5 : 0)
  })
  return g
}
