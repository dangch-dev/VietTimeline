import type * as THREE from 'three'
import type { Kit } from '../kit'
import type { Chapter, Stage, Story, StoryMap, V3 } from '../story/types'
import type { Look, XZ } from '../types'

// Lời thoại và diễn biến theo docs/kich-ban/tu-chu/bach-dang-1288.md. Sửa kịch bản trước, rồi sửa ở đây.

type Three = typeof THREE
const PI = Math.PI
const smooth = (t: number) => {
  const c = Math.min(1, Math.max(0, t))
  return c * c * (3 - 2 * c)
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k

const EM: Look = { top: '#C9A26A', bottom: '#4A3B30', hat: 'none', child: true }
const ME: Look = { top: '#7D6652', bottom: '#2F2A26', hat: 'turban' }
const BA: Look = { old: 'ba', top: '#5E4636', bottom: '#2F2A26', hat: 'turban' }
const LUC: Look = { top: '#8E5A3A', bottom: '#3E342C', hat: 'none' }
const TI: Look = { top: '#B8584A', bottom: '#4A3B30', hat: 'none', child: true }
const DO: Look = { top: '#5C6B45', bottom: '#3E342C', hat: 'turban' }
const TRUONG_LANG: Look = { old: 'ong', top: '#4C5A63', bottom: '#EDE3CF', hat: 'turban', robe: true, hold: 'staff' }
const LINH: Look = { top: '#A62C2B', bottom: '#4A3B30', hat: 'turban', hold: 'spear' }
const LINH_TAY_KHONG: Look = { ...LINH, hold: 'none' }
const DAN: Look = { top: '#8A6B4A', bottom: '#4A3B30', hat: 'non' }
const DAN_GANH: Look = { top: '#6E7A5C', bottom: '#3E342C', hat: 'non', hold: 'basket' }
const NGUYEN: Look = { top: '#56646B', bottom: '#33393D', hat: 'none' }
const BONG: Look = { top: '#1B1D22', bottom: '#15171B', hat: 'helmet', hold: 'sword' }

/** Chiếc nón rộng quai chỉ đỏ của anh Lực, đi suốt câu chuyện. */
function wideHat(kit: Kit, three: Three) {
  const g = new three.Group()
  const top = kit.cone(0.46, 0.26, '#dcc68e', 14)
  const band = new three.Mesh(new three.TorusGeometry(0.2, 0.018, 5, 18).rotateX(PI / 2), kit.mat('#d0261f'))
  band.position.y = 0.05
  g.add(top, band)
  for (const k of [-1, 1]) {
    const cord = kit.box(0.025, 0.26, 0.025, '#d0261f')
    cord.position.set(0.15 * k, -0.22, 0.03)
    cord.rotation.z = -0.25 * k
    g.add(cord)
  }
  return g
}

/** Gắn nón vào đầu một người, hiện khi giá trị `key` lên quá nửa. */
function wearHat(stage: Stage, three: Three, who: THREE.Object3D, key: string, drop = 0.13) {
  const hat = wideHat(stage.kit, three)
  let head: THREE.Object3D = who
  who.traverse((o) => {
    if (o.name === 'head') head = o
  })
  who.updateMatrixWorld(true)
  const p = head.getWorldPosition(new three.Vector3())
  if (head === who) p.y += 1.5
  hat.position.set(p.x, p.y + drop, p.z)
  stage.kit.root.add(hat)
  hat.updateMatrixWorld(true)
  head.attach(hat)
  stage.kit.onTick(() => (hat.visible = (stage.v[key] ?? 0) > 0.5))
}

/** Nón cầm trên hai tay, hiện khi `key` lên quá nửa. */
function holdHat(stage: Stage, three: Three, who: THREE.Object3D, key: string, at: V3) {
  const hat = wideHat(stage.kit, three)
  hat.position.set(...at)
  who.add(hat)
  const act = { L: new three.Vector3(0.36, 0.92, 0.46), R: new three.Vector3(-0.36, 0.92, 0.46), bend: { x: 0.08, y: 0, z: 0 } }
  stage.kit.onTick(() => {
    hat.visible = (stage.v[key] ?? 0) > 0.5
    if (hat.visible) who.userData.act ??= act
    else if (who.userData.act === act) delete who.userData.act
  })
}

/** Gom vật vào một nhóm có gốc ở mặt nước để dời theo thủy triều. */
function group(kit: Kit, three: Three, x = 0, z = 0) {
  const g = new three.Group()
  g.position.set(x, 0, z)
  kit.root.add(g)
  return g
}

/** Thuyền nhỏ của em, có mái chèo, không người. */
function sampan(kit: Kit, three: Three, x: number, z: number) {
  const g = group(kit, three, x, z)
  const b = kit.boat(0, 0, { kind: 'sampan', crew: 0 })
  g.add(b)
  return g
}

/** Bụi lau: thân mảnh, bông trắng, thưa ở giữa để còn thấy em đang nấp. */
function reedBeds(kit: Kit, three: Three, spots: { at: XZ; r: number }[], N = 74) {
  const stem = new three.InstancedMesh(new three.ConeGeometry(0.045, 1.9, 4).translate(0, 0.95, 0), kit.mat('#7d9a63'), N * spots.length)
  const plume = new three.InstancedMesh(new three.ConeGeometry(0.055, 0.62, 5), kit.mat('#e9e0c4'), N * spots.length)
  stem.userData.net = plume.userData.net = 'hat'
  const m = new three.Matrix4()
  const q = new three.Quaternion()
  const e = new three.Euler()
  spots.forEach((s, i) => {
    for (let j = 0; j < N; j++) {
      const a = kit.rand() * 6.28
      const r = s.r * (0.42 + 0.62 * Math.sqrt(kit.rand()))
      const x = s.at[0] + Math.cos(a) * r
      const z = s.at[1] + Math.sin(a) * r
      const k = 0.75 + kit.rand() * 0.55
      e.set((kit.rand() - 0.5) * 0.3, a, (kit.rand() - 0.5) * 0.3)
      q.setFromEuler(e)
      const base = new three.Vector3(x, kit.height(x, z), z)
      m.compose(base, q, new three.Vector3(1, k, 1))
      stem.setMatrixAt(i * N + j, m)
      m.compose(new three.Vector3(0, 1.95 * k, 0).applyQuaternion(q).add(base), q, new three.Vector3(1, 1, 1))
      plume.setMatrixAt(i * N + j, m)
    }
  })
  stem.frustumCulled = plume.frustumCulled = false
  kit.root.add(stem, plume)
}

/** Dấu chân trần in lại sau em trên bùn, trên đất ướt. */
function footprints(kit: Kit, three: Three, stage: Stage, color: string) {
  const N = 44
  const mesh = new three.InstancedMesh(new three.CircleGeometry(0.1, 9).rotateX(-PI / 2).scale(0.62, 1, 1.25), new three.MeshBasicMaterial({ color }), N)
  mesh.userData.net = 'hat'
  mesh.frustumCulled = false
  const m = new three.Matrix4().makeScale(0, 0, 0)
  for (let i = 0; i < N; i++) mesh.setMatrixAt(i, m)
  kit.root.add(mesh)
  let x = NaN
  let z = 0
  let n = 0
  kit.onTick(() => {
    const p = stage.player?.position
    if (!p) return
    const d = Math.hypot(p.x - x, p.z - z)
    if (d < 0.5) return
    const far = !(d < 3)
    x = p.x
    z = p.z
    // Chỉ in khi chân thật sự chạm đất: không in trên cầu, dưới nước, trên thuyền.
    const y = kit.height(x, z)
    if (far || Math.abs(p.y - y) > 0.12 || y < -0.5) return
    const a = stage.player.rotation.y
    const k = n % 2 ? 0.11 : -0.11
    m.makeRotationY(a).setPosition(x + Math.cos(a) * k, y + 0.05, z - Math.sin(a) * k)
    mesh.setMatrixAt(n++ % N, m)
    mesh.instanceMatrix.needsUpdate = true
  })
}

const sails = (g: THREE.Object3D) => {
  const out: THREE.Mesh[] = []
  g.traverse((o) => {
    const m = o as THREE.Mesh
    if (m.isMesh && (m.material as THREE.Material).name === 'Buom') out.push(m)
  })
  return out
}
/** Vá mấy miếng khác màu lên buồm. */
function patchSails(kit: Kit, g: THREE.Object3D) {
  for (const m of sails(g)) {
    m.geometry.computeBoundingBox()
    const b = m.geometry.boundingBox!
    const [sx, sy, sz] = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z]
    for (const [y, z, k] of [[0.3, 0.35, 1], [0.55, 0.62, 0.7], [0.72, 0.42, 0.55]] as const) {
      const p = kit.box(sx + 0.06, sy * 0.13 * k, sz * 0.2 * k, k === 0.7 ? '#a08a62' : '#c2ad82')
      p.position.set((b.min.x + b.max.x) / 2, b.min.y + sy * y, b.min.z + sz * z)
      m.add(p)
    }
  }
}

// ---------------------------------------------------------------- Bối cảnh làng chài, hồi 1 và 5
const HOUSES: XZ[] = [[15, 11], [-15, 16], [-17, -3], [18, -5], [23, 26]]

function village(kit: Kit, three: Three, stage: Stage) {
  kit.path([[0, 36], [0, 20], [2, 4], [2, -10]], 3)
  kit.path([[0, 14], [12, 17]], 2)
  kit.path([[0, 10], [-18, 8], [-30, 12]], 2)
  kit.path([[-36, 70], [-36, 0], [-36, -14]], 3.4, '#a98f66')
  HOUSES.forEach(([x, z], i) => kit.house(x, z, { kind: 'thatch', rot: [0, 0.5, 1.2, -1.1, -0.6][i] }))
  // Khói bếp trên từng mái nhà
  const smokes = HOUSES.map(([x, z]) => kit.smoke(x + 1.4, z - 0.6, { y: 4.3, s: 0.9 }))
  kit.stall(1, -11, { rot: 0, color: '#a98a55' })
  const kettle = kit.smoke(3.2, -9.8, { y: 0.6, s: 0.4 })
  for (const x of [-1.4, 3.6]) kit.add(kit.box(1.7, 0.42, 0.5, '#8a6a42'), x, -8.2)
  // Chõng tre có bát nước
  for (let i = 0; i < 5; i++) {
    const bowl = kit.add(kit.cyl(0.13, 0.07, 0.1, '#efe7d4', 9), 0.1 + i * 0.42, -9.9, 1.02)
    kit.onTick(() => (bowl.visible = (stage.v.bat ?? 0) > i))
  }
  kit.bridge([9, -15], [9, -27], { width: 2.4, kind: 'wood' })
  kit.boat(12.4, -24, { kind: 'sampan', crew: 0, rot: 0.1 })
  kit.boat(-4, -24, { kind: 'sampan', crew: 0, rot: 1.3 })
  for (const [x, z, s] of [[-14.5, -12, 1.8], [-16.5, -9.5, 1.4], [-12.8, -14, 1.2]] as const) kit.rock(x, z, { s })
  for (const [x, z] of [[-24, 7], [-25.5, 10], [-23.5, 11.5], [-26, 5]] as const) kit.tree(x, z, { kind: 'bamboo', s: 1.1 })
  for (const [x, z] of [[8, 24], [-8, 27], [26, 4], [-24, 24], [10, -4], [30, 16]] as const) kit.tree(x, z, { kind: x > 0 ? 'banana' : 'palm' })
  kit.forest('broad', { x: 44, z: 20, w: 14, d: 70 }, 40)
  kit.forest('broad', { x: 0, z: 58, w: 60, d: 16 }, 34)
  kit.forest('bamboo', { x: -54, z: 20, w: 14, d: 70 }, 26)
  kit.field(-8, 44, 26, 12)
  for (const [x, z, s] of [[-60, -96, 1.2], [-30, -112, 1.5], [18, -104, 1.1], [52, -92, 1.4], [80, -70, 1.1]] as const) kit.karst(x, z, { s })
  kit.range({ z: -165, n: 12, h: 36, color: '#7b9099', spread: 340 })
  // Sân thóc
  kit.add(kit.cyl(2.6, 2.6, 0.05, '#d9b45c', 18), 4, 9)
  kit.add(kit.cone(1.1, 0.7, '#e3c06a', 12), 4.6, 9.4)
  // Trống làng
  drumBig(kit, three, -6, 6, 0.8)

  // Tấm lưới đan dở bên hiên nhà mẹ Lực
  const net = new three.Group()
  for (const x of [-1.9, 1.9]) {
    const post = kit.cyl(0.05, 0.06, 2.5, '#8a6a42', 6)
    post.position.x = x
    net.add(post)
  }
  const pts: number[] = []
  const holes = [[2, 1], [4, 3], [6, 1], [7, 3], [9, 2]] as const
  const cell = 0.34
  const line = (a: number, b: number, c: number, d: number, to: number[]) => to.push(-1.87 + a * cell, 0.55 + b * cell, 0, -1.87 + c * cell, 0.55 + d * cell, 0)
  for (let i = 0; i < 11; i++)
    for (let j = 0; j < 5; j++) {
      if (holes.some(([x, y]) => x === i && y === j)) continue
      line(i, j, i + 1, j + 1, pts)
      line(i + 1, j, i, j + 1, pts)
    }
  const lines = (p: number[], color: string) => {
    const g = new three.BufferGeometry().setAttribute('position', new three.Float32BufferAttribute(p, 3))
    return new three.LineSegments(g, new three.LineBasicMaterial({ color }))
  }
  net.add(lines(pts, '#5d4a33'))
  holes.forEach(([x, y], i) => {
    const p: number[] = []
    line(x, y, x + 1, y + 1, p)
    line(x + 1, y, x, y + 1, p)
    const knot = kit.cyl(0.07, 0.07, 0.03, '#d0261f', 8)
    knot.rotation.x = PI / 2
    knot.position.set(-1.87 + (x + 0.5) * cell, 0.55 + (y + 0.5) * cell, 0)
    const patch = new three.Group().add(lines(p, '#c9973f'), knot)
    net.add(patch)
    kit.onTick(() => (patch.visible = (stage.v.luoi ?? 0) > i + 0.5))
  })
  kit.add(net, 16.4, 16.6)
  net.rotation.y = -0.25

  return (v: Stage['v']) => {
    smokes.forEach((s, i) => {
      const k = v[`khoi${i}`] ?? 0
      s.visible = k > 0.02
      s.scale.setScalar(0.9 * Math.max(0.01, k))
    })
    kettle.visible = (v.quan ?? 1) > 0.5
  }
}

function drumBig(kit: Kit, three: Three, x: number, z: number, s = 1) {
  const g = new three.Group()
  const barrel = kit.cyl(0.95, 0.95, 1.5, '#a62c2b', 16)
  const skin = kit.cyl(0.97, 0.97, 1.56, '#ead9b0', 16)
  skin.scale.set(0.9, 1, 0.9)
  const lying = new three.Group().add(barrel, skin)
  skin.position.y = -0.03
  lying.rotation.x = PI / 2
  lying.position.set(0, 1.5, -0.75)
  g.add(lying)
  for (const [a, b] of [[-0.8, -0.5], [0.8, -0.5], [-0.8, 0.5], [0.8, 0.5]] as const) {
    const leg = kit.box(0.14, 1.5, 0.14, '#4a3b30')
    leg.position.set(a, 0, b)
    g.add(leg)
  }
  g.scale.setScalar(s)
  kit.block(x, z, 1.3 * s)
  return kit.add(g, x, z)
}

const villageGround = (x: number, z: number, y: number) => {
  const dike = 3.4 * smooth((7.5 - Math.abs(x + 36)) / 5) * smooth((z + 20) / 8)
  return mix(-2.8, y + dike, smooth((z + 21) / 6))
}

const VILLAGE_PEOPLE_AT = { me: [13, 17.4] as XZ, luc: [10.6, 16.2] as XZ, ba: [1, -8.9] as XZ }

/** Nằm rạp xuống, và đứng dậy khi hết nấp. */
function sneakLow(b: THREE.Object3D, on: boolean) {
  if (on) b.userData.clip = 'cui'
  else if (b.userData.clip === 'cui' && !b.userData.job) delete b.userData.clip
}

const lang1: Chapter = {
  id: 'lang-trong', title: 'Làng trống', when: 'Cuối năm 1287',
  brief: {
    where: 'làng chài bên sông Bạch Đằng', photo: 'lang-trong',
    before: 'Nước ta khi ấy tên là Đại Việt, do nhà Trần trị vì. Quân Mông – Nguyên từ phương Bắc đã sang đánh hai lần, đều thua.',
    now: 'Quân Nguyên kéo sang lần thứ ba. Dân làng giấu hết thóc gạo rồi rời nhà, để quân địch tới nơi không có gì ăn.',
    task: 'Em là em bé làng chài. Hãy giấu thóc, đưa mọi người đi đủ, rồi nấp xem thuyền địch.',
    words: [
      { word: 'Quân Nguyên', means: 'Quân của triều đại do người Mông Cổ lập ở Trung Quốc.' },
      { word: 'Vườn không nhà trống', means: 'Cất hết lương thực, bỏ nhà đi, để địch không có gì dùng.', page: 1 },
      { word: 'Hai lần trước', means: 'Năm 1258 và năm 1285.', page: 0 },
    ],
    map: { here: 'bach-dang', caption: 'Đường quân Nguyên kéo vào', routes: [[[106.76, 21.9], [106.55, 21.5], [106.34, 21.2]], [[106.24, 21.12], [106.05, 21.1], [105.93, 21.06]], [[108.1, 21.1], [107.62, 20.83], [107.12, 20.68], [106.9, 20.8]]] },
  },
  closing: { done: 'Thóc đã giấu, người đã đi đủ. Làng chỉ còn lại con nước.', ask: 'Giặc vào mà không có gì ăn. Gạo của chúng đang ở đâu?' },
  world: { style: 'dong-ho', time: 'dawn', weather: 'mist', ground: 'grass', spawn: [0, 30], bounds: 43, terrain: { water: true, shape: villageGround } },
  player: EM,
  people: [
    { id: 'truong-lang', name: 'Ông trưởng làng', at: [-2, 21], look: TRUONG_LANG },
    { id: 'me-luc', name: 'Mẹ Lực', at: VILLAGE_PEOPLE_AT.me, rot: 0.2, look: ME },
    { id: 'luc', name: 'Anh Lực', at: VILLAGE_PEOPLE_AT.luc, rot: 0.6, look: LUC },
    { id: 'ba-nuoc', name: 'Bà hàng nước', at: VILLAGE_PEOPLE_AT.ba, look: BA },
    { id: 'be-ti', name: 'Bé Tí', at: [-25.5, -5.5], rot: 0.8, look: TI, hidden: true },
  ],
  start: { khoi0: 1, khoi1: 1, khoi2: 1, khoi3: 1, khoi4: 1, quan: 1, bat: 3, nonLuc: 0, nonEm: 0, dan: 3, doan: 0, nap: 0 },
  build(kit, three, stage) {
    const village1 = village(kit, three, stage)
    kit.crowd({ x: -36, z: 12, w: 3.4, d: 60 }, 64, DAN_GANH, { march: [0, 1.3] })
    const groups = [
      kit.crowd({ x: -8, z: 14, w: 6, d: 4 }, 7, DAN_GANH, { rot: -PI / 2 }),
      kit.crowd({ x: 12, z: -2, w: 6, d: 4 }, 7, DAN, { rot: -PI / 2 }),
      kit.crowd({ x: 14, z: 24, w: 6, d: 4 }, 7, DAN_GANH, { rot: -PI / 2 }),
    ]
    // Bụi lau ven sông, và đoàn thuyền Ô Mã Nhi đi ngược dòng vào đất liền
    reedBeds(kit, three, [{ at: [-7, -15.6], r: 2.8 }, { at: [-2.6, -16.4], r: 2.2 }, { at: [-11.4, -16.6], r: 2.2 }], 60)
    footprints(kit, three, stage, '#6d7a4a')
    const enemy = group(kit, three)
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 2; j++) {
        const b = kit.boat(0, 0, { kind: 'junk', crew: 6, rot: -PI / 2, sail: j ? '#3d454d' : '#55544d', s: 1.35 })
        b.position.set(i * 34 + j * 13, 0, -48 - j * 17)
        enemy.add(b)
      }
    let sail = 0
    return (_t, dt, v) => {
      village1(v)
      sail += Math.max(0, (v.doan ?? 0) - sail) * Math.min(1, dt * 0.75)
      enemy.visible = sail > 0.004
      enemy.position.x = 44 - sail * 235
      for (const id of ['be-ti', 'truong-lang']) {
        const b = stage.people?.get(id)
        if (b) sneakLow(b, (v.nap ?? 0) > 0.5)
      }
      if (stage.player) sneakLow(stage.player, (v.nap ?? 0) > 0.5)
      groups.forEach((g, i) => (g.visible = (v.dan ?? 0) > i + 0.5))
    }
  },
  ready(stage, three) {
    wearHat(stage, three, stage.people.get('luc')!, 'nonLuc')
    wearHat(stage, three, stage.player, 'nonEm', 0.06)
  },
  things: [
    { at: [16.2, 18.1], label: 'tấm lưới', action: 'Sờ tấm lưới', line: { who: 'me-luc', text: 'Còn đúng năm mắt nữa là xong.' } },
    { at: [6.6, 15.4], label: 'thóc rơi', action: 'Nhặt thóc rơi', line: { who: 'truong-lang', text: 'Nhặt cả hạt rơi à? Giỏi lắm!' } },
    { at: [9, -25.4], label: 'mép nước', action: 'Nhìn con nước', sound: 'nuoc', line: { who: 'ba-nuoc', text: 'Nước đang lên đấy, chiều là rút.' } },
  ],
  steps: [
    {
      kind: 'film', sound: 'mo',
      shots: [
        { from: [-14, 5, 40], to: [-20, 11, 44], look: [-36, 3, 10], lookTo: [-30, 2, -4], seconds: 6 },
        { from: [18, 14, 36], to: [6, 6, 38], look: [0, 2, 0], seconds: 4.5, sound: 'mo' },
      ],
    },
    {
      kind: 'talk', at: 'truong-lang',
      lines: [
        { who: 'chim', text: 'Đây là cuối năm 1287. Quân Nguyên đang kéo sang lần thứ ba.' },
        { who: 'truong-lang', text: 'Cháu dậy rồi à? Cả làng phải đi trước giờ Ngọ!' },
        { who: 'truong-lang', text: 'Không để lại cho giặc một hạt thóc nào.' },
      ],
    },
    {
      kind: 'errand', goal: 'Đánh trống gọi cả làng',
      spots: [
        {
          at: [-6, 6.9], label: 'trống làng', action: 'Cầm dùi trống', stand: { at: [-6, 7.35], rot: PI }, work: { tool: 'dui', need: 5, word: 'Thùng!' },
          line: { who: 'truong-lang', text: 'Cả làng nghe thấy rồi. Thu xếp thôi!' },
        },
      ],
    },
    {
      kind: 'talk', at: 'me-luc',
      lines: [
        { who: 'me-luc', text: 'Tấm lưới này mẹ đan dở, con về mẹ đan tiếp.' },
        { who: 'luc', text: 'Con vào lính thủy rồi. Mẹ theo làng đi trước nhé.', set: { nonLuc: 1 } },
        { who: 'luc', text: 'Rộng thế này, mưa thì che được cả hai anh em.', set: { nonLuc: 0, nonEm: 1 }, cam: { from: [9, 2.6, 21.5], look: [11, 1, 17] } },
      ],
    },
    {
      kind: 'choose', question: 'Em nói gì với anh Lực?', key: 'dan', set: { nonLuc: 1, nonEm: 0 }, tween: 0.2, cam: { from: [8.6, 2.5, 20.6], look: [11.2, 1.2, 16.8] },
      options: [
        { id: 'nho', text: 'Anh nhớ về nhé!', right: true, reply: { who: 'luc', text: 'Nhớ chứ! Anh còn hẹn đi câu với em mà.' } },
        { id: 'theo', text: 'Cho em đi với!', right: true, reply: { who: 'luc', text: 'Em giúp làng đã. Rồi anh em mình gặp lại.' } },
        { id: 'dep', text: 'Nón anh đẹp lắm!', right: true, reply: { who: 'luc', text: 'Đẹp gì, sụp cả mắt! Nhưng mẹ buộc cho mà.' } },
      ],
    },
    { kind: 'talk', lines: [{ who: 'me-luc', text: 'Cháu giữ giúp bác kim lưới này. Về rồi bác đan.' }] },
    {
      kind: 'talk', at: 'ba-nuoc', set: { nonLuc: 1, nonEm: 0 }, tween: 0.2, go: { luc: [6.5, 11] },
      lines: [
        { who: 'ba-nuoc', text: 'Bà đi sau cùng. Bà còn phải xem con nước.' },
        { who: 'ba-nuoc', text: 'Sáng nước lên, chiều nước xuống, quên là mắc cạn đấy.' },
      ],
    },
    {
      kind: 'errand', goal: 'Mang thóc đi giấu cho kín',
      home: { at: [4, 13], label: 'sân thóc', leave: { who: 'truong-lang', text: 'Chỗ ấy lộ lắm! Mang tiếp đi cháu.' } },
      helper: { id: 'luc', then: [9, -25] },
      spots: [
        { at: [-20.5, 8.5], label: 'bụi tre', load: 'khieng', action: 'Hạ sọt xuống hầm', work: { tool: 'phu', need: 5, word: 'Phủ lá', cover: '#6f8a4a' }, set: { khoi1: 0, dan: 2 }, line: { who: 'luc', text: 'Kín rồi! Anh chạy ra thuyền đây.' } },
        { at: [8.6, -12.6], label: 'bến thuyền', load: 'ganh', action: 'Hạ gánh xuống', work: { tool: 'phu', need: 4, word: 'Đậy chiếu', cover: '#c9a86a' }, set: { khoi3: 0, dan: 1 }, line: { who: 'truong-lang', text: 'Khéo lắm! Còn chỗ nào nữa không?' } },
        { at: [-11, -10], label: 'hốc đá', load: 'bao', action: 'Đặt bao vào hốc', work: { tool: 'day', need: 4, word: 'Đẩy đá', cover: '#7c7a72' }, set: { khoi2: 0, dan: 0 }, line: { who: 'truong-lang', text: 'Thế là giặc tới cũng nhịn đói.' } },
      ],
    },
    {
      kind: 'talk', at: 'truong-lang', put: { 'truong-lang': { at: [-26, 20], rot: 1.2 } }, hide: ['luc'], set: { khoi0: 0, khoi1: 0, khoi2: 0, khoi3: 0, khoi4: 0, dan: 0 },
      lines: [{ who: 'truong-lang', text: 'Thiếu bé Tí rồi! Cháu chạy lại tìm giúp ông.' }],
    },
    {
      kind: 'errand', goal: 'Tìm bé Tí trong làng vắng', find: 2,
      spots: [
        { at: [-9, 24.4], label: 'bụi cọ', action: 'Vạch lá tìm', line: { who: 'truong-lang', text: 'Không có à? Thử tìm phía bến xem.' } },
        { at: [6.2, -13.6], label: 'chân cầu bến', action: 'Ngó xuống gầm cầu', line: { who: 'ba-nuoc', text: 'Bà nghe tiếng khóc đằng dãy nhà bên kia kìa.' } },
        { at: [-24.2, -4.4], label: 'sau nhà vắng', action: 'Nhìn ra sau nhà' },
      ],
    },
    {
      kind: 'talk', at: 'be-ti', show: ['be-ti'], cam: { from: [-28, 2, -2.2], look: [-25, 0.25, -5.6] },
      lines: [{ who: 'be-ti', text: 'Em về lấy con chim gỗ anh Lực đẽo cho.' }],
    },
    {
      kind: 'talk', at: 'truong-lang', follow: 'be-ti',
      lines: [
        { who: 'truong-lang', text: 'Đủ người rồi. Không bỏ lại ai cả!' },
        { who: 'truong-lang', text: 'Hai lần trước giặc cũng đông, rồi cũng phải về.' },
      ],
    },
    {
      kind: 'talk',
      lines: [
        { who: 'truong-lang', text: 'Năm 1258 và năm 1285, ta đều rút khỏi Thăng Long trước.' },
        { who: 'truong-lang', text: 'Giặc vào thành trống, đói, ta mới đánh lại.' },
      ],
    },
    {
      kind: 'talk', at: [-7, -13.4], atLabel: 'bụi lau ven sông', follow: null, sound: 'tuva', put: { 'truong-lang': { at: [-9.4, -13.6], rot: PI }, 'be-ti': { at: [-5, -14], rot: PI } }, set: { doan: 0.16 }, tween: 1,
      cam: { from: [-5.2, 3.6, -8.6], look: [-5.6, 2.2, -30] },
      lines: [{ who: 'be-ti', text: 'Nhiều thuyền thế! Bao giờ chúng mới đi hết?', cam: { from: [-5.2, 3.6, -8.6], look: [-5.6, 2.2, -30] } }],
    },
    {
      kind: 'rhythm', goal: 'Nấp kín, thắt nút dây đếm từng tốp thuyền', word: 'Thắt nút', need: 5, period: 1.7, value: 'doan', set: { nap: 1 }, tween: 0,
      put: { em: { at: [-7, -14.4], rot: PI } }, cam: { from: [-5.6, 3.7, -8.4], look: [-6.4, 1.4, -40] },
      miss: { who: 'truong-lang', text: 'Cúi thấp xuống! Đợi tốp sau tới hẵng đếm.' },
    },
    { kind: 'talk', cam: { from: [-5.6, 3.7, -8.4], look: [-14, 1.8, -40] }, lines: [{ who: 'truong-lang', text: 'Thuyền Ô Mã Nhi. Cứ để chúng vào. Vào rồi mới đói.' }] },
    { kind: 'talk', set: { nap: 0 }, tween: 0, at: [-6, 9], atLabel: 'chiếc trống làng', lines: [{ who: 'chim', text: 'Rời bỏ nhà cửa là thua, hay là một cách đánh?' }] },
    {
      kind: 'film', follow: null, hide: ['me-luc', 'truong-lang', 'be-ti'], put: { em: { at: [-36, 14], rot: 1.6 } },
      shots: [{ from: [-28, 8, 18], to: [-20, 24, 44], look: [0, 2, 2], lookTo: [2, 0, -6], seconds: 8, caption: 'Vườn không nhà trống' }],
    },
  ],
}

// ---------------------------------------------------------------- Hồi 2, vịnh Vân Đồn
const REEFS = [
  { x: 3, z: -44, r: 2.3 }, { x: -6, z: -56, r: 2.4 }, { x: 5.5, z: -67, r: 2.4 },
  { x: -2, z: -79, r: 2.4 }, { x: 7, z: -90, r: 2.2 }, { x: -6.5, z: -98, r: 2.2 },
]
/** Một góc Thăng Long trống, dựng ở xa vịnh Vân Đồn. */
const CITY: XZ = [150, 60]
const cityAt = (x: number, z: number): XZ => [CITY[0] + x, CITY[1] + z]
const cityV = (x: number, y: number, z: number): V3 => [CITY[0] + x, y, CITY[1] + z]
/** Mặt đất của góc thành cao hơn mặt biển chừng này. */
const CITY_Y = 0.6

function emptyCity(kit: Kit, three: Three) {
  const put = <T extends THREE.Object3D>(o: T, x: number, z: number, y = 0) => kit.add(o, ...cityAt(x, z), y)
  kit.path([cityAt(0, 27), cityAt(0, -24)], 5, '#c2a878')
  for (const [x, z, rot] of [[-10, 14, PI / 2], [-10, 2, PI / 2], [-10.5, -11, PI / 2], [10, 16, -PI / 2], [10.4, 3, -PI / 2], [10, -11, -PI / 2]] as const) kit.house(...cityAt(x, z), { kind: 'tile', rot })
  kit.gate(...cityAt(0, -27), { kind: 'citadel' })
  for (const k of [-1, 1]) {
    kit.wall(cityAt(24 * k, -27), cityAt(24 * k, 28), { kind: 'brick', h: 4 })
    kit.wall(cityAt(13 * k, -27), cityAt(24 * k, -27), { kind: 'brick', h: 4 })
  }
  for (const [x, z] of [[-19, 20], [18, 22], [-19, -18], [19, -18], [-5, 23]] as const) kit.tree(...cityAt(x, z), { kind: 'broad' })
  // Chum rỗng và nắp
  for (const [x, z] of [[4.6, 8], [5.7, 8.7], [5.8, 7.2]] as const) {
    put(kit.cyl(0.34, 0.26, 0.42, '#7d4a30', 14), x, z)
    put(kit.cyl(0.24, 0.36, 0.3, '#8d5738', 14), x, z, 0.42)
    put(kit.cyl(0.2, 0.2, 0.02, '#1d1511', 14), x, z, 0.715)
  }
  const lid = put(kit.cyl(0.29, 0.29, 0.06, '#b58a58', 14), 4.6, 8, 0.74)
  // Bếp lạnh và nồi
  for (const [x, z] of [[-4.95, 0.2], [-4.45, 0.2], [-4.7, -0.25]] as const) put(kit.box(0.2, 0.3, 0.2, '#5c5650'), x, z)
  put(kit.cyl(0.55, 0.6, 0.03, '#8b857c', 14), -4.7, 0, 0.01)
  put(kit.cyl(0.34, 0.24, 0.3, '#3a3431', 14), -4.7, 0, 0.3)
  put(kit.cyl(0.28, 0.28, 0.02, '#c9b98f', 14), -4.7, 0, 0.565)
  const cover = put(kit.cone(0.36, 0.16, '#4a423d', 14), -4.7, 0, 0.6)
  // Giếng bị lấp
  put(kit.cyl(0.85, 0.9, 0.7, '#9a948a', 16), 4.4, -7)
  put(kit.cyl(0.68, 0.68, 0.02, '#4b4036', 16), 4.4, -7, 0.69)
  for (let i = 0; i < 7; i++) {
    const stone = put(kit.box(0.34, 0.24, 0.3, i % 2 ? '#7c766d' : '#6d5a44'), 4.4 + Math.cos(i * 0.9) * 0.36, -7 + Math.sin(i * 0.9) * 0.36, 0.6)
    stone.rotation.set(i, i * 2, i * 0.5)
  }
  const boards = [0, 1, 2].map((i) => put(kit.box(0.46, 0.06, 1.9, '#8a6a42'), 3.92 + i * 0.48, -7, 0.75))
  // Rạ rơi, thúng lăn lóc
  for (const [x, z, a] of [[-2.6, 11, 0.4], [2.2, -3, 1.9], [-3, -9, 2.7]] as const) {
    const b = put(kit.cyl(0.42, 0.28, 0.34, '#a9854d', 12), x, z, 0.3)
    b.rotation.set(1.4, a, 0)
  }
  kit.animal(...cityAt(-4.9, 13.4), { kind: 'horse', rot: -PI / 2 })
  // Hai người bạn ngồi bên hiên
  for (const [x, z, a] of [[-4.4, -5.4, 1.2], [-3, -7.2, 0.2]] as const) kit.person(...cityAt(x, z), { ...NGUYEN, hat: 'helmet' }, { pose: 'kneel', rot: a })
  const rice = put(new three.Mesh(new three.SphereGeometry(0.12, 12, 8), kit.mat('#fffaf0')), -3.55, -6.05, 0.24)
  put(kit.cyl(0.3, 0.22, 0.14, '#a9854d', 14), -3.55, -6.05, 0.06)
  put(kit.cone(0.7, 0.5, '#d9b85e', 10), -6.3, 13.4)
  return (v: Stage['v']) => {
    lid.position.x = CITY[0] + 4.6 + 0.62 * (v.chum ?? 0)
    lid.position.y = CITY_Y + 0.74 + Math.sin((v.chum ?? 0) * PI) * 0.35 - 0.7 * smooth((v.chum ?? 0) * 2 - 1)
    cover.position.x = CITY[0] - 4.7 - 0.6 * (v.noi ?? 0)
    cover.position.y = CITY_Y + 0.6 + Math.sin((v.noi ?? 0) * PI) * 0.3 - 0.58 * smooth((v.noi ?? 0) * 2 - 1)
    boards.forEach((b, i) => (b.position.x = CITY[0] + 3.92 + i * 0.48 + (1.5 + i * 0.1) * smooth((v.gieng ?? 0) * 1.6 - i * 0.2)))
    rice.visible = (v.com ?? 0) > 0.5
  }
}

const vanDon: Chapter = {
  id: 'van-don', title: 'Lửa trên biển Vân Đồn', when: 'Đầu năm 1288',
  brief: {
    where: 'vùng biển Vân Đồn', photo: 'thuyen-gao',
    before: 'Quân Nguyên kéo vào, nhưng nhiều nơi đã cất hết thóc gạo. Cả đạo quân trông chờ đoàn thuyền chở lương thực đi đường biển.',
    now: 'Tướng Trần Khánh Dư giữ biển Vân Đồn. Ông thua trận đầu, rồi quay lại đánh đoàn thuyền lương. Hết gạo, quân Nguyên phải bỏ Thăng Long.',
    task: 'Tìm đoàn thuyền gạo, dẫn thuyền ta qua khe đá, rồi xem quân Nguyên trong thành trống.',
    words: [
      { word: 'Thuyền lương', means: 'Thuyền chở gạo và đồ ăn cho quân lính.' },
      { word: 'Thăng Long', means: 'Kinh đô nước ta thời Trần, nay là Hà Nội.' },
      { word: 'Thoát Hoan', means: 'Hoàng tử nhà Nguyên, chỉ huy đạo quân sang đánh nước ta.', page: 0 },
    ],
    map: { here: 'van-don', caption: 'Đường thuyền lương của địch', routes: [[[108.1, 20.98], [107.85, 20.94], [107.6, 20.98]]] },
  },
  closing: { done: 'Thuyền gạo chìm ở Vân Đồn. Quân Nguyên phải bỏ Thăng Long.', ask: 'Chúng sẽ tìm đường nào để về?' },
  world: {
    style: 'dong-ho', time: 'dusk', weather: 'clear', ground: 'sand', spawn: [4, 33], bounds: 43,
    terrain: {
      water: true,
      shape: (x, z) => -3 + 4.2 * smooth((33 - Math.hypot(x, z - 24)) / 8) + 7.5 * smooth((15 - Math.hypot(x + 17, z - 10)) / 11) + (3 + CITY_Y) * smooth((46 - Math.hypot(x - CITY[0], z - CITY[1])) / 8),
    },
  },
  player: EM,
  people: [
    { id: 'chi-nuoi', name: 'Chị nuôi quân', at: [2, 21], rot: 0.3, look: { top: '#A8694A', bottom: '#2F2A26', hat: 'turban', hold: 'basket' } },
    { id: 'luc', name: 'Anh Lực', at: [5.5, 22], rot: -0.4, look: LUC },
    { id: 'bac-lai', name: 'Bác lái thuyền', at: [-1.5, 22.5], rot: 0.8, look: { top: '#5B6E73', bottom: '#3E342C', hat: 'turban' } },
    { id: 'khanh-du', name: 'Trần Khánh Dư', at: [18, 17], rot: -1.2, look: BONG },
    { id: 'linh-kinh', name: 'Người lính Thăng Long', at: [0, 26], rot: 0.2, look: { ...LINH_TAY_KHONG, top: '#8F3B32' }, hidden: true },
    { id: 'linh-doi', name: 'Người lính Nguyên', at: cityAt(1.4, 16), rot: PI, look: { ...NGUYEN, hat: 'helmet' } },
  ],
  start: { nonLuc: 1, bep: 0, luong: 0, ra: 0, nghieng: 0, thoc: 0, vot: 0, roi: 0, chum: 0, noi: 0, gieng: 0, com: 0 },
  build(kit, three, stage) {
    kit.house(13, 28, { kind: 'thatch', rot: -0.7, s: 0.8 })
    kit.house(22, 17, { kind: 'thatch', rot: -1.4, s: 0.8 })
    kit.house(-12, 31, { kind: 'thatch', rot: 0.8, s: 0.8 })
    const stove = kit.fire(2.6, 18.6, { s: 0.6 })
    kit.crates(8, 24, 5)
    for (const [x, z] of [[10, 12], [-6, 16], [16, 12]] as const) kit.flag(x, z, { color: '#A62C2B', h: 7 })
    kit.crowd({ x: 13, z: 20, w: 6, d: 5 }, 10, LINH, { rot: PI })
    kit.crowd({ x: -8, z: 25, w: 5, d: 4 }, 7, LINH_TAY_KHONG, { rot: 1 })
    kit.path([[4, 34], [3, 22], [-5, 15], [-14, 11]], 2, '#b89c6b')
    kit.bridge([7, -3], [7, -16], { width: 2.4, kind: 'wood' })
    for (let i = 0; i < 6; i++) {
      const z = -34 - i * 15
      kit.karst(-23 - (i % 2) * 4, z, { s: 0.85 + (i % 3) * 0.2 })
      kit.karst(23 + (i % 2) * 5, z - 6, { s: 0.8 + ((i + 1) % 3) * 0.2 })
    }
    for (const [x, z, s] of [[-70, -90, 1.5], [78, -120, 1.6], [-96, -170, 1.8], [96, -200, 1.7], [20, -240, 1.5], [-40, 74, 1.2], [60, 50, 1.3], [-70, 20, 1.4]] as const) kit.karst(x, z, { s })
    kit.range({ z: -270, n: 12, h: 34, color: '#58506b', spread: 420 })
    for (const r of REEFS) kit.rock(r.x, r.z, { s: r.r * 0.95 })

    stage.props.thuyen = sampan(kit, three, 10.5, -12)
    // Người lính Nguyên được kéo lên thuyền
    const saved = kit.person(0, 0, NGUYEN, { pose: 'kneel' })
    stage.props.thuyen.add(saved)

    const fish = Array.from({ length: 6 }, (_, i) => kit.boat(-62 + (i % 3) * 11 + (i > 2 ? 5 : 0), -138 - Math.floor(i / 3) * 14 - (i % 2) * 5, { kind: 'sampan', crew: 2, rot: i, sail: i % 2 ? '#d8c38f' : undefined }))
    const war = Array.from({ length: 6 }, (_, i) => kit.boat(-22 + (i % 3) * 20, -196 - Math.floor(i / 3) * 24, { kind: 'junk', crew: 6, rot: PI / 2, sail: '#3f474f', s: 1.35 }))
    const rice = Array.from({ length: 6 }, (_, i) => {
      const g = group(kit, three, 46 + i * 17, -140 - (i % 2) * 9)
      g.add(kit.boat(0, 0, { kind: 'junk', crew: 1, rot: -PI / 2, sail: '#b3a57e', s: 1.25 }))
      // Bao gạo chất đầy sàn
      for (let k = 0; k < 7; k++) {
        const sack = kit.box(0.9, 0.55, 0.7, k % 2 ? '#cdb27a' : '#dcc592')
        sack.position.set(-3.4 + k * 1.05, 0.95 + (k % 3) * 0.25, k % 2 ? 0.5 : -0.4)
        g.add(sack)
      }
      return { g, x: g.position.x, lean: (i % 2 ? 1 : -1) * 0.26 }
    })
    const ours = Array.from({ length: 13 }, (_, i) => {
      const big = i % 4 === 0
      const from: XZ = i % 2 ? [-34 - i * 2, -118 - i * 3] : [28 + i, -112 + i]
      const to: XZ = [6 + i * 6.5, -128 - (i % 3) * 11]
      const g = group(kit, three, ...from)
      g.add(kit.boat(0, 0, { kind: big ? 'junk' : 'sampan', crew: big ? 6 : 3, sail: big ? '#a63b2c' : undefined, s: big ? 0.9 : 1.1 }))
      return { g, from, to }
    })
    // Thuyền chỉ huy, bóng tướng Trần Khánh Dư đứng mũi
    const lead = group(kit, three, -8, -121)
    lead.add(kit.boat(0, 0, { kind: 'junk', crew: 4, sail: '#a63b2c', rot: PI / 2 }))
    const shade = kit.person(0, 0, BONG, { pose: 'cheer', s: 1.1 })
    shade.position.set(5.4, 0.6, 0)
    shade.rotation.y = PI / 2
    lead.add(shade)

    const N = 700
    const grain = new three.InstancedMesh(new three.CircleGeometry(0.16, 5).rotateX(-PI / 2), new three.MeshBasicMaterial({ color: '#f0c75a' }), N)
    grain.frustumCulled = false
    kit.root.add(grain)
    const seeds = Array.from({ length: N }, () => [kit.rand() * 6.28, Math.sqrt(kit.rand()) * 34, 0.6 + kit.rand()] as const)
    const m = new three.Matrix4()
    const city = emptyCity(kit, three)
    return (t, _dt, v) => {
      city(v)
      stove.scale.setScalar(mix(0.45, 1.25, v.bep ?? 0))
      const go = v.luong ?? 0
      const lean = v.nghieng ?? 0
      rice.forEach((r, i) => {
        r.g.position.x = r.x - 34 * go
        r.g.position.y = -0.42 - 0.35 * lean
        r.g.rotation.x = r.lean * smooth(lean * 1.4 - i * 0.06)
      })
      war.forEach((b, i) => (b.position.x = -22 + (i % 3) * 20 - t * 0.25))
      fish.forEach((b, i) => (b.rotation.y = i + t * 0.02))
      ours.forEach((o, i) => {
        const k = smooth((v.ra ?? 0) * 1.3 - (i % 5) * 0.06)
        o.g.position.set(mix(o.from[0], o.to[0], k), 0, mix(o.from[1], o.to[1], k))
        o.g.rotation.y = Math.atan2(o.to[0] - o.from[0], o.to[1] - o.from[1])
      })
      // Đang vùng vẫy bên mạn thuyền, rồi được kéo lên giữa thuyền
      const up = smooth(v.vot ?? 0)
      saved.visible = (v.roi ?? 0) > 0.05
      saved.position.set(mix(1.75, 0, up), mix(-1.45 + Math.sin(t * 3) * 0.07, -0.35, up) + Math.sin(up * PI) * 0.35, mix(1.7, 0.7, up))
      const s = v.thoc ?? 0
      grain.visible = s > 0.02
      if (grain.visible) {
        seeds.forEach(([a, r, k], i) => {
          m.makeScale(k, 1, k).setPosition(42 + Math.cos(a + t * 0.02) * r * s * 1.5, -0.36 + Math.sin(t * 1.4 + i) * 0.05, -136 + Math.sin(a + t * 0.02) * r * s)
          grain.setMatrixAt(i, m)
        })
        grain.instanceMatrix.needsUpdate = true
      }
    }
  },
  ready(stage, three) {
    wearHat(stage, three, stage.people.get('luc')!, 'nonLuc')
    wearHat(stage, three, stage.player, 'nonEm', 0.06)
  },
  things: [
    { at: [10, 13], label: 'lá cờ', action: 'Ngắm lá cờ', line: { who: 'luc', text: 'Cờ của thủy quân mình đấy!' } },
    { at: [8, 25.6], label: 'chồng hòm', action: 'Gõ thử hòm gỗ', sound: 'go', line: { who: 'chi-nuoi', text: 'Hòm rỗng cả rồi. Mong lắm thuyền gạo kia!' } },
  ],
  steps: [
    { kind: 'film', shots: [{ from: [4, 13, -116], to: [12, 8, -124], look: [74, 0, -146], lookTo: [62, 0, -146], seconds: 7 }] },
    {
      kind: 'errand', goal: 'Mang nước và củi lên bếp trại',
      home: { at: [7, 3], label: 'bến thuyền', leave: { who: 'chi-nuoi', text: 'Bếp ở trên này cơ, cháu ơi!' } },
      spots: [
        { at: [5, 18.4], label: 'bếp trại', load: 'nuoc', action: 'Đặt gánh nước', line: { who: 'chi-nuoi', text: 'Nước ngọt đây rồi! Còn bó củi nữa nhé.' } },
        { at: [1.3, 17.6], label: 'bếp trại', load: 'cui', action: 'Đặt bó củi', stand: { at: [2.6, 17.1], rot: 0, aim: [2.6, 18.4] }, work: { tool: 'quat', need: 5, word: 'Quạt bếp' }, set: { bep: 1 } },
      ],
    },
    {
      kind: 'talk', at: 'luc',
      lines: [
        { who: 'luc', text: 'Em cũng ra đây à? Ăn cơm chưa?' },
        { who: 'chi-nuoi', text: 'Trận trước ta thua, ai cũng buồn, bỏ cả cơm.' },
        { who: 'bac-lai', text: 'Thuyền chiến của giặc đi qua mất rồi. Nhưng khoan hãy buồn.' },
        { who: 'bac-lai', text: 'Thuyền chiến đi trước, thì thuyền gạo phải theo sau!' },
      ],
    },
    {
      kind: 'talk', at: [15, 19], atLabel: 'lều tướng quân',
      lines: [
        { who: 'khanh-du', text: '"Xin hoãn cho vài ba ngày, để tôi lập công chuộc tội."', source: 'Đại Việt sử ký toàn thư', cam: { from: [12, 3, 23], look: [18, 2.4, 17] } },
      ],
    },
    {
      kind: 'talk', at: [-15, 12], atLabel: 'vách đá', go: { luc: [-18, 8.5], 'bac-lai': [-14, 8] },
      lines: [
        { who: 'luc', text: 'Sao thuyền kia chìm thấp thế nhỉ?' },
        { who: 'bac-lai', text: 'Vì chở đầy gạo. Đi chậm, thuyền chiến lại bỏ đi trước mất rồi.' },
      ],
    },
    {
      kind: 'choose', question: 'Đâu là đoàn thuyền chở gạo?', cam: { from: [-17, 15, 14], look: [10, 0, -120] },
      options: [
        { text: 'Đoàn thuyền nhỏ, đi tản mát', look: { from: [-40, 10, -104], look: [-52, 0, -146] }, reply: { who: 'bac-lai', text: 'Thuyền đánh cá đấy! Nhìn mép nước xem, thuyền nào nặng hơn?' } },
        { text: 'Đoàn thuyền chìm thấp, ít lính', look: { from: [24, 8, -130], look: [64, 0, -146] }, right: true, reply: { who: 'bac-lai', text: 'Tinh mắt lắm! Nặng thế kia chỉ có thể là gạo.' } },
        { text: 'Đoàn thuyền nổi cao, đông lính', look: { from: [0, 13, -150], look: [0, 0, -205] }, reply: { who: 'bac-lai', text: 'Thuyền chiến đấy! Nhìn mép nước xem, thuyền nào nặng hơn?' } },
      ],
    },
    {
      kind: 'talk', cam: { from: [5, 5.5, -14], look: [0, 0.4, -26] }, put: { em: { at: [0, 20] } },
      board: { em: { on: 'thuyen', seat: [0, -0.35, 2.1], row: 'sao' }, luc: { on: 'thuyen', seat: [0, -0.3, -2], row: 'cheo' } }, hide: ['bac-lai'],
      lines: [
        { who: 'luc', text: 'Em dò đá, anh chèo. Hai anh em mình đi trước!', cam: { from: [16, 3.4, -7], look: [10.5, 0.4, -12] } },
        { who: 'bac-lai', text: 'Đằng sau cứ bám theo cái nón kia mà đi!', cam: { from: [16, 3.4, -7], look: [10.5, 0.4, -12] } },
      ],
    },
    {
      kind: 'steer', goal: 'Dò đá ngầm, đưa thuyền qua khe', boat: 'thuyen', from: [0, -28], toZ: -112, half: 11, speed: 6.4, rocks: REEFS, limit: 45, set: { luong: 0.35 },
      bump: { who: 'luc', text: 'Chạm đá rồi! Để anh chống lùi.' },
      late: { who: 'luc', text: 'Thuyền gạo lọt mất rồi. Mình đi lại từ đầu khe!' },
    },
    {
      kind: 'work', goal: 'Phất nón báo cho thuyền ta', set: { nonLuc: 0 }, tween: 0.1, cam: { from: [2.6, 1.9, -119.4], look: [-0.2, 0.7, -112.6] },
      work: { tool: 'non', need: 4, word: 'Phất nón' },
    },
    {
      kind: 'film', set: { nonLuc: 1 }, tween: 0.1,
      shots: [
        { from: [7, 5, -120], to: [4, 3.6, -120], look: [0, 1, -112], seconds: 3.5, set: { luong: 0.75 }, sound: 'trong' },
        { from: [4, 20, -96], to: [22, 15, -108], look: [30, 0, -135], lookTo: [44, 0, -138], seconds: 7, set: { ra: 1, luong: 1 }, sound: 'trong' },
        { from: [28, 9, -126], to: [33, 6, -127], look: [48, 0, -143], seconds: 6, set: { nghieng: 1, thoc: 1 }, sound: 'nuoc' },
        { from: [6.4, 3.4, -116.4], to: [5, 2.6, -115.6], look: [1, 0, -113.4], seconds: 3.6, set: { roi: 1 }, sound: 'nuoc' },
      ],
    },
    {
      kind: 'choose', question: 'Một người lính Nguyên rơi xuống nước. Em làm gì?', cam: { from: [5, 2.6, -115.6], look: [1, 0, -113.4] },
      options: [
        { text: 'Chìa sào ra cho người ấy', right: true, reply: { who: 'luc', text: 'Nắm chắc nhé! Anh ghìm thuyền cho.' } },
        { text: 'Gọi anh Lực cùng kéo', right: true, reply: { who: 'luc', text: 'Anh thấy rồi! Hai anh em mình kéo.' } },
      ],
    },
    {
      kind: 'work', goal: 'Kéo người ấy lên thuyền', aim: [1.7, 0, -113.6],
      work: { tool: 'keo', need: 4, word: 'Kéo lên', value: 'vot', cam: { from: [4.8, 2.4, -116.4], look: [0.5, 0.2, -113.2] } },
    },
    { kind: 'talk', cam: { from: [4.8, 2.4, -116.4], look: [0, 0.4, -112.6] }, lines: [{ who: 'luc', text: 'Lên thuyền rồi thì cũng là người đi sông cả.' }] },
    {
      kind: 'film',
      shots: [
        { from: [2, 6, -110], to: [0, 4.6, -112], look: [-4, 2.4, -121], seconds: 5.5, line: { who: 'chim', text: 'Đó là tướng Trần Khánh Dư. Ông vừa cắt đường tiếp tế của địch.' } },
      ],
    },
    {
      kind: 'film', board: { em: null, luc: null }, put: { em: { at: cityAt(-20, 24) } },
      shots: [
        { from: cityV(3, 9, 30), to: cityV(1.4, 3.4, 21), look: cityV(0, 1.6, 0), seconds: 6, caption: 'Thăng Long, đầu năm 1288' },
        { from: cityV(-2.4, 2.1, 9.2), to: cityV(-2.8, 2, 9.5), look: cityV(-5.3, 1.3, 13.4), seconds: 3.6, sound: 'go' },
      ],
    },
    {
      kind: 'work', who: 'linh-doi', goal: 'Theo người lính Nguyên tìm đồ ăn: mở chum', put: { 'linh-doi': { at: cityAt(3.8, 8), rot: PI / 2 } },
      cam: { from: cityV(2.8, 2.5, 5.2), look: cityV(4.4, 0.85, 8) }, work: { tool: 'keo', need: 2, word: 'Mở chum', value: 'chum', cam: { from: cityV(2.8, 2.5, 5.2), look: cityV(4.4, 0.85, 8) } },
    },
    {
      kind: 'work', who: 'linh-doi', goal: 'Chum rỗng. Giở vung nồi xem!', put: { 'linh-doi': { at: cityAt(-3.85, 0), rot: -PI / 2 } },
      cam: { from: cityV(-2.6, 2.1, 2.7), look: cityV(-4.5, 0.75, 0) }, work: { tool: 'keo', need: 2, word: 'Giở vung', value: 'noi', cam: { from: cityV(-2.6, 2.1, 2.7), look: cityV(-4.5, 0.75, 0) } },
    },
    {
      kind: 'work', who: 'linh-doi', goal: 'Nồi còn dính ít cơm cháy. Tìm nước nào!', put: { 'linh-doi': { at: cityAt(3, -7), rot: PI / 2 } },
      cam: { from: cityV(2.6, 2.9, -3.7), look: cityV(4.1, 0.75, -7) }, work: { tool: 'keo', need: 2, word: 'Dỡ ván', value: 'gieng', cam: { from: cityV(2.6, 2.9, -3.7), look: cityV(4.1, 0.75, -7) } },
    },
    {
      kind: 'film', put: { 'linh-doi': { at: cityAt(-4.8, -7), rot: 0.9 } }, set: { com: 1 }, tween: 0,
      shots: [
        { from: cityV(3, 3, -5), to: cityV(3.4, 2.5, -5.4), look: cityV(4.4, 0.7, -7), seconds: 3, caption: 'Giếng cũng bị lấp' },
        { from: cityV(-0.4, 2.3, -3.6), to: cityV(-0.9, 2, -4), look: cityV(-3.9, 1, -6.4), seconds: 6, line: { who: 'chim', text: 'Vào được kinh thành, mà không có ai, không có gì ăn.' } },
      ],
    },
    {
      kind: 'talk', at: 'linh-kinh', show: ['linh-kinh'], board: { em: null, luc: null }, put: { em: { at: [4, 34], rot: PI }, luc: { at: [4.5, 23], rot: -0.6 } }, yaw: 0,
      lines: [
        { who: 'linh-kinh', text: 'Đói quá, chúng đốt phá rồi kéo nhau về Vạn Kiếp!' },
        { who: 'chi-nuoi', text: 'Đánh nhau mà quên bữa cơm thì thua chắc!' },
      ],
    },
    {
      kind: 'talk',
      lines: [
        { who: 'luc', text: 'Tướng cầm đầu đoàn thuyền gạo tên là Trương Văn Hổ.' },
        { who: 'luc', text: 'Mất gạo, Thoát Hoan phải chia quân tìm đường về nước.' },
      ],
    },
    {
      kind: 'panel',
      panel: { kind: 'card', title: 'Hai cuốn sách, hai con số', text: 'Sách sử của ta và của nhà Nguyên ghi khác nhau về số lương bị mất ở Vân Đồn.', question: 'Theo em, vì sao sách sử hai bên lại chép khác nhau?' },
    },
    { kind: 'film', shots: [{ from: [36, 7, -124], to: [40, 24, -128], look: [42, -0.4, -137], seconds: 6, caption: 'Hết gạo, quân Nguyên tìm đường về' }] },
  ],
}

// ---------------------------------------------------------------- Sông Bạch Đằng, hồi 3 và 4
const HIGH = 2.6
const riverGround = (x: number, z: number) => {
  const a = Math.abs(x)
  let y = mix(-3.2, -0.25, smooth((a - 10) / 4))
  y = mix(y, 2.8, smooth((a - 27) / 8))
  return y + 5 * smooth((11 - Math.hypot(x + 45, z + 8)) / 8)
}

function river(kit: Kit) {
  for (const [x, z, s] of [[-62, -60, 1.3], [-74, -20, 1.2], [60, -66, 1.4], [70, -30, 1.1], [64, 40, 1.2], [-66, 56, 1.2], [-52, -110, 1.5], [54, -118, 1.5], [82, 90, 1.4], [-82, 110, 1.5]] as const) kit.karst(x, z, { s })
  kit.range({ z: -200, n: 12, h: 34, color: '#7f8f97', spread: 380 })
  kit.forest('broad', { x: 54, z: 0, w: 16, d: 150 }, 80)
  kit.forest('broad', { x: -64, z: 20, w: 16, d: 130 }, 60)
  kit.forest('bamboo', { x: -48, z: 62, w: 12, d: 20 }, 18)
  const stakes = [kit.stakes(-20.5, -6, { w: 11, d: 74, n: 150, h: 2 }), kit.stakes(20.5, -6, { w: 11, d: 74, n: 150, h: 2 })]
  return stakes
}

/** Hai quãng cọc phải phủ cỏ: chỗ em đứng, và từ đâu tới đâu. */
const GRASS: { at: XZ; z: [number, number] }[] = [{ at: [-26.8, 12], z: [3, 31] }, { at: [-26.8, -4], z: [-34, 3] }]
/** Bàn cát của Trần Quốc Tuấn trên gò. */
const SAND: XZ = [-43.4, -7]

const baiCoc: Chapter = {
  id: 'rung-coc', title: 'Rừng cọc dưới nước', when: 'Mùa xuân năm 1288',
  brief: {
    where: 'bãi sông Bạch Đằng', photo: 'cam-coc',
    before: 'Mất thuyền lương, quân Nguyên đói và mệt. Họ tìm đường về nước theo hai ngả: đường bộ và đường sông Bạch Đằng.',
    now: 'Trần Quốc Tuấn chỉ huy quân ta. Ông cho cắm cọc gỗ xuống sông để chặn thuyền lớn, như Ngô Quyền từng làm năm 938.',
    task: 'Xem bàn kế, đo nước, chọn chỗ cắm cọc, kéo gỗ, rồi phủ cỏ giấu trận địa.',
    words: [
      { word: 'Trần Quốc Tuấn', means: 'Còn gọi là Trần Hưng Đạo, vị tướng tài của nhà Trần.' },
      { word: 'Thủy triều', means: 'Nước biển dâng rồi rút mỗi ngày, kéo nước cửa sông theo.' },
      { word: 'Luồng', means: 'Chỗ sông sâu, thuyền lớn đi được.' },
      { word: 'Ngô Quyền', means: 'Người thắng quân Nam Hán trên sông Bạch Đằng, năm 938.' },
    ],
    map: { here: 'bach-dang', caption: 'Đường quân Nguyên rút về', routes: [[[106.36, 21.22], [106.55, 21.5], [106.76, 21.86]], [[106.4, 21.1], [106.65, 21.0], [106.74, 20.94]]] },
  },
  closing: { done: 'Rừng cọc đã nằm kín dưới mặt sông.', ask: 'Nhưng kị binh địch đang tới. Làm sao chặn lại?' },
  world: { style: 'dong-ho', time: 'day', weather: 'mist', ground: 'mud', spawn: [-36, 31], bounds: 52, terrain: { water: true, shape: riverGround, minY: -0.8 } },
  player: EM, yaw: -0.6,
  people: [
    { id: 'ba-nuoc', name: 'Bà hàng nước', at: [-38, 20], rot: 0.6, look: BA },
    { id: 'doi-truong', name: 'Người đội trưởng', at: [-26, 10], rot: 0, look: { ...LINH_TAY_KHONG, hat: 'helmet' } },
    { id: 'chu-do', name: 'Chú Đô', at: [-31, -6], rot: 0.8, look: DO },
    { id: 'tho-deo', name: 'Bác thợ đẽo', at: [-28, -10], rot: 0.5, look: { top: '#7E6A55', bottom: '#4A3B30', hat: 'turban' } },
    { id: 'luc', name: 'Anh Lực', at: [-27.5, 1.6], rot: 1.2, look: LUC },
    { id: 'gay', name: 'Trần Quốc Tuấn', at: [-45.1, -7], rot: PI / 2, look: { top: '#6B5230', bottom: '#3A2F26', hat: 'crown', robe: true, hold: 'staff' } },
    { id: 'giap1', name: '', at: [-46.4, -9.9], rot: 1.4, look: { ...LINH, hat: 'helmet' } },
    { id: 'giap2', name: '', at: [-46.4, -4.1], rot: 1.4, look: { ...LINH, hat: 'helmet' } },
  ],
  start: { vot: 0, nen: 0, phu1: 0, phu2: 0, sa: 0, ban: 0, chen: 0, co: 0, la: 0, chao: 0, trieu: 0, coc: 0, cocA: 0, cocB: 0, keo: 0, mua: 0, nonLuc: 1, nonEm: 0, nguoi: 1 },
  build(kit, three, stage) {
    const stakes = river(kit)
    const a = kit.stakes(0, -8, { w: 10, d: 12, n: 24, h: 2 })
    const b = kit.stakes(-34, 8, { w: 4, d: 14, n: 16, h: 2 })
    kit.stall(-40, 17.4, { rot: 0.6, color: '#a98a55' })
    kit.smoke(-37, 18, { y: 0.6, s: 0.4 })
    // Đống gỗ lim, gỗ táu
    for (let i = 0; i < 12; i++) {
      const log = kit.cyl(0.17, 0.22, 5, i % 3 ? '#6b4a32' : '#80593a', 8)
      log.rotation.set(PI / 2, 0, 0.12 * ((i % 3) - 1))
      kit.add(log, -33.5 + (i % 5) * 0.5, -15 + Math.floor(i / 5) * 0.3, 0.2 + Math.floor(i / 5) * 0.4)
    }
    kit.block(-32.5, -12.5, 2.2)
    const men = [
      kit.crowd({ x: -20, z: -24, w: 12, d: 22 }, 52, { ...DAN, hat: 'turban' }, { pose: 'cheer' }),
      kit.crowd({ x: -20, z: 26, w: 11, d: 14 }, 34, DAN, { pose: 'cheer', rot: PI }),
      kit.crowd({ x: 21, z: 0, w: 11, d: 60 }, 80, DAN, { rot: -PI / 2, pose: 'cheer' }),
    ]
    const pull = kit.crowd({ x: -31.5, z: 3.4, w: 6, d: 1.8 }, 9, { ...DAN, hat: 'turban' }, { rot: PI / 2, pose: 'fight' })
    for (const [x, z] of [[-13.4, -4], [-32, 13], [-20, -13]] as const) {
      const pole = kit.add(kit.cyl(0.07, 0.07, 3.6, '#c9a26a', 6), x, z)
      for (let i = 0; i < 6; i++) {
        const mark = kit.cyl(0.09, 0.09, 0.14, i % 2 ? '#a62c2b' : '#f0e4c8', 6)
        mark.position.y = 0.5 + i * 0.5
        pole.add(mark)
      }
    }
    const post = new three.Group()
    const trunk = kit.cyl(0.2, 0.24, 5.2, '#75502f', 9)
    const tip = kit.cone(0.2, 0.7, '#d9b483', 9)
    tip.position.y = 5.2
    post.add(trunk, tip)
    kit.root.add(post)
    // Cây cọc gác trên giá để đẽo, đầu nhọn dần theo từng nhát rìu
    const bench = new three.Group()
    const raw = kit.cyl(0.17, 0.17, 3.2, '#75502f', 9)
    raw.rotation.z = -PI / 2
    raw.position.set(-3, 0.62, 0)
    const point = kit.cone(0.17, 0.75, '#d9b483', 9)
    point.rotation.z = -PI / 2
    point.position.set(0.18, 0.62, 0)
    bench.add(raw, point)
    for (const x of [-2.6, -0.4])
      for (const k of [-1, 1]) {
        const leg = kit.cyl(0.05, 0.05, 0.85, '#5d4330', 6)
        leg.position.set(x, 0, 0.32 * k)
        leg.rotation.x = -0.45 * k
        bench.add(leg)
      }
    kit.add(bench, -30, -9)
    kit.block(-31.6, -9, 0.7)
    // Dây chão kéo gỗ, và cọc chống ngắn
    const rope = kit.cyl(0.03, 0.03, 1, '#c4a063', 6)
    kit.root.add(rope)
    const prop = new three.Group().add(kit.cyl(0.1, 0.12, 1.5, '#80593a', 9))
    kit.root.add(prop)
    const scout = new three.Group().add(kit.boat(0, 0, { kind: 'sampan', crew: 4, s: 1.1 }))
    kit.root.add(scout)
    const N = 500
    const drops = new three.BufferGeometry().setAttribute('position', new three.Float32BufferAttribute(new Float32Array(N * 6), 3))
    const rain = new three.LineSegments(drops, new three.LineBasicMaterial({ color: '#dfe9ee', transparent: true, opacity: 0.55 }))
    rain.frustumCulled = false
    kit.root.add(rain)
    const rs = Array.from({ length: N }, () => [-26 + (kit.rand() - 0.5) * 36, kit.rand() * 14, 4 + (kit.rand() - 0.5) * 36] as const)
    const dep = drops.attributes.position as THREE.BufferAttribute
    // Vệt rong, hà bám ghi lại mực nước cao nhất trên từng cột đo
    for (const [x, z, y] of [[-13.4, -4, 2.7], [-32, 13, 0.25], [-20, -13, 1.9]] as const) {
      kit.add(kit.cyl(0.1, 0.1, 0.34, '#4f7a4a', 8), x, z, y)
      for (let i = 0; i < 5; i++) kit.add(kit.cone(0.035, 0.05, '#e6e0cf', 5), x + Math.cos(i * 1.3) * 0.1, z + Math.sin(i * 1.3) * 0.1, y - 0.1 - i * 0.05)
    }
    footprints(kit, three, stage, '#6e5a3c')
    // Cỏ phủ lên cọc, mọc dần theo từng nhịp ôm phủ
    const blade = new three.ConeGeometry(0.075, 1, 4).translate(0, 0.5, 0)
    const patches = GRASS.map(({ z: [a, b] }) => {
      const N = 620
      const mesh = new three.InstancedMesh(blade, kit.mat('#93a157'), N)
      mesh.userData.net = 'hat'
      mesh.frustumCulled = false
      kit.root.add(mesh)
      const seeds = Array.from({ length: N }, () => {
        const x = -26 + kit.rand() * 11.4
        const z = a + kit.rand() * (b - a)
        return { x, z, y: kit.height(x, z), h: 1.5 + kit.rand() * 1.1, lean: (kit.rand() - 0.5) * 0.7, late: kit.rand() }
      })
      return { mesh, seeds, now: -1 }
    })
    const gm = new three.Matrix4()
    const gq = new three.Quaternion()
    const ge = new three.Euler()
    // Con cò đậu trên đầu cọc phủ cỏ
    const egret = new three.Group()
    const perch = kit.cyl(0.13, 0.16, 2.3, '#75502f', 8)
    const bird = new three.Group()
    const body = kit.cone(0.13, 0.5, '#ffffff', 9)
    body.rotation.x = PI / 2 - 0.4
    body.position.set(0, 0.42, -0.2)
    const neck = kit.cyl(0.03, 0.045, 0.42, '#ffffff', 7)
    neck.position.set(0, 0.54, 0.14)
    const beak = kit.cone(0.025, 0.24, '#e0a526', 6)
    beak.rotation.x = PI / 2
    beak.position.set(0, 0.92, 0.16)
    bird.add(body, neck, beak)
    for (const k of [-1, 1]) {
      const leg = kit.cyl(0.012, 0.012, 0.36, '#3a3431', 5)
      leg.position.set(0.05 * k, 0, 0)
      bird.add(leg)
    }
    bird.scale.setScalar(1.5)
    egret.add(perch, bird)
    kit.add(egret, -18.6, 9.4)
    // Lều chỉ huy và bàn cát
    const [sx, sz] = SAND
    const tent = new three.Group()
    for (const x of [-1.7, 1.7])
      for (const z of [-2.3, 2.3]) {
        const post = kit.cyl(0.07, 0.08, 2.7, '#6b4a32', 7)
        post.position.set(x, 0, z)
        tent.add(post)
      }
    const roof = kit.cone(3.9, 1.5, '#b23a28', 4)
    roof.rotation.y = PI / 4
    roof.scale.set(0.78, 1, 1)
    roof.position.y = 2.65
    tent.add(roof)
    kit.add(tent, sx - 3.6, sz)
    const table = new three.Group()
    table.add(kit.box(1.5, 0.1, 2.4, '#8a6a42'))
    table.children[0]!.position.y = 0.72
    const sand = kit.box(1.36, 0.05, 2.26, '#e2c98f')
    sand.position.y = 0.82
    table.add(sand)
    for (const x of [-0.62, 0.62])
      for (const z of [-1.05, 1.05]) {
        const leg = kit.box(0.1, 0.72, 0.1, '#6b4a32')
        leg.position.set(x, 0, z)
        table.add(leg)
      }
    // Nhìn từ phía em: bên trái là Thăng Long, bên phải là cửa Bạch Đằng
    const bend: [number, number][] = [[0.1, 1.1], [0.02, 0.6], [-0.12, 0.1], [0.05, -0.45], [0.02, -1.1]]
    bend.slice(1).forEach(([x, z], i) => {
      const [ax, az] = bend[i]!
      const w = kit.box(0.17, 0.02, Math.hypot(x - ax, z - az) + 0.08, '#5b97a8')
      w.position.set((x + ax) / 2, 0.862, (z + az) / 2)
      w.rotation.y = Math.atan2(x - ax, z - az)
      table.add(w)
    })
    const fort = kit.box(0.26, 0.1, 0.26, '#c9973f')
    fort.position.set(0.2, 0.87, 0.78)
    table.add(fort)
    const token = (color: string) => {
      const g = new three.Group().add(kit.cyl(0.05, 0.065, 0.05, color, 9), kit.cone(0.045, 0.14, color, 9))
      g.children[1]!.position.y = 0.05
      table.add(g)
      return g
    }
    // Mỗi quân có ba chỗ: lúc đầu, khi ta rút, khi ta khép lại
    const pieces = Array.from({ length: 6 }, (_, i) => [
      { g: token('#c43720'), to: [[0.12 + (i % 3) * 0.13, 0.95 - Math.floor(i / 3) * 0.36], [0.5, 0.9 - i * 0.16], [i % 2 ? 0.3 : -0.24, -0.45 - Math.floor(i / 2) * 0.24]] },
      { g: token('#23282d'), to: [[-0.52, 0.9 - i * 0.13], [0.1 + (i % 3) * 0.11, 0.92 - Math.floor(i / 3) * 0.26], [0.03 + (i % 2) * 0.06, -0.38 - i * 0.12]] },
    ]).flat()
    const cup = kit.cyl(0.1, 0.06, 0.09, '#efe7d4', 12)
    const sip = kit.cyl(0.085, 0.085, 0.01, '#7fb3bf', 12)
    sip.position.y = 0.075
    cup.add(sip)
    cup.position.set(0.5, 0.87, -0.95)
    table.add(cup)
    kit.add(table, sx, sz)
    kit.block(sx, sz, 1)
    const pointing = { R: new three.Vector3(-0.1, 1.02, 0.72), bend: { x: 0.3, y: 0, z: 0 } }
    return (t, dt, v) => {
      const sa = v.sa ?? 0
      for (const p of pieces) {
        const i = Math.min(1, Math.floor(sa))
        const k = smooth(sa - i)
        p.g.position.set(mix(p.to[i]![0]!, p.to[i + 1]![0]!, k), 0.865 + Math.sin(k * PI) * 0.06, mix(p.to[i]![1]!, p.to[i + 1]![1]!, k))
      }
      cup.visible = (v.chen ?? 0) > 0.5
      sip.rotation.set(Math.sin(t * 4) * 0.12, 0, Math.cos(t * 3.4) * 0.12)
      const general = stage.people?.get('gay')
      if (general) {
        if ((v.ban ?? 0) > 0.5) {
          pointing.R.x = -0.1 + Math.sin(t * 1.3) * 0.28
          general.userData.act = pointing
        } else if (general.userData.act === pointing) delete general.userData.act
      }
      patches.forEach((p, i) => {
        const goal = v[`phu${i + 1}`] ?? 0
        const k = p.now < 0 ? 0 : p.now + (goal - p.now) * Math.min(1, dt * 3)
        if (Math.abs(k - p.now) < 0.0005) return
        p.now = k
        p.mesh.visible = k > 0.01
        p.seeds.forEach((g, j) => {
          const up = smooth(k * 1.6 - g.late * 0.6)
          gq.setFromEuler(ge.set(g.lean, g.late * 6, g.lean))
          gm.compose(new three.Vector3(g.x, g.y, g.z), gq, new three.Vector3(1.2, g.h * up + 0.001, 1.2))
          p.mesh.setMatrixAt(j, gm)
        })
        p.mesh.instanceMatrix.needsUpdate = true
      })
      const land = v.co ?? 0
      egret.visible = land > 0.01
      bird.position.set(mix(5, 0, smooth(land)), 2.3 + mix(5, 0, smooth(land)), 0)
      kit.tide = (v.trieu ?? 0) * HIGH
      stakes.forEach((s) => (s.visible = (v.coc ?? 0) > 0.5))
      a.visible = (v.cocA ?? 0) > 0.5
      b.visible = (v.cocB ?? 0) > 0.5
      const people = (v.nguoi ?? 1) > 0.5 && kit.tide < 0.5
      men.forEach((m) => (m.visible = people))
      pull.visible = people
      // Kéo cây gỗ từ bờ xuống bãi, rồi dựng đứng lên
      const k = v.keo ?? 0
      const x = mix(-29, -21.5, smooth(k / 0.7))
      post.position.set(x, kit.height(x, 3.4) + mix(0.3, -0.9, smooth((k - 0.7) / 0.3)), 3.4)
      post.rotation.z = -mix(1.42, 0.12, smooth((k - 0.6) / 0.4))
      pull.position.x = -31.5 + smooth(k / 0.7) * 5
      point.scale.set(1, mix(0.12, 1, v.vot ?? 0), 1)
      rope.visible = (v.chao ?? 0) > 0.5
      if (rope.visible) {
        post.updateMatrixWorld(true)
        const a = post.localToWorld(new three.Vector3(0, 4.6, 0))
        const b = new three.Vector3(-15, 0.75, 3.4)
        rope.position.copy(a)
        rope.scale.y = a.distanceTo(b)
        rope.quaternion.setFromUnitVectors(new three.Vector3(0, 1, 0), b.sub(a).normalize())
      }
      scout.visible = (v.la ?? 0) > 0.005 && (v.la ?? 0) < 0.995
      scout.position.set(Math.sin((v.la ?? 0) * 5) * 1.5, kit.tide, mix(-78, 62, v.la ?? 0))
      prop.visible = k > 0.98
      prop.position.set(-20.6, kit.height(-20.6, 4.45) - 0.5 - 0.3 * (v.nen ?? 0), 4.45)
      rain.visible = (v.mua ?? 0) > 0.1
      if (rain.visible) {
        rs.forEach(([rx, h, rz], i) => {
          const y = ((((h - t * 15) % 14) + 14) % 14) - 0.5
          dep.setXYZ(i * 2, rx, y, rz)
          dep.setXYZ(i * 2 + 1, rx + 0.05, y + 0.55, rz)
        })
        dep.needsUpdate = true
      }
    }
  },
  ready(stage, three) {
    wearHat(stage, three, stage.people.get('luc')!, 'nonLuc')
    wearHat(stage, three, stage.player, 'nonEm', 0.06)
    stage.people.get('gay')!.userData.still = true
  },
  things: [
    { at: [-39, 18.8], label: 'quán nước', action: 'Xin bát nước', sound: 'nuoc', line: { who: 'ba-nuoc', text: 'Uống đi cháu, rồi ra giúp mọi người.' } },
    { at: [-30.4, -13.4], label: 'đống gỗ', action: 'Gõ thử thân gỗ', sound: 'go', line: { who: 'chu-do', text: 'Nghe chắc chưa? Gỗ này ngâm nước rất bền.' } },
  ],
  steps: [
    { kind: 'film', sound: 'go', shots: [{ from: [-50, 16, 46], to: [-34, 9, 30], look: [-12, 0, -10], lookTo: [-20, 0, -14], seconds: 7, sound: 'go' }] },
    {
      kind: 'talk', at: 'ba-nuoc',
      lines: [
        { who: 'ba-nuoc', text: 'Vị tướng kia hỏi bà mãi về con nước.', cam: { from: [-36, 9.6, 1], look: [-45, 8.6, -7] } },
        { who: 'ba-nuoc', text: 'Bà bảo: hỏi cháu này này, nó rành luồng lạch nhất!' },
        { who: 'chim', text: 'Người ta kể rằng chính bà đã mách con nước cho Trần Quốc Tuấn.' },
      ],
    },
    {
      kind: 'errand', goal: 'Bưng nước lên lều chỉ huy', home: { at: [-36.6, 19.4], label: 'quán nước', leave: { who: 'ba-nuoc', text: 'Khéo đổ! Trên lều đang khát nước đấy.' } },
      spots: [{ at: [-42, -6.2], label: 'lều chỉ huy', load: 'bat', item: 'bát nước', action: 'Đặt bát nước lên bàn', gone: true, set: { chen: 1 } }],
    },
    {
      kind: 'film', put: { em: { at: [-41.7, -5.4], rot: -PI / 2 }, 'doi-truong': { at: [-42.2, -9], rot: -0.9 } }, set: { ban: 1, chen: 1 }, tween: 0,
      shots: [
        { from: [-39.2, 10.6, -4], to: [-39.8, 10.2, -5], look: [-44, 8.5, -7], seconds: 3.5 },
        { from: [-41.3, 10.3, -7], to: [-41.5, 10.1, -7], look: [-43.5, 8.5, -7], seconds: 5, set: { sa: 1 }, sound: 'go', caption: 'Ta rút khỏi Thăng Long' },
        { from: [-41.5, 10.1, -7], to: [-41.7, 9.9, -7.5], look: [-43.5, 8.5, -7.3], seconds: 5, set: { sa: 2 }, sound: 'go', caption: 'Rồi khép lại ở Bạch Đằng' },
      ],
    },
    {
      kind: 'panel', cam: { from: [-39.8, 10.2, -5], look: [-44, 8.5, -7] },
      panel: { kind: 'card', title: 'Chuyện mùa đông năm 1287', text: 'Vua Trần Nhân Tông hỏi: "Giặc tới thì làm thế nào?" Trần Quốc Tuấn đáp: "Năm nay đánh giặc nhàn."', source: 'Đại Việt sử ký toàn thư, dịch ý' },
    },
    {
      kind: 'choose', question: 'Vì sao ông nói đánh giặc nhàn?', cam: { from: [-39.8, 10.2, -5], look: [-44, 8.5, -7] },
      options: [
        { text: 'Vì giặc ít', reply: { who: 'doi-truong', text: 'Ít đâu! Nhìn quân đen trên bàn cát kia kìa.' } },
        { text: 'Vì ta đã tập trận, giấu lương', right: true, reply: { who: 'doi-truong', text: 'Quân luyện hai năm rồi. Ông bảo: cốt tinh, không cốt nhiều.' } },
        { text: 'Vì giặc sắp tự về', reply: { who: 'doi-truong', text: 'Chúng đi cả nghìn dặm tới đây, đời nào tự về!' } },
      ],
    },
    {
      kind: 'talk', at: 'doi-truong', put: { 'doi-truong': { at: [-26, 10], rot: 0 } }, set: { ban: 0 },
      lines: [
        { who: 'doi-truong', text: 'Thuyền giặc to, đáy sâu. Thuyền ta nhỏ, đáy nông.' },
        { who: 'doi-truong', text: 'Cọc phải ngập khi nước lên, và nhô ra khi nước xuống.' },
      ],
    },
    {
      kind: 'errand', goal: 'Đo nước ở ba nơi',
      spots: [
        { at: [-15, -3], label: 'mép luồng sâu', action: 'Đọc cột đo nước', line: { who: 'doi-truong', text: 'Chỗ này nước xuống hết mà vẫn sâu quá đầu.' } },
        { at: [-31, 11], label: 'bãi cao', action: 'Đọc cột đo nước', line: { who: 'doi-truong', text: 'Chỗ này nước lên cũng chỉ tới mắt cá.' } },
        { at: [-21, -11], label: 'bãi triều cạnh luồng', action: 'Đọc cột đo nước', line: { who: 'doi-truong', text: 'Chỗ này lúc thì ngập, lúc thì trơ bùn.' } },
      ],
    },
    {
      kind: 'choose', question: 'Em chọn cắm cọc ở đâu?', set: { trieu: 0, cocA: 0, cocB: 0 }, cam: { from: [-48, 17, 30], look: [-10, 0, -4] }, put: { em: { at: [-37, 24], rot: 2 } },
      options: [
        {
          text: 'Giữa luồng sâu', reply: { who: 'doi-truong', text: 'Nước rút rồi mà cọc vẫn chìm. Thuyền giặc đi qua dễ quá!' },
          look: { from: [-24, 15, 14], look: [0, -1, -6] },
          film: [{ from: [-22, 13, 14], to: [-14, 8, 6], look: [0, -1, -8], seconds: 4, set: { cocA: 1 }, caption: 'Nước xuống hết' }],
        },
        {
          text: 'Trên bãi cao', reply: { who: 'doi-truong', text: 'Nước lên mà cọc vẫn lộ. Địch thấy ngay từ xa!' },
          look: { from: [-20, 10, 26], look: [-34, 2, 8] },
          film: [{ from: [-18, 9, 22], to: [-22, 6, 16], look: [-33, 2.4, 8], seconds: 5, set: { cocB: 1, trieu: 1 }, caption: 'Nước lên' }],
        },
        {
          text: 'Bãi triều hai bên luồng', right: true, reply: { who: 'doi-truong', text: 'Nước lên thì giấu, nước xuống thì nhô. Đúng chỗ này!' },
          look: { from: [-36, 13, 16], look: [-20, 0, -14] },
          film: [
            { from: [-36, 13, 22], to: [-32, 9, 14], look: [-18, 0, -10], seconds: 4, set: { coc: 1 }, sound: 'go' },
            { from: [-32, 9, 14], to: [-30, 7, 10], look: [-16, 0, -10], seconds: 4.5, set: { trieu: 1 }, caption: 'Nước lên' },
            { from: [-30, 7, 10], look: [-16, 0, -10], seconds: 4, set: { trieu: 0 }, caption: 'Nước xuống' },
          ],
        },
      ],
    },
    {
      kind: 'talk', at: 'chu-do', set: { cocA: 0, cocB: 0, coc: 1, trieu: 0 },
      lines: [
        { who: 'chu-do', text: 'Gỗ lim, gỗ táu trên rừng đấy! Nặng lắm!' },
        { who: 'chu-do', text: 'Làng chú hai mươi người khiêng một cây. Hò lên cho nhẹ nào!' },
        { who: 'tho-deo', text: 'Đầu này vót nhọn, đầu kia cắm sâu xuống bùn.' },
        { who: 'tho-deo', text: 'Cụ tổ bác kể, Ngô Quyền từng làm thế này rồi.' },
      ],
    },
    {
      kind: 'errand', goal: 'Đẽo nhọn đầu cọc',
      spots: [
        {
          at: [-30, -9], label: 'giá đẽo cọc', action: 'Cầm rìu', stand: { at: [-30, -8.25], rot: PI },
          work: { tool: 'riu', need: 6, word: 'Đẽo', value: 'vot', cam: { from: [-26.6, 2.3, -7], look: [-30, 0.85, -8.7] } },
          line: { who: 'tho-deo', text: 'Khéo tay đấy! Nhọn thế này là được rồi.' },
        },
      ],
    },
    {
      kind: 'errand', goal: 'Khiêng cọc và vác dây ra bãi',
      home: { at: [-29, -4.6], label: 'chỗ để cọc', leave: { who: 'chu-do', text: 'Để đây bùn lún mất. Nhấc lên nào!' } },
      helper: { id: 'chu-do', then: [-30.5, 6.5] },
      spots: [
        { at: [-28, 10], label: 'bãi cọc', load: 'coc', action: 'Hạ cọc xuống' },
        { at: [-27, 6], label: 'chỗ kéo gỗ', load: 'day', action: 'Đặt cuộn dây', line: { who: 'chu-do', text: 'Có dây rồi. Giờ thì kéo cây cuối cùng!' } },
      ],
    },
    { kind: 'talk', at: 'luc', set: { mua: 1 }, lines: [{ who: 'luc', text: 'Đội vào. Em mà ốm thì ai canh nước cho bọn anh?', set: { nonLuc: 0, nonEm: 1 } }] },
    {
      kind: 'rhythm', goal: 'Hò cùng mọi người, kéo cây gỗ cuối', word: 'Dô ta!', need: 7, period: 1.2, value: 'keo', pull: ['em', 'luc'], set: { chao: 1 }, tween: 0,
      put: { em: { at: [-16.6, 3.4], rot: -PI / 2 }, luc: { at: [-15.2, 3.4], rot: -PI / 2 } }, cam: { from: [-11.6, 3, 10.4], look: [-18, 0.5, 3.4] },
      miss: { who: 'chu-do', text: 'Ha ha, lỡ nhịp rồi! Hò lại nào!' },
    },
    {
      kind: 'work', goal: 'Nện cọc chống cho cây gỗ đứng vững', set: { chao: 0 }, tween: 0, put: { em: { at: [-20.6, 5.5], rot: PI }, luc: { at: [-23.4, 5.4], rot: 2 } },
      cam: { from: [-18.7, 1.5, 3.2], look: [-20.7, 0.2, 4.9] }, aim: [-20.6, 0.2, 4.45], work: { tool: 'vo', need: 5, word: 'Nện', value: 'nen' },
    },
    { kind: 'talk', set: { mua: 0 }, put: { em: { at: [-33, 6], rot: -1 }, luc: { at: [-34.6, 7.4], rot: 1.8 } }, lines: [{ who: 'luc', text: 'Đánh xong anh về đan nốt cho mẹ. Mẹ đan chậm lắm.' }] },
    {
      kind: 'film', set: { nguoi: 0 }, tween: 0, sound: 'mo', put: { 'doi-truong': { at: [-30, 5.6], rot: 1.4 } },
      shots: [{ from: [-27, 7, 2], to: [-24, 5, -4], look: [0, 0, -50], lookTo: [0, 0, -44], seconds: 4.5, set: { la: 0.24 } }],
    },
    { kind: 'talk', at: 'doi-truong', lines: [{ who: 'doi-truong', text: 'Thuyền dò đường của giặc! Cọc còn lộ, làm sao đây?' }] },
    {
      kind: 'choose', question: 'Che bãi cọc bằng cách nào?', set: { la: 0.24 }, tween: 0, cam: { from: [-38, 10, 20], look: [-14, 0, -12] },
      options: [
        {
          text: 'Chạy trốn hết', reply: { who: 'doi-truong', text: 'Bãi vắng tanh, cọc trơ ra. Nó ghé vào xem mất!' },
          film: [{ from: [-30, 5, 16], to: [-26, 4, 8], look: [-6, 0, -12], seconds: 4, set: { la: 0.5 } }],
        },
        {
          text: 'Đánh trống báo động', reply: { who: 'doi-truong', text: 'Nghe trống là nó quay đầu, về báo cho cả đoàn!' },
          film: [{ from: [-24, 6, -4], to: [-20, 7, -10], look: [0, 0, -50], lookTo: [0, 0, -74], seconds: 4, set: { la: 0.02 }, sound: 'trong' }],
        },
        { text: 'Phủ cỏ lên cọc', right: true, reply: { who: 'doi-truong', text: 'Phải rồi, phủ cỏ lên! Nhìn xa chỉ là bãi lau.' } },
      ],
    },
    {
      kind: 'errand', goal: 'Ôm cỏ phủ lên cọc, nhanh lên!', set: { la: 0.24 }, tween: 0, hide: ['doi-truong'], put: { luc: { at: [-29.4, 9.4], rot: 1.4 } },
      home: { at: [-31.5, 4], label: 'đống cỏ', leave: { who: 'luc', text: 'Đừng bỏ đấy! Thuyền tới nơi rồi.' } },
      spots: GRASS.map(({ at: [x, z] }, i) => ({
        at: [x, z] as XZ, label: i ? 'hàng cọc phía trên' : 'hàng cọc phía dưới', load: 'ra' as const, item: 'bó cỏ', action: 'Đặt bó cỏ', gone: true, stand: { at: [x + 0.3, z] as XZ, rot: PI / 2, aim: [x + 1.3, z] as XZ },
        work: { tool: 'phu' as const, need: 4, word: 'Phủ cỏ', value: `phu${i + 1}`, cam: { from: [x - 3.4, 3, z + 3.4] as V3, look: [x + 1.7, -0.3, z - 0.5] as V3 } }, set: { [`phu${i + 1}`]: 1 },
        line: { who: 'luc', text: i ? 'Kín rồi! Nằm rạp xuống, đừng thở mạnh.' : 'Khéo lắm! Còn hàng cọc kia nữa.' },
      })),
    },
    {
      kind: 'film', set: { phu1: 1, phu2: 1 }, tween: 0, put: { em: { at: [-28.2, 11], rot: 1.4 }, luc: { at: [-28.4, 13], rot: 1.6 } },
      shots: [
        { from: [-22.4, 3.2, 13.4], to: [-22, 3, 12.6], look: [-18.4, 2.2, 9], seconds: 4.5, set: { co: 1, la: 0.4 }, sound: 'nuoc' },
        { from: [-31, 3.6, 17], to: [-30, 3.2, 15], look: [-14, 0.8, 6], seconds: 6, set: { la: 0.6 }, sound: 'nuoc' },
        { from: [-20, 2.6, 17], to: [-22, 2.8, 16], look: [-28.4, 1.4, 12], seconds: 4.5, set: { la: 1 }, line: { who: 'luc', text: 'Đi rồi! Nãy giờ anh nín thở đấy.' } },
      ],
    },
    {
      kind: 'talk', at: 'doi-truong', show: ['doi-truong'], put: { 'doi-truong': { at: [-31, 8], rot: 1 } },
      lines: [
        { who: 'doi-truong', text: 'Giặc rút theo hai đường. Đường thủy qua đây là Ô Mã Nhi.' },
        { who: 'doi-truong', text: 'Quân ta nấp hai bờ. Bè lửa chờ ở phía trên.' },
      ],
    },
    { kind: 'talk', cam: { from: [-38, 11, 30], look: [-12, 0, -8] }, lines: [{ who: 'chim', text: 'Năm 938 địch tiến vào, năm 1288 địch rút ra. Kế nào khó hơn?' }] },
    {
      kind: 'film', set: { nguoi: 0, phu1: 0, phu2: 0, co: 0 }, tween: 0, put: { em: { at: [-37, 14], rot: 1.6 }, 'doi-truong': { at: [-38.5, 12], rot: 1.6 }, 'ba-nuoc': { at: [-38.5, 16], rot: 1.6 }, 'chu-do': { at: [-41, 3], rot: 1.6 }, 'tho-deo': { at: [-41, 0], rot: 1.6 }, luc: { at: [-37, 10], rot: 1.6 } },
      shots: [
        { from: [-42, 6.5, 22], to: [-41, 6, 20], look: [-20, 1, -6], seconds: 8, set: { trieu: 1 }, line: { who: 'doi-truong', text: 'Giờ nhìn xem, có ai biết dưới kia có gì không?' }, sound: 'nuoc' },
        { from: [-41, 6, 20], to: [-34, 10, 10], look: [-20, 1, -6], lookTo: [0, 1, -40], seconds: 5, line: { who: 'ba-nuoc', text: 'Con sông biết giữ bí mật. Cháu cũng giữ nhé!' } },
        { from: [-34, 10, 10], to: [-20, 14, 14], look: [0, 1, -40], seconds: 4.5, caption: 'Tháng Tư, năm 1288' },
      ],
    },
  ],
}

// ---------------------------------------------------------------- Hồi 4, đêm phá cầu
const nightGround = (x: number, z: number, y: number) => {
  const south = smooth((z + 9.6) / 1.8)
  const north = smooth((-24 - z) / 2.4)
  return mix(-3, Math.max(0.25, y * 0.25 + 0.25), Math.max(south, north)) + 0 * x
}
const REEDS: { at: XZ; r: number }[] = [{ at: [-7, 28], r: 2.6 }, { at: [5, 19], r: 2.6 }, { at: [-6, 10], r: 2.6 }, { at: [5.5, 1.5], r: 2.6 }]
const CAMP: XZ = [-27, 33]

const demCau: Chapter = {
  id: 'pha-cau', title: 'Đêm phá cầu', when: 'Đầu tháng 4 năm 1288',
  brief: {
    where: 'một nhánh sông gần Bạch Đằng', photo: 'pha-cau',
    before: 'Bãi cọc đã xong. Thuyền địch sắp rút qua đây. Địch còn cho kị binh đi dọc bờ để đón và che chở cho đoàn thuyền.',
    now: 'Nếu kị binh tới được bờ sông, quân ta khó phục kích. Phải phá cây cầu trên đường, ngay trong đêm.',
    task: 'Lẻn qua ba người lính canh, cùng anh Lực tháo cầu thật êm.',
    words: [
      { word: 'Kị binh', means: 'Quân lính cưỡi ngựa, đi rất nhanh trên bộ.' },
      { word: 'Phục kích', means: 'Nấp sẵn một chỗ, chờ địch tới rồi bất ngờ đánh.' },
    ],
    map: { here: 'bach-dang', caption: 'Đường thuyền địch sắp rút', routes: [[[106.4, 21.1], [106.65, 21.0], [106.74, 20.94]]] },
  },
  closing: { done: 'Cầu đã sập. Thuyền địch chỉ còn một mình.', ask: 'Sáng mai nước lên. Em đã sẵn sàng chưa?' },
  world: { style: 'dong-ho', time: 'night', weather: 'clear', ground: 'grass', spawn: [0, 38], bounds: 46, terrain: { water: true, shape: nightGround } },
  player: EM,
  people: [
    { id: 'doi-truong', name: 'Người đội trưởng', at: [2.4, 34.6], rot: 0, look: { ...LINH_TAY_KHONG, hat: 'helmet' } },
    { id: 'luc', name: 'Anh Lực', at: [-1.8, 34.8], rot: 0.3, look: LUC },
    { id: 'canh1', name: 'Lính canh', at: [-12, 23.5], look: { ...NGUYEN, hat: 'helmet', hold: 'spear' } },
    { id: 'canh2', name: 'Lính canh', at: [12, 14.5], look: { ...NGUYEN, hat: 'helmet', hold: 'spear' } },
    { id: 'canh3', name: 'Lính canh', at: [-11, 5.8], look: { ...NGUYEN, hat: 'helmet', hold: 'spear' } },
  ],
  start: { nonLuc: 1, nonEm: 0, sap: 0, lung: 0, chao: 0, ngua: 0, ngoi: 0, lua: 0.5, nut: 0 },
  build(kit, three, stage) {
    // Cầu gỗ: ba nhịp ván trên cột, sập từ nhịp phía ta
    const spans = Array.from({ length: 9 }, (_, i) => {
      const g = new three.Group()
      g.position.set(0, 0, -8 - i * 2)
      for (let k = 0; k < 4; k++) {
        const plank = kit.box(3.2, 0.12, 0.44, k % 2 ? '#8a6a42' : '#7a5b38')
        plank.position.set(0, 1.25, -0.75 + k * 0.5)
        g.add(plank)
      }
      for (const k of [-1, 1]) {
        const rail = kit.box(0.09, 0.09, 2, '#6b4a32')
        rail.position.set(1.5 * k, 2, 0)
        const post = kit.box(0.09, 0.8, 0.09, '#6b4a32')
        post.position.set(1.5 * k, 1.3, 0)
        g.add(rail, post)
        if (i % 2 === 0) {
          const pile = kit.cyl(0.15, 0.17, 5, '#5d4330', 8)
          pile.position.set(1.35 * k, -3.7, 0)
          g.add(pile)
        }
      }
      kit.root.add(g)
      return { g, z: -8 - i * 2, lean: ((i * 7) % 5) / 5 - 0.4, late: i * 0.055 }
    })
    // Dốc lên cầu ở hai bờ
    for (const [z, k] of [[-6, 1], [-26, -1]] as const) {
      const ramp = kit.box(3.2, 0.14, 3, '#7a5b38')
      ramp.position.set(0, 0.62, z)
      ramp.rotation.x = 0.36 * k
      kit.root.add(ramp)
    }
    kit.block(0, -5.6, 1.5)
    // Ba nút dây buộc chân cầu
    const peg = kit.add(kit.cyl(0.1, 0.12, 1.15, '#6b4a32', 8), 2.1, -5.4)
    peg.rotation.z = -0.12
    const ropes = ([[2.1, -5.4, 0.14, 0.75], [1.35, -8, 0.2, 0.7], [-1.35, -8, 0.2, 0.7]] as const).map(([x, z, r, y]) => {
      const g = new three.Group()
      for (let i = 0; i < 4; i++) {
        const ring = new three.Mesh(new three.TorusGeometry(r, 0.035, 6, 14).rotateX(PI / 2), kit.mat('#e2c07a'))
        ring.position.y = i * 0.07
        g.add(ring)
      }
      const tail = kit.cyl(0.025, 0.03, 0.42, '#e2c07a', 6)
      tail.position.set(r + 0.03, -0.3, 0.05)
      g.add(tail)
      kit.root.add(g)
      g.position.set(x, y, z)
      return g
    })
    const cable = kit.cyl(0.035, 0.035, 1, '#c4a063', 6)
    kit.root.add(cable)

    reedBeds(kit, three, [...REEDS, { at: [-15, 2], r: 2.4 }, { at: [16, 27], r: 2.6 }, { at: [-17, 17], r: 2.4 }, { at: [18, 6], r: 2.6 }, { at: [6, 39], r: 2.6 }, { at: [-6, 41], r: 2.4 }])

    // Trại kị binh bên kia sông
    for (const [x, z] of [[-9, -34], [3, -37], [13, -33]] as const) kit.fire(x, z, { s: 0.8 })
    kit.crowd({ x: 0, z: -38, w: 34, d: 8 }, 26, { ...NGUYEN, hat: 'helmet', hold: 'spear' }, { rot: 0 })
    const riders = Array.from({ length: 9 }, (_, i) => {
      const x = -8 + (i % 5) * 4 + (i > 4 ? 2 : 0)
      const g = kit.animal(x, -36 - Math.floor(i / 5) * 4, { kind: 'horse', rot: 0, rider: { ...NGUYEN, hat: 'helmet', hold: 'spear' } })
      return { g, z: g.position.z }
    })
    for (const [x, z] of [[-14, -31], [16, -30]] as const) kit.flag(x, z, { color: '#3f474f', h: 6 })

    // Chỗ nghỉ của tốp quân ta
    const fire = kit.fire(CAMP[0], CAMP[1], { s: 0.55 })
    for (const [x, z, r] of [[-1.9, 0.3, 1.4], [1.9, 0.4, 1.7], [0, -2.1, 0]] as const) {
      const log = kit.cyl(0.18, 0.2, 1.7, '#6b4a32', 8)
      log.rotation.set(0, r, PI / 2)
      kit.add(log, CAMP[0] + x, CAMP[1] + z - 0.2, 0.18)
    }
    kit.boat(-34, -10.5, { kind: 'sampan', crew: 0, rot: 1.4 })
    // Mảnh lưới tập đan
    const piece = new three.Group()
    const cords = Array.from({ length: 4 }, (_, i) => {
      const p: number[] = []
      for (let j = 0; j < 4; j++) p.push(j * 0.12 - 0.24, -i * 0.11, 0, j * 0.12 - 0.12, -i * 0.11 - 0.11, 0, j * 0.12 - 0.12, -i * 0.11, 0, j * 0.12 - 0.24, -i * 0.11 - 0.11, 0)
      const l = new three.LineSegments(new three.BufferGeometry().setAttribute('position', new three.Float32BufferAttribute(p, 3)), new three.LineBasicMaterial({ color: '#f2ddb0' }))
      piece.add(l)
      return l
    })
    kit.add(piece, CAMP[0] - 1.35, CAMP[1] + 0.75, 0.62)

    for (const [x, z] of [[-24, 20], [24, 34], [27, 16], [-27, 6], [25, -2]] as const) kit.tree(x, z, { kind: 'broad' })
    kit.forest('broad', { x: 40, z: 16, w: 12, d: 52 }, 30)
    kit.forest('broad', { x: -41, z: 14, w: 10, d: 52 }, 26)
    kit.forest('broad', { x: 0, z: -56, w: 90, d: 14 }, 40)
    for (const [x, z, s] of [[-58, -78, 1.3], [-18, -96, 1.5], [34, -88, 1.2], [70, -66, 1.3]] as const) kit.karst(x, z, { s })
    kit.path([[0, 46], [0, 20], [0, -5]], 2.4, '#8f7b55')

    return (t, _dt, v) => {
      const k = v.sap ?? 0
      spans.forEach((s) => {
        const d = smooth(k * 1.5 - s.late)
        s.g.position.set(s.lean * d, -3.1 * d * d + Math.sin(t * 9 + s.z) * 0.03 * (v.lung ?? 0) * (1 - d), s.z)
        s.g.rotation.set(s.lean * 0.5 * d, 0, s.lean * 1.1 * d)
      })
      ropes.forEach((r, i) => (r.visible = (v.lung ?? 0) < (i + 1) / 3 - 0.02))
      cable.visible = (v.chao ?? 0) > 0.5 && k < 0.7
      if (cable.visible) {
        const a = new three.Vector3(1.35, 1.1 - k, -8)
        const b = new three.Vector3(6.2, 1.05, -1.6)
        cable.position.copy(a)
        cable.scale.y = a.distanceTo(b)
        cable.quaternion.setFromUnitVectors(new three.Vector3(0, 1, 0), b.sub(a).normalize())
      }
      riders.forEach((r, i) => (r.g.position.z = r.z + 8.4 * smooth((v.ngua ?? 0) * 1.3 - (i % 4) * 0.08)))
      fire.scale.setScalar(0.75 * Math.max(0.15, v.lua ?? 0.5))
      cords.forEach((c, i) => (c.visible = (v.nut ?? 0) > i / 4 + 0.05))
      const sit = (v.ngoi ?? 0) > 0.5
      for (const b of [stage.player, stage.people?.get('luc')]) {
        if (!b) continue
        if (sit) b.userData.clip = 'ngoi'
        else if (b.userData.clip === 'ngoi') delete b.userData.clip
      }
    }
  },
  ready(stage, three) {
    wearHat(stage, three, stage.people.get('luc')!, 'nonLuc')
    wearHat(stage, three, stage.player, 'nonEm', 0.06)
  },
  things: [
    { at: [11.5, 33], label: 'con ếch', action: 'Nghe tiếng ếch', sound: 'nuoc', line: { who: 'luc', text: 'Nó im là có người tới gần đấy.' } },
    { at: [9.5, -5.4], label: 'dòng nước', action: 'Chạm tay xuống nước', sound: 'nuoc', line: { who: 'luc', text: 'Nước lạnh nhỉ? Ngựa cũng chẳng dám bơi đâu.' } },
  ],
  steps: [
    { kind: 'film', shots: [{ from: [16, 9, 4], to: [9, 6, 12], look: [-2, 2, -34], lookTo: [0, 1, -14], seconds: 7 }] },
    {
      kind: 'talk', at: 'doi-truong',
      lines: [
        { who: 'doi-truong', text: 'Kị binh giặc bên kia sông, sáng mai qua đón thuyền.', cam: { from: [6, 4.6, 2], look: [0, 1.6, -34] } },
        { who: 'doi-truong', text: 'Cầu này gãy thì ngựa không theo thuyền được.' },
        { who: 'luc', text: 'Ếch còn kêu là an toàn. Em luồn trước, anh theo sát.' },
      ],
    },
    {
      kind: 'sneak', goal: 'Lẻn tới chân cầu, đừng để lính canh thấy', follow: 'luc', yaw: 0, to: [4.4, -4.6], label: 'chân cầu', action: 'Chui xuống gầm cầu',
      covers: REEDS,
      watchers: [
        { id: 'canh1', walk: [[-12, 23.5], [12, 23.5]], pace: 2.6, reach: 7, half: 0.5 },
        { id: 'canh2', walk: [[12, 14.5], [-12, 14.5]], pace: 2.8, reach: 7, half: 0.5 },
        { id: 'canh3', walk: [[-11, 5.8], [12, 5.8]], pace: 3, reach: 7, half: 0.5 },
      ],
      seen: { who: 'luc', text: 'Suýt lộ! Lùi lại, đợi nó quay lưng đã.' },
      call: { cue: 'ech', near: 8.5, on: 'Ếch đang kêu', off: 'Ếch im bặt!' },
    },
    {
      kind: 'choose', question: 'Phá cầu bằng cách nào?', follow: null, set: { sap: 0, lua2: 0 }, put: { em: { at: [3.6, -5.2], rot: -2.4 }, luc: { at: [5, -4], rot: -2.2 } }, cam: { from: [8.6, 2.5, -4], look: [1.2, 0.9, -7.6] },
      options: [
        { text: 'Đốt cầu', reply: { who: 'luc', text: 'Lửa sáng rực là giặc chạy tới dập ngay. Cách khác thôi!' }, look: { from: [9, 3.4, -4.4], look: [0, 1.2, -14] } },
        { text: 'Chặt cột bằng rìu', reply: { who: 'luc', text: 'Tiếng rìu vang khắp sông, cả trại thức dậy mất!' }, look: { from: [4.6, 1.6, -4.4], look: [1.3, 0.6, -8] } },
        { text: 'Tháo dây, rút chốt', right: true, reply: { who: 'luc', text: 'Êm mà chắc. Tháo ở dưới gầm, không ai thấy.' }, look: { from: [4, 1.8, -4.6], look: [1.7, 0.8, -7.2] } },
      ],
    },
    {
      kind: 'errand', goal: 'Tháo ba nút dây ở chân cầu', put: { luc: { at: [5.2, -3], rot: -2.4 } },
      spots: [
        { at: [2.1, -5.4], label: 'nút dây thứ nhất', action: 'Tháo nút dây', stand: { at: [2.75, -5.1], rot: -2 }, work: { tool: 'keo', need: 3, word: 'Tháo dây', cam: { from: [4.6, 1.8, -7.3], look: [2.3, 0.6, -5.3] } }, set: { lung: 0.34 }, line: { who: 'luc', text: 'Khẽ thôi! Còn hai nút nữa.' } },
        { at: [1.35, -7.9], label: 'nút dây thứ hai', action: 'Tháo nút dây', stand: { at: [1.95, -7.5], rot: -2.25 }, work: { tool: 'keo', need: 3, word: 'Tháo dây', cam: { from: [4.7, 1.9, -5.8], look: [1.6, 0.95, -7.9] } }, set: { lung: 0.67 }, line: { who: 'luc', text: 'Cầu lung lay rồi đấy!' } },
        { at: [-1.35, -7.9], label: 'nút dây cuối', action: 'Tháo nút dây', stand: { at: [-1.95, -7.5], rot: 2.25 }, work: { tool: 'keo', need: 3, word: 'Tháo dây', cam: { from: [-4.7, 1.9, -5.8], look: [-1.6, 0.95, -7.9] } }, set: { lung: 1 }, line: { who: 'luc', text: 'Xong! Giờ buộc chão, kéo cho nó đổ.' } },
      ],
    },
    {
      kind: 'rhythm', goal: 'Cùng kéo thật khẽ cho cầu đổ', word: 'Kéo!', need: 6, period: 1.3, value: 'keoCau', pull: ['em', 'luc', 'doi-truong'], set: { chao: 1, lung: 1 }, tween: 0,
      put: { em: { at: [4.7, -3.2], rot: -2.5 }, luc: { at: [5.6, -2], rot: -2.5 }, 'doi-truong': { at: [6.5, -0.8], rot: -2.5 } }, cam: { from: [10.6, 3, -7.4], look: [3.6, 0.9, -5] },
      miss: { who: 'luc', text: 'Lệch nhịp rồi. Nghe anh đếm nhé!' },
    },
    {
      kind: 'film', set: { ngua: 1 }, tween: 5,
      shots: [
        { from: [11, 3.4, -4], to: [12.5, 4, -6], look: [0, 0.6, -13], seconds: 4.5, set: { sap: 1 }, sound: 'go' },
        { from: [9, 3.6, -9], to: [6, 4.4, -10], look: [0, 1.4, -29], seconds: 6, sound: 'mo', line: { who: 'doi-truong', text: 'Ngựa đứng khựng cả rồi! Thuyền chúng chỉ còn một mình.' } },
        { from: [-13, 8, -4], to: [-17, 12, 0], look: [0, 0, -22], seconds: 6, line: { who: 'chim', text: 'Sách có chép: cầu bị phá, kị binh Nguyên không đi tiếp được.' }, note: 'Chuyện em lẻn đi phá cầu là tưởng tượng.' },
      ],
    },
    {
      kind: 'talk', hide: ['doi-truong', 'canh1', 'canh2', 'canh3'], set: { ngoi: 1, chao: 0, lua: 0.6 }, tween: 0,
      put: { em: { at: [CAMP[0] - 1.9, CAMP[1] + 0.5], rot: 1.9 }, luc: { at: [CAMP[0] + 1.9, CAMP[1] + 0.5], rot: -1.9 } }, cam: { from: [CAMP[0] + 0.2, 2.1, CAMP[1] + 5.2], look: [CAMP[0], 0.75, CAMP[1]] },
      lines: [
        { who: 'luc', text: 'Cơm nắm đây, phần em nửa to.' },
        { who: 'luc', text: 'Em dặn anh nhớ về. Anh vẫn nhớ đấy.', if: 'dan=nho' },
        { who: 'luc', text: 'Hôm ấy đòi đi theo. Giờ thì đi thật rồi nhé!', if: 'dan=theo' },
        { who: 'luc', text: 'Nón này em khen đẹp, nên anh đội suốt.', if: 'dan=dep' },
        { who: 'luc', text: 'Kim của mẹ em còn giữ à? Đưa đây anh dạy.' },
      ],
    },
    {
      kind: 'work', goal: 'Tập thắt mắt lưới', cam: { from: [CAMP[0] - 0.3, 1.5, CAMP[1] + 3], look: [CAMP[0] - 1.5, 0.75, CAMP[1] + 0.6] },
      work: { tool: 'keo', need: 4, word: 'Thắt nút', value: 'nut', cam: { from: [CAMP[0] - 0.1, 1.5, CAMP[1] + 3.1], look: [CAMP[0] - 1.5, 0.7, CAMP[1] + 0.6] } },
    },
    { kind: 'talk', cam: { from: [CAMP[0] - 1.6, 1.7, CAMP[1] + 3.6], look: [CAMP[0] + 1.2, 0.85, CAMP[1] + 0.3] }, lines: [{ who: 'luc', text: 'Được rồi đấy! Mẹ mà thấy thì mẹ khen.' }] },
    {
      kind: 'choose', question: 'Mai xong việc, em muốn làm gì trước?', key: 'uoc', cam: { from: [CAMP[0] - 1.6, 1.7, CAMP[1] + 3.6], look: [CAMP[0] + 1.2, 0.85, CAMP[1] + 0.3] },
      options: [
        { id: 'an', text: 'Ăn một bữa thật no', right: true, reply: { who: 'luc', text: 'Anh sẽ nhờ bà hàng nước nấu. Nhớ phần anh đấy!' } },
        { id: 'ngu', text: 'Ngủ một giấc thật dài', right: true, reply: { who: 'luc', text: 'Giờ chợp mắt đi. Anh canh con nước cho.' } },
        { id: 'luoi', text: 'Đan lưới với mẹ anh', right: true, reply: { who: 'luc', text: 'Mẹ mừng lắm đấy. Mẹ cứ khen tay em khéo.' } },
      ],
    },
    {
      kind: 'film', set: { nonLuc: 0, nonEm: 1 }, tween: 0.1,
      shots: [
        { from: [CAMP[0] + 0.4, 1.7, CAMP[1] + 4.4], to: [CAMP[0] - 0.6, 1.5, CAMP[1] + 3.6], look: [CAMP[0] - 0.4, 0.8, CAMP[1]], seconds: 6, set: { lua: 0.2 } },
        { from: [CAMP[0] - 2, 3, CAMP[1] + 9], to: [CAMP[0] + 4, 11, CAMP[1] + 14], look: [CAMP[0], 1, CAMP[1]], lookTo: [CAMP[0] + 6, 9, -40], seconds: 6, caption: 'Sáng mai, nước lên' },
      ],
    },
  ],
}

// ---------------------------------------------------------------- Hồi 5, trận đánh
const lane = (z: number) => Math.sin(z / 17) * 8
const HAT_AT: XZ = [-6, -100]
const WRECKS = [{ x: 1.5, z: -62, r: 1.7 }, { x: -3.5, z: -82, r: 1.6 }, { x: 6.5, z: -94, r: 1.5 }]
const SAVED: { key: string; at: XZ; seat: V3; look: Look }[] = [
  { key: 'cuuA', at: [-6.5, -56], seat: [0.05, -0.35, 0.75], look: LINH_TAY_KHONG },
  { key: 'cuuB', at: [7, -76], seat: [0, -0.35, -0.5], look: NGUYEN },
]
/** Chỗ hai bè lửa đậu, dọc bờ. */
const BE = [76, 82]
const FLEET: XZ[] = [[0, 0], [-13, 13], [13, 11], [1, 25], [-17, 33], [16, 32], [-3, 47], [15, 55], [-14, 58], [3, 72]]

const tranDanh: Chapter = {
  id: 'nuoc-rut', title: 'Khi nước rút', when: 'Ngày 9 tháng 4 năm 1288',
  brief: {
    where: 'sông Bạch Đằng', photo: 'nhu-dich',
    before: 'Cọc gỗ nằm kín dưới nước. Cầu đã phá, thuyền địch đi một mình. Quân ta nấp hai bên bờ sông, chờ thuyền địch tới.',
    now: 'Tướng Ô Mã Nhi dẫn đoàn thuyền Nguyên rút ra biển. Quân ta nhử thuyền địch vào bãi cọc, đợi nước rút rồi cùng xông ra đánh.',
    task: 'Nhử địch, canh nước nổi trống, phất cờ, đẩy bè lửa, rồi chèo đi vớt người.',
    words: [
      { word: 'Nhử', means: 'Giả vờ thua để địch đuổi theo vào chỗ mình bày sẵn.' },
      { word: 'Mắc cạn', means: 'Thuyền vướng đáy sông vì nước nông, không đi được nữa.' },
      { word: 'Nguyễn Khoái', means: 'Tướng nhà Trần, dẫn quân ra nhử và chặn địch.' },
    ],
    map: { here: 'bach-dang', caption: 'Đường thuyền Ô Mã Nhi rút', routes: [[[106.4, 21.1], [106.65, 21.0], [106.74, 20.94]]] },
  },
  closing: { done: 'Trận đánh đã xong. Sông Bạch Đằng yên trở lại.', ask: 'Chiếc nón này, em mang về cho ai?', photo: 'the' },
  world: { style: 'dong-ho', time: 'dawn', timeTo: 'dusk', weather: 'clear', ground: 'mud', spawn: [-38, 40], bounds: 60, terrain: { water: true, shape: riverGround } },
  player: EM,
  people: [
    { id: 'luc', name: 'Anh Lực', at: [-37, 44], look: LUC },
    { id: 'chi-do', name: 'Chị chèo đò', at: [-39, 44], look: { top: '#6E4A5A', bottom: '#2F2A26', hat: 'turban' } },
    { id: 'giu-trong', name: 'Người giữ trống', at: [-43.6, -10.6], rot: 1.2, look: { ...LINH_TAY_KHONG, top: '#7A2F2A' } },
    { id: 'linh-ta', name: 'Người lính trẻ', at: [-38, 46], look: LINH_TAY_KHONG, hidden: true },
    { id: 'tuong', name: 'Trần Quốc Tuấn', at: [-37, -54], rot: 1.4, look: { top: '#6B5230', bottom: '#3A2F26', hat: 'crown', robe: true }, hidden: true },
  ],
  start: { cuuA: 0, cuuB: 0, lucRa: 0, vet: 0, nonTay: 0, trieu: 1, gio: 0, canh: 0, mac: 0, ra: 0, lua: 0, vua: 0, nonEm: 1, nonLuc: 0, nonTroi: 0, top0: 0, top1: 0, top2: 0, mu: 0, be1: 0, be2: 0, troi: 0, thoat: 0, chan: 0, ha: 0, lenh: 0, luong: 0 },
  build(kit, three, stage) {
    river(kit)
    const boat = sampan(kit, three, -8, 62)
    const mate = sampan(kit, three, -13, 58)
    boat.rotation.y = mate.rotation.y = PI
    stage.props.thuyen = boat
    stage.props.thuyen2 = mate
    const buoys = new three.Group()
    kit.root.add(buoys)
    for (let z = 60; z > -74; z -= 11)
      for (const k of [-1, 1]) {
        const b = kit.cone(0.5, 0.9, '#e2bf5e', 7)
        b.position.set(lane(z) + 6.5 * k, -0.75, z)
        buoys.add(b)
      }
    // Đoàn thuyền Nguyên
    const foe = group(kit, three, 0, 95)
    stage.props.dich = foe
    const ships = FLEET.map(([x, z], i) => {
      const g = new three.Group()
      g.position.set(x, 0, z)
      g.add(kit.boat(0, 0, { kind: 'junk', crew: 5, rot: PI + ((i * 5) % 3 - 1) * 0.08, sail: i % 2 ? '#3d454d' : '#55544d', s: 1.3 }))
      foe.add(g)
      patchSails(kit, g)
      return { g, x, z, lean: (i % 2 ? 1 : -1) * (0.14 + (i % 3) * 0.05), late: (i * 3 % 10) / 10 }
    })
    const small = Array.from({ length: 22 }, (_, i) => {
      const left = i % 2 === 0
      const z = -44 + i * 4.4
      const g = group(kit, three, left ? -44 : 44, z)
      g.add(kit.boat(0, 0, { kind: 'sampan', crew: 3, rot: left ? PI / 2 : -PI / 2, s: 1.05 }))
      return { g, from: left ? -30 : 30, to: (left ? -1 : 1) * (4 + (i % 4) * 2.6), lag: (i % 6) * 0.07, band: z < -14 ? 0 : z < 18 ? 1 : 2 }
    })
    const rafts = Array.from({ length: 5 }, (_, i) => {
      const g = group(kit, three, -10 + i * 5, 0)
      g.add(kit.box(3, 0.35, 5, '#6b4a32'))
      g.children[0]!.position.y = -0.7
      const fire = kit.fire(0, 0, { s: 1.9, y: 0 })
      const smoke = kit.smoke(0, 0, { s: 2.6, y: 0 })
      fire.position.set(0, -0.4, 0)
      smoke.position.set(0, 1.5, 0)
      g.add(fire, smoke)
      return { g, z: 118 + (i % 3) * 8, to: 56 + ((i * 2) % 5) * 7 }
    })
    // Thuyền ngự hai vua Trần, chỉ thấy từ xa
    const royal = group(kit, three, -4, 150)
    for (const [x, sail] of [[-6, '#e0b23c'], [8, '#d9a52e']] as const) {
      const b = kit.boat(0, 0, { kind: 'junk', crew: 6, rot: PI, sail, s: 1.35 })
      b.position.x = x
      royal.add(b)
    }
    drumBig(kit, three, -41.4, -7.4, 1).rotation.y = 1.4
    kit.crowd({ x: -43, z: 22, w: 8, d: 34 }, 70, LINH, { rot: PI / 2, pose: 'cheer' })
    kit.crowd({ x: 42, z: 0, w: 8, d: 80 }, 110, LINH, { rot: -PI / 2, pose: 'cheer' })
    for (const [x, z] of [[-53, -3], [-40, 16], [-40, 34], [39, -20], [39, 10], [39, 34]] as const) kit.flag(x, z, { color: '#A62C2B', h: 8 })
    const floating = wideHat(kit, three)
    kit.root.add(floating)
    // Người bám ván chờ được vớt, và mảnh vỡ trôi sau trận
    const lost = SAVED.map((s) => {
      const g = kit.person(0, 0, s.look, { pose: 'kneel' })
      const plank = kit.box(2.2, 0.16, 0.5, '#7a5b38')
      kit.root.add(plank)
      return { ...s, g, plank }
    })
    // Khói trên sông giữa trận
    const haze = [[-4, -10], [7, 14], [-9, 34], [10, -30]].map(([x, z]) => kit.smoke(x!, z!, { s: 2.4, y: 0.6 }))
    // Hai bè lửa em đẩy ra giữa dòng
    const mine = [0, 1].map((i) => {
      const g = group(kit, three)
      g.add(kit.box(2.6, 0.3, 3.4, '#6b4a32'))
      g.children[0]!.position.y = -0.7
      for (let k = 0; k < 4; k++) {
        const hay = kit.cone(0.55, 0.9, '#d9b85e', 8)
        hay.position.set(k % 2 ? 0.55 : -0.55, -0.42, k > 1 ? 0.8 : -0.8)
        g.add(hay)
      }
      const fire = kit.fire(0, 0, { s: 1.3, y: 0 })
      fire.position.set(0.3, -0.2, 0)
      g.add(fire)
      return { g, z: BE[i]! }
    })
    // Tốp thuyền địch lách ra cửa sông, và thuyền ta khép lại phía trước
    const runaway = [[2, 0], [9, 9], [-3, 13]].map(([x, z], i) => {
      const g = group(kit, three)
      g.add(kit.boat(0, 0, { kind: 'junk', crew: 5, rot: PI, sail: i % 2 ? '#3d454d' : '#55544d', s: 1.2 }))
      patchSails(kit, g)
      const cloth = sails(g).map((m) => {
        m.geometry.computeBoundingBox()
        return { m, low: m.geometry.boundingBox!.min.y, y: m.position.y }
      })
      return { g, x: x!, z: z!, cloth }
    })
    const block = Array.from({ length: 7 }, (_, i) => {
      const g = group(kit, three)
      g.add(kit.boat(0, 0, { kind: i % 3 ? 'sampan' : 'junk', crew: 4, rot: 0, sail: i % 3 ? undefined : '#a63b2c', s: i % 3 ? 1.15 : 0.9 }))
      return { g, from: i % 2 ? 46 : -46, x: -10.5 + i * 3.5, z: -92 - (i % 2) * 4 }
    })
    // Ba lối ra biển: nước xoáy có cọc, nước phẳng sẫm là luồng, ven bờ thì nông
    const ways = new three.Group()
    kit.root.add(ways)
    const deep = new three.Mesh(new three.CircleGeometry(1, 28).rotateX(-PI / 2).scale(3.6, 1, 13), new three.MeshBasicMaterial({ color: '#2f6f86' }))
    deep.position.set(5.5, 0, -74)
    ways.add(deep)
    const swirl = [[-5, -67], [-3.4, -75], [-6, -82]].map(([x, z]) => {
      const g = new three.Group()
      for (let i = 0; i < 3; i++) {
        const arc = new three.Mesh(new three.TorusGeometry(0.7 + i * 0.6, 0.075, 5, 24, 4.6).rotateX(PI / 2), new three.MeshBasicMaterial({ color: '#f6f3e6' }))
        arc.rotation.y = i * 1.4
        g.add(arc)
      }
      g.position.set(x!, 0.03, z!)
      ways.add(g)
      return g
    })
    const signal = { R: new three.Vector3(-0.3, 1.9, 0.2), bend: { x: 0, y: 0, z: 0 } }
    let docked = false
    const wreck = new three.Group()
    kit.root.add(wreck)
    for (let i = 0; i < 34; i++) {
      const a = kit.box(0.8 + (i % 4) * 0.5, 0.12, 0.26, i % 3 ? '#6b4a32' : '#8a6a42')
      a.position.set(((i * 37) % 23) - 11.5, 0, -40 - ((i * 53) % 74))
      a.rotation.y = i * 1.7
      wreck.add(a)
    }
    for (const r of WRECKS) {
      const mast = kit.cyl(0.16, 0.2, 4.6, '#5d4330', 8)
      mast.rotation.set(0.5, 0, 0.7)
      mast.position.set(r.x, -2, r.z)
      const hull = kit.box(r.r * 1.7, 0.8, r.r * 0.9, '#4a3728')
      hull.position.set(r.x, -0.5, r.z)
      hull.rotation.set(0.12, r.z, 0.22)
      wreck.add(mast, hull)
    }
    return (t, dt, v) => {
      const tide = (v.trieu ?? 1) * HIGH
      kit.tide = tide
      kit.hour = v.gio ?? 0
      boat.position.y = mate.position.y = tide
      buoys.position.y = tide
      buoys.visible = (v.phao ?? 0) > 0.5
      foe.position.y = tide
      if (v.canh === 1) {
        // Lúc canh nước: đoàn thuyền trôi dần qua bãi cọc ra biển
        const k = 1 - (v.trieu ?? 1)
        foe.position.set(0, tide, 40 - k * 118)
      } else if (v.neo !== undefined) foe.position.z = v.neo
      if (buoys.visible) {
        // Anh Lực chèo kèm bên cạnh lúc nhử địch
        mate.position.x += (boat.position.x - 5 - mate.position.x) * Math.min(1, dt)
        mate.position.z = boat.position.z - 5
      }
      // Thuyền anh Lực lao ra đầu tiên khi trống nổi
      const lead = v.lucRa ?? 0
      if (lead > 0) {
        mate.position.set(mix(-12, -5, lead), tide, mix(-64, -38, lead))
        mate.rotation.y = Math.atan2(7, 26)
      }
      mate.visible = (v.vet ?? 0) < 0.5
      wreck.visible = (v.vet ?? 0) > 0.5
      if (wreck.visible && !docked) {
        docked = true
        boat.position.set(0, tide, -37)
        boat.rotation.set(0, PI, 0)
      }
      wreck.position.y = -0.62 + tide + Math.sin(t * 1.1) * 0.05
      lost.forEach((s) => {
        const k = smooth(v[s.key] ?? 0)
        s.g.visible = s.plank.visible = wreck.visible
        const on = boat.localToWorld(new three.Vector3(...s.seat))
        s.g.position.set(mix(s.at[0], on.x, k), mix(-1.62 + tide + Math.sin(t * 1.7) * 0.06, on.y, k) + Math.sin(k * PI) * 0.4, mix(s.at[1], on.z, k))
        s.g.rotation.y = k > 0.9 ? boat.rotation.y : t * 0.1
        s.plank.position.set(s.at[0] + 0.3, -0.62 + tide + Math.sin(t * 1.7) * 0.05, s.at[1] + 0.5)
      })
      const stuck = v.mac ?? 0
      ships.forEach((s) => {
        const water = -0.6 + tide
        const bed = kit.height(foe.position.x + s.x, foe.position.z + s.z) + 0.75
        s.g.position.y = Math.max(water, bed) - water
        const k = smooth(stuck * 1.5 - s.late * 0.5)
        s.g.rotation.z = s.lean * k
        s.g.rotation.y = s.lean * 1.6 * k
      })
      small.forEach((b) => {
        const k = smooth(Math.max(v.ra ?? 0, v[`top${b.band}`] ?? 0) * 1.4 - b.lag)
        b.g.position.x = mix(b.from, b.to, k)
        // Thuyền ta đáy nông, nước cạn vẫn đi được trong luồng
        b.g.position.y = Math.max(tide, kit.height(b.g.position.x, b.g.position.z) + 0.85)
        b.g.visible = k > 0.01
      })
      rafts.forEach((r) => {
        r.g.position.y = tide
        r.g.position.z = mix(r.z, r.to, v.lua ?? 0)
        r.g.visible = (v.lua ?? 0) > 0.01
      })
      haze.forEach((h) => (h.visible = (v.mu ?? 0) > 0.05))
      mine.forEach((b, i) => {
        const push = smooth(v[`be${i + 1}`] ?? 0)
        const run = smooth((v.troi ?? 0) * 1.2 - i * 0.15)
        b.g.visible = (v.mu ?? 0) > 0.05
        b.g.position.set(mix(mix(-11.4, -8.6, push), -2 + i * 5, run), tide, mix(b.z, b.z - 22, run))
        b.g.rotation.y = run * (i ? -0.5 : 0.4)
      })
      const out = v.thoat ?? 0
      runaway.forEach((b) => {
        b.g.visible = out > 0.01
        b.g.position.set(b.x, tide, mix(-22, -70, out) + b.z)
        for (const c of b.cloth) {
          const k = mix(1, 0.14, smooth(v.ha ?? 0))
          c.m.scale.y = k
          c.m.position.y = c.y + c.low * (1 - k)
        }
      })
      block.forEach((b, i) => {
        const k = smooth((v.chan ?? 0) * 1.4 - (i % 3) * 0.12)
        b.g.visible = k > 0.01
        b.g.position.set(mix(b.from, b.x, k), tide, b.z)
        b.g.rotation.y = mix(b.from > 0 ? -PI / 2 : PI / 2, 0, smooth(k * 3 - 2))
      })
      ways.visible = (v.luong ?? 0) > 0.5
      ways.position.y = -0.5 + tide
      swirl.forEach((g, i) => (g.rotation.y = t * (1.2 + i * 0.3)))
      const chief = stage.people?.get('tuong')
      if (chief?.visible) {
        const k = smooth(v.lenh ?? 0)
        signal.R.set(-0.3, mix(1.95, 1.05, k), mix(0.15, 0.55, k))
        chief.userData.act = signal
      }
      royal.position.set(-4, tide, mix(190, 132, v.vua ?? 0))
      royal.visible = (v.vua ?? 0) > 0.01
      floating.visible = (v.nonTroi ?? 0) > 0.01
      floating.position.set(HAT_AT[0], -0.5 + tide + Math.sin(t * 1.3) * 0.05, HAT_AT[1])
      floating.rotation.set(Math.sin(t) * 0.08, t * 0.12, 0.1)
    }
  },
  ready(stage, three) {
    wearHat(stage, three, stage.people.get('luc')!, 'nonLuc')
    wearHat(stage, three, stage.player, 'nonEm', 0.06)
    holdHat(stage, three, stage.player, 'nonTay', [0, 0.62, 0.36])
  },
  things: [
    { at: [-45.6, -3], label: 'mép đồi', action: 'Nhìn đoàn thuyền', line: { who: 'giu-trong', text: 'Buồm kín cả sông. Đừng sợ, ta đông hai bờ.' } },
  ],
  steps: [
    {
      kind: 'film', board: {
        em: { on: 'thuyen', seat: [0, -0.35, 1.9], row: 'dam' }, 'chi-do': { on: 'thuyen', seat: [0, -0.3, -2], row: 'cheo' }, luc: { on: 'thuyen2', seat: [0, -0.3, -1.6], row: 'cheo' },
      },
      shots: [
        { from: [-20, 5, 36], to: [-4, 7, 44], look: [0, 6, 100], seconds: 6.5, sound: 'tuva' },
        { from: [-12, 5, 74], to: [-9, 5.4, 77], look: [0, 6.5, 97], seconds: 5, caption: 'Vẫn đoàn thuyền ấy, nay buồm đã vá' },
      ],
    },
    {
      kind: 'talk', cam: { from: [-3.6, 4.6, 55], look: [-10.5, 2.6, 61] },
      lines: [
        { who: 'luc', text: 'Em chèo gần bờ thôi. Thấy cờ đỏ thì quay lại ngay.', set: { nonEm: 0, nonLuc: 1 } },
        { who: 'chi-do', text: 'Mình giả vờ thua. Càng chạy, chúng càng đuổi.' },
        { who: 'chi-do', text: 'Sợ à? Chị cũng sợ. Cứ nhìn mái chèo mà chèo.' },
      ],
    },
    {
      kind: 'steer', goal: 'Nhử thuyền địch qua bãi cọc', boat: 'thuyen', from: [0, 58], toZ: -62, half: 24, speed: 6, set: { phao: 1 }, tween: 0,
      lane: { x: lane, half: 8, off: { who: 'chi-do', text: 'Theo hàng phao rơm em ơi, ngoài ấy vướng lau!' } },
      chase: {
        by: 'dich', gap: 25, near: 15, far: 36,
        tooNear: { who: 'chi-do', text: 'Gần quá! Nhanh tay lên!' },
        tooFar: { who: 'chi-do', text: 'Xa quá, chúng không đuổi nữa. Chậm lại!' },
      },
    },
    {
      kind: 'talk', set: { phao: 0 }, cam: { from: [15, 8, -80], look: [0, 2, -54] },
      lines: [{ who: 'chi-do', text: 'Qua bãi cọc rồi! Chúng không thấy gì cả!' }],
    },
    {
      kind: 'talk', at: 'giu-trong', board: { em: null }, hide: ['chi-do', 'luc'], put: { em: { at: [-47, 2], rot: 2.6 } }, yaw: -0.4,
      lines: [
        { who: 'giu-trong', text: 'Bao nhiêu người chờ tiếng trống này. Đừng vội.' },
        { who: 'giu-trong', text: 'Cháu rành con nước. Bao giờ thì đánh?' },
      ],
    },
    {
      kind: 'talk',
      lines: [
        { who: 'giu-trong', text: 'Tướng Nguyễn Khoái dẫn quân Thánh Dực ra nhử và chặn địch.' },
        { who: 'giu-trong', text: 'Bè lửa thả theo dòng nước, trôi thẳng vào đoàn thuyền.' },
      ],
    },
    {
      kind: 'panel',
      panel: {
        kind: 'card', title: 'Sử của nhà Nguyên chép gì?', text: 'Triều sông Bạch Đằng xuống, thuyền mắc cạn. Hai bên đánh nhau từ giờ Mão đến giờ Dậu.', source: 'Tóm ý theo Nguyên sử, truyện Phàn Tiếp',
        question: 'Sử của phía bên kia xác nhận điều gì trong câu chuyện của ta?',
      },
    },
    {
      kind: 'watch', goal: 'Canh con nước, đúng lúc thì nổi trống', action: 'Nổi trống', value: 'trieu', seconds: 26, window: [0.36, 0.56],
      set: { canh: 1, gio: 0.25 }, tween: 0, cam: { from: [-47.5, 12, -15], look: [-10, 0, 2] },
      signs: [{ text: 'Rong đổi hướng', below: 0.84 }, { text: 'Bãi bùn lộ dần', below: 0.68 }, { text: 'Đầu cọc nhú lên', below: 0.54 }],
      early: { who: 'giu-trong', text: 'Sớm quá! Cọc còn ngập, thuyền địch thoát ra biển mất.' },
      late: { who: 'giu-trong', text: 'Muộn rồi! Địch đã ra khỏi khúc sông.' },
    },
    {
      kind: 'work', goal: 'Nổi trống gọi quân hai bờ', set: { canh: 0 }, tween: 0.1, put: { em: { at: [-42.7, -7.63], rot: 1.4 } },
      cam: { from: [-45.6, 9.9, -5.4], look: [-42.2, 8.5, -7.7] }, aim: [-42.2, 8.8, -7.5], work: { tool: 'dui', need: 6, word: 'Tùng!' },
    },
    { kind: 'talk', set: { canh: 0 }, tween: 0.1, lines: [{ who: 'giu-trong', text: 'Nghe chưa? Hai bờ đang đáp lại trống của cháu đấy!' }], sound: 'trong' },
    {
      kind: 'film', show: ['luc'], set: { canh: 0, neo: -4 }, tween: 0,
      shots: [
        { from: [-27.4, 2.6, 13], to: [-26.8, 1.7, 9.5], look: [-21.5, 0.6, 0], seconds: 5, set: { trieu: 0.3, gio: 0.4 }, sound: 'nuoc' },
        { from: [-30, 6, 16], to: [-26, 5, 10], look: [-12, 0, -6], seconds: 6, set: { trieu: 0.06, mac: 1 }, caption: 'Nước rút', sound: 'go' },
        { from: [-13, 3.6, -45], to: [-10, 3, -46], look: [-9.6, 0.8, -54], lookTo: [-5, 0.8, -38], seconds: 5, set: { lucRa: 1 }, line: { who: 'giu-trong', text: 'Thuyền đầu tiên kia, ai đội chiếc nón rộng thế?' }, sound: 'trong' },
      ],
    },
    {
      kind: 'talk', set: { mu: 1, gio: 0.45 }, tween: 1, put: { em: { at: [-41.6, -4.6], rot: PI / 2 } }, cam: { from: [-47, 11.2, -4.6], look: [-20, 3, -2] },
      lines: [{ who: 'giu-trong', text: 'Khói mù, trống không nghe rõ. Cháu phất cờ thay trống!' }],
    },
    {
      kind: 'signal', goal: 'Tốp nào có dấu vàng, phất cờ về phía ấy', order: [1, 0, 2], value: 'top', put: { em: { at: [-41.6, -4.6], rot: PI / 2 } }, marks: [[-26, 6.5, -32], [-26, 6.5, -3], [-26, 6.5, 27]],
      cam: { from: [-47.6, 11.4, -4.6], look: [-24, 4.4, -3.4] }, miss: { who: 'giu-trong', text: 'Nhầm tốp rồi, họ đứng yên cả. Phất lại đi cháu!' },
    },
    {
      kind: 'work', goal: 'Đẩy bè lửa thứ nhất ra dòng', set: { gio: 0.55 }, tween: 1, show: ['chi-do'], board: { 'chi-do': null }, put: { em: { at: [-14.2, BE[0]!], rot: PI / 2 }, 'chi-do': { at: [-14.6, BE[0]! + 3], rot: PI / 2 } },
      cam: { from: [-17.4, 2.6, 71], look: [-11.4, 0.5, 77] }, work: { tool: 'day', need: 3, word: 'Đẩy bè', value: 'be1', cam: { from: [-17.4, 2.6, 71], look: [-11.4, 0.5, 77] } },
    },
    {
      kind: 'work', goal: 'Còn một bè nữa!', put: { em: { at: [-14.2, BE[1]!], rot: PI / 2 } },
      cam: { from: [-17.6, 2.8, 87], look: [-11.2, 0.5, 80.6] }, work: { tool: 'day', need: 3, word: 'Đẩy bè', value: 'be2', cam: { from: [-17.6, 2.8, 87], look: [-11.2, 0.5, 80.6] } },
    },
    { kind: 'talk', set: { troi: 1 }, tween: 7, cam: { from: [-18, 3.6, 90], look: [-7, 0.8, 72] }, lines: [{ who: 'chi-do', text: 'Buông tay! Để nước nó đưa đi.' }] },
    {
      kind: 'film', set: { troi: 1, gio: 0.65 }, tween: 2, put: { em: { at: [-30, -48], rot: 2.4 }, 'chi-do': { at: [-31.4, -46.6], rot: 2.4 } },
      shots: [{ from: [-20, 9, -36], to: [-18, 8, -40], look: [2, 2, -20], lookTo: [3, 1, -46], seconds: 6, set: { thoat: 0.45, luong: 1 }, caption: 'Một tốp địch lách ra cửa biển', sound: 'mo' }],
    },
    {
      kind: 'choose', question: 'Thuyền ta ra chặn bằng lối nào?', set: { thoat: 0.45, luong: 1, chan: 0 }, tween: 0, cam: { from: [-15, 17, -52], look: [1, 0, -75] },
      options: [
        { text: 'Lối nước xoáy', look: { from: [-10, 8, -60], look: [-4.6, 0, -74] }, reply: { who: 'chi-do', text: 'Nước xoáy là có cọc ngầm. Thuyền ta vướng mất!' } },
        { text: 'Lối nước phẳng, sẫm màu', right: true, look: { from: [0, 9, -58], look: [5.5, 0, -74] }, reply: { who: 'chi-do', text: 'Đúng luồng sâu rồi! Chặn đầu chúng lại!' } },
        { text: 'Sát bờ, nước trong', look: { from: [-24, 8, -58], look: [-13, 0, -76] }, reply: { who: 'chi-do', text: 'Nông quá, trông thấy cả đáy bùn. Mắc cạn đấy!' } },
      ],
    },
    {
      kind: 'film', show: ['tuong'], hide: ['chi-do'], set: { luong: 0 }, tween: 0,
      shots: [
        { from: [-14, 9, -112], to: [-10, 7, -108], look: [0, 1, -92], seconds: 5.5, set: { chan: 1, thoat: 0.75 }, sound: 'trong' },
        { from: [-32.6, 4.9, -56.4], to: [-33.2, 4.8, -55.8], look: [-37, 3.9, -53.8], seconds: 4.5, set: { lenh: 1 }, caption: 'Khép vòng vây', sound: 'trong' },
        { from: [15, 7, -88], to: [13, 6, -86], look: [1, 3, -64], seconds: 5.5, set: { ha: 1, thoat: 0.85 }, line: { who: 'chi-do', text: 'Hết đường rồi. Chúng hạ buồm kìa!' }, sound: 'nuoc' },
      ],
    },
    {
      kind: 'film', hide: ['tuong'], set: { mu: 0 }, tween: 3,
      shots: [
        { from: [-34, 16, -40], to: [30, 14, -34], look: [0, 0, 6], seconds: 8, set: { ra: 1, trieu: 0, gio: 0.6 }, sound: 'trong' },
        { from: [30, 12, 20], to: [24, 15, 26], look: [0, 3, 62], seconds: 8, set: { lua: 1, gio: 0.75 }, sound: 'trong' },
        { from: [-14, 9, 62], to: [-10, 10, 72], look: [-3, 5, 140], seconds: 7, set: { vua: 1, gio: 0.88 }, line: { who: 'chim', text: 'Xa kia là thuyền của hai vua Trần, đến góp sức trận cuối.' }, sound: 'trong' },
        { from: [-34, 13, -52], to: [-28, 21, -58], look: [0, 0, 6], seconds: 8, set: { gio: 1 }, caption: 'Từ sáng tới chiều, sông Bạch Đằng giữ lại cả một đoàn thuyền.' },
      ],
    },
    {
      kind: 'talk', show: ['chi-do'], hide: ['luc'], set: { vet: 1, nonTroi: 1, trieu: 0.12, lua: 1, thoat: 0, chan: 0, mu: 0 }, tween: 0, board: { em: { on: 'thuyen', seat: [0, -0.35, 1.9], row: 'dam' }, 'chi-do': { on: 'thuyen', seat: [0, -0.3, -2], row: 'cheo' } },
      put: { em: { at: [-38, 38] } }, cam: { from: [4.4, 3.2, -44], look: [0, 0.4, -36.6] },
      lines: [{ who: 'chi-do', text: 'Sông yên rồi. Mình đi vớt người thôi em.' }],
    },
    {
      kind: 'row', goal: 'Chèo thuyền đi vớt người', boat: 'thuyen', from: [0, -37], rot: PI, area: { x: [-11, 11], z: [-112, -34] }, rocks: WRECKS,
      spots: [
        { at: SAVED[0]!.at, label: 'người bám ván', action: 'Kéo lên thuyền', work: { tool: 'keo', need: 3, word: 'Kéo lên', value: 'cuuA' }, set: { cuuA: 1 }, line: { who: 'linh-ta', text: 'Cảm ơn em. Thuyền cậu Lực lao lên đầu tiên...' } },
        { at: SAVED[1]!.at, label: 'người lính Nguyên', action: 'Kéo lên thuyền', work: { tool: 'keo', need: 3, word: 'Kéo lên', value: 'cuuB' }, set: { cuuB: 1 }, line: { who: 'chi-do', text: 'Người bên kia cũng lạnh như mình. Kéo lên em!' } },
        { at: HAT_AT, label: 'vật đang trôi', action: 'Nhặt lên', set: { nonTroi: 0, nonTay: 1 } },
      ],
    },
    {
      kind: 'film', set: { nonTroi: 0, nonTay: 1 }, tween: 0, board: { em: { on: 'thuyen', seat: [0, -0.35, 1.9], kneel: true } },
      shots: [
        { from: [-3.2, 1.8, -104.6], to: [-3.7, 1.5, -103.8], look: [-6, 0.5, -99], seconds: 6.5, sound: 'nuoc' },
        { from: [2, 5, -112], to: [6, 10, -118], look: [-6, 0.4, -98], lookTo: [-3, 1, -60], seconds: 7, line: { who: 'chi-do', text: 'Mình mang nón về cho bác ấy nhé.' } },
      ],
    },
  ],
}

// ---------------------------------------------------------------- Hồi 5
const NAY: V3 = [140, 0, 70]
const ME_AT: XZ = [15.6, 18]
const LINH_CAM = { from: [-7.8, 1.9, -5.8] as V3, look: [-5.2, 0.15, -9.2] as V3 }
const lang5: Chapter = {
  id: 'quan-nuoc', title: 'Quán nước mở lại', when: 'Vài ngày sau trận đánh',
  brief: {
    where: 'làng chài bên sông Bạch Đằng', photo: 'quan-nuoc',
    before: 'Nước rút, thuyền địch vướng cọc rồi bị đánh tan. Tướng Ô Mã Nhi bị bắt. Cuộc kháng chiến lần thứ ba thắng lợi.',
    now: 'Dân làng trở về sửa nhà, nhóm bếp. Mọi người kể lại vì sao dân thường cũng góp sức thắng một đội quân rất mạnh.',
    task: 'Ghé thăm từng người, rồi đan tấm lưới kể lại năm việc đã qua.',
    words: [
      { word: 'Kháng chiến', means: 'Cả nước cùng chống lại quân xâm lược.' },
      { word: 'Tù binh', means: 'Lính của phía bên kia bị bắt sau trận đánh.' },
    ],
    map: { here: 'bach-dang', caption: 'Nơi xảy ra câu chuyện' },
  },
  closing: { done: 'Mái nhà cuối cùng đã có khói.', ask: 'Em còn nhớ câu chuyện tới đâu?' },
  world: { style: 'dong-ho', time: 'day', weather: 'clear', ground: 'grass', spawn: [0, 30], bounds: 43, terrain: { water: true, shape: villageGround } },
  player: EM,
  people: [
    { id: 'ba-nuoc', name: 'Bà hàng nước', at: VILLAGE_PEOPLE_AT.ba, look: BA },
    { id: 'chu-do', name: 'Chú Đô', at: [4.6, -7.4], rot: -0.4, look: DO },
    { id: 'linh-nguyen', name: 'Người lính Nguyên trẻ', at: [-5.6, -9.4], rot: 0.9, look: NGUYEN, pose: 'kneel' },
    { id: 'be-ti', name: 'Bé Tí', at: [-1.6, -1], rot: PI, look: TI, hidden: true },
    { id: 'me-luc', name: 'Mẹ Lực', at: ME_AT, rot: 0.1, look: ME, pose: 'kneel' },
    { id: 'dua-tin', name: 'Người đưa tin', at: [-2.4, -5.6], rot: 2.6, look: { ...LINH_TAY_KHONG, top: '#8F3B32' }, hidden: true },
  ],
  start: { khoi0: 0, khoi1: 0, khoi2: 0, khoi3: 0, khoi4: 0, quan: 1, bat: 5, luoi: 0, nonTay: 0, nonLung: 1, nonMe: 0, nonEm: 0, ngua: 0 },
  build(kit, three, stage) {
    const village5 = village(kit, three, stage)
    kit.crowd({ x: -12, z: 8, w: 8, d: 5 }, 9, DAN, { rot: 0.6 })
    kit.crowd({ x: 12, z: -1, w: 6, d: 5 }, 8, DAN_GANH, { rot: 2 })
    kit.crowd({ x: 18, z: 31, w: 8, d: 4 }, 6, { ...DAN, child: true }, { pose: 'cheer' })
    kit.crowd({ x: -9.5, z: -10.6, w: 4, d: 2.4 }, 6, NGUYEN, { pose: 'kneel', rot: 0.8 })
    // Hôm nay: bãi cọc được giữ gìn, học sinh tới xem
    const [x, , z] = NAY
    const pond = new three.Mesh(new three.PlaneGeometry(20, 12).rotateX(-PI / 2), kit.mat('#6d8f8c'))
    kit.add(pond, x, z, 0.06)
    kit.stakes(x, z, { w: 17, d: 9, n: 34, h: 1.7 })
    for (let i = 0; i <= 10; i++) for (const k of [-1, 1]) kit.add(kit.box(0.12, 1, 0.12, '#cfd4d2'), x - 11 + i * 2.2, z + 7 * k)
    for (const k of [-1, 1]) kit.add(kit.box(22.2, 0.08, 0.08, '#cfd4d2'), x, z + 7 * k, 0.95)
    kit.crowd({ x: x + 1, z: z + 9.4, w: 14, d: 3 }, 16, { top: '#f4f2ea', bottom: '#27405e', hat: 'none', child: true }, { rot: PI })
    kit.stele(x - 13.6, z + 4, { rot: 0.6 })
    kit.forest('broad', { x, z: z - 20, w: 70, d: 14 }, 30)
    const horse = kit.animal(0, 0, { kind: 'horse', rot: PI })
    return (_t, _dt, v) => {
      village5(v)
      // Ngựa trạm phi theo đường làng tới quán nước
      const k = smooth(v.ngua ?? 0)
      horse.visible = k > 0.01
      const z = mix(26, -4.2, k)
      horse.position.set(mix(0, -4.6, k), kit.height(0, z) + Math.abs(Math.sin(k * 26)) * 0.22 * (1 - k), z)
      horse.rotation.y = PI + 0.25 * k
    }
  },
  ready(stage, three) {
    const { kit, player } = stage
    const me = stage.people.get('me-luc')!
    me.userData.still = true
    stage.people.get('linh-nguyen')!.userData.still = true
    wearHat(stage, three, player, 'nonEm', 0.06)
    // Con chim gỗ trong tay bé Tí
    const toy = new three.Group()
    const body = kit.box(0.1, 0.1, 0.26, '#c99a5b')
    const wing = kit.box(0.34, 0.03, 0.12, '#a9743c')
    wing.position.y = 0.06
    toy.add(body, wing)
    toy.position.set(-0.14, 0.72, 0.3)
    stage.people.get('be-ti')!.add(toy)
    // Nón đeo sau lưng suốt lúc đi quanh làng
    const back = wideHat(kit, three)
    back.position.set(0, 0.78, -0.2)
    back.rotation.x = -1.35
    back.scale.setScalar(0.72)
    player.add(back)
    kit.onTick(() => (back.visible = (stage.v.nonLung ?? 0) > 0.5))
    for (const [who, key, at] of [[player, 'nonTay', [0, 0.62, 0.36]], [me, 'nonMe', [0, 0.72, 0.5]]] as const) holdHat(stage, three, who, key, [...at] as V3)
  },
  things: [
    { at: [-6, 7.6], label: 'trống làng', action: 'Gõ trống làng', sound: 'trong', line: { who: 'ba-nuoc', text: 'Nghe trống lại nhớ hôm cả làng ra đi.' } },
    { at: [15, 29.4], label: 'lũ trẻ', action: 'Vẫy lũ trẻ', line: { who: 'chu-do', text: 'Có tiếng trẻ con là làng sống lại rồi!' } },
  ],
  steps: [
    {
      kind: 'film',
      shots: [
        { from: [-20, 24, 44], to: [-22, 18, 38], look: [2, 0, -6], seconds: 5, set: { khoi2: 1 } },
        { from: [-22, 18, 38], to: [2, 9, 40], look: [4, 1, 2], lookTo: [14, 2, 10], seconds: 6, set: { khoi4: 1 } },
      ],
    },
    {
      kind: 'talk', at: 'ba-nuoc',
      lines: [
        { who: 'ba-nuoc', text: 'Bát này bà mời. Hôm ấy cháu canh khéo lắm.', set: { bat: 4 } },
        { who: 'ba-nuoc', text: 'Lực nhắn bà nấu cho cháu bữa thật no.', if: 'uoc=an' },
        { who: 'ba-nuoc', text: 'Lực bảo cháu thèm ngủ. Trưa nay ngủ ở đây nhé.', if: 'uoc=ngu' },
        { who: 'ba-nuoc', text: 'Lực khoe cháu sắp đan lưới với mẹ nó đấy.', if: 'uoc=luoi' },
        { who: 'chu-do', text: 'Tướng thủy Ô Mã Nhi bị bắt sống! Ta lấy hơn bốn trăm thuyền!' },
      ],
    },
    { kind: 'film', shots: [{ from: [5, 2.6, 12], to: [4, 2.4, 6], look: [0, 1, 20], lookTo: [-4, 1, -3], seconds: 4, set: { ngua: 1 }, sound: 'mo' }] },
    {
      kind: 'talk', show: ['dua-tin'], cam: { from: [1.6, 2.2, -2.6], look: [-2.2, 1.2, -5.8] },
      lines: [
        { who: 'dua-tin', text: 'Cánh quân bộ cũng tan! Thoát Hoan chạy về tới Lạng Sơn rồi.', cam: { from: [1.6, 2.2, -2.6], look: [-2.2, 1.2, -5.8] } },
        { who: 'dua-tin', text: 'Đường núi nào cũng có quân ta và dân bản chặn đánh.', cam: { from: [1.6, 2.2, -2.6], look: [-2.2, 1.2, -5.8] } },
      ],
    },
    {
      kind: 'panel', cam: { from: [1, 4.4, -4], look: [1, 0.6, -11] },
      panel: {
        kind: 'sort', title: 'Hai cánh quân Nguyên hết đường ở đâu?', columns: ['Quân thủy', 'Quân bộ'],
        items: [{ text: 'Ô Mã Nhi', col: 0 }, { text: 'Thoát Hoan', col: 1 }, { text: 'Sông Bạch Đằng', col: 0 }, { text: 'Đường núi Lạng Sơn', col: 1 }],
        after: 'Cả hai cánh, thủy và bộ, đều bị chặn đánh.',
      },
    },
    {
      kind: 'talk', at: 'linh-nguyen', hide: ['dua-tin'],
      lines: [
        { who: 'linh-nguyen', text: 'Tôi chỉ muốn về nhà.', cam: LINH_CAM },
        { who: 'ba-nuoc', text: 'Đói thì ngồi xuống ăn đã. Rồi hãy về.' },
      ],
    },
    {
      kind: 'errand', goal: 'Bưng cơm cho người lính trẻ', home: { at: [3, -6.6], label: 'quán nước' },
      spots: [{ at: [-4.7, -8.4], label: 'người lính trẻ', load: 'bat', action: 'Đưa bát cơm', line: { who: 'linh-nguyen', text: 'Cảm ơn em.' } }],
    },
    {
      kind: 'talk', at: 'linh-nguyen',
      lines: [
        { who: 'linh-nguyen', text: 'Chiếc nón ấy! Anh ấy đã kéo tôi lên thuyền.', cam: LINH_CAM },
        { who: 'linh-nguyen', text: 'Anh ấy đâu rồi? Tôi chưa kịp cảm ơn.', cam: LINH_CAM },
      ],
    },
    { kind: 'film', shots: [{ from: [3.4, 2, -7.4], to: [2.8, 1.8, -7.9], look: [1.4, 1.05, -10.2], seconds: 5, set: { bat: 5 }, sound: 'nuoc' }] },
    { kind: 'talk', at: 'be-ti', show: ['be-ti'], lines: [{ who: 'be-ti', text: 'Anh Lực hứa đẽo cho em con nữa mà.' }] },
    {
      kind: 'errand', goal: 'Giúp làng dựng lại nhà',
      home: { at: [4, 13], label: 'đống rạ', leave: { who: 'chu-do', text: 'Gắng chút nữa, sắp tới nhà rồi!' } },
      helper: { id: 'chu-do', then: [4.6, -7.4] },
      spots: [
        { at: [-10.6, 13], label: 'mái nhà dột', load: 'ra', action: 'Đặt bó rạ', work: { tool: 'phu', need: 4, word: 'Rải rạ', cover: '#d9b85e' }, set: { khoi1: 1 }, line: { who: 'chu-do', text: 'Có rạ mới, mưa không dột nữa.' } },
        { at: [20, 1.4], label: 'nhà đang dựng', load: 'cot', action: 'Hạ cột xuống', work: { tool: 'cuoc', need: 5, word: 'Vun đất', cover: '#8d6b45', raise: true }, set: { khoi3: 1 }, line: { who: 'chu-do', text: 'Cột vững rồi. Nhóm bếp thôi!' } },
      ],
    },
    { kind: 'film', at: 'me-luc', set: { nonTay: 1, nonLung: 0 }, tween: 0, shots: [{ from: [9, 5, 28], to: [10.6, 3.4, 24.5], look: [15.6, 1.4, 17], seconds: 3 }] },
    {
      kind: 'film', put: { em: { at: [14, 19.6], rot: 2.4 } },
      shots: [
        { from: [12.2, 1.9, 22], to: [12.8, 1.7, 21.2], look: [15, 0.9, 18.4], seconds: 5, set: { nonTay: 0, nonMe: 1 } },
        { from: [18.4, 1.7, 21], to: [17.8, 1.5, 20.4], look: [15.5, 0.9, 18.2], seconds: 7 },
        { from: [12, 1.8, 22.4], to: [12.4, 1.7, 21.8], look: [14.4, 1, 19], seconds: 5, set: { nonMe: 0, nonEm: 1 } },
      ],
    },
    { kind: 'talk', cam: { from: [11.6, 2.2, 22], look: [15.6, 1, 17.6] }, lines: [{ who: 'me-luc', text: 'Kim này cháu vẫn giữ à? Mắt này ai dạy cháu?' }, { who: 'me-luc', text: 'Cầm đầu dây giúp bác. Còn năm mắt nữa thôi.' }] },
    {
      kind: 'panel', cam: { from: [17.4, 3.4, 23], look: [16.4, 0.2, 16.6] },
      panel: {
        kind: 'order', title: 'Đan năm mắt lưới theo đúng thứ tự', value: 'luoi',
        items: [
          { text: 'Làng trống', photo: 'lang-trong' },
          { text: 'Thuyền gạo', photo: 'thuyen-gao' },
          { text: 'Cọc gỗ', photo: 'cam-coc' },
          { text: 'Con nước', photo: 'con-nuoc' },
          { text: 'Tiếng trống', photo: 'tieng-trong' },
        ],
      },
    },
    {
      kind: 'film', go: { 'chu-do': [11, 13.6] },
      shots: [
        { from: [16.4, 1.7, 20.6], to: [16.4, 1.5, 19.6], look: [16.4, 1.4, 16.6], seconds: 4 },
        { from: [4, 7, 30], to: [0, 13, 38], look: [15, 3, 11], lookTo: [6, 2, 0], seconds: 7, set: { khoi0: 1 } },
      ],
    },
    {
      kind: 'panel', cam: { from: [1, 4.4, -4], look: [1, 0.6, -11] },
      panel: {
        kind: 'sort', title: 'Ba lần quân Mông – Nguyên sang, trận nào quyết định?', columns: ['1258', '1285', '1288'],
        items: [{ text: 'Đông Bộ Đầu', col: 0 }, { text: 'Tây Kết', col: 1 }, { text: 'Hàm Tử', col: 1 }, { text: 'Chương Dương', col: 1 }, { text: 'Bạch Đằng', col: 2 }],
        after: 'Cả ba lần: rút lui trước, phản công sau.',
      },
    },
    {
      kind: 'choose', question: 'Thiếu thứ nào thì trận Bạch Đằng khó thắng nhất?', cam: { from: [1, 4.4, -4], look: [1, 0.6, -11] },
      put: { em: { at: [1, -5.6], rot: PI }, 'ba-nuoc': { at: [1, -8.9], rot: 0 }, 'chu-do': { at: [4.6, -7.4], rot: -0.6 } },
      options: [
        { text: 'Hạt thóc', right: true, reply: { who: 'ba-nuoc', text: 'Còn gạo thì giặc đâu đã phải bỏ về qua đây.' } },
        { text: 'Mái chèo', right: true, reply: { who: 'chu-do', text: 'Không ai chèo ra nhử thì ai đưa chúng vào bãi cọc?' } },
        { text: 'Gỗ lim', right: true, reply: { who: 'chu-do', text: 'Bỏ gỗ của chú ra á? Thế lấy gì mà cắm?' } },
        { text: 'Con nước', right: true, reply: { who: 'ba-nuoc', text: 'Có gỗ mà không ai xem con nước, cũng bằng không.' } },
        { text: 'Lá cờ lệnh', right: true, reply: { who: 'ba-nuoc', text: 'Đông người mà mỗi người một ý thì cũng thua.' } },
      ],
    },
    {
      kind: 'panel',
      panel: { kind: 'card', title: 'Hai trận trên một dòng sông', text: 'Năm 938 Ngô Quyền chặn địch tiến vào. Năm 1288 Trần Quốc Tuấn đánh địch rút ra. Cả hai đều dựa vào cọc gỗ và thủy triều.', question: 'Bài học nào từ hai trận còn đúng cho hôm nay?' },
    },
    {
      kind: 'panel',
      panel: { kind: 'card', title: 'Trận thắng để lại điều gì?', text: 'Nước ta giữ được độc lập. Cả nước đã chung một sức. Muốn vững bền thì lúc yên bình phải thương dân, chăm lo cho dân.', question: 'Theo em, vì sao phải chăm lo cho dân cả khi không có giặc?' },
    },
    {
      kind: 'talk', cam: { from: [NAY[0] + 15, 7, NAY[2] + 19], look: [NAY[0], 0.6, NAY[2]] },
      lines: [
        { who: 'chim', text: 'Hôm nay ở Quảng Ninh, ta vẫn thấy những cây cọc năm xưa.' },
        { who: 'chim', text: 'Từ đó, quân Nguyên không sang xâm lược Đại Việt lần nào nữa.' },
      ],
    },
    { kind: 'film', shots: [{ from: [15, 1.9, 14.9], to: [14.6, 2.3, 14.3], look: [9, 1, 30], seconds: 5 }] },
  ],
}

const tideShot = { chapter: 'nuoc-rut', from: [-31, 6, 14] as V3, look: [-16, -0.2, -6] as V3 }

/** Vùng từ Thăng Long tới Vân Đồn. Bờ biển và sông vẽ ước lệ theo ngày nay. */
const map: StoryMap = {
  lon: [105.4, 108.1],
  lat: [20.35, 21.9],
  land: [
    [108.1, 21.55], [107.98, 21.48], [107.75, 21.4], [107.5, 21.28], [107.38, 21.08], [107.25, 21.0], [107.08, 20.95], [106.93, 20.92], [106.86, 20.86],
    [106.8, 20.8], [106.79, 20.68], [106.7, 20.64], [106.62, 20.5], [106.58, 20.3], [105.3, 20.3], [105.3, 22], [108.1, 22],
  ],
  islands: [
    [[107.42, 21.14], [107.55, 21.2], [107.6, 21.14], [107.48, 21.04]],
    [[106.93, 20.77], [107.02, 20.86], [107.12, 20.8], [107.03, 20.72]],
    [[107.47, 20.93], [107.58, 20.98], [107.55, 20.9]],
  ],
  rivers: [
    [[105.4, 21.22], [105.7, 21.12], [105.86, 21.04], [105.94, 20.85], [106.06, 20.64], [106.28, 20.46], [106.58, 20.36]],
    [[105.88, 21.07], [106.1, 21.08], [106.32, 21.12], [106.5, 21.05], [106.65, 21.0], [106.77, 20.92], [106.84, 20.82]],
    [[106.32, 21.12], [106.28, 21.3], [106.35, 21.5]],
  ],
  places: {
    'lang-son': { at: [106.76, 21.83], label: 'Lạng Sơn', dx: 46 },
    'cua-luc': { at: [107.05, 20.97], label: 'Cửa Lục', above: true },
    'thang-long': { at: [105.85, 21.04], label: 'Thăng Long', above: true },
    'van-kiep': { at: [106.32, 21.13], label: 'Vạn Kiếp' },
    'bach-dang': { at: [106.77, 20.91], label: 'Bạch Đằng', dx: -42 },
    'van-don': { at: [107.5, 21.0], label: 'Vân Đồn', above: true },
  },
}

export const story: Story = {
  eventId: 'bach-dang-1288',
  title: 'Con nước Bạch Đằng',
  role: 'Em là em bé làng chài ven sông, rành con nước và chèo thuyền giỏi.',
  question: 'Một đội quân rất mạnh, vì sao lại thua một con sông?',
  map,
  chapters: [lang1, vanDon, baiCoc, demCau, tranDanh, lang5],
  ending: 'Có hạt thóc giấu đi, có người vác gỗ, có người tháo cầu trong đêm, có người canh con nước.',
  review: [
    {
      kind: 'order', title: 'Chuyện nào xảy ra trước?',
      items: [
        { text: 'Làng trống', photo: 'lang-trong' }, { text: 'Thuyền gạo chìm', photo: 'thuyen-gao' }, { text: 'Cắm cọc', photo: 'cam-coc' },
        { text: 'Nhử địch', photo: 'nhu-dich' }, { text: 'Triều rút', photo: 'the' },
      ],
    },
    {
      kind: 'pick', title: 'Lúc nào thì nên nổi trống?',
      options: [
        { text: 'Nước lớn', photo: 'nuoc-lon', reply: 'Cọc còn ngập, thuyền địch đi qua mất.' },
        { text: 'Nước vừa rút, lộ đầu cọc', photo: 'con-nuoc', right: true },
        { text: 'Nước cạn hẳn', photo: 'nuoc-can', reply: 'Muộn rồi, địch đã ra khỏi khúc sông.' },
      ],
    },
    {
      kind: 'sort', title: 'Ai làm việc gì?', columns: ['Trần Khánh Dư', 'Trần Quốc Tuấn', 'Ô Mã Nhi'],
      items: [{ text: 'Phá đoàn thuyền lương', col: 0 }, { text: 'Bày trận cọc trên sông', col: 1 }, { text: 'Chỉ huy thủy quân Nguyên', col: 2 }],
    },
    {
      kind: 'pick', title: 'Vì sao quân Nguyên phải rút?',
      options: [
        { text: 'Thích đi đường biển' },
        { text: 'Hết lương thực và bị đánh nhiều nơi', right: true },
        { text: 'Đã chiếm được mọi thứ' },
      ],
    },
    {
      kind: 'sort', title: 'Trận năm 938 hay trận năm 1288?', columns: ['938', '1288'],
      items: [{ text: 'Chặn địch tiến vào', col: 0 }, { text: 'Đánh địch rút lui', col: 1 }, { text: 'Kết thúc thời Bắc thuộc', col: 0 }, { text: 'Chấm dứt xâm lược Mông – Nguyên', col: 1 }],
    },
    {
      kind: 'pick', title: 'Vì sao nói "năm nay đánh giặc nhàn"?',
      options: [{ text: 'Giặc ít hơn', reply: 'Không đâu, giặc vẫn rất đông.' }, { text: 'Ta đã chuẩn bị và biết cách đánh', right: true }, { text: 'Trời lạnh, giặc tự về' }],
    },
    {
      kind: 'sort', title: 'Vì sao thắng, và thắng để lại điều gì?', columns: ['Vì sao thắng', 'Để lại điều gì'],
      items: [{ text: 'Cả nước đoàn kết', col: 0 }, { text: 'Giữ được độc lập', col: 1 }, { text: 'Kế sách đúng', col: 0 }, { text: 'Quân Nguyên không sang nữa', col: 1 }],
    },
  ],
  photos: {
    the: { chapter: 'nuoc-rut', from: [-33, 12, -46], look: [2, -1, 6], v: { trieu: 0, mac: 1, ra: 0.8, lua: 1, gio: 0.9, neo: -32 }, hide: ['luc', 'chi-do'] },
    'lang-trong': { chapter: 'lang-trong', from: [-22, 15, 36], look: [2, 0, -4], v: { khoi0: 0, khoi1: 0, khoi2: 0, khoi3: 0, khoi4: 0, dan: 0 }, hide: ['luc', 'me-luc', 'truong-lang'] },
    'quan-nuoc': { chapter: 'quan-nuoc', from: [9, 4.6, 1], look: [1, 1, -11], v: {} },
    'thuyen-gao': { chapter: 'van-don', from: [29, 9, -126], look: [50, 0, -146], v: { luong: 1, ra: 1, nghieng: 1, thoc: 1 } },
    'cam-coc': { chapter: 'rung-coc', from: [-34, 7, 22], look: [-19, 0.4, -10], v: { coc: 1, keo: 0.8 } },
    'pha-cau': { chapter: 'pha-cau', from: [13, 5, -2], look: [-1, 1, -18], v: { sap: 0.42, lung: 1, ngua: 1 }, hide: ['luc', 'doi-truong', 'canh1', 'canh2', 'canh3'] },
    'nhu-dich': { chapter: 'nuoc-rut', from: [18, 11, 28], look: [-3, 2, 72], v: { trieu: 1, neo: 74, phao: 1 } },
    'con-nuoc': { ...tideShot, v: { trieu: 0.5 } },
    'nuoc-lon': { ...tideShot, v: { trieu: 1 } },
    'nuoc-can': { ...tideShot, v: { trieu: 0 } },
    'tieng-trong': { chapter: 'nuoc-rut', from: [-37.6, 9.6, -13.6], look: [-42.6, 9, -8.6], v: { trieu: 0.5 } },
  },
}
