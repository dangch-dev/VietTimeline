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
  const old = kit.spec.style === 'dong-ho' ? look.old : undefined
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
  if (kit.spec.style === 'dong-ho') fig.traverse((n) => n instanceof THREE.Mesh && n.material === smooth('Mat') && (n.visible = false))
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

  const aim = (bone: THREE.Object3D, tip: THREE.Object3D, to: THREE.Vector3) => {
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
    P.copy(at).applyMatrix4(fig.matrixWorld)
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

  let px = NaN, pz = 0, still = 1
  kit.onTick((_, dt) => {
    const moved = Math.hypot(g.position.x - px, g.position.z - pz)
    px = g.position.x
    pz = g.position.z
    const walking = moved > 0.004 && moved < 2
    still = walking ? 0 : still + dt
    const wish = (g.userData.clip as string | undefined) ?? rest
    play(still < 0.12 ? 'di' : wish)
    const speed = dt > 0 ? moved / dt / g.scale.x : 0
    actions.get('di')?.setEffectiveTimeScale(walking ? Math.min(2.2, Math.max(0.7, speed / 1.5)) : 1)
    mixer.update(dt)
    if (!item) return
    g.updateMatrixWorld(true)
    const free = now === 'reo' || now === 'danh'
    if (!free) for (const [side, at] of grips) reach(side, at)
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
