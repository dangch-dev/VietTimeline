import * as THREE from 'three'
import type { Area, Kit } from '../kit'
import type { Look, XZ } from '../types'
import { riggedPerson } from './rigged'
import { merge, paint, solid, vertexMat } from './nature'

export type Pose = 'stand' | 'walk' | 'cheer' | 'fight' | 'kneel'
export interface PersonOpts { rot?: number; s?: number; pose?: Pose }
export interface CrowdOpts { rot?: number; pose?: Pose; march?: XZ }

const HIP = 0.84
const SHIN = 0.4
const SKIN = ['#c99a70', '#bd8a60', '#d3a67c']
const HAIR = '#241d1a'

type Bag = Map<THREE.Object3D, THREE.BufferGeometry[]>
interface Fig {
  root: THREE.Group
  body: THREE.Group
  head: THREE.Group
  arms: THREE.Group[]
  /** Góc tay của tư thế, nằm trong arms để engine vung tay mà không phá tư thế. */
  armPose: THREE.Group[]
  legs: THREE.Group[]
  bag: Bag
  /** Mũ và đồ cầm tay, tách riêng để gắn sang người dựng bằng Blender. */
  cap: THREE.Group
  item: THREE.Group | null
}

/** Dựng một người cao khoảng 1,7 m, mặt hướng +z, trái là +x. */
function figure(kit: Kit, look: Look, pose: Pose, lo: boolean): Fig {
  const bag: Bag = new Map()
  const pivot = (parent: THREE.Object3D, x = 0, y = 0, z = 0) => {
    const g = new THREE.Group()
    g.position.set(x, y, z)
    parent.add(g)
    return g
  }
  const put = (to: THREE.Object3D, geo: THREE.BufferGeometry, color: string | THREE.Color, shade = 0) => {
    const list = bag.get(to) ?? []
    list.push(paint(geo, color, shade))
    bag.set(to, list)
  }
  const cyl = (a: number, b: number, h: number, seg = lo ? 6 : 9, open = false) => new THREE.CylinderGeometry(a, b, h, seg, 1, open)
  const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d)
  const ball = (r: number) => new THREE.IcosahedronGeometry(r, lo ? 1 : 2)
  const dome = (r: number, seg = lo ? 8 : 12) => new THREE.SphereGeometry(r, seg, lo ? 3 : 5, 0, Math.PI * 2, 0, Math.PI / 2)

  const vary = (c: string) => new THREE.Color(c).offsetHSL((kit.rand() - 0.5) * 0.015, 0, (kit.rand() - 0.5) * 0.04)
  const top = vary(look.top ?? '#7a5236')
  const bottom = vary(look.bottom ?? '#3f352d')
  const dark = top.clone().multiplyScalar(0.62)
  const skin = SKIN[Math.floor(kit.rand() * 3)]!
  const hat = look.hat ?? 'none'
  const hold = look.hold ?? 'none'
  const kneel = pose === 'kneel'
  const fight = pose === 'fight'

  const root = new THREE.Group()
  const fig = pivot(root, 0, kneel ? -SHIN - 0.02 : 0)

  // Chân
  const legs = [1, -1].map((side) => {
    const leg = pivot(fig, side * 0.095, HIP)
    const thigh = pivot(leg)
    put(thigh, cyl(0.07, 0.085, 0.42).translate(0, -0.2, 0), bottom)
    const shin = pivot(thigh, 0, -0.4)
    put(shin, cyl(0.082, 0.092, 0.33).translate(0, -0.16, 0), bottom)
    put(shin, cyl(0.042, 0.04, 0.12, 6).translate(0, -0.35, 0), skin)
    put(shin, box(0.095, 0.06, 0.23).translate(0, -0.41, 0.045), '#4a382b')
    if (kneel) {
      thigh.rotation.x = side > 0 ? -Math.PI / 2 : 0.05
      shin.rotation.x = side > 0 ? Math.PI / 2 : 1.45
    } else if (fight) {
      thigh.rotation.x = side > 0 ? -0.5 : 0.42
      shin.rotation.x = side > 0 ? 0.35 : 0.1
    }
    return leg
  })

  // Thân
  const body = pivot(fig, 0, HIP)
  body.rotation.x = fight ? 0.14 : 0
  const Z = 0.68
  put(body, cyl(0.185, 0.155, 0.4).scale(1, 1, Z).translate(0, 0.29, 0), top)
  put(body, cyl(0.075, 0.19, 0.09).scale(1, 1, Z).translate(0, 0.53, 0), top)
  const skirt = look.robe ? (kneel ? 0.34 : 0.64) : 0.24
  put(body, cyl(0.166, look.robe ? 0.265 : 0.22, skirt, lo ? 7 : 11, true).scale(1, 1, look.robe ? 0.84 : 0.76).translate(0, 0.1 - skirt / 2, 0), top, 0.16)
  put(body, cyl(0.171, 0.175, 0.06).scale(1, 1, Z + 0.04).translate(0, 0.11, 0), dark)
  // Vạt cổ chéo
  for (const s of [1, -1]) put(body, box(0.022, 0.17, 0.02).rotateZ(-s * 0.36).translate(s * 0.032, 0.47, 0.112), '#ddd0b4')
  put(body, cyl(0.05, 0.055, 0.1, 7).translate(0, 0.59, 0), skin)

  // Đầu
  const head = pivot(body, 0, 0.71)
  put(head, ball(0.118).scale(0.93, 1.14, 1), skin)
  put(head, dome(0.13).scale(0.98, 1.08, 1.02).rotateX(-0.42).translate(0, 0.022, -0.012), HAIR)
  if (!lo) {
    for (const s of [1, -1]) {
      put(head, box(0.022, 0.018, 0.012).translate(s * 0.042, 0.008, 0.112), '#1d1714')
      put(head, box(0.036, 0.008, 0.012).translate(s * 0.043, 0.036, 0.112), HAIR)
      put(head, box(0.02, 0.045, 0.03).translate(s * 0.112, 0, 0), skin)
    }
    put(head, new THREE.ConeGeometry(0.016, 0.045, 4).translate(0, -0.012, 0.122), skin)
    put(head, box(0.04, 0.009, 0.01).translate(0, -0.056, 0.108), '#8d5243')
  }
  if (hat === 'none' || hat === 'turban' || hat === 'feather') put(head, ball(0.052).translate(0, hat === 'none' ? 0.1 : 0.03, -0.128), HAIR)

  const cap = pivot(head)
  let held: THREE.Group | null = null
  if (hat === 'non') {
    put(cap, new THREE.ConeGeometry(0.31, 0.235, lo ? 10 : 18, 1, true).translate(0, 0.155, 0), '#dfcb97', 0.12)
    put(cap, new THREE.TorusGeometry(0.307, 0.008, 4, lo ? 10 : 18).rotateX(Math.PI / 2).translate(0, 0.04, 0), '#b89c62')
    if (!lo) for (const s of [1, -1]) put(cap, box(0.01, 0.2, 0.012).translate(s * 0.115, -0.03, 0.02), '#a5473c')
  } else if (hat === 'turban') {
    const c = '#33292a'
    put(cap, new THREE.TorusGeometry(0.112, 0.034, 5, lo ? 9 : 14).rotateX(Math.PI / 2 - 0.12).translate(0, 0.068, 0), c)
    if (!lo) put(cap, new THREE.TorusGeometry(0.108, 0.027, 5, 14).rotateX(Math.PI / 2 - 0.2).translate(0, 0.1, -0.004), '#463839')
  } else if (hat === 'helmet') {
    put(cap, dome(0.145).scale(1, 1.1, 1.05).translate(0, 0.035, 0), '#77694c')
    put(cap, cyl(0.15, 0.175, 0.035, lo ? 8 : 12).translate(0, 0.045, 0), '#9c8350')
    put(cap, new THREE.ConeGeometry(0.024, 0.13, 5).translate(0, 0.25, 0), '#9c8350')
    put(cap, new THREE.IcosahedronGeometry(0.035, 0).translate(0, 0.31, 0), '#a5392c')
    put(cap, new THREE.CylinderGeometry(0.135, 0.185, 0.15, 8, 1, true, Math.PI * 0.62, Math.PI * 0.76).translate(0, -0.05, 0), '#665a42')
  } else if (hat === 'feather') {
    put(cap, cyl(0.13, 0.128, 0.05, 10).translate(0, 0.065, 0), '#a37b3a')
    const n = lo ? 7 : 11
    for (let i = 0; i < n; i++) {
      const a = (i / (n - 1) - 0.5) * 2.5
      const len = 0.52 - Math.abs(a) * 0.1
      const g = new THREE.ConeGeometry(0.044, len * 0.78, 4).scale(1, 1, 0.22).translate(0, len * 0.61, 0)
      const quill = new THREE.ConeGeometry(0.044, len * 0.22, 4).rotateX(Math.PI).scale(1, 1, 0.22).translate(0, len * 0.11, 0)
      for (const p of [g, quill]) put(cap, p.rotateX(-0.2).rotateZ(-a * 0.72).translate(Math.sin(a) * 0.11, 0.07, -0.03 - Math.cos(a) * 0.05), i % 2 ? '#b5653a' : '#eee3c9')
    }
  } else if (hat === 'crown') {
    put(cap, cyl(0.125, 0.132, 0.15, 10).translate(0, 0.12, 0), '#c79a3b')
    put(cap, box(0.27, 0.022, 0.42).rotateX(0.07).translate(0, 0.205, 0.01), '#3a2a26')
    put(cap, box(0.285, 0.012, 0.435).rotateX(0.07).translate(0, 0.192, 0.01), '#d8b04c')
    for (const e of [1, -1]) for (let i = -2; i <= 2; i++) put(cap, box(0.012, 0.075, 0.012).translate(i * 0.055, 0.15, e * 0.215), '#d9bf7a')
  } else if (hat === 'pith' || hat === 'mu-coi') {
    const army = hat === 'mu-coi'
    const c = army ? '#5f6f42' : '#e6dcc2'
    put(cap, dome(0.135).scale(1, army ? 0.92 : 1.15, 1.1).translate(0, 0.055, 0), c)
    put(cap, cyl(0.137, army ? 0.215 : 0.225, 0.045, lo ? 9 : 14, true).scale(1, 1, 1.12).translate(0, 0.04, 0), c, 0.15)
    put(cap, cyl(0.141, 0.142, 0.022, lo ? 8 : 12, true).scale(1, 1, 1.09).translate(0, 0.075, 0), army ? '#4a5733' : '#a98f63')
    if (army) put(cap, cyl(0.022, 0.022, 0.012, 8).rotateX(Math.PI / 2).translate(0, 0.11, 0.142), '#c0392b')
    else put(cap, new THREE.IcosahedronGeometry(0.02, 0).translate(0, 0.215, 0), c)
  } else if (hat === 'cap') {
    put(cap, cyl(0.142, 0.126, 0.085, lo ? 8 : 12).translate(0, 0.105, 0), bottom)
    put(cap, box(0.17, 0.014, 0.09).rotateX(0.2).translate(0, 0.066, 0.15), bottom.clone().multiplyScalar(0.7))
  }

  // Tay: góc âm là đưa ra trước
  const two = hold === 'scroll' || hold === 'basket' || hold === 'oar'
  let R = [0.06, -0.18], L = [0.06, -0.18]
  if (pose === 'walk') { R = [0, -0.35]; L = [0, -0.35] }
  if (hold !== 'none') R = [-0.3, -1.05]
  if (hold === 'sword') R = [-0.1, -0.75]
  if (two) { R = [-0.25, -1.2]; L = [-0.25, -1.2] }
  if (kneel && hold === 'none') { R = [-0.45, -1.15]; L = [-0.45, -1.15] }
  if (pose === 'cheer') { R = [-2.75, -0.2]; L = hold === 'none' ? [-2.6, -0.35] : [-2.2, -0.5] }
  if (fight) {
    R = hold === 'sword' ? [-2, -0.65] : hold === 'spear' || hold === 'staff' || hold === 'flag' ? [-0.2, -1.1] : [-1.2, -0.35]
    L = hold === 'sword' || hold === 'none' ? [-0.8, -1] : [-1.1, -0.35]
  }
  const armPose: THREE.Group[] = []
  const arms = [1, -1].map((side) => {
    const arm = pivot(body, side * 0.2, 0.49)
    const up = pivot(arm)
    const [a, b] = side > 0 ? L : R
    up.rotation.x = a!
    const inward = (two && pose !== 'cheer') || (fight && side > 0)
    up.rotation.z = side * (inward ? -0.12 : pose === 'cheer' ? 0.38 : 0.13)
    put(up, ball(0.063).translate(0, -0.01, 0), top)
    put(up, cyl(0.062, 0.055, 0.27, 7).translate(0, -0.135, 0), top)
    const fore = pivot(up, 0, -0.26)
    fore.rotation.x = b!
    fore.rotation.z = inward ? side * -0.3 : 0
    put(fore, cyl(0.055, look.robe ? 0.085 : 0.05, 0.19, 7).translate(0, -0.085, 0), top)
    put(fore, cyl(0.034, 0.032, 0.08, 6).translate(0, -0.2, 0), skin)
    put(fore, ball(0.042).scale(0.85, 1.15, 1).translate(0, -0.26, 0), skin)
    armPose.push(up)
    if (side < 0 && hold !== 'none' && !two) {
      // Giữ vật thẳng theo thân người, bù lại góc của tay
      const it = (held = pivot(fore, 0, -0.26, 0))
      const aim = fight ? (hold === 'sword' ? 0.5 : hold === 'bow' ? 0 : hold === 'flag' ? 0.35 : 1.42) : hold === 'sword' ? 1.0 : 0.03
      it.rotation.x = aim - a! - b!
      item(it)
    }
    return arm
  })
  if (two) {
    const it = (held = pivot(body, 0, pose === 'cheer' ? 0.95 : 0.2, hold === 'scroll' ? 0.36 : 0.3))
    if (hold === 'oar') it.rotation.set(0.25, 0, -0.5)
    item(it)
  }

  function item(to: THREE.Object3D) {
    const wood = '#7c5b3a'
    const steel = '#b9bab2'
    if (hold === 'spear') {
      put(to, cyl(0.015, 0.018, 2.3, 5).translate(0, 0.25, 0), wood)
      put(to, new THREE.ConeGeometry(0.045, 0.28, 4).scale(1, 1, 0.4).translate(0, 1.52, 0), '#b7a26a')
      put(to, new THREE.ConeGeometry(0.05, 0.1, 6).translate(0, 1.35, 0), '#a5392c')
    } else if (hold === 'staff') {
      put(to, cyl(0.02, 0.022, 1.6, 6).translate(0, -0.05, 0), wood)
      put(to, ball(0.035).translate(0, 0.76, 0), wood)
    } else if (hold === 'sword') {
      put(to, cyl(0.018, 0.018, 0.18, 6), '#4a3226')
      put(to, box(0.05, 0.02, 0.12).translate(0, 0.1, 0), '#c79a3b')
      put(to, box(0.012, 0.66, 0.045).translate(0, 0.43, 0), steel)
      put(to, new THREE.ConeGeometry(0.03, 0.12, 4).scale(0.25, 1, 1).translate(0, 0.81, 0), steel)
    } else if (hold === 'bow') {
      put(to, new THREE.TorusGeometry(0.6, 0.016, 4, lo ? 8 : 14, 2.1).rotateZ(-1.05).rotateY(-Math.PI / 2).translate(0, 0, -0.58), wood)
      put(to, cyl(0.004, 0.004, 1.04, 3).translate(0, 0, -0.28), '#ded4bb')
    } else if (hold === 'oar') {
      put(to, cyl(0.02, 0.02, 1.9, 5), wood)
      put(to, box(0.15, 0.5, 0.025).translate(0, -1.0, 0), '#8f6b45')
    } else if (hold === 'scroll') {
      put(to, box(0.34, 0.24, 0.012).rotateX(-0.6), '#ece0c0')
      for (const s of [1, -1]) put(to, cyl(0.02, 0.02, 0.3, 6).rotateX(-0.6).translate(s * 0.18, 0, 0), '#8a4a30')
    } else if (hold === 'basket') {
      put(to, cyl(0.21, 0.13, 0.2, 10).translate(0, 0.02, 0), '#b08a52', 0.2)
      put(to, new THREE.TorusGeometry(0.21, 0.016, 4, 10).rotateX(Math.PI / 2).translate(0, 0.12, 0), '#8b683a')
      for (let i = 0; i < 5; i++) put(to, new THREE.IcosahedronGeometry(0.075, 0).translate(Math.cos(i * 1.26) * 0.1, 0.14, Math.sin(i * 1.26) * 0.1), i % 2 ? '#c98f3d' : '#7f9a4c')
    } else if (hold === 'rifle') {
      put(to, box(0.04, 0.34, 0.085).translate(0, -0.22, -0.01), '#6b4529')
      put(to, box(0.036, 0.55, 0.045).translate(0, 0.2, 0), '#6b4529')
      put(to, cyl(0.012, 0.012, 0.75, 5).translate(0, 0.42, 0.022), '#3b3d3e')
    } else if (hold === 'flag') {
      put(to, cyl(0.017, 0.02, 2.9, 5).translate(0, 0.55, 0), wood)
      const cloth = new THREE.PlaneGeometry(0.95, 0.62, 6, 1).translate(0.49, 1.66, 0)
      const p = cloth.getAttribute('position')
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 6) * 0.07 * p.getX(i))
      put(to, cloth.rotateY(Math.PI * 0.85), kit.theme.nhan)
    }
  }

  if (look.child) {
    fig.scale.setScalar(0.7)
    fig.position.y *= 0.7
    head.scale.setScalar(1.22)
  }
  return { root, body, head, arms, armPose, legs, bag, cap, item: held }
}

function blob(kit: Kit, g: THREE.Group) {
  if (kit.quality !== 'nhe' && !kit.spec.style) return g
  const m = new THREE.Mesh(new THREE.CircleGeometry(0.42, 14).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.28, depthWrite: false }))
  m.position.y = kit.spec.style ? 0.1 : 0.05
  g.add(m)
  return g
}

export function person(kit: Kit, x: number, z: number, look: Look = {}, o: PersonOpts = {}): THREE.Group {
  return blob(kit, makePerson(kit, x, z, look, o))
}

function makePerson(kit: Kit, x: number, z: number, look: Look, o: PersonOpts): THREE.Group {
  const pose = o.pose ?? 'stand'
  const f = figure(kit, look, pose, false)
  const gear = (n: THREE.Group | null) => {
    const geos = n && f.bag.get(n)
    return geos?.length ? new THREE.Group().add(solid(kit, merge(geos))) : null
  }
  const modern = riggedPerson(kit, look, o, { hat: gear(f.cap), item: gear(f.item) })
  if (modern) {
    modern.scale.setScalar(o.s ?? 1)
    modern.rotation.y = o.rot ?? 0
    kit.add(modern, x, z)
    modern.position.y = kit.standY(x, z)
    return modern
  }
  for (const [node, geos] of f.bag) node.add(solid(kit, merge(geos)))
  const g = f.root
  g.scale.setScalar(o.s ?? 1)
  g.rotation.y = o.rot ?? 0
  g.userData.legs = f.legs
  g.userData.arms = f.arms
  g.userData.head = f.head
  const ph = kit.rand() * 6
  const rest = f.armPose.map((a) => a.rotation.x)
  const lean = f.body.rotation.x
  let px = x, pz = z, swing = 0, step = 0
  kit.onTick((t, dt) => {
    f.body.scale.y = 1 + Math.sin(t * 1.7 + ph) * 0.008
    f.body.rotation.x = lean + Math.sin(t * 0.8 + ph) * 0.012
    if (pose === 'cheer') f.armPose.forEach((a, i) => (a.rotation.x = rest[i]! + Math.sin(t * 5 + ph + i) * 0.16))
    if (pose !== 'walk') return
    // Bước chân theo quãng đường thật, đứng yên thì không đạp chân
    const moved = Math.hypot(g.position.x - px, g.position.z - pz)
    px = g.position.x
    pz = g.position.z
    if (moved > 3) return
    step += moved * 4.2
    swing += ((moved > 0.0005 ? 0.5 : 0) - swing) * Math.min(1, dt * 8)
    f.legs.forEach((l, i) => (l.rotation.x = Math.sin(step + i * Math.PI) * swing))
    f.arms.forEach((a, i) => (a.rotation.x = Math.sin(step + (i + 1) * Math.PI) * swing * 0.6))
  })
  kit.add(g, x, z)
  g.position.y = kit.standY(x, z)
  return g
}

/** Gộp các phần của một người thành một khối, trong hệ tọa độ của `space`. */
function bake(f: Fig, under: THREE.Object3D, skip: THREE.Object3D[] = []): THREE.BufferGeometry {
  f.root.updateMatrixWorld(true)
  const inv = new THREE.Matrix4()
  if (under !== f.root) inv.copyPosition(under.matrixWorld).invert()
  const out: THREE.BufferGeometry[] = []
  const visit = (n: THREE.Object3D) => {
    if (skip.includes(n)) return
    for (const g of f.bag.get(n) ?? []) out.push(g.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, n.matrixWorld)))
    n.children.forEach(visit)
  }
  visit(under)
  return merge(out)
}

export function crowd(kit: Kit, area: Area, n: number, look: Look = {}, o: CrowdOpts = {}): THREE.Group {
  const g = new THREE.Group()
  g.position.set(area.x, 0, area.z)
  kit.root.add(g)
  let march = o.march
  const pose = o.pose ?? (march ? 'walk' : 'stand')
  const rot = o.rot ?? (march ? Math.atan2(march[0], march[1]) : 0)

  // Hàng lối hơi xô lệch, đông mà vẫn thấy từng người
  const total = Math.min(300, Math.max(0, Math.round(n)))
  const cols = Math.max(1, Math.round(Math.sqrt((total * area.w) / Math.max(0.1, area.d))))
  const rows = Math.max(1, Math.ceil(total / cols))
  const men: { x: number; z: number; s: number; rot: number; ph: number }[] = []
  for (let i = 0; i < total; i++) {
    const x = (((i % cols) + 0.5 + (kit.rand() - 0.5) * 0.55) / cols - 0.5) * area.w
    const z = ((Math.floor(i / cols) + 0.5 + (kit.rand() - 0.5) * 0.55) / rows - 0.5) * area.d
    const m = { x, z, s: 0.93 + kit.rand() * 0.13, rot: rot + (kit.rand() - 0.5) * (march ? 0.1 : 0.4), ph: kit.rand() * 6.28 }
    if (march || kit.standY(area.x + x, area.z + z) > -0.3) men.push(m)
  }

  // Cờ thì cứ ba người một lá, để không rối mắt
  const squads = look.hold === 'flag' && men.length > 3
    ? [{ look, men: men.filter((_, i) => i % 3 === 0) }, { look: { ...look, hold: 'none' as const }, men: men.filter((_, i) => i % 3 !== 0) }]
    : [{ look, men }]
  const M = new THREE.Matrix4()
  const L = new THREE.Matrix4()
  const T = new THREE.Matrix4()
  const pos = new THREE.Vector3()
  const q = new THREE.Quaternion()
  const sc = new THREE.Vector3()
  const up = new THREE.Vector3(0, 1, 0)

  const drawn = squads.filter((k) => k.men.length).map((k) => {
    const f = figure(kit, k.look, pose, true)
    const walks = !!march || pose === 'walk'
    const make = (geo: THREE.BufferGeometry) => {
      const m = new THREE.InstancedMesh(geo, vertexMat(kit), k.men.length)
      m.castShadow = true
      m.receiveShadow = true
      m.frustumCulled = false
      m.userData.net = ['none', 'basket'].includes(look.hold ?? 'none') ? 'dan' : 'linh'
      g.add(m)
      return m
    }
    const body = make(bake(f, f.root, walks ? f.legs : []))
    const legs = walks ? f.legs.map((l) => ({ mesh: make(bake(f, l)), hip: new THREE.Vector3().setFromMatrixPosition(l.matrixWorld) })) : []
    k.men.forEach((_, i) => {
      const v = 0.8 + kit.rand() * 0.34
      const c = new THREE.Color(v * (0.97 + kit.rand() * 0.08), v, v * (0.94 + kit.rand() * 0.08))
      body.setColorAt(i, c)
      legs.forEach((l) => l.mesh.setColorAt(i, c))
    })
    // Mức nhẹ: đám đông thưa đi một nửa. Lọc sau khi đã rút số ngẫu nhiên để cảnh không đổi chỗ.
    const shown = kit.quality === 'nhe' && total > 24 ? k.men.filter((_, i) => i % 2 === 0) : k.men
    for (const m of [body, ...legs.map((l) => l.mesh)]) m.count = shown.length
    return { men: shown, body, legs }
  })

  let gone = 0
  const update = (t: number) => {
    const v = march ? Math.hypot(march[0], march[1]) : 0
    const dx = v ? march![0] / v : 0
    const dz = v ? march![1] / v : 0
    // Mỗi người đi hết đoạn thì quay lại đầu đoạn, thu nhỏ dần ở hai mép nên không thấy giật
    const half = Math.max(20, (Math.abs(dx) * area.w + Math.abs(dz) * area.d) / 2 + 4)
    for (const k of drawn) {
      k.men.forEach((p, i) => {
        let x = p.x, z = p.z, s = p.s
        if (gone) {
          const a = x * dx + z * dz
          const b = ((((a + gone + half) % (2 * half)) + 2 * half) % (2 * half)) - half
          x += (b - a) * dx
          z += (b - a) * dz
          s *= Math.min(1, Math.max(0.001, (half - Math.abs(b)) / 1.5))
        }
        const step = gone * 4.2 + p.ph
        const y = kit.standY(g.position.x + x, g.position.z + z)
        if (y < -1.3) s = 0.001
        const bob = v ? Math.abs(Math.cos(step)) * 0.035 : pose === 'cheer' ? Math.max(0, Math.sin(t * 5 + p.ph)) * 0.13 : pose === 'fight' ? Math.sin(t * 3 + p.ph) * 0.02 : 0
        const turn = v ? 0 : Math.sin(t * 0.7 + p.ph) * 0.06
        pos.set(x, y + bob, z)
        q.setFromAxisAngle(up, p.rot + turn)
        sc.set(s, s * (1 + Math.sin(t * 1.7 + p.ph) * 0.008), s)
        M.compose(pos, q, sc)
        k.body.setMatrixAt(i, M)
        k.legs.forEach((l, j) => {
          L.makeRotationX(v ? Math.sin(step + j * Math.PI) * 0.5 : 0).setPosition(l.hip)
          k.legs[j]!.mesh.setMatrixAt(i, T.multiplyMatrices(M, L))
        })
      })
      k.body.instanceMatrix.needsUpdate = true
      k.legs.forEach((l) => (l.mesh.instanceMatrix.needsUpdate = true))
    }
  }
  update(0)
  let odd = false
  kit.onTick((t, dt) => {
    if (march) gone += Math.hypot(march[0], march[1]) * dt
    odd = !odd
    if (g.visible && (odd || kit.quality !== 'nhe')) update(t)
  })
  /** Đổi vận tốc hành quân, null để dừng lại tại chỗ. */
  g.userData.setMarch = (v: XZ | null) => {
    march = v ?? (march ? [march[0] * 1e-6, march[1] * 1e-6] : undefined)
  }
  return g
}
