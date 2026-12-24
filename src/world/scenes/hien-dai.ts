import type * as THREE from 'three'
import type { Kit } from '../kit'
import type { WorldSpec } from '../types'

const DO = '#DA251D'
const XANH = '#2F73C4'
const VANG = '#FFD21F'
const GLOW: Record<string, string> = { [DO]: '#7A100B', [XANH]: '#15375F', [VANG]: '#8A6A08' }

const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x))
  return c * c * (3 - 2 * c)
}
/** Đoạn a → b của tiến độ phim, đổi về 0 → 1. */
const seg = (f: number, a: number, b: number) => ease((f - a) / (b - a))

/**
 * Lá cờ kéo lên được: 'do' là cờ đỏ sao vàng, 'mt' là cờ Mặt trận Dân tộc Giải phóng
 * (nửa trên đỏ, nửa dưới xanh, sao vàng ở giữa). Gốc tọa độ ở mép trong, giữa chiều cao lá cờ.
 */
function flagCloth(kit: Kit, three: typeof THREE, kind: 'do' | 'mt', w: number): THREE.Group {
  const h = (w * 2) / 3
  const g = new three.Group()
  const wave: { geo: THREE.BufferGeometry; base: Float32Array; dz: number }[] = []
  const cloth = (geo: THREE.BufferGeometry, color: string, dz: number) => {
    // Tự sáng nhẹ để màu cờ vẫn rõ khi ngược nắng.
    const m = new three.Mesh(geo, kit.mat(color, { emissive: GLOW[color]! }))
    g.add(m)
    wave.push({ geo, base: Float32Array.from(geo.getAttribute('position').array), dz })
  }
  if (kind === 'do') cloth(new three.PlaneGeometry(w, h, 12, 2).translate(w / 2, 0, 0), DO, 0)
  else {
    cloth(new three.PlaneGeometry(w, h / 2, 12, 1).translate(w / 2, h / 4, 0), DO, 0)
    cloth(new three.PlaneGeometry(w, h / 2, 12, 1).translate(w / 2, -h / 4, 0), XANH, 0)
  }
  const star = new three.Shape()
  const r = h * 0.3
  for (let i = 0; i < 10; i++) {
    const a = Math.PI / 2 + (i * Math.PI) / 5
    const k = i % 2 ? r * 0.382 : r
    if (i) star.lineTo(w / 2 + Math.cos(a) * k, Math.sin(a) * k)
    else star.moveTo(w / 2 + Math.cos(a) * k, Math.sin(a) * k)
  }
  star.closePath()
  for (const s of [-1, 1]) cloth(new three.ShapeGeometry(star), VANG, s * w * 0.015)
  kit.onTick((t) => {
    for (const { geo, base, dz } of wave) {
      const p = geo.getAttribute('position')
      for (let i = 0; i < p.count; i++) {
        const u = base[i * 3]! / w
        p.setZ(i, Math.sin(u * 7 - t * 4.5) * 0.09 * w * u + dz)
      }
      p.needsUpdate = true
      geo.computeVertexNormals()
    }
  })
  return g
}

/** Cột cờ và lá cờ; raise(k) đưa cờ từ chân cột (0) lên đỉnh (1). */
function flagpole(kit: Kit, three: typeof THREE, kind: 'do' | 'mt', x: number, z: number, y: number, h: number, w: number) {
  const pole = kit.add(kit.cyl(0.07, 0.12, h, '#D9D4C8'), x, z, y)
  const cloth = flagCloth(kit, three, kind, w)
  kit.add(cloth, x + 0.1, z, y)
  const low = pole.position.y + w / 3 + 0.2
  const high = pole.position.y + h - w / 3 - 0.1
  const raise = (k: number) => {
    cloth.position.y = low + (high - low) * k
  }
  raise(0)
  return { pole, cloth, raise }
}

/** Đoàn vật rời: gộp nhiều khối vào một nhóm rồi đặt vào cảnh. */
function part(g: THREE.Object3D, m: THREE.Mesh, x: number, y: number, z: number, rot = 0) {
  m.position.set(x, y, z)
  m.rotation.y = rot
  g.add(m)
  return m
}

const baDinh: WorldSpec = {
  eventId: 'cach-mang-1945',
  time: 'day',
  weather: 'clear',
  ground: 'grass',
  style: 'co-dong',
  spawn: [0, 34],
  bounds: 40,
  goal: 'Đi về phía lễ đài gỗ',
  npcs: [
    {
      id: 'ban-co', name: 'Cô thợ may phố Hàng', at: [2.4, 24], rot: -0.3,
      look: { top: '#F3EBDD', bottom: '#2B2B2B', robe: true },
      lines: ['Cả đêm qua tôi may cờ, tay còn đau mà vui.', 'Hôm nay là ngày 2 tháng 9 năm 1945.', 'Em đi thẳng vào trong nhé, đông lắm!'],
    },
    {
      id: 'nong-dan', name: 'Bác nông dân ngoại thành', at: [-2.4, 9], rot: 0.3,
      look: { top: '#6B4A34', bottom: '#3A2C22', hat: 'non' },
      lines: ['Tôi đi bộ từ khi gà chưa gáy.', 'Đầu năm làng tôi đói lắm, mất bao nhiêu người.', 'Giờ thì chẳng ai bắt mình cúi đầu nữa.'],
    },
    {
      id: 'tu-ve', name: 'Anh tự vệ', at: [2.4, -7], rot: -0.3,
      look: { top: '#C9B98F', bottom: '#5B5138', hat: 'cap', hold: 'rifle' },
      lines: ['Ngày 19 tháng 8, Hà Nội rợp cờ, chúng tôi xuống đường.', 'Chỉ nửa tháng, cả nước đã đứng lên.'],
      ask: {
        question: 'Lát nữa trên lễ đài, văn bản nào được đọc?',
        options: [
          { text: 'Tuyên ngôn Độc lập', reply: 'Đúng rồi. Nước Việt Nam Dân chủ Cộng hòa sẽ ra đời.', right: true },
          { text: 'Chiếu dời đô', reply: 'Đó là chuyện thời Lý, gần nghìn năm trước.' },
          { text: 'Bình Ngô đại cáo', reply: 'Áng văn ấy có từ thời Lê, năm 1428.' },
        ],
      },
    },
    {
      id: 'em-be', name: 'Bé thiếu nhi', at: [-1.8, -20], rot: 0.2,
      look: { top: '#FFFFFF', bottom: '#2F4A6B', child: true, hold: 'flag' },
      lines: ['Suỵt! Bác Hồ ở trên lễ đài kìa!', 'Loa vang rồi, cả quảng trường im phăng phắc.'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 45], [0, -30]], 6, '#CDBB93')
    // Lễ đài gỗ phủ vải, nhìn từ giữa đám đông.
    const stage = new three.Group()
    part(stage, kit.box(11, 3.2, 8, '#E9DFC6'), 0, 0, 0)
    part(stage, kit.box(11.4, 1, 8.4, DO), 0, 2.4, 0)
    part(stage, kit.box(6.4, 1.2, 5, '#F1E8D2'), 0, 3.2, -0.6)
    for (const x of [-5.3, 5.3]) for (const z of [-3.8, 3.8]) part(stage, kit.cyl(0.14, 0.14, 7.4, '#B98F55'), x, 0, z)
    part(stage, kit.box(11.6, 0.25, 8.6, '#C9A266'), 0, 7.3, 0)
    for (const x of [-4.4, 4.4]) part(stage, kit.box(1.8, 0.1, 0.2, '#B98F55'), x, 4.4, 4)
    part(stage, kit.box(3.4, 0.9, 0.2, '#B98F55'), 0, 4.4, 1.9)
    for (const x of [-0.5, 0, 0.5]) part(stage, kit.cyl(0.03, 0.03, 1.5, '#444444', 5), x, 4.4, 1.6)
    kit.add(stage, 0, -39)
    kit.block(0, -39, 7)
    // Những người đứng xa trên lễ đài, không ai cất lời thay nhân vật có thật.
    const top = kit.height(0, -39) + 4.4
    const suits = ['#E8E0CC', '#EFEBE2', '#C9B98F', '#EFEBE2', '#39404A']
    suits.forEach((c, i) => {
      const p = kit.person((i - 2) * 1.2, -39.4 + Math.abs(i - 2) * 0.3, { top: c, bottom: c }, {})
      p.position.y = top
    })
    const main = flagpole(kit, three, 'do', 9.5, -39, 0, 19, 7.5)

    // Biển người hai bên lối đi.
    const looks = [
      { top: '#F4F1E8', bottom: '#33312E', hat: 'non' as const },
      { top: '#6B4A34', bottom: '#2E241C', hat: 'non' as const },
      { top: '#FFFFFF', bottom: '#4C5A6A' },
      { top: '#DCE6EA', bottom: '#F3F0E6', robe: true },
    ]
    for (const s of [-1, 1]) {
      kit.crowd({ x: s * 18, z: 17, w: 26, d: 20 }, 170, looks[s < 0 ? 0 : 1]!, { rot: Math.PI })
      kit.crowd({ x: s * 18, z: -3, w: 26, d: 18 }, 170, looks[s < 0 ? 2 : 3]!, { rot: Math.PI })
      kit.crowd({ x: s * 17.5, z: -22, w: 25, d: 19 }, 200, looks[s < 0 ? 1 : 0]!, { rot: Math.PI, pose: 'cheer' })
      kit.crowd({ x: s * 5.2, z: 0, w: 2, d: 54 }, 40, { top: '#C9B98F', bottom: '#5B5138', hat: 'cap', hold: 'rifle' }, { rot: -s * Math.PI / 2 })
    }
    // Cờ trong đám đông: phần lớn chỉ giương lên ở cao trào.
    const rising: THREE.Group[] = []
    for (let i = 0; i < 26; i++) {
      const s = i % 2 ? 1 : -1
      const f = kit.flag(s * (8 + kit.rand() * 21), 24 - Math.floor(i / 2) * 4, { color: DO, star: true, h: 4.5 + kit.rand() * 1.5 })
      if (i % 4 > 1) rising.push(f)
    }
    const base = rising.map((f) => f.position.y)
    // Biệt thự, hàng cây vây quanh quảng trường.
    for (const s of [-1, 1]) {
      kit.house(s * 52, -34, { kind: 'french', rot: -s * 0.9, s: 1.5 })
      kit.house(s * 56, 2, { kind: 'french', rot: -s * Math.PI / 2, s: 1.4 })
      kit.forest('broad', { x: s * 42, z: -4, w: 9, d: 88 }, 34, { s: 1.4 })
      kit.house(s * 26, 62, { kind: 'french', rot: Math.PI, s: 1.4 })
    }
    kit.forest('broad', { x: 0, z: -66, w: 150, d: 24 }, 70, { s: 1.7 })
    kit.forest('broad', { x: 0, z: 52, w: 100, d: 8 }, 30, { s: 1.4 })
    kit.range({ z: -160, n: 8, h: 26, color: '#8DA3A6' })
    return (_t, _dt, f) => {
      main.raise(0.4 + 0.6 * seg(f, 0.05, 0.75))
      rising.forEach((g, i) => {
        g.position.y = base[i]! - 4.6 + 4.6 * seg(f, 0.2 + (i % 5) * 0.08, 0.5 + (i % 5) * 0.08)
      })
    }
  },
  finale: {
    title: 'Ngày Độc lập', line: 'Từ hôm nay, tên nước Việt Nam vang lên giữa trời thu.',
    from: [-16, 5, 24], to: [13, 13, 2], look: [2, 7, -39], seconds: 9,
  },
  poster: { from: [-7, 7.5, 12], look: [3, 6.5, -39] },
}

const dienBien: WorldSpec = {
  eventId: 'dien-bien-phu-1954',
  time: 'dusk',
  weather: 'embers',
  ground: 'mud',
  style: 'co-dong',
  terrain: {
    hills: [
      { at: [-52, 16], r: 40, h: 22 }, { at: [54, 22], r: 40, h: 24 }, { at: [-58, -30], r: 38, h: 20 },
      { at: [60, -28], r: 38, h: 22 }, { at: [0, -42], r: 16, h: 4 }, { at: [0, 74], r: 40, h: 22 },
    ],
  },
  spawn: [0, 32],
  bounds: 42,
  goal: 'Theo đường kéo pháo xuống thung lũng',
  npcs: [
    {
      id: 'dan-cong', name: 'Chị dân công', at: [5, 22], rot: -0.5,
      look: { top: '#5A3E2B', bottom: '#262626', hat: 'non', hold: 'staff' },
      lines: ['Chiếc xe đạp này thồ được hơn hai tạ gạo đấy!', 'Buộc thêm cây tre vào tay lái là đẩy được.', 'Đường xa mấy trăm cây số, chúng tôi vẫn đi.'],
    },
    {
      id: 'phao-thu', name: 'Anh pháo thủ', at: [-5, 7], rot: 0.5,
      look: { top: '#5E6B45', bottom: '#5E6B45', hat: 'helmet' },
      lines: ['Hò dô ta nào! Khẩu pháo nặng hơn hai tấn.', 'Ô tô không vào được, chúng tôi kéo bằng dây.'],
      ask: {
        question: 'Vì sao phải kéo pháo vào ban đêm?',
        options: [
          { text: 'Để giữ bí mật', reply: 'Đúng! Máy bay địch soi suốt ngày.', right: true },
          { text: 'Vì trời mát hơn', reply: 'Mát thật, nhưng chính là để địch không biết.' },
        ],
      },
    },
    {
      id: 'dao-hao', name: 'Chiến sĩ đào hào', at: [4.5, -8], rot: -0.4,
      look: { top: '#6B7350', bottom: '#4C5238', hat: 'helmet', hold: 'staff' },
      lines: ['Mỗi đêm, hào của ta lại dài thêm một đoạn.', 'Đánh chắc, tiến chắc: từng mét một.', '56 ngày đêm rồi, sắp tới hầm chỉ huy.'],
    },
    {
      id: 'lien-lac', name: 'Chiến sĩ liên lạc', at: [-5, -21], rot: 0.4,
      look: { top: '#5E6B45', bottom: '#5E6B45', hat: 'helmet', hold: 'flag' },
      lines: ['Hầm chỉ huy của tướng Đờ Cát ở ngay kia!', 'Chiều mồng 7 tháng 5. Tất cả, xung phong!'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 45], [1, 20], [-1, 2], [0, -28]], 5, '#8C6C49')
    // Dốc kéo pháo bên trái: dây chão, hàng người ghì vai.
    const guns: THREE.Group[] = []
    const crews: THREE.Group[] = []
    const lines: [number, number][] = [[-15, 14], [-22, -4]]
    for (const [x, z] of lines) {
      guns.push(kit.cannon(x, z, { rot: 0, s: 1.5 }))
      crews.push(kit.crowd({ x, z: z - 9, w: 3.4, d: 12 }, 26, { top: '#5E6B45', bottom: '#4C5238', hat: 'helmet' }, { rot: Math.PI, pose: 'fight' }))
      for (const s of [-0.8, 0.8]) {
        const rope = kit.cyl(0.05, 0.05, 14, '#C8AE7A', 5)
        rope.rotation.x = -Math.PI / 2
        crews[crews.length - 1]!.parent?.add(rope)
        rope.position.set(x + s, kit.height(x, z - 8) + 1.1, z - 1)
      }
    }
    const gunZ = guns.map((g) => g.position.z)
    // Đoàn xe đạp thồ bên phải.
    for (let i = 0; i < 9; i++) {
      const z = 33 - i * 5.2
      const x = 10 + Math.sin(i * 0.8) * 1.6
      kit.bicycle(x, z, { rot: Math.PI })
      const load = new three.Group()
      for (const s of [-1, 1]) part(load, kit.cyl(0.34, 0.38, 1.1, i % 2 ? '#CDB98E' : '#B79F72'), s * 0.45, 0.35, 0)
      part(load, kit.box(0.7, 0.4, 1.1, '#A98F63'), 0, 1.15, 0)
      kit.add(load, x, z)
      kit.person(x + 1.1, z + 0.5, { top: i % 2 ? '#5A3E2B' : '#3C4A5A', bottom: '#262626', hat: 'non' }, { rot: Math.PI, pose: 'walk' })
    }
    kit.crowd({ x: 20, z: 6, w: 6, d: 54 }, 60, { top: '#5A3E2B', bottom: '#262626', hat: 'non', hold: 'basket' }, { rot: Math.PI, pose: 'walk' })
    // Giao thông hào chạy dọc thung lũng.
    for (const [a, b] of [[[-9, -2], [-12, -12]], [[-12, -12], [-9, -24]], [[9, -6], [12, -15]], [[12, -15], [8, -27]]] as [[number, number], [number, number]][]) {
      kit.wall(a, b, { kind: 'earth', h: 1.1 })
      const o = a[0] < 0 ? -2.6 : 2.6
      kit.wall([a[0] + o, a[1]], [b[0] + o, b[1]], { kind: 'earth', h: 1.1 })
    }
    for (const s of [-1, 1]) kit.crowd({ x: s * 12, z: -15, w: 3, d: 22 }, 26, { top: '#6B7350', bottom: '#4C5238', hat: 'helmet', hold: 'rifle' }, { rot: Math.PI, pose: 'fight' })
    // Hầm chỉ huy: vòm thép, bao cát.
    const bunker = new three.Group()
    const vault = new three.Mesh(new three.CylinderGeometry(3.6, 3.6, 13, 12, 1, false, 0, Math.PI), kit.mat('#5F6455'))
    vault.rotation.set(0, 0, Math.PI / 2)
    vault.castShadow = true
    bunker.add(vault)
    for (let i = 0; i < 7; i++) {
      const rib = new three.Mesh(new three.TorusGeometry(3.65, 0.14, 5, 12, Math.PI), kit.mat('#3E4238'))
      rib.position.x = -6 + i * 2
      rib.rotation.y = Math.PI / 2
      bunker.add(rib)
    }
    for (let i = 0; i < 26; i++) {
      const row = i % 2
      part(bunker, kit.box(1.25, 0.5, 0.8, row ? '#A08C66' : '#8F7C58'), -8 + Math.floor(i / 2) * 1.32, row * 0.5, 4.4, kit.rand() * 0.2)
    }
    part(bunker, kit.box(2, 2.1, 0.6, '#1E1B17'), 0, 0, 3.4)
    kit.add(bunker, 0, -40)
    kit.block(0, -40, 7)
    const roof = kit.height(0, -40) + 3.5
    const heroes = [-1.6, 0.9, 2.4].map((x, i) => {
      const p = kit.person(x, -40, { top: '#5E6B45', bottom: '#5E6B45', hat: 'helmet', hold: i === 1 ? 'none' : 'rifle' }, { pose: 'cheer' })
      p.position.y = roof
      return p
    })
    const flag = flagpole(kit, three, 'do', 0, -40, 3.5, 8.5, 6)
    const charge = kit.crowd({ x: 0, z: -12, w: 34, d: 11 }, 150, { top: '#5E6B45', bottom: '#4C5238', hat: 'helmet', hold: 'rifle' }, { rot: Math.PI, pose: 'cheer' })
    // Dù trắng, dù đỏ rải trên lòng chảo.
    for (let i = 0; i < 14; i++) {
      const x = (kit.rand() - 0.5) * 80
      const z = -48 - kit.rand() * 34
      kit.add(kit.cone(2.2 + kit.rand(), 1.1, i % 4 ? '#EDE7DA' : '#C9573F', 9), x, z)
    }
    for (let i = 0; i < 7; i++) kit.wall([-44 + i * 13, -52], [-36 + i * 13, -56], { kind: 'earth', h: 1.3 })
    // Khói chiến trường và núi rừng Tây Bắc.
    const smokes = [[-26, -50], [24, -54], [-8, -66], [40, -62]].map(([x, z]) => kit.smoke(x!, z!, { s: 2.4 }))
    const fires = [kit.fire(-26, -50, { s: 1.6 }), kit.fire(24, -54, { s: 1.6 })]
    for (const s of [-1, 1]) {
      kit.forest('broad', { x: s * 50, z: 20, w: 26, d: 50 }, 60, { s: 1.5 })
      kit.forest('bamboo', { x: s * 33, z: 26, w: 8, d: 34 }, 18, { s: 1.2 })
      kit.forest('broad', { x: s * 56, z: -34, w: 30, d: 40 }, 50, { s: 1.4 })
    }
    kit.forest('broad', { x: 0, z: 60, w: 80, d: 26 }, 60, { s: 1.6 })
    kit.range({ z: -105, n: 11, h: 34, color: '#4F5B4A' })
    kit.range({ z: -150, n: 10, h: 62, color: '#6E7480' })
    return (t, _dt, f) => {
      guns.forEach((g, i) => {
        g.position.z = gunZ[i]! - Math.max(0, Math.sin(t * 1.1 + i)) * 0.35
      })
      const up = f > 0.12
      for (const h of heroes) h.visible = up
      flag.pole.visible = flag.cloth.visible = up
      flag.raise(seg(f, 0.12, 0.6))
      charge.visible = f > 0
      charge.position.z = -4 - 24 * seg(f, 0, 0.55)
      for (const s of smokes) s.visible = true
      for (const s of fires) s.visible = f < 0.6
    }
  },
  finale: {
    title: 'Lá cờ trên nóc hầm', line: 'Chiều 7 tháng 5 năm 1954, thung lũng vỡ òa tiếng reo.',
    from: [-20, 7, 2], to: [9, 10, -11], look: [1, 8, -40], seconds: 9,
  },
  poster: { from: [-3, 11, 8], look: [1, 5, -40] },
}

const cuChi: WorldSpec = {
  eventId: 'cu-chi',
  time: 'night',
  weather: 'mist',
  ground: 'forest',
  style: 'co-dong',
  terrain: {
    hills: [
      { at: [-24, 24], r: 17, h: 3.4 }, { at: [24, 24], r: 17, h: 3.4 }, { at: [-25, 4], r: 17, h: 3.8 },
      { at: [25, 4], r: 17, h: 3.8 }, { at: [-24, -18], r: 17, h: 3.4 }, { at: [24, -18], r: 17, h: 3.4 },
    ],
  },
  spawn: [0, 32],
  bounds: 40,
  goal: 'Lần theo ánh đèn dưới hào',
  npcs: [
    {
      id: 'du-kich', name: 'Cô du kích', at: [2, 21], rot: -0.3,
      look: { top: '#1F1F22', bottom: '#1F1F22', hat: 'non', hold: 'rifle' },
      lines: ['Khẽ thôi! Em vừa bước qua một nắp hầm đấy.', 'Nắp nhỏ bằng tờ giấy, phủ lá khô lên trên.', 'Cúi đầu xuống, đi theo ánh đèn.'],
    },
    {
      id: 'chi-nuoi', name: 'Chị nuôi quân', at: [-4.8, 7.6], rot: 0.9,
      look: { top: '#4A3B52', bottom: '#1F1F22' },
      lines: ['Nồi khoai mì sắp chín, em ăn một miếng nhé.', 'Bếp này mang tên anh nuôi Hoàng Cầm.'],
      ask: {
        question: 'Làm sao nấu ăn mà địch không thấy khói?',
        options: [
          { text: 'Dẫn khói qua rãnh đất dài', reply: 'Đúng rồi. Khói tan dần, nhìn như sương sớm.', right: true },
          { text: 'Chỉ ăn đồ sống', reply: 'Không, bộ đội vẫn cần cơm nóng chứ!' },
        ],
      },
    },
    {
      id: 'dao-dat', name: 'Chú đào hầm', at: [4.7, -7.4], rot: -0.9,
      look: { top: '#5B4632', bottom: '#2A221B', hold: 'basket' },
      lines: ['Chỉ có cuốc và ki tre, vậy mà đào mãi thành đường.', 'Đất đào lên phải giấu ngay trong đêm.', 'Nối hết lại được chừng hai trăm rưỡi cây số.'],
    },
    {
      id: 'y-ta', name: 'Cô y tá', at: [-2, -22], rot: 0.3,
      look: { top: '#E9E6DC', bottom: '#1F1F22' },
      lines: ['Dưới này có giếng, có bếp, có cả chỗ học chữ.', 'Đêm yên rồi. Em nhìn kìa, cả làng đang lên!'],
    },
  ],
  build(kit, three) {
    const earth = '#6A4A33'
    kit.path([[0, 45], [0, 20], [-1.5, 6], [1.5, -8], [0, -34]], 5, '#5A402D')
    // Hào lộ thiên gợi hình địa đạo: hai vách đất, chỗ phình ra là bếp và hầm đào.
    const walls: [number, number][][] = [
      [[-4, 28], [-4, 13], [-9, 12], [-9, 3], [-4, 2], [-4, -28]],
      [[4, 28], [4, -2], [9, -3], [9, -12], [4, -13], [4, -28]],
    ]
    for (const w of walls) for (let i = 1; i < w.length; i++) kit.wall(w[i - 1]!, w[i]!, { kind: 'earth', h: 2.1 })
    // Khung gỗ chống và đèn dầu.
    const lamps: THREE.Mesh[] = []
    const lampMat = kit.mat('#FFC46B', { emissive: '#FF9A2E' })
    for (let i = 0; i < 8; i++) {
      const z = 26 - i * 7.2
      const g = new three.Group()
      for (const s of [-1, 1]) part(g, kit.cyl(0.13, 0.15, 3.1, '#4B3524'), s * 3.5, 0, 0)
      part(g, kit.box(8, 0.26, 0.32, '#5A4029'), 0, 3, 0)
      const lamp = new three.Mesh(new three.CylinderGeometry(0.13, 0.17, 0.34, 6), lampMat)
      lamp.position.set(i % 2 ? 2.8 : -2.8, 2.5, 0)
      g.add(lamp)
      lamps.push(lamp)
      kit.add(g, 0, z)
    }
    const lights: THREE.PointLight[] = []
    for (const [x, z] of [[-2, 22], [2, -8], [0, -24]]) {
      const l = new three.PointLight('#FFA64D', 40, 20, 1.6)
      lights.push(kit.add(l, x!, z!, 2.5))
    }
    // Bếp Hoàng Cầm: lửa giấu trong lò đất, khói lẫn vào sương phía xa.
    const stove = new three.Group()
    part(stove, kit.box(2.6, 0.8, 1.5, '#7A5237'), 0, 0, 0)
    for (const x of [-0.6, 0.6]) part(stove, kit.cyl(0.42, 0.34, 0.5, '#2A2725'), x, 0.8, 0)
    kit.add(stove, -7.6, 5.4)
    kit.block(-7.6, 5.4, 1.4)
    kit.fire(-7.6, 6.3, { s: 0.35 })
    lights.push(kit.add(new three.PointLight('#FF8A3A', 30, 12, 1.6), -7, 6.6, 1.2))
    for (let i = 0; i < 5; i++) part(kit.root, kit.box(1.4, 0.12, 0.5, '#3D2C1F'), -11 - i * 1.5, kit.height(-11 - i * 1.5, 5) + 0.02, 5)
    // Góc đào hầm: ki đất, cuốc. Góc học chữ.
    for (let i = 0; i < 4; i++) kit.add(kit.cone(0.7, 0.6, earth, 7), 7.6, -5.2 - i * 1.5)
    kit.crates(7.4, -10.6, 3)
    kit.person(7.2, -8.6, { top: '#3A4030', bottom: '#1F1F22', hold: 'staff' }, { rot: 1.4, pose: 'fight' })
    kit.person(-6.2, 10.6, { top: '#1F1F22', bottom: '#1F1F22', child: true }, { rot: 2 })
    // Nắp hầm bí mật rải trong rừng, bật mở ở cao trào.
    const spots: [number, number][] = [
      [-6.4, 17], [6.4, 15], [-7, -2], [6.6, 4], [-6.4, -8], [6.4, -17], [-6.6, -14], [6.4, -23],
      [-6.6, -20], [0, -33], [7, -30], [-7, -28], [6.8, 9], [-6.8, 22], [6.6, 21], [-5, -36],
    ]
    const hatches = spots.map(([x, z], i) => {
      const g = new three.Group()
      const lid = new three.Group()
      part(lid, kit.box(1.3, 0.14, 1.1, '#4B3A26'), 0, 0, 0.55)
      for (let k = 0; k < 4; k++) part(lid, kit.cone(0.3, 0.12, k % 2 ? '#5F6B35' : '#7A5A2E', 5), -0.4 + k * 0.27, 0.13, 0.3 + (k % 2) * 0.5)
      lid.position.z = -0.55
      g.add(lid)
      const glow = new three.Mesh(new three.CylinderGeometry(0.5, 0.42, 0.1, 8), lampMat)
      g.add(glow)
      kit.add(g, x, z)
      const p = kit.person(x, z, { top: ['#8A6E4E', '#4E5A6B', '#B9AE98', '#6B4F63'][i % 4]!, bottom: '#2A2A2E', hat: i % 2 ? 'non' : 'none', child: i % 5 === 4, hold: i % 3 ? 'none' : 'rifle' }, { pose: i % 4 ? 'stand' : 'cheer' })
      return { lid, glow, p, y: p.position.y, d: (i % 8) * 0.06 }
    })
    const dawn = [[-7, 14], [7, 6], [-7, -11], [7, -20]].map(([x, z]) => kit.add(new three.PointLight('#FFB45E', 0, 16, 1.5), x!, z!, 3))
    // Đom đóm đèn lên khắp rừng.
    const sparks = new three.InstancedMesh(new three.SphereGeometry(0.11, 5, 4), lampMat, 130)
    const m = new three.Matrix4()
    for (let i = 0; i < 130; i++) {
      const x = (kit.rand() - 0.5) * 84
      const z = -46 + kit.rand() * 76
      m.setPosition(x, kit.height(x, z) + 1 + kit.rand() * 3, z)
      sparks.setMatrixAt(i, m)
    }
    sparks.frustumCulled = false
    kit.root.add(sparks)
    // Rừng dày bốn phía.
    for (const s of [-1, 1]) {
      kit.forest('broad', { x: s * 25, z: -2, w: 22, d: 74 }, 44, { s: 1.5 })
      kit.forest('bamboo', { x: s * 13, z: 4, w: 7, d: 60 }, 20, { s: 1.1 })
      kit.forest('banana', { x: s * 11, z: -10, w: 5, d: 40 }, 9, {})
      kit.forest('broad', { x: s * 54, z: 0, w: 30, d: 110 }, 60, { s: 2 })
    }
    kit.forest('broad', { x: 0, z: -58, w: 110, d: 26 }, 70, { s: 2.1 })
    kit.forest('broad', { x: 0, z: 54, w: 110, d: 20 }, 50, { s: 1.9 })
    return (t, _dt, f) => {
      const flick = 0.88 + Math.sin(t * 7) * 0.05 + Math.sin(t * 13.7) * 0.05
      lights.forEach((l) => {
        l.intensity = 40 * flick * (1 + 1.4 * f)
      })
      for (const l of dawn) l.intensity = 45 * seg(f, 0.2, 0.7)
      for (const h of hatches) {
        const k = seg(f, 0.08 + h.d, 0.32 + h.d)
        h.lid.rotation.x = -1.9 * k
        h.glow.visible = k > 0.02
        h.p.visible = k > 0.05
        h.p.position.y = h.y - 1.7 + 1.7 * seg(f, 0.2 + h.d, 0.55 + h.d)
      }
      sparks.visible = f > 0.3
      sparks.count = Math.floor(130 * seg(f, 0.3, 0.9))
    }
  },
  finale: {
    title: 'Lòng đất thức dậy', line: 'Từng nắp hầm bật mở, ánh đèn nối nhau sáng cả cánh rừng.',
    from: [0, 3, 30], to: [0, 9.5, 27], look: [0, 0.5, -6], seconds: 9,
  },
  poster: { from: [1, 7, 27], look: [-1, 0.5, 0] },
}

const thongNhat: WorldSpec = {
  eventId: 'thong-nhat-1975',
  time: 'day',
  weather: 'clear',
  ground: 'stone',
  style: 'co-dong',
  spawn: [0, 34],
  bounds: 42,
  goal: 'Theo đại lộ tới Dinh Độc Lập',
  npcs: [
    {
      id: 'sinh-vien', name: 'Cô sinh viên Sài Gòn', at: [-3, 23], rot: 0.4,
      look: { top: '#FFFFFF', bottom: '#F1EFEA', robe: true },
      lines: ['Sáng nay phố im ắng, rồi ai cũng ùa ra đường.', 'Người ta bảo nhau: hết chiến tranh rồi!'],
    },
    {
      id: 'me-gia', name: 'Người mẹ chờ con', at: [-3.4, 9], rot: 0.5,
      look: { top: '#5B4A66', bottom: '#1F1F22', hat: 'non' },
      lines: ['Hai con tôi ở hai bên chiến tuyến.', 'Mẹ không hỏi ai thắng, mẹ chỉ mong chúng về.', 'Từ nay mâm cơm nhà lại đủ người.'],
    },
    {
      id: 'tho-may', name: 'Anh thợ máy trở về nhà', at: [-3, -5], rot: 0.4,
      look: { top: '#8FA3AE', bottom: '#4A4F55' },
      lines: ['Tôi từng là lính phía bên kia, vừa cởi áo lính.', 'Một anh bộ đội chia cho tôi nửa phong lương khô.', 'Giờ tôi chỉ muốn về nhà.'],
    },
    {
      id: 'bo-doi', name: 'Anh bộ đội trẻ', at: [-3, -19], rot: 0.3,
      look: { top: '#5C6E43', bottom: '#5C6E43', hat: 'mu-coi', hold: 'rifle' },
      lines: ['Tôi quê ngoài Bắc, lần đầu thấy Sài Gòn.', 'Gần 11 giờ rưỡi trưa rồi, em nhìn lên nóc Dinh nhé.'],
      ask: {
        question: 'Lá cờ kéo lên nóc Dinh trưa nay thế nào?',
        options: [
          { text: 'Nửa đỏ, nửa xanh, sao vàng', reply: 'Đúng, cờ Mặt trận Dân tộc Giải phóng miền Nam.', right: true },
          { text: 'Toàn màu đỏ, sao vàng', reply: 'Cờ ấy cũng có trên phố. Trên nóc Dinh là cờ khác.' },
        ],
      },
    },
  ],
  build(kit, three) {
    kit.path([[0, 50], [0, -30]], 13, '#8A8782')
    const white = '#EFEBE0'
    const shade = '#CFC8B8'
    // Dinh Độc Lập: khối ngang trắng, rèm đá dọc, sân thượng có lầu.
    const palace = new three.Group()
    part(palace, kit.box(64, 1.6, 20, shade), 0, 0, 0)
    part(palace, kit.box(58, 12.5, 15, '#5D6A70'), 0, 1.6, -1)
    for (const y of [1.6, 5.7, 9.8, 13.9]) part(palace, kit.box(62, 0.7, 19, white), 0, y, 0)
    for (let i = 0; i < 29; i++) {
      const x = -29.4 + i * 2.1
      if (Math.abs(x) < 6) continue
      part(palace, kit.box(0.55, 7.8, 0.7, white), x, 6.2, 8.6)
    }
    for (const x of [-30, -18, -7, 7, 18, 30]) part(palace, kit.box(1, 13, 1, white), x, 1.6, 9)
    part(palace, kit.box(15, 0.8, 9, white), 0, 6, 12)
    for (const x of [-6.5, 6.5]) part(palace, kit.box(0.8, 6, 0.8, white), x, 0, 15.5)
    part(palace, kit.box(20, 4, 11, '#6E7A7E'), 0, 14.6, -1)
    for (const x of [-10, -3.4, 3.4, 10]) part(palace, kit.box(0.7, 4, 0.7, white), x, 14.6, 5.2)
    part(palace, kit.box(23, 0.7, 14, white), 0, 18.6, -1)
    for (let i = 0; i < 5; i++) part(palace, kit.box(18 - i, 0.32, 1, shade), 0, i * 0.32, 14 - i)
    kit.add(palace, 0, -66)
    const flag = flagpole(kit, three, 'mt', 0, -62, 19.3, 12, 9.5)

    // Bãi cỏ tròn, đài nước, hàng rào sắt với cổng đã mở.
    const lawn = kit.add(kit.cyl(17, 17, 0.12, '#7FA05A', 32), 0, -46.5)
    lawn.scale.z = 0.42
    lawn.castShadow = false
    kit.add(kit.cyl(2.6, 2.8, 0.7, white, 16), 0, -46)
    for (const s of [-1, 1]) {
      for (let i = 0; i < 9; i++) kit.add(kit.box(0.7, 2.8, 0.7, white), s * (9 + i * 5), -33)
      for (const y of [0.6, 2.1]) kit.add(kit.box(40, 0.14, 0.14, '#4E5B57'), s * 29, -33, y)
      for (let i = 0; i < 26; i++) kit.add(kit.box(0.1, 2.3, 0.1, '#4E5B57'), s * (10 + i * 1.55), -33)
      const leaf = kit.add(kit.box(7.6, 2.4, 0.14, '#4E5B57'), s * 9.4, -36.6)
      leaf.rotation.y = s * 1.2
      for (let i = 0; i < 6; i++) kit.block(s * (12 + i * 6), -33, 3)
    }

    // Đoàn xe tăng trên nửa phải đại lộ.
    const tanks: THREE.Group[] = []
    const mini: THREE.Group[] = []
    for (let i = 0; i < 6; i++) {
      const tk = kit.tank(3.6 + (i % 2) * 0.8, -20 + i * 10.5, { rot: Math.PI })
      tanks.push(tk)
      const c = flagCloth(kit, three, 'mt', 1.7)
      const p = kit.cyl(0.04, 0.04, 3, '#D9D4C8', 5)
      kit.root.add(c, p)
      const g = new three.Group()
      g.add(c, p)
      c.position.y = 2.5
      kit.add(g, tk.position.x - 0.9, tk.position.z, 1.9)
      mini.push(g)
    }
    const z0 = tanks.map((k) => k.position.z)
    kit.truck(9.4, 38, { rot: Math.PI })

    // Người dân hai bên vỉa hè.
    const folk = [
      { top: '#FFFFFF', bottom: '#4A4F55' }, { top: '#E8C7B8', bottom: '#F1EFEA', robe: true },
      { top: '#7FA3B8', bottom: '#39404A' }, { top: '#5B4A66', bottom: '#1F1F22', hat: 'non' as const },
    ]
    for (const s of [-1, 1]) {
      folk.forEach((l, i) => kit.crowd({ x: s * 10.5, z: 32 - i * 16, w: 6, d: 15 }, 46, l, { rot: -s * Math.PI / 2, pose: i % 2 ? 'cheer' : 'stand' }))
      kit.crowd({ x: s * 9.5, z: 0, w: 7, d: 60 }, 24, { top: '#5C6E43', bottom: '#5C6E43', hat: 'pith' }, { rot: -s * Math.PI / 2, pose: 'cheer' })
      for (let i = 0; i < 7; i++) {
        kit.tree(s * 16, 38 - i * 11, { kind: 'broad', s: 2.1 })
        kit.house(s * 27, 40 - i * 11, { kind: i % 3 === 1 ? 'french' : 'shop', rot: -s * Math.PI / 2, s: 1.3 })
      }
      kit.forest('broad', { x: s * 52, z: -58, w: 34, d: 44 }, 44, { s: 2 })
      kit.forest('palm', { x: s * 25, z: -42, w: 16, d: 8 }, 6, { s: 1.3 })
      kit.forest('broad', { x: s * 48, z: 10, w: 16, d: 70 }, 24, { s: 1.6 })
      kit.flag(s * 8, 26, { color: DO, star: true, h: 6 })
      kit.flag(s * 8, 2, { color: DO, star: true, h: 6 })
    }
    kit.forest('broad', { x: 0, z: -92, w: 130, d: 20 }, 60, { s: 2.2 })
    kit.forest('broad', { x: 0, z: 62, w: 90, d: 12 }, 30, { s: 1.8 })
    const run = kit.crowd({ x: 0, z: -38, w: 30, d: 6 }, 90, folk[0]!, { rot: Math.PI, pose: 'cheer' })
    // Chim bay lên khi tiếng súng im.
    const birds = Array.from({ length: 22 }, () => {
      const b = kit.cone(0.22, 0.9, '#FFFFFF', 4)
      b.rotation.x = -Math.PI / 2
      b.position.set((kit.rand() - 0.5) * 44, 3 + kit.rand() * 5, -44 - kit.rand() * 8)
      kit.root.add(b)
      return { b, x: b.position.x, y: b.position.y, k: 0.6 + kit.rand() }
    })
    return (t, _dt, f) => {
      tanks.forEach((k, i) => {
        const go = seg(f, 0, 0.7) * (i === 0 ? 15 : 11)
        k.position.z = z0[i]! - go
        mini[i]!.position.z = k.position.z
      })
      flag.cloth.visible = f > 0.1
      flag.raise(seg(f, 0.12, 0.65))
      run.visible = f > 0.05
      for (const { b, x, y, k } of birds) {
        b.visible = f > 0.3
        const u = Math.max(0, f - 0.3)
        b.position.x = x + Math.sin(t * k + y) * 2 + u * x * 0.8
        b.position.y = y + u * 42 * k
      }
    }
  },
  finale: {
    title: 'Hòa bình, sum họp', line: 'Trưa 30 tháng 4 năm 1975, đất nước liền một dải.',
    from: [-9, 4, 14], to: [-3, 11, -4], look: [0, 16, -62], seconds: 9,
  },
  poster: { from: [-7, 9, 6], look: [1, 13, -60] },
}

const doiMoi: WorldSpec = {
  eventId: 'doi-moi-1986',
  time: 'dusk',
  weather: 'clear',
  ground: 'stone',
  style: 'hien-dai',
  spawn: [0, 34],
  bounds: 40,
  goal: 'Đi từ hàng chờ tới khu chợ',
  npcs: [
    {
      id: 'xep-hang', name: 'Bác công nhân xếp hàng', at: [-2.5, 25], rot: 0.4,
      look: { top: '#5F6F7A', bottom: '#3E444A', hat: 'cap', hold: 'basket' },
      lines: ['Bác đứng từ bốn giờ sáng, mới nhích được mười bước.', 'Mỏi quá thì đặt viên gạch giữ chỗ.', 'Có tem phiếu mà chưa chắc còn thịt.'],
    },
    {
      id: 'mau-dich', name: 'Cô bán hàng mậu dịch', at: [-3.2, 11], rot: 0.6,
      look: { top: '#D9DEE0', bottom: '#33414D' },
      lines: ['Mỗi nhà một sổ gạo, mất sổ là lo mất ngủ.'],
      ask: {
        question: 'Đường lối Đổi mới được đề ra năm nào?',
        options: [
          { text: '1986', reply: 'Đúng, tại Đại hội VI vào tháng 12 năm 1986.', right: true },
          { text: '1975', reply: 'Đó là năm đất nước thống nhất.' },
          { text: '1995', reply: 'Năm ấy Việt Nam vào ASEAN rồi.' },
        ],
      },
    },
    {
      id: 'tieu-thuong', name: 'Chị tiểu thương', at: [2.6, -5], rot: -0.4,
      look: { top: '#D4793A', bottom: '#2B2B2B', hat: 'non', hold: 'basket' },
      lines: ['Giờ nhà tôi được mở sạp, bán gì cũng được!', 'Rau vườn, cá sông, vải hoa, đủ cả.', 'Khách trả tiền, chẳng ai hỏi tem phiếu.'],
    },
    {
      id: 'nong-dan', name: 'Anh nông dân', at: [-2.4, -20], rot: 0.3,
      look: { top: '#4F7A4A', bottom: '#3A2C22', hat: 'non' },
      lines: ['Ruộng khoán về nhà, vụ này thóc đầy bồ.', 'Năm 1989, gạo mình xuống tàu đi bán khắp nơi.', 'Nhìn phía trước xem, phố đang lớn lên!'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 48], [0, 4]], 9, '#8D8A84')
    kit.path([[0, 4], [0, -44]], 9, '#B9A07A')
    // Phố cũ tông xám; chợ mới rực màu.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) kit.house(s * 15, 38 - i * 9.5, { kind: i % 2 ? 'block' : 'tile', rot: -s * Math.PI / 2 })
      for (let i = 0; i < 4; i++) kit.house(s * 17, -4 - i * 10, { kind: 'shop', rot: -s * Math.PI / 2, s: 1.1 })
      for (let i = 0; i < 4; i++) kit.tree(s * 10, 34 - i * 9, { kind: 'broad', s: 1.2 })
    }
    // Cửa hàng mậu dịch: quầy xám, chấn song, kệ gần trống.
    const shop = new three.Group()
    part(shop, kit.box(6.4, 3.6, 3, '#A9A99F'), 0, 0, -1.6)
    part(shop, kit.box(6.8, 0.3, 4.6, '#7D7F7A'), 0, 3.6, -0.9)
    part(shop, kit.box(5, 1, 0.6, '#6E6A5E'), 0, 0, 0.2)
    part(shop, kit.box(4.6, 1.8, 0.1, '#35383A'), 0, 1.3, -0.05)
    for (let i = 0; i < 9; i++) part(shop, kit.box(0.07, 1.8, 0.07, '#C9C9BF'), -2.2 + i * 0.55, 1.3, 0.1)
    shop.rotation.y = 0.5
    kit.add(shop, -7.6, 8.6)
    kit.block(-8, 8, 3)
    // Hàng người và những viên gạch giữ chỗ.
    const grey = ['#6B757C', '#7D7A70', '#59636B', '#8A8D88']
    for (let i = 0; i < 4; i++) {
      const z = 15.2 + i * 5
      kit.crowd({ x: -6, z, w: 0.5, d: 4 }, 4, { top: grey[i]!, bottom: '#3E444A', hat: i % 2 ? 'cap' : 'non', hold: 'basket' }, { rot: Math.PI })
      for (let k = 0; k < 2; k++) kit.add(kit.box(0.42, 0.18, 0.22, '#A4523A'), -6, z + 2.5, k * 0.18)
    }
    kit.crowd({ x: 7, z: 24, w: 4, d: 22 }, 14, { top: '#77807F', bottom: '#3E444A' }, { rot: 0.4 })
    for (let i = 0; i < 5; i++) kit.bicycle(5.4, 32 - i * 2.2, { rot: 0.5 })
    kit.lantern(5, 14, { h: 3.4, color: '#E8D9A8' })
    // Khu chợ.
    const colors = ['#D9472F', '#E8A92C', '#2F8F83', '#3C6FB0', '#E37B3C', '#C2417A']
    for (let i = 0; i < 8; i++) {
      for (const s of [-1, 1]) {
        const x = s * 7.4
        const z = -1 - i * 4.8
        kit.stall(x, z, { rot: -s * Math.PI / 2, color: colors[(i + (s > 0 ? 3 : 0)) % 6]! })
      }
    }
    const buyers = ['#E9E2D0', '#D96C52', '#4C8FA8', '#E0B04A']
    buyers.forEach((c, i) => {
      for (const s of [-1, 1]) kit.crowd({ x: s * 4.2, z: -6 - i * 9, w: 1.8, d: 8 }, 9, { top: c, bottom: '#39404A', hat: i % 2 ? 'non' : 'none', hold: i % 2 ? 'basket' : 'none' }, { rot: s * 1.2 })
    })
    // Đèn chợ căng ngang phố, bật sáng khi trời tối.
    const bulbs: THREE.Mesh[] = []
    const glow = [kit.mat('#FFD27A', { emissive: '#FFB338' }), kit.mat('#FF8E6B', { emissive: '#E8452C' }), kit.mat('#9FE0D2', { emissive: '#3BB5A0' })]
    const ball = new three.SphereGeometry(0.2, 7, 5)
    for (let r = 0; r < 6; r++) for (let i = 0; i < 9; i++) {
      const b = new three.Mesh(ball, glow[(r + i) % 3]!)
      const x = -9 + i * 2.25
      b.position.set(x, 4.6 + (x * x) / 60, -2 - r * 7)
      kit.root.add(b)
      bulbs.push(b)
    }
    // Đường chân trời mới: cao ốc mọc lên từ sau khu chợ.
    const towers: { g: THREE.Object3D; h: number; d: number }[] = []
    const lit = kit.mat('#FFE3A1', { emissive: '#FFC45A' })
    for (let i = 0; i < 26; i++) {
      const x = -78 + i * 6.2 + (kit.rand() - 0.5) * 3
      const z = -72 - kit.rand() * 34
      const h = 16 + kit.rand() * 26 + 14 * Math.exp(-(x * x) / 500)
      const w = 5 + kit.rand() * 3
      const g = new three.Group()
      part(g, kit.box(w, h, w, ['#4E6A7C', '#6C8794', '#8FA1A3', '#3F5667'][i % 4]!), 0, 0, 0)
      const rows = Math.floor(h / 3)
      const win = new three.InstancedMesh(new three.BoxGeometry(w * 0.2, 0.9, 0.1), lit, rows * 3)
      const m = new three.Matrix4()
      for (let r = 0; r < rows; r++) for (let c = 0; c < 3; c++) {
        const on = kit.rand() > 0.3 ? 1 : 0.001
        m.makeScale(on, on, 1).setPosition((c - 1) * w * 0.29, 1.8 + r * 3, w / 2 + 0.05)
        win.setMatrixAt(r * 3 + c, m)
      }
      win.frustumCulled = false
      g.add(win)
      kit.add(g, x, z)
      towers.push({ g, h, d: Math.min(0.35, Math.abs(x) / 200) })
    }
    const cranes = [kit.tower(-26, -58, { kind: 'crane', s: 1.2 }), kit.tower(30, -62, { kind: 'crane', s: 1.3 })]
    for (const s of [-1, 1]) {
      kit.forest('broad', { x: s * 34, z: 4, w: 18, d: 80 }, 34, { s: 1.4 })
      for (let i = 0; i < 4; i++) kit.house(s * 29, 34 - i * 22, { kind: 'block', rot: -s * Math.PI / 2, s: 1.3 })
    }
    kit.forest('broad', { x: 0, z: -52, w: 100, d: 8 }, 30, { s: 1.2 })
    for (const x of [-12, 0, 12]) kit.house(x, 54, { kind: 'tile', rot: Math.PI, s: 1.2 })
    kit.range({ z: -160, n: 8, h: 22, color: '#8C7F8E' })
    return (_t, _dt, f) => {
      for (const { g, d } of towers) {
        const k = seg(f, 0.12 + d, 0.6 + d)
        g.visible = k > 0
        g.scale.y = Math.max(0.001, k)
      }
      for (const c of cranes) c.visible = f < 0.85
      bulbs.forEach((b, i) => {
        b.visible = i % 9 === 0 || i % 9 === 8 || f * 60 > i
      })
    }
  },
  finale: {
    title: 'Phố lên đèn', line: 'Đèn chợ bật sáng, và cả một chân trời mới mọc lên.',
    from: [0, 3.2, 14], to: [0, 13, 0], look: [0, 17, -72], seconds: 9,
  },
  poster: { from: [1.5, 5.5, 9], look: [0, 4.5, -40] },
}

const hoiNhap: WorldSpec = {
  eventId: 'hoi-nhap-1995',
  time: 'dawn',
  weather: 'clear',
  ground: 'stone',
  style: 'hien-dai',
  terrain: { seaBeyondZ: -24 },
  spawn: [0, 34],
  bounds: 42,
  goal: 'Ra cầu cảng đón bình minh',
  npcs: [
    {
      id: 'lai-xe', name: 'Chú lái xe container', at: [3, 23], rot: -0.4,
      look: { top: '#1E5F74', bottom: '#2E3A44', hat: 'cap' },
      lines: ['Thùng này chở cà phê, thùng kia chở giày.', 'Tối nay lên tàu, tháng sau đã ở châu Âu.'],
    },
    {
      id: 'thuy-thu', name: 'Cô thuyền viên', at: [-3, 10], rot: 0.4,
      look: { top: '#FFFFFF', bottom: '#27405E', hat: 'cap' },
      lines: ['Tôi đã ghé đủ các cảng Đông Nam Á rồi.'],
      ask: {
        question: 'Ngày 28/7/1995, Việt Nam gia nhập tổ chức nào?',
        options: [
          { text: 'ASEAN', reply: 'Đúng! Việt Nam là thành viên thứ bảy.', right: true },
          { text: 'WTO', reply: 'WTO là năm 2007, thành viên thứ 150.' },
        ],
      },
    },
    {
      id: 'ky-su', name: 'Kỹ sư cầu cảng', at: [3, -4], rot: -0.4,
      look: { top: '#E8842C', bottom: '#2E3A44', hat: 'helmet' },
      lines: ['Ngày trước, cha tôi bốc vác từng bao gạo ở đây.', 'Năm 2007 ta vào WTO, tàu đến ngày một đông.', 'Giờ một cần cẩu nhấc cả chục tấn.'],
    },
    {
      id: 'hoc-sinh', name: 'Bạn học sinh', at: [-1.5, -15], rot: 0.2,
      look: { top: '#FFFFFF', bottom: '#1E5F74', child: true },
      lines: ['Mai mình có bạn từ nước khác sang trường giao lưu.', 'Bạn sẽ kể gì với họ về Việt Nam?', 'Nhìn kìa, mặt trời lên, tàu ra khơi!'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 48], [0, -18]], 10, '#9A9C9C')
    const quay = kit.add(kit.box(120, 3.4, 5, '#A7A9A6'), 0, -21.5)
    quay.position.y = -3.35
    // Bãi container: chồng nhiều tầng, đủ màu, vẽ bằng một lưới duy nhất.
    const palette = ['#C42828', '#1E5F74', '#D4A024', '#3E7D5A', '#E07B39', '#7C8A94', '#F0EEE6'].map((c) => new three.Color(c))
    const boxGeo = new three.BoxGeometry(2.4, 2.5, 6)
    const plain = kit.mat('#FFFFFF')
    const stack = (n: number) => {
      const im = new three.InstancedMesh(boxGeo, plain, n)
      im.castShadow = im.receiveShadow = true
      im.frustumCulled = false
      return im
    }
    const m = new three.Matrix4()
    const cells: [number, number, number][] = []
    for (const s of [-1, 1]) for (let i = 0; i < 9; i++) for (let j = 0; j < 7; j++) {
      const levels = 1 + Math.floor(kit.rand() * (i > 2 ? 5 : 3))
      for (let k = 0; k < levels; k++) cells.push([s * (11 + i * 2.6 + (i > 4 ? 3 : 0)), 1.25 + k * 2.52, 36 - j * 7])
    }
    const yard = stack(cells.length)
    cells.forEach(([x, y, z], i) => {
      yard.setMatrixAt(i, m.identity().setPosition(x, y, z))
      yard.setColorAt(i, palette[Math.floor(kit.rand() * 7)]!)
    })
    kit.root.add(yard)
    for (const s of [-1, 1]) for (let j = 0; j < 7; j++) for (let i = 0; i < 4; i++) kit.block(s * (12.5 + i * 7), 36 - j * 7, 3.6)
    // Cẩu giàn mép nước.
    const loads: THREE.Mesh[] = []
    for (const [i, x] of [-33, -13, 13, 33].entries()) {
      const g = new three.Group()
      const c = i % 2 ? '#1E5F74' : '#C42828'
      for (const a of [-4, 4]) for (const b of [-3, 5]) part(g, kit.box(0.9, 22, 0.9, c), a, 0, b)
      for (const y of [9, 21.4]) {
        for (const b of [-3, 5]) part(g, kit.box(8.9, 0.9, 0.9, c), 0, y, b)
        for (const a of [-4, 4]) part(g, kit.box(0.8, 0.8, 8, c), a, y, 1)
      }
      part(g, kit.box(2, 1.1, 46, c), 0, 22, -9)
      part(g, kit.box(0.8, 9, 0.8, c), 0, 23, 0)
      for (const [z, r] of [[-14, 0.32], [6, -0.62]] as const) {
        const tie = part(g, kit.box(0.2, 0.2, 29 - (r < 0 ? 15 : 0), c), 0, 27.4, z)
        tie.rotation.x = -r
      }
      const load = part(g, kit.box(6, 2.5, 2.4, ['#D4A024', '#E07B39', '#3E7D5A', '#F0EEE6'][i]!), 0, 12, -16)
      for (const a of [-2, 2]) {
        const rope = kit.box(0.08, 12, 0.08, '#333333')
        rope.position.set(a, 2.5, 0)
        load.add(rope)
      }
      loads.push(load)
      kit.add(g, x, -16)
      for (const a of [-4, 4]) kit.block(x + a, -14, 1.6)
    }
    // Tàu container: hai chiếc cập cảng, ba chiếc ngoài khơi.
    const ship = (x: number, z: number, rot: number, s: number, hull: string) => {
      const g = new three.Group()
      const shape = new three.Shape()
      shape.moveTo(-26, 0)
      shape.lineTo(24, 0)
      shape.lineTo(33, 6)
      shape.lineTo(-28, 6)
      shape.closePath()
      const body = new three.Mesh(new three.ExtrudeGeometry(shape, { depth: 9, bevelEnabled: false }), kit.mat(hull))
      body.position.z = -4.5
      body.castShadow = true
      g.add(body)
      part(g, kit.box(5, 11, 8, '#F5F3EC'), -22, 6, 0)
      part(g, kit.box(5.2, 1.2, 8.2, '#27405E'), -22, 14, 0)
      part(g, kit.cyl(1, 1.2, 4, DO), -24, 16.5, 0)
      const n: [number, number, number][] = []
      for (let i = 0; i < 6; i++) for (let j = 0; j < 3; j++) for (let k = 0; k < 2 + ((i * 2 + j) % 3); k++) n.push([-14 + i * 6.4, 7.3 + k * 2.52, -2.8 + j * 2.8])
      const im = stack(n.length)
      const q = new three.Matrix4().makeRotationY(Math.PI / 2)
      n.forEach(([a, b, c], i) => {
        im.setMatrixAt(i, m.copy(q).setPosition(a, b, c))
        im.setColorAt(i, palette[Math.floor(kit.rand() * 7)]!)
      })
      g.add(im)
      g.scale.setScalar(s)
      g.rotation.y = rot
      g.position.set(x, -1.2, z)
      kit.root.add(g)
      return g
    }
    ship(-34, -32, 0, 0.85, '#27405E')
    const leaving = ship(26, -36, 0, 0.95, '#9E2B25')
    const far = [ship(-60, -92, 0.3, 0.9, '#2F5D50'), ship(10, -118, Math.PI - 0.2, 0.9, '#27405E')]
    // Thành phố bên kia vịnh.
    for (let i = 0; i < 34; i++) {
      const x = -150 + i * 9 + (kit.rand() - 0.5) * 5
      if (x > -14 && x < 34) continue
      const h = 14 + kit.rand() * 34 + (i % 9 === 4 ? 26 : 0)
      const w = 6 + kit.rand() * 4
      const g = new three.Group()
      part(g, kit.box(w, h, w, ['#5E7F90', '#8FA9B2', '#44606F', '#B7C3C4'][i % 4]!), 0, 0, 0)
      part(g, kit.box(w * 0.6, h * 0.14, w * 0.6, '#DCE3E2'), 0, h, 0)
      g.position.set(x, -1, -140 - kit.rand() * 16)
      kit.root.add(g)
    }
    const land = kit.box(330, 2, 40, '#6F7F6C')
    land.position.set(0, -1.6, -152)
    kit.root.add(land)
    // Cầu dây văng nối hai bờ.
    for (const x of [-8, 28]) {
      const p = kit.box(2, 38, 2, '#EDEBE4')
      p.position.set(x, -2, -132)
      kit.root.add(p)
      for (const s of [-1, 1]) for (let k = 1; k < 5; k++) {
        const len = Math.hypot(k * 4.4, 26)
        const c = kit.cyl(0.12, 0.12, len, '#EDEBE4', 4)
        c.position.set(x + s * k * 4.4, 9, -132)
        c.rotation.z = s * Math.atan2(k * 4.4, 26)
        kit.root.add(c)
      }
    }
    const span = kit.box(110, 1.2, 4, '#D9D6CC')
    span.position.set(10, 8, -132)
    kit.root.add(span)
    // Đất liền phía sau.
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) kit.tower(s * (52 + i * 9), 34 - i * 14, { kind: 'modern', s: 1 + (i % 2) * 0.35 })
      kit.truck(s * 6.4, 28, { rot: Math.PI })
      kit.truck(s * 6.6, 2, { rot: s > 0 ? Math.PI : 0 })
      for (const z of [30, 14, -2, -15]) kit.flag(s * 5.2, z, { color: DO, star: true, h: 6.5 })
      kit.crowd({ x: s * 6.5, z: -14, w: 6, d: 5 }, 16, { top: s > 0 ? '#E8842C' : '#1E5F74', bottom: '#2E3A44', hat: 'helmet' }, { rot: Math.PI, pose: 'cheer' })
    }
    for (let i = 0; i < 7; i++) kit.tower(-54 + i * 18, 62 + (i % 2) * 10, { kind: 'modern', s: 1.2 })
    kit.forest('palm', { x: 0, z: 50, w: 90, d: 6 }, 20, { s: 1.2 })
    const jet = kit.plane(-60, -90, { y: 40, rot: Math.PI / 2, s: 1.4 })
    const x0 = leaving.position.x
    return (t, _dt, f) => {
      loads.forEach((l, i) => {
        l.position.y = 11 + Math.sin(t * 0.35 + i * 1.7) * 4
        l.position.z = -16 + Math.sin(t * 0.22 + i) * 6
      })
      const go = seg(f, 0.05, 1)
      leaving.position.x = x0 + go * 26
      leaving.position.z = -36 - go * 22
      leaving.rotation.y = go * 0.45
      far[0]!.position.x = -60 + t * 0.4 + go * 24
      far[1]!.position.x = 10 - t * 0.3 - go * 20
      jet.visible = f > 0
      jet.position.x = -70 + 150 * f
      jet.position.y = 40 + 22 * f
    }
  },
  finale: {
    title: 'Ra khơi', line: 'Bình minh trên cảng, những con tàu chở Việt Nam đi khắp thế giới.',
    from: [0, 6, 14], to: [0, 31, 20], look: [4, 5, -62], seconds: 10,
  },
  poster: { from: [0, 15, 24], look: [3, 9, -60] },
}

export const scenes: WorldSpec[] = [baDinh, dienBien, cuChi, thongNhat, doiMoi, hoiNhap]
