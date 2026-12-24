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

const lang1: Chapter = {
  id: 'lang-trong', title: 'Làng trống', when: 'Cuối năm 1287',
  brief: {
    where: 'làng chài bên sông Bạch Đằng', photo: 'lang-trong',
    before: 'Nước ta khi ấy tên là Đại Việt, do nhà Trần trị vì. Quân Mông – Nguyên từ phương Bắc đã sang đánh hai lần, đều thua.',
    now: 'Quân Nguyên kéo sang lần thứ ba. Dân làng giấu hết thóc gạo rồi rời nhà, để quân địch tới nơi không có gì ăn.',
    task: 'Em là em bé làng chài. Hãy giúp dân làng giấu ba giỏ thóc.',
    words: [
      { word: 'Quân Nguyên', means: 'Quân của triều đại do người Mông Cổ lập ở Trung Quốc.' },
      { word: 'Vườn không nhà trống', means: 'Cất hết lương thực, bỏ nhà đi, để địch không có gì dùng.' },
      { word: 'Hai lần trước', means: 'Năm 1258 và năm 1285.' },
    ],
    map: { here: 'bach-dang', caption: 'Đường quân Nguyên kéo vào', routes: [[[106.76, 21.9], [106.55, 21.5], [106.34, 21.2]], [[106.24, 21.12], [106.05, 21.1], [105.93, 21.06]], [[108.1, 21.1], [107.62, 20.83], [107.12, 20.68], [106.9, 20.8]]] },
  },
  world: { style: 'dong-ho', time: 'dawn', weather: 'mist', ground: 'grass', spawn: [0, 30], bounds: 43, terrain: { water: true, shape: villageGround } },
  player: EM,
  people: [
    { id: 'truong-lang', name: 'Ông trưởng làng', at: [-2, 21], look: TRUONG_LANG },
    { id: 'me-luc', name: 'Mẹ Lực', at: VILLAGE_PEOPLE_AT.me, rot: 0.2, look: ME },
    { id: 'luc', name: 'Anh Lực', at: VILLAGE_PEOPLE_AT.luc, rot: 0.6, look: LUC },
    { id: 'ba-nuoc', name: 'Bà hàng nước', at: VILLAGE_PEOPLE_AT.ba, look: BA },
  ],
  start: { khoi0: 1, khoi1: 1, khoi2: 1, khoi3: 1, khoi4: 1, quan: 1, bat: 3, nonLuc: 0, nonEm: 0, dan: 3 },
  build(kit, three, stage) {
    const village1 = village(kit, three, stage)
    kit.crowd({ x: -36, z: 12, w: 3.4, d: 60 }, 64, DAN_GANH, { march: [0, 1.3] })
    const groups = [
      kit.crowd({ x: -8, z: 14, w: 6, d: 4 }, 7, DAN_GANH, { rot: -PI / 2 }),
      kit.crowd({ x: 12, z: -2, w: 6, d: 4 }, 7, DAN, { rot: -PI / 2 }),
      kit.crowd({ x: 14, z: 24, w: 6, d: 4 }, 7, DAN_GANH, { rot: -PI / 2 }),
    ]
    return (_t, _dt, v) => {
      village1(v)
      groups.forEach((g, i) => (g.visible = (v.dan ?? 0) > i + 0.5))
    }
  },
  ready(stage, three) {
    wearHat(stage, three, stage.people.get('luc')!, 'nonLuc')
    wearHat(stage, three, stage.player, 'nonEm', 0.06)
  },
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
      kind: 'talk', at: 'me-luc',
      lines: [
        { who: 'me-luc', text: 'Tấm lưới này mẹ đan dở, con về mẹ đan tiếp.' },
        { who: 'luc', text: 'Con vào lính thủy rồi. Mẹ theo làng đi trước nhé.' },
        { who: 'me-luc', text: 'Nhớ ăn no rồi hãy chèo.', set: { nonLuc: 1 } },
        { who: 'luc', text: 'Rộng thế này, mưa thì che được cả hai anh em.', set: { nonLuc: 0, nonEm: 1 }, cam: { from: [9, 2.6, 21.5], look: [11, 1, 17] } },
      ],
    },
    {
      kind: 'talk', at: 'ba-nuoc', set: { nonLuc: 1, nonEm: 0 }, tween: 0.2, go: { luc: [6.5, 11] },
      lines: [
        { who: 'ba-nuoc', text: 'Bà đi sau cùng. Bà còn phải xem con nước.' },
        { who: 'ba-nuoc', text: 'Sáng nước lên, chiều nước xuống, quên là mắc cạn đấy.' },
      ],
    },
    {
      kind: 'errand', goal: 'Giấu ba giỏ thóc cho kín', home: { at: [4, 11.6], label: 'sân thóc' },
      helper: { id: 'luc', then: [9, -25] },
      spots: [
        { at: [-20.5, 8.5], label: 'bụi tre', action: 'Giấu giỏ dưới hầm', set: { khoi1: 0, dan: 2 }, line: { who: 'luc', text: 'Kín rồi! Anh chạy ra thuyền đây.' } },
        { at: [9, -20], label: 'thuyền ở bến', action: 'Giấu giỏ dưới đáy thuyền', set: { khoi3: 0, dan: 1 }, line: { who: 'truong-lang', text: 'Khéo lắm! Còn chỗ nào nữa không?' } },
        { at: [-11, -10], label: 'hốc đá', action: 'Giấu giỏ vào hốc đá', set: { khoi2: 0, dan: 0 }, line: { who: 'truong-lang', text: 'Thế là giặc tới cũng nhịn đói.' } },
      ],
    },
    {
      kind: 'talk', at: 'truong-lang', put: { 'truong-lang': { at: [-26, 20], rot: 1.2 } }, hide: ['luc'], set: { khoi0: 0, khoi1: 0, khoi2: 0, khoi3: 0, khoi4: 0, dan: 0 },
      lines: [{ who: 'truong-lang', text: 'Hai lần trước giặc cũng đông, rồi cũng phải về.' }],
    },
    {
      kind: 'talk',
      lines: [
        { who: 'truong-lang', text: 'Năm 1258 và năm 1285, ta đều rút khỏi Thăng Long trước.' },
        { who: 'truong-lang', text: 'Giặc vào thành trống, đói, ta mới đánh lại.' },
      ],
    },
    { kind: 'talk', at: [-6, 9], atLabel: 'chiếc trống làng', lines: [{ who: 'chim', text: 'Rời bỏ nhà cửa là thua, hay là một cách đánh?' }] },
    {
      kind: 'film', hide: ['me-luc', 'truong-lang'], put: { em: { at: [-36, 14], rot: 1.6 } },
      shots: [{ from: [-28, 8, 18], to: [-20, 24, 44], look: [0, 2, 2], lookTo: [2, 0, -6], seconds: 8, caption: 'Vườn không nhà trống' }],
    },
  ],
}

// ---------------------------------------------------------------- Hồi 2, vịnh Vân Đồn
const REEFS = [
  { x: 3, z: -44, r: 2.3 }, { x: -6, z: -56, r: 2.4 }, { x: 5.5, z: -67, r: 2.4 },
  { x: -2, z: -79, r: 2.4 }, { x: 7, z: -90, r: 2.2 }, { x: -6.5, z: -98, r: 2.2 },
]
const vanDon: Chapter = {
  id: 'van-don', title: 'Lửa trên biển Vân Đồn', when: 'Đầu năm 1288',
  brief: {
    where: 'vùng biển Vân Đồn', photo: 'thuyen-gao',
    before: 'Quân Nguyên kéo vào, nhưng nhiều nơi đã cất hết thóc gạo. Cả đạo quân trông chờ đoàn thuyền chở lương thực đi đường biển.',
    now: 'Tướng Trần Khánh Dư giữ biển Vân Đồn. Ông thua trận đầu, rồi quay lại đánh đoàn thuyền lương. Hết gạo, quân Nguyên phải bỏ Thăng Long.',
    task: 'Tìm đoàn thuyền chở gạo của địch, rồi dẫn thuyền ta qua khe đá ngầm.',
    words: [
      { word: 'Thuyền lương', means: 'Thuyền chở gạo và đồ ăn cho quân lính.' },
      { word: 'Thăng Long', means: 'Kinh đô nước ta thời Trần, nay là Hà Nội.' },
      { word: 'Thoát Hoan', means: 'Hoàng tử nhà Nguyên, chỉ huy đạo quân sang đánh nước ta.' },
    ],
    map: { here: 'van-don', caption: 'Đường thuyền lương của địch', routes: [[[108.1, 20.98], [107.85, 20.94], [107.6, 20.98]]] },
  },
  world: {
    style: 'dong-ho', time: 'dusk', weather: 'clear', ground: 'sand', spawn: [4, 33], bounds: 43,
    terrain: {
      water: true,
      shape: (x, z) => -3 + 4.2 * smooth((33 - Math.hypot(x, z - 24)) / 8) + 7.5 * smooth((15 - Math.hypot(x + 17, z - 10)) / 11),
    },
  },
  player: EM,
  people: [
    { id: 'chi-nuoi', name: 'Chị nuôi quân', at: [2, 21], rot: 0.3, look: { top: '#A8694A', bottom: '#2F2A26', hat: 'turban', hold: 'basket' } },
    { id: 'luc', name: 'Anh Lực', at: [5.5, 22], rot: -0.4, look: LUC },
    { id: 'bac-lai', name: 'Bác lái thuyền', at: [-1.5, 22.5], rot: 0.8, look: { top: '#5B6E73', bottom: '#3E342C', hat: 'turban' } },
    { id: 'khanh-du', name: 'Trần Khánh Dư', at: [18, 17], rot: -1.2, look: BONG },
    { id: 'linh-kinh', name: 'Người lính Thăng Long', at: [0, 26], rot: 0.2, look: { ...LINH_TAY_KHONG, top: '#8F3B32' }, hidden: true },
  ],
  start: { nonLuc: 1, luong: 0, ra: 0, nghieng: 0, thoc: 0, vot: 0 },
  build(kit, three, stage) {
    kit.house(13, 28, { kind: 'thatch', rot: -0.7, s: 0.8 })
    kit.house(22, 17, { kind: 'thatch', rot: -1.4, s: 0.8 })
    kit.house(-12, 31, { kind: 'thatch', rot: 0.8, s: 0.8 })
    kit.fire(2.6, 18.6, { s: 0.6 })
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
    return (t, _dt, v) => {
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
      saved.visible = (v.vot ?? 0) > 0.05
      saved.position.set(0, mix(-1.8, -0.35, v.vot ?? 0), 0.9)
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
  steps: [
    { kind: 'film', shots: [{ from: [4, 13, -116], to: [12, 8, -124], look: [74, 0, -146], lookTo: [62, 0, -146], seconds: 7 }] },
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
      board: { em: { on: 'thuyen', seat: [0, -0.35, 2.1] }, luc: { on: 'thuyen', seat: [0, -0.3, -2] } }, hide: ['bac-lai'],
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
      kind: 'film',
      shots: [
        { from: [6, 5, -120], to: [-3, 4, -122], look: [0, 1, -112], seconds: 3.5, set: { luong: 0.75 }, sound: 'trong' },
        { from: [4, 20, -96], to: [22, 15, -108], look: [30, 0, -135], lookTo: [44, 0, -138], seconds: 7, set: { ra: 1, luong: 1 }, sound: 'trong' },
        { from: [28, 9, -126], to: [33, 6, -127], look: [48, 0, -143], seconds: 6, set: { nghieng: 1, thoc: 1 }, sound: 'nuoc' },
        { from: [6, 3.2, -108], to: [4, 2.6, -109], look: [0, 0.4, -112.5], seconds: 4.5, set: { vot: 1 }, sound: 'nuoc' },
        { from: [2, 6, -110], to: [0, 4.6, -112], look: [-4, 2.4, -121], seconds: 5.5, line: { who: 'chim', text: 'Đó là tướng Trần Khánh Dư. Ông vừa cắt đường tiếp tế của địch.' } },
      ],
    },
    {
      kind: 'talk', at: 'linh-kinh', show: ['linh-kinh'], board: { em: null, luc: null }, put: { em: { at: [4, 34], rot: PI }, luc: { at: [4.5, 23], rot: -0.6 } }, yaw: 0,
      lines: [
        { who: 'linh-kinh', text: 'Thăng Long vắng tanh! Giặc vào thành mà không có gì ăn.' },
        { who: 'linh-kinh', text: 'Chúng đốt phá, rồi kéo nhau về Vạn Kiếp.' },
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

const baiCoc: Chapter = {
  id: 'rung-coc', title: 'Rừng cọc dưới nước', when: 'Mùa xuân năm 1288',
  brief: {
    where: 'bãi sông Bạch Đằng', photo: 'cam-coc',
    before: 'Mất thuyền lương, quân Nguyên đói và mệt. Họ tìm đường về nước theo hai ngả: đường bộ và đường sông Bạch Đằng.',
    now: 'Trần Quốc Tuấn chỉ huy quân ta. Ông cho cắm cọc gỗ xuống sông để chặn thuyền lớn, như Ngô Quyền từng làm năm 938.',
    task: 'Đo mực nước, chọn chỗ cắm cọc, rồi cùng mọi người kéo gỗ.',
    words: [
      { word: 'Trần Quốc Tuấn', means: 'Còn gọi là Trần Hưng Đạo, vị tướng tài của nhà Trần.' },
      { word: 'Thủy triều', means: 'Nước biển dâng rồi rút mỗi ngày, kéo nước cửa sông theo.' },
      { word: 'Luồng', means: 'Chỗ sông sâu, thuyền lớn đi được.' },
      { word: 'Ngô Quyền', means: 'Người thắng quân Nam Hán trên sông Bạch Đằng, năm 938.' },
    ],
    map: { here: 'bach-dang', caption: 'Đường quân Nguyên rút về', routes: [[[106.36, 21.22], [106.55, 21.5], [106.76, 21.86]], [[106.4, 21.1], [106.65, 21.0], [106.74, 20.94]]] },
  },
  world: { style: 'dong-ho', time: 'day', weather: 'mist', ground: 'mud', spawn: [-36, 31], bounds: 52, terrain: { water: true, shape: riverGround, minY: -0.8 } },
  player: EM, yaw: -0.6,
  people: [
    { id: 'ba-nuoc', name: 'Bà hàng nước', at: [-38, 20], rot: 0.6, look: BA },
    { id: 'doi-truong', name: 'Người đội trưởng', at: [-26, 10], rot: 0, look: { ...LINH_TAY_KHONG, hat: 'helmet' } },
    { id: 'chu-do', name: 'Chú Đô', at: [-31, -6], rot: 0.8, look: DO },
    { id: 'tho-deo', name: 'Bác thợ đẽo', at: [-28, -10], rot: 0.5, look: { top: '#7E6A55', bottom: '#4A3B30', hat: 'turban' } },
    { id: 'luc', name: 'Anh Lực', at: [-27.5, 1.6], rot: 1.2, look: LUC },
    { id: 'gay', name: 'Vị tướng già', at: [-44, -6], rot: 1.4, look: { top: '#6B5230', bottom: '#3A2F26', hat: 'crown', robe: true, hold: 'staff' } },
    { id: 'giap1', name: '', at: [-46, -9.5], rot: 1.4, look: { ...LINH, hat: 'helmet' } },
    { id: 'giap2', name: '', at: [-46.5, -3.5], rot: 1.4, look: { ...LINH, hat: 'helmet' } },
  ],
  start: { trieu: 0, coc: 0, cocA: 0, cocB: 0, keo: 0, mua: 0, nonLuc: 1, nonEm: 0, nguoi: 1 },
  build(kit, three) {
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
    const N = 500
    const drops = new three.BufferGeometry().setAttribute('position', new three.Float32BufferAttribute(new Float32Array(N * 6), 3))
    const rain = new three.LineSegments(drops, new three.LineBasicMaterial({ color: '#dfe9ee', transparent: true, opacity: 0.55 }))
    rain.frustumCulled = false
    kit.root.add(rain)
    const rs = Array.from({ length: N }, () => [-26 + (kit.rand() - 0.5) * 36, kit.rand() * 14, 4 + (kit.rand() - 0.5) * 36] as const)
    const dep = drops.attributes.position as THREE.BufferAttribute
    return (t, _dt, v) => {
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
  steps: [
    { kind: 'film', sound: 'go', shots: [{ from: [-50, 16, 46], to: [-34, 9, 30], look: [-12, 0, -10], lookTo: [-20, 0, -14], seconds: 7, sound: 'go' }] },
    {
      kind: 'talk', at: 'ba-nuoc',
      lines: [
        { who: 'ba-nuoc', text: 'Vị tướng kia hỏi bà mãi về con nước.', cam: { from: [-34, 9, 6], look: [-45, 8.4, -6.5] } },
        { who: 'ba-nuoc', text: 'Bà bảo: hỏi cháu này này, nó rành luồng lạch nhất!' },
        { who: 'chim', text: 'Người ta kể rằng chính bà đã mách con nước cho Trần Quốc Tuấn.' },
      ],
    },
    {
      kind: 'talk', at: 'doi-truong',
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
    { kind: 'talk', at: 'luc', set: { mua: 1 }, lines: [{ who: 'luc', text: 'Đội vào. Em mà ốm thì ai canh nước cho bọn anh?', set: { nonLuc: 0, nonEm: 1 } }] },
    {
      kind: 'rhythm', goal: 'Hò cùng mọi người, kéo cây gỗ cuối', word: 'Dô ta!', need: 7, period: 1.2, value: 'keo',
      put: { em: { at: [-25.4, 5], rot: PI / 2 }, luc: { at: [-27.2, 5], rot: PI / 2 } }, cam: { from: [-19, 3.8, 14], look: [-25, 1.4, 3.4] },
      miss: { who: 'chu-do', text: 'Ha ha, lỡ nhịp rồi! Hò lại nào!' },
    },
    { kind: 'talk', set: { mua: 0 }, put: { em: { at: [-33, 6], rot: -1 }, luc: { at: [-34.6, 7.4], rot: 1.8 } }, lines: [{ who: 'luc', text: 'Đánh xong anh về đan nốt cho mẹ. Mẹ đan chậm lắm.' }] },
    {
      kind: 'talk', at: 'doi-truong',
      lines: [
        { who: 'doi-truong', text: 'Giặc rút theo hai đường. Đường thủy qua đây là Ô Mã Nhi.' },
        { who: 'doi-truong', text: 'Quân ta nấp hai bờ. Bè lửa chờ ở phía trên.' },
      ],
    },
    { kind: 'talk', cam: { from: [-38, 11, 30], look: [-12, 0, -8] }, lines: [{ who: 'chim', text: 'Năm 938 địch tiến vào, năm 1288 địch rút ra. Kế nào khó hơn?' }] },
    {
      kind: 'film', set: { nguoi: 0 }, tween: 0, put: { em: { at: [-37, 14], rot: 1.6 }, 'doi-truong': { at: [-38.5, 12], rot: 1.6 }, 'ba-nuoc': { at: [-38.5, 16], rot: 1.6 }, 'chu-do': { at: [-41, 3], rot: 1.6 }, 'tho-deo': { at: [-41, 0], rot: 1.6 }, luc: { at: [-37, 10], rot: 1.6 } },
      shots: [
        { from: [-42, 6.5, 22], to: [-41, 6, 20], look: [-20, 1, -6], seconds: 8, set: { trieu: 1 }, line: { who: 'doi-truong', text: 'Giờ nhìn xem, có ai biết dưới kia có gì không?' }, sound: 'nuoc' },
        { from: [-41, 6, 20], to: [-34, 10, 10], look: [-20, 1, -6], lookTo: [0, 1, -40], seconds: 5, line: { who: 'ba-nuoc', text: 'Con sông biết giữ bí mật. Cháu cũng giữ nhé!' } },
        { from: [-34, 10, 10], to: [-20, 14, 14], look: [0, 1, -40], seconds: 4.5, caption: 'Tháng Tư, năm 1288' },
      ],
    },
  ],
}

const lane = (z: number) => Math.sin(z / 17) * 8
const FLEET: XZ[] = [[0, 0], [-13, 13], [13, 11], [1, 25], [-17, 33], [16, 32], [-3, 47], [15, 55], [-14, 58], [3, 72]]

const tranDanh: Chapter = {
  id: 'nuoc-rut', title: 'Khi nước rút', when: 'Ngày 9 tháng 4 năm 1288',
  brief: {
    where: 'sông Bạch Đằng', photo: 'nhu-dich',
    before: 'Cọc gỗ đã cắm xong, nằm kín dưới nước. Quân ta nấp hai bên bờ sông, chờ thuyền địch tới.',
    now: 'Tướng Ô Mã Nhi dẫn đoàn thuyền Nguyên rút ra biển. Quân ta nhử thuyền địch vào bãi cọc, đợi nước rút rồi cùng xông ra đánh.',
    task: 'Chèo thuyền nhử địch đuổi theo, rồi canh con nước để đánh trống báo hiệu.',
    words: [
      { word: 'Nhử', means: 'Giả vờ thua để địch đuổi theo vào chỗ mình bày sẵn.' },
      { word: 'Mắc cạn', means: 'Thuyền vướng đáy sông vì nước nông, không đi được nữa.' },
      { word: 'Nguyễn Khoái', means: 'Tướng nhà Trần, dẫn quân ra nhử và chặn địch.' },
    ],
    map: { here: 'bach-dang', caption: 'Đường thuyền Ô Mã Nhi rút', routes: [[[106.4, 21.1], [106.65, 21.0], [106.74, 20.94]]] },
  },
  world: { style: 'dong-ho', time: 'dawn', timeTo: 'dusk', weather: 'clear', ground: 'mud', spawn: [-38, 40], bounds: 60, terrain: { water: true, shape: riverGround } },
  player: EM,
  people: [
    { id: 'luc', name: 'Anh Lực', at: [-37, 44], look: LUC },
    { id: 'chi-do', name: 'Chị chèo đò', at: [-39, 44], look: { top: '#6E4A5A', bottom: '#2F2A26', hat: 'turban' } },
    { id: 'giu-trong', name: 'Người giữ trống', at: [-43.6, -10.6], rot: 1.2, look: { ...LINH_TAY_KHONG, top: '#7A2F2A' } },
  ],
  start: { trieu: 1, gio: 0, canh: 0, mac: 0, ra: 0, lua: 0, vua: 0, nonEm: 1, nonLuc: 0, nonTroi: 0 },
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
      return { g, x, z, lean: (i % 2 ? 1 : -1) * (0.14 + (i % 3) * 0.05), late: (i * 3 % 10) / 10 }
    })
    const small = Array.from({ length: 22 }, (_, i) => {
      const left = i % 2 === 0
      const z = -44 + i * 4.4
      const g = group(kit, three, left ? -44 : 44, z)
      g.add(kit.boat(0, 0, { kind: 'sampan', crew: 3, rot: left ? PI / 2 : -PI / 2, s: 1.05 }))
      return { g, from: left ? -30 : 30, to: (left ? -1 : 1) * (4 + (i % 4) * 2.6), lag: (i % 6) * 0.07 }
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
        const k = smooth((v.ra ?? 0) * 1.4 - b.lag)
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
      royal.position.set(-4, tide, mix(190, 132, v.vua ?? 0))
      royal.visible = (v.vua ?? 0) > 0.01
      floating.visible = (v.nonTroi ?? 0) > 0.01
      floating.position.set(mix(-9.5, -11.4, v.nonTroi ?? 0), -0.52 + tide + Math.sin(t * 1.3) * 0.05, mix(-39, -44, v.nonTroi ?? 0))
      floating.rotation.set(Math.sin(t) * 0.08, t * 0.12, 0.1)
    }
  },
  ready(stage, three) {
    wearHat(stage, three, stage.people.get('luc')!, 'nonLuc')
    wearHat(stage, three, stage.player, 'nonEm', 0.06)
  },
  steps: [
    {
      kind: 'film', board: {
        em: { on: 'thuyen', seat: [0, -0.35, 2.1], rot: 0 }, 'chi-do': { on: 'thuyen', seat: [0, -0.3, -2] }, luc: { on: 'thuyen2', seat: [0, -0.3, -1.6] },
      },
      shots: [{ from: [-20, 5, 36], to: [-4, 7, 44], look: [0, 6, 100], seconds: 8 }],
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
    { kind: 'talk', set: { canh: 0 }, tween: 0.1, lines: [{ who: 'giu-trong', text: 'Nghe chưa? Hai bờ đang đáp lại trống của cháu đấy!' }], sound: 'trong' },
    {
      kind: 'film', set: { canh: 0 }, tween: 0,
      shots: [
        { from: [-27.4, 2.6, 13], to: [-26.8, 1.7, 9.5], look: [-21.5, 0.6, 0], seconds: 5, set: { trieu: 0.3, gio: 0.4 }, sound: 'nuoc' },
        { from: [-30, 6, 16], to: [-26, 5, 10], look: [-12, 0, -6], seconds: 6, set: { trieu: 0.06, mac: 1 }, caption: 'Nước rút', sound: 'go' },
        { from: [-34, 16, -40], to: [30, 14, -34], look: [0, 0, 6], seconds: 8, set: { ra: 1, trieu: 0, gio: 0.6 }, sound: 'trong' },
        { from: [30, 12, 20], to: [24, 15, 26], look: [0, 3, 62], seconds: 8, set: { lua: 1, gio: 0.75 }, sound: 'trong' },
        { from: [-14, 9, 62], to: [-10, 10, 72], look: [-3, 5, 140], seconds: 7, set: { vua: 1, gio: 0.88 }, line: { who: 'chim', text: 'Xa kia là thuyền của hai vua Trần, đến góp sức trận cuối.' }, sound: 'trong' },
        { from: [-34, 13, -52], to: [-28, 21, -58], look: [0, 0, 6], seconds: 8, set: { gio: 1 }, caption: 'Từ sáng tới chiều, sông Bạch Đằng giữ lại cả một đoàn thuyền.' },
        { from: [-8.4, 1.3, -50], to: [-9.2, 0.9, -49], look: [-10, -0.2, -40], lookTo: [-11.6, -0.3, -43], seconds: 7.5, set: { nonTroi: 1 }, sound: 'nuoc' },
      ],
    },
  ],
}

// ---------------------------------------------------------------- Hồi 5
const NAY: V3 = [140, 0, 70]
const ME_AT: XZ = [15.6, 18]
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
  world: { style: 'dong-ho', time: 'day', weather: 'clear', ground: 'grass', spawn: [0, 30], bounds: 43, terrain: { water: true, shape: villageGround } },
  player: EM,
  people: [
    { id: 'ba-nuoc', name: 'Bà hàng nước', at: VILLAGE_PEOPLE_AT.ba, look: BA },
    { id: 'chu-do', name: 'Chú Đô', at: [4.6, -7.4], rot: -0.4, look: DO },
    { id: 'linh-nguyen', name: 'Người lính Nguyên trẻ', at: [-5.6, -9.4], rot: 0.9, look: NGUYEN, pose: 'kneel' },
    { id: 'me-luc', name: 'Mẹ Lực', at: ME_AT, rot: 0.1, look: ME, pose: 'kneel' },
  ],
  start: { khoi0: 0, khoi1: 0, khoi2: 0, khoi3: 0, khoi4: 0, quan: 1, bat: 5, luoi: 0, nonTay: 1, nonMe: 0, nonEm: 0 },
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
    return (_t, _dt, v) => village5(v)
  },
  ready(stage, three) {
    const { kit, player } = stage
    const me = stage.people.get('me-luc')!
    me.userData.still = true
    stage.people.get('linh-nguyen')!.userData.still = true
    wearHat(stage, three, player, 'nonEm', 0.06)
    for (const [who, key, at] of [[player, 'nonTay', [0, 0.62, 0.36]], [me, 'nonMe', [0, 0.72, 0.5]]] as const) {
      const hat = wideHat(kit, three)
      hat.position.set(at[0], at[1], at[2])
      who.add(hat)
      kit.onTick(() => (hat.visible = (stage.v[key] ?? 0) > 0.5))
    }
  },
  steps: [
    {
      kind: 'film',
      shots: [
        { from: [-20, 24, 44], to: [-22, 18, 38], look: [2, 0, -6], seconds: 5, set: { khoi1: 1, khoi2: 1 } },
        { from: [-22, 18, 38], to: [2, 9, 40], look: [4, 1, 2], lookTo: [14, 2, 10], seconds: 6, set: { khoi3: 1, khoi4: 1 } },
      ],
    },
    {
      kind: 'talk', at: 'ba-nuoc',
      lines: [
        { who: 'ba-nuoc', text: 'Bát này bà mời. Hôm ấy cháu canh khéo lắm.', set: { bat: 4 } },
        { who: 'chu-do', text: 'Tướng thủy Ô Mã Nhi bị bắt sống! Ta lấy hơn bốn trăm thuyền!' },
      ],
    },
    {
      kind: 'talk', at: 'linh-nguyen',
      lines: [
        { who: 'linh-nguyen', text: 'Tôi chỉ muốn về nhà.' },
        { who: 'ba-nuoc', text: 'Đói thì ngồi xuống ăn đã. Rồi hãy về.' },
      ],
    },
    { kind: 'film', at: 'me-luc', shots: [{ from: [9, 5, 28], to: [10.6, 3.4, 24.5], look: [15.6, 1.4, 17], seconds: 3 }] },
    {
      kind: 'film', put: { em: { at: [14, 19.6], rot: 2.4 } },
      shots: [
        { from: [12.2, 1.9, 22], to: [12.8, 1.7, 21.2], look: [15, 0.9, 18.4], seconds: 5, set: { nonTay: 0, nonMe: 1 } },
        { from: [18.4, 1.7, 21], to: [17.8, 1.5, 20.4], look: [15.5, 0.9, 18.2], seconds: 7 },
        { from: [12, 1.8, 22.4], to: [12.4, 1.7, 21.8], look: [14.4, 1, 19], seconds: 5, set: { nonMe: 0, nonEm: 1 } },
      ],
    },
    { kind: 'talk', cam: { from: [11.6, 2.2, 22], look: [15.6, 1, 17.6] }, lines: [{ who: 'me-luc', text: 'Cầm đầu dây giúp bác. Còn năm mắt nữa thôi.' }] },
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
      ],
    },
    {
      kind: 'panel',
      panel: { kind: 'card', title: 'Hai trận trên một dòng sông', text: 'Năm 938 Ngô Quyền chặn địch tiến vào. Năm 1288 Trần Quốc Tuấn đánh địch rút ra. Cả hai đều dựa vào cọc gỗ và thủy triều.', question: 'Bài học nào từ hai trận còn đúng cho hôm nay?' },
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
  chapters: [lang1, vanDon, baiCoc, tranDanh, lang5],
  ending: 'Có hạt thóc giấu đi, có người dò đá, có người vác gỗ, có người canh con nước.',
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
  ],
  photos: {
    the: { chapter: 'nuoc-rut', from: [-33, 12, -46], look: [2, -1, 6], v: { trieu: 0, mac: 1, ra: 0.8, lua: 1, gio: 0.9, neo: -32 }, hide: ['luc', 'chi-do'] },
    'lang-trong': { chapter: 'lang-trong', from: [-22, 15, 36], look: [2, 0, -4], v: { khoi0: 0, khoi1: 0, khoi2: 0, khoi3: 0, khoi4: 0, dan: 0 }, hide: ['luc', 'me-luc', 'truong-lang'] },
    'quan-nuoc': { chapter: 'quan-nuoc', from: [9, 4.6, 1], look: [1, 1, -11], v: {} },
    'thuyen-gao': { chapter: 'van-don', from: [29, 9, -126], look: [50, 0, -146], v: { luong: 1, ra: 1, nghieng: 1, thoc: 1 } },
    'cam-coc': { chapter: 'rung-coc', from: [-34, 7, 22], look: [-19, 0.4, -10], v: { coc: 1, keo: 0.8 } },
    'nhu-dich': { chapter: 'nuoc-rut', from: [18, 11, 28], look: [-3, 2, 72], v: { trieu: 1, neo: 74, phao: 1 } },
    'con-nuoc': { ...tideShot, v: { trieu: 0.5 } },
    'nuoc-lon': { ...tideShot, v: { trieu: 1 } },
    'nuoc-can': { ...tideShot, v: { trieu: 0 } },
    'tieng-trong': { chapter: 'nuoc-rut', from: [-37.6, 9.6, -13.6], look: [-42.6, 9, -8.6], v: { trieu: 0.5 } },
  },
}
