import type * as THREE from 'three'
import type { Kit } from '../kit'
import type { WorldSpec } from '../types'

const DONG = '#6E5A34'
const DONG_SANG = '#9C7C38'
const NUNG = '#FF8A2A'
const GACH = '#7C5A4A'
const GO = '#5B4330'

/** Tiến độ của một đoạn phim con nằm giữa a và b. */
const doan = (f: number, a: number, b: number) => {
  const c = Math.min(1, Math.max(0, (f - a) / (b - a)))
  return c * c * (3 - 2 * c)
}
const lerp = (a: number, b: number, k: number) => a + (b - a) * k

/** Đỉnh đồng ba chân, hai quai, thân bầu, cổ thắt, miệng loe. */
function dinhDong(kit: Kit, three: typeof THREE, s: number, mat: THREE.Material): THREE.Group {
  const g = new three.Group()
  const profile = [[0, 0.9], [0.9, 0.95], [1.35, 1.35], [1.45, 1.8], [1.25, 2.2], [1.1, 2.4], [1.4, 2.65], [1.4, 2.75], [1.15, 2.7]]
  const than = new three.Mesh(new three.LatheGeometry(profile.map(([x, y]) => new three.Vector2(x, y)), 16), mat)
  than.castShadow = true
  g.add(than)
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + Math.PI / 2
    const chan = kit.cyl(0.24, 0.16, 1.3, DONG, 6)
    chan.material = mat
    chan.position.set(Math.cos(a) * 0.95, 0, Math.sin(a) * 0.95)
    g.add(chan)
  }
  for (const x of [-1.15, 1.15]) {
    const quai = new three.Mesh(new three.TorusGeometry(0.36, 0.1, 5, 10), mat)
    quai.position.set(x, 3.05, 0)
    quai.rotation.y = Math.PI / 2
    g.add(quai)
  }
  g.scale.setScalar(s)
  return g
}

/** Lò nấu đồng bằng gạch, miệng đỏ rực. */
function loDuc(kit: Kit, x: number, z: number) {
  kit.add(kit.cyl(1, 1.5, 2.6, GACH, 8), x, z)
  const mieng = kit.cyl(0.8, 0.8, 0.12, NUNG, 8)
  mieng.material = kit.mat(NUNG, { emissive: '#FF5A14' })
  kit.add(mieng, x, z, 2.6)
  const cua = kit.box(0.8, 0.8, 0.2, NUNG)
  cua.material = kit.mat(NUNG, { emissive: '#FF5A14' })
  kit.add(cua, x, z + 1.32, 0.2)
  kit.block(x, z, 1.8)
}

type Dinh = { x: number; y: number; z: number; mau: string }
/** Ẩn những tam giác không hợp với con tàu này (ví dụ mắt thuyền, guồng nước) trong hình dựng sẵn. */
function an(three: typeof THREE, g: THREE.Object3D, bo: (d: Dinh[]) => boolean) {
  const c = new three.Color()
  g.traverse((o) => {
    const geo = (o as THREE.Mesh).geometry
    const pos = geo?.attributes.position
    const mau = geo?.attributes.color
    if (!pos || !mau) return
    const idx = geo.index
    for (let i = 0; i < (idx?.count ?? pos.count); i += 3) {
      const v = [0, 1, 2].map((k) => (idx ? idx.getX(i + k) : i + k))
      const d = v.map((j) => ({ x: pos.getX(j), y: pos.getY(j), z: pos.getZ(j), mau: c.setRGB(mau.getX(j), mau.getY(j), mau.getZ(j)).getHexString() }))
      if (!bo(d)) continue
      if (idx) for (const k of [1, 2]) idx.setX(i + k, v[0]!)
      else for (const j of v) pos.setXYZ(j, d[0]!.x, d[0]!.y, d[0]!.z)
    }
  })
}

const hue: WorldSpec = {
  eventId: 'nha-nguyen-1802',
  time: 'dawn',
  weather: 'petals',
  ground: 'stone',
  style: 'tranh-in',
  terrain: { rivers: [{ path: [[-110, -14], [110, -14]], width: 8 }] },
  spawn: [0, 32],
  goal: 'Đi qua cầu, tới trước Ngọ Môn',
  npcs: [
    {
      id: 'co-ban-sen', name: 'Cô bán sen', at: [4, 19], look: { top: '#7B6A9B', bottom: '#2E2A33', hat: 'non', hold: 'basket' },
      lines: ['Năm 1802, vua Gia Long lên ngôi, chọn Huế làm kinh đô.', 'Nay là năm 1833, thành đã xây ba mươi năm rồi!'],
    },
    {
      id: 'tho-ne', name: 'Bác thợ nề', at: [-9, 3], look: { top: '#8A7355', bottom: '#4A3C2E', hat: 'turban', hold: 'staff' },
      lines: ['Đắp lũy, đào hào, nung gạch: bao người góp sức.', 'Sau lưng bạn là Kỳ Đài, cột cờ của kinh thành.'],
      ask: {
        question: 'Vua nào chọn Huế làm kinh đô triều Nguyễn?',
        options: [
          { text: 'Gia Long', reply: 'Đúng rồi! Vua lên ngôi năm 1802.', right: true },
          { text: 'Minh Mạng', reply: 'Minh Mạng cho xây Ngọ Môn. Người chọn Huế là Gia Long.' },
        ],
      },
    },
    {
      id: 'linh-gac', name: 'Người lính gác', at: [7, -25], look: { top: '#8F342A', bottom: '#2F3E56', hat: 'non', hold: 'spear' },
      lines: ['Ngọ Môn vừa dựng xong. Trên cao là lầu Ngũ Phụng.', 'Nghe trống chưa? Buổi lễ sắp bắt đầu!'],
    },
  ],
  build(kit, three) {
    const { nhan, nhan2, phu } = kit.theme
    const TIM = '#5B4A7A'
    kit.path([[0, 60], [0, -7]], 9, '#A79F92')
    kit.path([[0, -21], [0, -36]], 9, '#A79F92')
    for (const x of [-22, 0, 22]) kit.bridge([x, -5.5], [x, -22.5], { width: x ? 4 : 7, kind: 'wood' })
    kit.gate(0, -42, { kind: 'ngo-mon', s: 1.35 })
    for (const s of [-1, 1]) {
      kit.wall([s * 20, -42], [s * 95, -42], { kind: 'brick', h: 6 })
      kit.wall([s * 95, -42], [s * 95, 70], { kind: 'brick', h: 6 })
      kit.wall([s * 14, 70], [s * 95, 70], { kind: 'brick', h: 6 })
      // Hàng quan, hàng lính, voi chầu hai bên sân
      kit.crowd({ x: s * 16, z: 8, w: 9, d: 20 }, 40, { top: TIM, bottom: '#2B2733', hat: 'turban', robe: true }, { rot: Math.PI })
      kit.crowd({ x: s * 27, z: 6, w: 9, d: 26 }, 55, { top: nhan, bottom: '#23242B', hat: 'turban', robe: true }, { rot: Math.PI })
      kit.crowd({ x: s * 38, z: 4, w: 7, d: 36 }, 70, { top: phu, bottom: nhan, hat: 'non', hold: 'spear' }, { rot: Math.PI })
      kit.crowd({ x: s * 17, z: -30, w: 16, d: 5 }, 34, { top: phu, bottom: nhan, hat: 'non', hold: 'spear' })
      kit.animal(s * 10, -29, { kind: 'elephant', rot: -s * 0.5, s: 1.1, rider: { top: nhan2, hat: 'turban' } })
      kit.animal(s * 48, -2, { kind: 'elephant', rot: -s * 1.2, s: 1.2, rider: { top: nhan2, hat: 'turban' } })
      for (let i = 0; i < 6; i++) kit.flag(s * 9.5, 26 - i * 6, { color: i % 2 ? nhan2 : TIM, h: 7 })
      for (let i = 0; i < 4; i++) kit.lantern(s * 6.5, 28 - i * 9, { h: 2.6, color: '#F2B45A' })
      for (let i = 0; i < 4; i++) kit.house(s * (62 + (i % 2) * 14), 40 - i * 22, { kind: 'tile', rot: -s * Math.PI / 2, s: 1.2 })
      kit.forest('pine', { x: s * 72, z: -66, w: 60, d: 26 }, 45, { s: 1.3 })
      kit.forest('broad', { x: s * 60, z: 30, w: 20, d: 60 }, 22)
    }
    // Điện Thái Hòa và các cung điện phía sau cửa
    kit.house(0, -86, { kind: 'tile', s: 3.2 })
    for (const x of [-34, 34]) kit.house(x, -92, { kind: 'tile', s: 2.2 })
    // Kỳ Đài: ba tầng đài, cột cờ cao ở phía nam
    for (const [w, y, h] of [[34, 0, 4], [25, 4, 4], [16, 8, 4]] as const) kit.add(kit.box(w, h, w * 0.55, GACH), 0, 74, y)
    kit.block(0, 74, 17)
    kit.add(kit.cyl(0.22, 0.4, 24, GO), 0, 74, 12)
    const vai = new three.Mesh(new three.PlaneGeometry(11, 7, 10, 1), kit.mat(nhan2))
    kit.add(vai, 5.7, 74, 14)
    const goc = vai.position.y
    kit.range({ z: -150, n: 11, h: 34, color: '#5A5570' })
    kit.range({ z: 150, n: 9, h: 22, color: '#6A6680' })
    const doanLe = [-3, 0, 3].map((x) => {
      const g = kit.crowd({ x, z: 48, w: 1.6, d: 16 }, 14, { top: nhan2, bottom: '#3B2F22', hat: 'turban', robe: true, hold: 'flag' }, { rot: Math.PI, pose: 'walk' })
      g.visible = false
      return { g, z: g.position.z }
    })
    const viTri = vai.geometry.attributes.position!
    return (t, _dt, f) => {
      vai.position.y = goc + 17 * doan(f, 0, 0.6)
      for (let i = 0; i < viTri.count; i++) viTri.setZ(i, Math.sin(t * 3 + viTri.getX(i) * 0.8) * 0.06 * (viTri.getX(i) + 5.5))
      viTri.needsUpdate = true
      for (const d of doanLe) {
        d.g.visible = f > 0
        d.g.position.z = d.z - 40 * doan(f, 0, 1)
      }
    }
  },
  finale: { title: 'Kinh thành bên sông Hương', line: 'Đất nước về một mối, Huế trở thành kinh đô.', from: [20, 34, 92], to: [5, 15, 38], look: [0, 9, -42], seconds: 9 },
  poster: { from: [-3, 10, 33], look: [0, 8, -42] },
}

const cuuDinh: WorldSpec = {
  eventId: 'minh-mang-1831',
  time: 'night',
  weather: 'embers',
  ground: 'mud',
  style: 'tranh-in',
  terrain: { rivers: [{ path: [[-110, -62], [110, -62]], width: 26 }] },
  spawn: [0, 32],
  goal: 'Tìm nơi đúc chiếc đỉnh lớn',
  npcs: [
    {
      id: 'linh-tram', name: 'Người lính trạm', at: [5, 20], look: { top: '#2F3E56', bottom: '#3A2E24', hat: 'non', hold: 'scroll' },
      lines: ['Tôi vừa phi ngựa từ tỉnh Hà Nội về kinh.', 'Trước là trấn, nay vua Minh Mạng chia thành tỉnh cả.'],
    },
    {
      id: 'ong-thu-lai', name: 'Bác thư lại', at: [-11, 6], look: { top: '#5B4A7A', bottom: '#2B2733', hat: 'turban', hold: 'scroll', robe: true },
      lines: ['Sổ của tôi ghi: ba mươi tỉnh và phủ Thừa Thiên.', 'Mỗi tỉnh có quan đứng đầu, nhận lệnh từ kinh đô.'],
      ask: {
        question: 'Chia cả nước thành tỉnh để làm gì?',
        options: [
          { text: 'Quản lí thống nhất', reply: 'Đúng! Lệnh từ Huế tới mọi nơi theo một cách.', right: true },
          { text: 'Để mỗi nơi tự làm vua', reply: 'Ngược lại, triều đình muốn mọi nơi theo lệnh chung.' },
        ],
      },
    },
    {
      id: 'tho-duc', name: 'Bác thợ Phường Đúc', at: [8, -10], look: { top: '#7A5236', bottom: '#3A2A20', hat: 'turban', hold: 'staff' },
      lines: ['Từ năm 1835, vua sai chúng tôi đúc chín đỉnh đồng.', 'Núi sông, cây trái cả nước đều chạm trên thân đỉnh.', 'Lùi lại nhé, sắp rót đồng rồi!'],
    },
  ],
  build(kit, three) {
    const { nhan, phu } = kit.theme
    kit.path([[0, 45], [0, -16]], 6, '#6B5A48')
    const dongNguoi = new three.MeshStandardMaterial({ color: DONG, metalness: 0.55, roughness: 0.45, flatShading: true, side: three.DoubleSide })
    // Tám đỉnh đã xong xếp vòng cung, khuôn lớn ở giữa
    for (let i = 0; i < 8; i++) {
      const k = i < 4 ? i - 4 : i - 3
      const x = k * 6.6
      const z = -31 + Math.abs(k) * 1.7
      const be = kit.cyl(2.6, 2.9, 0.7, '#77706A', 10)
      kit.add(be, x, z)
      kit.add(dinhDong(kit, three, 1.45, dongNguoi), x, z, 0.7)
      kit.block(x, z, 2.8)
    }
    kit.add(kit.cyl(5, 5.6, 1.4, '#77706A', 12), 0, -34)
    kit.block(0, -34, 5.8)
    const matNong = new three.MeshStandardMaterial({ color: DONG_SANG, metalness: 0.5, roughness: 0.4, flatShading: true, side: three.DoubleSide, emissive: '#FF6A1A', emissiveIntensity: 2 })
    const caoDinh = kit.add(dinhDong(kit, three, 2.5, matNong), 0, -34, 1.4)
    const khuon = new three.Group()
    khuon.add(kit.cyl(3, 4.2, 8.6, '#8B6B4C', 10))
    for (const y of [1.6, 4, 6.4]) {
      const dai = kit.cyl(4.1 - y * 0.13, 4.2 - y * 0.13, 0.35, GO, 10)
      dai.position.y = y
      khuon.add(dai)
    }
    kit.add(khuon, 0, -34, 1.4)
    // Giàn gỗ bắc quanh khuôn
    for (const s of [-1, 1]) {
      for (const z of [-38, -30]) kit.add(kit.cyl(0.2, 0.25, 13, GO, 6), s * 6.5, z)
      kit.add(kit.box(0.4, 0.4, 8.6, GO), s * 6.5, -34, 12.5)
      // Lò và máng rót
      for (const [x, z] of [[14, -20], [19, -15], [24, -10], [28, -4], [30, 4]] as const) {
        loDuc(kit, s * x, z)
        if (x !== 19 && x !== 28) kit.fire(s * x, z, { s: 0.8, y: 2.5 })
      }
      kit.smoke(s * 19, -15, { s: 1.2, y: 3 })
      kit.crowd({ x: s * 20, z: -5, w: 12, d: 10 }, 16, { top: '#7A5236', bottom: '#33261D', hat: 'turban', hold: 'staff' }, { rot: Math.PI })
      kit.crowd({ x: s * 12, z: -21, w: 4, d: 4 }, 5, { top: '#8A6040', bottom: '#33261D', hat: 'turban' }, { rot: Math.PI, pose: 'fight' })
      for (let i = 0; i < 5; i++) kit.house(s * 42, 30 - i * 15, { kind: i % 2 ? 'tile' : 'thatch', rot: -s * Math.PI / 2, s: 1.1 })
      for (let i = 0; i < 4; i++) kit.lantern(s * 5, 30 - i * 11, { h: 2.6, color: '#F0A040' })
      kit.crates(s * 13, 12, 5)
      kit.crowd({ x: s * 22, z: 20, w: 14, d: 10 }, 16, { top: s > 0 ? nhan : phu, bottom: '#2B2733', hat: 'non' }, { rot: Math.PI })
      kit.forest('bamboo', { x: s * 60, z: 0, w: 24, d: 90 }, 40)
    }
    kit.add(kit.box(13.4, 0.5, 0.5, GO), 0, -34, 13)
    const matDong = kit.mat(NUNG, { emissive: '#FF6A1A' })
    const mang = [-1, 1].map((s) => {
      const ong = new three.Group()
      const dai = Math.hypot(11, 13)
      const g = kit.box(1, 0.18, dai, NUNG)
      g.material = matDong
      g.position.z = dai / 2
      ong.add(g)
      ong.rotation.y = Math.atan2(-s * 11, -13)
      kit.add(ong, s * 14, -18.5, 1.6)
      ong.visible = false
      return ong
    })
    const anhLua = new three.PointLight('#FF7A2A', 0, 60, 1.4)
    kit.add(anhLua, 0, -26, 7)
    const buiLua = [-3.5, 3.5].map((x) => kit.fire(x, -33, { s: 1.7, y: 5 }))
    // Kinh thành và thuyền đèn bên kia sông Hương
    kit.wall([-110, -84], [110, -84], { kind: 'brick', h: 7 })
    kit.gate(0, -84, { kind: 'citadel', s: 1.4 })
    for (const x of [-55, -30, 30, 55]) kit.boat(x, -60, { kind: 'sampan', rot: Math.PI / 2, crew: 2 })
    kit.range({ z: -145, n: 10, h: 32, color: '#2E3048' })
    kit.range({ z: 130, n: 9, h: 24, color: '#2A2C40' })
    // Ngựa trạm phi vào phường
    kit.animal(9, 23, { kind: 'horse', rot: -0.6 })
    const ngua = kit.animal(-20, 27, { kind: 'horse', rot: Math.PI / 2, rider: { top: phu, hat: 'non' } })
    return (t, _dt, f) => {
      ngua.position.x = -50 + ((t * 9) % 100)
      ngua.position.y = Math.abs(Math.sin(t * 9)) * 0.22
      const chay = doan(f, 0.02, 0.35)
      for (const m of mang) {
        m.visible = f > 0.02 && f < 0.8
        m.scale.z = Math.max(0.01, chay)
      }
      const mo = doan(f, 0.45, 0.72)
      khuon.position.y = 1.4 - mo * 11
      khuon.visible = mo < 1
      caoDinh.visible = f > 0.4
      matNong.emissiveIntensity = lerp(2.2, 0.35, doan(f, 0.7, 1))
      for (const b of buiLua) b.visible = f > 0.3 && f < 0.75
      anhLua.intensity = f > 0 ? 500 * chay * lerp(1, 0.6, doan(f, 0.7, 1)) : 160
    }
  },
  finale: { title: 'Chín đỉnh đồng', line: 'Núi sông cả nước hội về trên chín đỉnh đồng.', from: [-20, 5, -2], to: [7, 9, -6], look: [0, 5.5, -34], seconds: 10 },
  poster: { from: [5, 5, -6], look: [-2, 5, -34] },
}

const nhatTao: WorldSpec = {
  eventId: 'khang-phap-1858',
  time: 'day',
  ground: 'grass',
  style: 'tranh-in',
  terrain: { rivers: [{ path: [[-120, -40], [-50, -30], [0, -34], [50, -28], [120, -44]], width: 40 }] },
  spawn: [0, 32],
  goal: 'Theo nghĩa quân ra bờ sông',
  npcs: [
    {
      id: 'chi-nong-dan', name: 'Chị nông dân', at: [4, 19], look: { top: '#4A3A30', bottom: '#2A2522', hat: 'non', hold: 'basket' },
      lines: ['Năm 1858, tàu Pháp bắn vào Đà Nẵng.', 'Rồi họ đánh vào Gia Định. Nay là năm 1861.'],
    },
    {
      id: 'chu-cheo-ghe', name: 'Chú chèo ghe', at: [-10, 5], look: { top: '#5C4938', bottom: '#2F2A26', hat: 'non', hold: 'oar' },
      lines: ['Tàu Hy Vọng đậu ngoài kia, súng lớn lắm.', 'Ông Nguyễn Trung Trực đã có kế: năm ghe chở gạo.'],
      ask: {
        question: 'Làm sao ghe nhỏ tới gần tàu lớn?',
        options: [
          { text: 'Đóng vai người buôn gạo', reply: 'Phải! Ghe vờ tới xin giấy đi đường.', right: true },
          { text: 'Bắn đại bác từ xa', reply: 'Ta không có súng lớn. Phải dùng mưu mà áp sát.' },
        ],
      },
    },
    {
      id: 'nghia-quan', name: 'Anh nghĩa quân', at: [7, -7], look: { top: '#3B3030', bottom: '#2A2522', hat: 'turban', hold: 'sword' },
      lines: ['Trưa nay, một toán đã nhử bớt lính lên bờ.', 'Nhìn kìa, năm chiếc ghe đang rời bến!'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 45], [3, 18], [-6, 5], [4, -6]], 3.5, '#9A8260')
    // Tàu Hy Vọng, thân châu Âu, buồm lớn
    const tau = kit.boat(3, -36, { kind: 'warship', rot: Math.PI / 2, s: 1.5, sail: '#E4DCC8', crew: 0 })
    const matThuyen = ['efe6cd', '231d1a', kit.theme.nhan2.slice(1).toLowerCase()]
    an(three, tau, (d) => matThuyen.includes(d[0]!.mau))
    const thuyThu = [[1.5, 1.35, 3], [1.5, 1.35, -2], [1.4, 3.8, -7]].map(([x, y, z]) => {
      const n = kit.person(0, 0, { top: '#2F4257', bottom: '#D9D2C2', hat: 'cap', hold: 'rifle' }, { rot: Math.PI / 2, s: 0.75 })
      tau.add(n)
      n.position.set(x!, y!, z!)
      return n
    })
    const ghe = [-24, -15, -6, 14, 23].map((x, i) => {
      const g = kit.boat(x, -17 - (i % 2) * 1.5, { kind: 'sampan', rot: Math.PI, s: 1.1, crew: 4 })
      return { g, x, z: g.position.z, dx: -8 + i * 5.2 }
    })
    const lua = [[-6, 3], [-1, 4], [4, 3.4], [9, 3], [2, 8]].map(([x, y]) => kit.fire(x!, -33.5, { s: 4, y: y! }))
    const khoi = [-4, 3, 9].map((x) => kit.smoke(x, -36, { s: 3.4, y: 8 }))
    // Bến ghe, làng ven sông
    for (const x of [-16, 16]) {
      kit.deck(x, -10, 3, 11, 0.35)
      kit.add(kit.box(3, 0.25, 11, GO), x, -10).position.y = 0.1
      for (const a of [-1.3, 1.3]) for (const z of [-15, -12]) kit.add(kit.cyl(0.14, 0.16, 3.6, GO, 6), x + a, z).position.y = -2.8
    }
    kit.crates(-13, -5, 6)
    kit.crates(14, -4, 5)
    for (const [x, z, r] of [[-24, 14, 0.6], [-34, 2, 1.2], [22, 16, -0.6], [32, 4, -1], [-20, 32, 1], [18, 36, -1.4], [40, 22, -1]] as const) kit.house(x, z, { kind: 'thatch', rot: r })
    kit.field(-46, 34, 34, 30)
    kit.field(52, 42, 34, 26)
    kit.animal(-32, 24, { kind: 'buffalo', rot: 1 })
    kit.stall(12, 12, { rot: -0.7, color: kit.theme.nhan2 })
    kit.forest('palm', { x: -42, z: -4, w: 34, d: 14 }, 26, { s: 1.1 })
    kit.forest('palm', { x: 44, z: -4, w: 34, d: 12 }, 26, { s: 1.1 })
    kit.forest('banana', { x: 27, z: 27, w: 20, d: 20 }, 14)
    kit.forest('banana', { x: -13, z: 22, w: 8, d: 14 }, 7)
    kit.forest('palm', { x: 0, z: -72, w: 210, d: 18 }, 110, { s: 1.4 })
    kit.forest('broad', { x: 0, z: -92, w: 230, d: 18 }, 80, { s: 1.6 })
    kit.forest('palm', { x: 0, z: 62, w: 170, d: 20 }, 60, { s: 1.2 })
    kit.crowd({ x: 24, z: -7, w: 12, d: 4 }, 14, { top: '#3B3030', bottom: '#2A2522', hat: 'turban', hold: 'spear' }, { rot: Math.PI })
    kit.crowd({ x: -26, z: -6, w: 14, d: 4 }, 14, { top: '#5C4938', bottom: '#2A2522', hat: 'non', hold: 'staff' }, { rot: Math.PI })
    for (const x of [-60, 58]) kit.boat(x, -34, { kind: 'sampan', rot: 1.2, crew: 1 })
    const nghieng = tau.rotation.z
    return (t, _dt, f) => {
      const toi = doan(f, 0, 0.42)
      const lui = doan(f, 0.6, 1)
      for (const [i, c] of ghe.entries()) {
        c.g.position.x = lerp(c.x, 3 + c.dx, toi) + lui * (i - 2) * 6 + Math.sin(t * 0.4 + i) * 0.3
        c.g.position.z = lerp(c.z, -29, toi) + lui * 7
      }
      for (const [i, l] of lua.entries()) l.visible = f > 0.42 + i * 0.05
      for (const [i, k] of khoi.entries()) k.visible = f > 0.5 + i * 0.06
      for (const n of thuyThu) n.visible = f < 0.4
      tau.rotation.z = nghieng + doan(f, 0.65, 1) * 0.2
    }
  },
  finale: { title: 'Lửa hồng Nhật Tảo', line: 'Ngày 10/12/1861, tàu Hy Vọng bốc cháy trên sông.', from: [-26, 6, -4], to: [22, 13, 2], look: [3, 5, -36], seconds: 9 },
  poster: { from: [-15, 6, -5], look: [4, 4, -36] },
}

const huongKhe: WorldSpec = {
  eventId: 'can-vuong-1885',
  time: 'dusk',
  weather: 'mist',
  ground: 'forest',
  style: 'tranh-in',
  terrain: {
    rivers: [{ path: [[-100, -14], [-30, -2], [0, -4], [30, -7], [100, 6]], width: 6 }],
    hills: [
      { at: [-62, -48], r: 46, h: 30 }, { at: [60, -52], r: 46, h: 34 }, { at: [0, -100], r: 55, h: 36 },
      { at: [-72, 38], r: 38, h: 22 }, { at: [72, 40], r: 38, h: 20 }, { at: [0, -52], r: 26, h: 7 },
    ],
  },
  spawn: [0, 32],
  goal: 'Tìm đường vào căn cứ nghĩa quân',
  npcs: [
    {
      id: 'co-gui-gao', name: 'Cô gùi gạo', at: [4, 19], look: { top: '#5A4636', bottom: '#2A2522', hat: 'non', hold: 'basket' },
      lines: ['Vua Hàm Nghi ra chiếu Cần vương, gọi dân cứu nước.', 'Tôi gùi gạo lên cho quân cụ Phan Đình Phùng.'],
    },
    {
      id: 'tho-ren', name: 'Bác thợ rèn', at: [-10, 10], look: { top: '#6B4A34', bottom: '#33261D', hat: 'turban', hold: 'rifle' },
      lines: ['Ông Cao Thắng tháo súng Pháp, xem kĩ từng bộ phận.', 'Thợ rèn làng tôi theo đó làm được hàng trăm khẩu.'],
      ask: {
        question: 'Nghĩa quân lấy súng ở đâu?',
        options: [
          { text: 'Tự rèn theo mẫu súng Pháp', reply: 'Đúng! Rèn ngay giữa rừng, bằng tay thợ làng.', right: true },
          { text: 'Mua ở chợ', reply: 'Không đâu, chúng tôi phải tự rèn lấy.' },
        ],
      },
    },
    {
      id: 'linh-tre', name: 'Người lính trẻ', at: [8, -16], look: { top: '#3F4A3A', bottom: '#2A2A24', hat: 'non', hold: 'rifle' },
      lines: ['Cả bốn tỉnh Thanh, Nghệ, Tĩnh, Bình cùng theo cụ Phan.', 'Lên cổng trại đi, quân sắp xuất phát!'],
    },
  ],
  build(kit) {
    const { nhan, nhan2 } = kit.theme
    kit.path([[0, 45], [2, 20], [0, 3]], 3, '#75614A')
    kit.path([[0, -11], [3, -22], [0, -40]], 3, '#75614A')
    kit.bridge([0, 4], [0, -12], { width: 3.4, kind: 'wood' })
    // Cổng trại bằng gỗ rừng, mái lá
    for (const s of [-1, 1]) {
      for (const z of [-37, -35]) kit.add(kit.cyl(0.3, 0.38, 7, GO, 7), s * 3.4, z)
      for (let i = 0; i < 9; i++) kit.add(kit.cone(0.34, 3.6 + (i % 2) * 0.5, '#5F4A34', 6), s * (4.2 + i * 0.7), -36)
      const mai = kit.box(10.5, 0.3, 2.6, '#9A8250')
      mai.rotation.x = s * 0.6
      kit.add(mai, 0, -36 + s * 1, 7)
    }
    for (const z of [-37, -35]) kit.add(kit.box(8.6, 0.4, 0.4, GO), 0, z, 6.2)
    kit.add(kit.box(9, 0.3, 2.4, GO), 0, -36, 5)
    for (const s of [-1, 1]) {
      kit.wall([s * 10, -36], [s * 34, -31], { kind: 'earth', h: 2.6 })
      kit.stakes(s * 20, -29, { w: 16, d: 2.4, n: 16, h: 2 })
      kit.tower(s * 13, -39, { kind: 'watch', s: 1.1 })
      for (const [x, z] of [[8, -48], [18, -46], [12, -58], [26, -56]] as const) kit.house(s * x, z, { kind: 'thatch', rot: -s * 0.4 })
      kit.forest('broad', { x: s * 58, z: -40, w: 60, d: 60 }, 95, { s: 1.5 })
      kit.forest('broad', { x: s * 32, z: 24, w: 26, d: 40 }, 34, { s: 1.4 })
      kit.forest('bamboo', { x: s * 22, z: -18, w: 14, d: 12 }, 16)
      kit.forest('pine', { x: s * 70, z: 35, w: 50, d: 60 }, 45, { s: 1.4 })
      kit.crowd({ x: s * 18, z: -40, w: 14, d: 5 }, 16, { top: '#3F4A3A', bottom: '#2A2A24', hat: 'non', hold: 'rifle' })
    }
    kit.forest('broad', { x: 0, z: -92, w: 120, d: 36 }, 80, { s: 1.6 })
    kit.forest('broad', { x: 0, z: 60, w: 110, d: 20 }, 50, { s: 1.5 })
    // Lò rèn: mái lá, bễ lửa, đe, giá súng
    kit.house(-19, 11, { kind: 'thatch', rot: 1.2 })
    kit.add(kit.cyl(0.8, 1, 0.9, GACH), -13.5, 7.5)
    kit.block(-13.5, 7.5, 1.1)
    kit.fire(-13.5, 7.5, { s: 0.8, y: 0.9 })
    kit.smoke(-13.5, 7.5, { s: 0.8, y: 2 })
    kit.add(kit.box(0.9, 0.7, 0.45, '#3A3B40'), -11.6, 6.6)
    kit.person(-12.6, 5.6, { top: '#6B4A34', bottom: '#33261D', hat: 'turban', hold: 'staff' }, { rot: 0.6, pose: 'fight' })
    kit.add(kit.box(3.4, 0.16, 0.16, GO), -13, 13.4, 1.1)
    for (let i = 0; i < 6; i++) {
      const sung = kit.box(0.09, 1.7, 0.14, i % 2 ? '#4A3626' : '#54585E')
      sung.rotation.x = -0.22
      kit.add(sung, -14.4 + i * 0.55, 13.7)
    }
    for (const [x, z] of [[-7, -15], [14, 2], [-24, -8], [18, 12], [6, 27]] as const) kit.rock(x, z, { s: 1.4 })
    for (const [x, z] of [[-4, -20], [10, -26]] as const) kit.fire(x, z, { s: 0.7 })
    kit.flag(-6, -34, { color: nhan2, h: 9 })
    kit.flag(6, -34, { color: nhan, h: 9 })
    kit.range({ z: -160, n: 12, h: 60, color: '#4A4A62' })
    kit.range({ z: 140, n: 10, h: 40, color: '#4F4C60' })
    // Đoàn quân cầm đuốc xuống núi
    const doanQuan = [-1.3, 1.3].map((x) => {
      const g = kit.crowd({ x, z: -30, w: 1.4, d: 22 }, 24, { top: '#3F4A3A', bottom: '#2A2A24', hat: 'non', hold: 'rifle' }, { pose: 'walk' })
      return { g, z: g.position.z, y: g.position.y }
    })
    const duoc = Array.from({ length: 14 }, (_, i) => {
      const can = kit.cyl(0.05, 0.06, 2.4, GO, 5)
      const ngon = kit.cone(0.24, 0.65, NUNG, 6)
      ngon.material = kit.mat('#FFB04A', { emissive: '#FF7A20' })
      ngon.position.y = 2.4
      can.add(ngon)
      kit.add(can, i % 2 ? 2.7 : -2.7, -20 - i * 1.6)
      return { can, x: can.position.x, z: can.position.z }
    })
    return (t, _dt, f) => {
      const k = doan(f, 0, 1)
      for (const d of doanQuan) {
        d.g.visible = f > 0
        d.g.position.z = d.z + k * 11
      }
      for (const [i, d] of duoc.entries()) {
        d.can.visible = f > 0
        d.can.position.z = d.z + k * 11
        d.can.position.y = kit.height(d.x, d.can.position.z) + Math.abs(Math.sin(t * 4 + i)) * 0.08
      }
    }
  },
  finale: { title: 'Đuốc sáng rừng Hương Khê', line: 'Hơn mười năm, nghĩa quân bám rừng giữ lửa cứu nước.', from: [24, 20, 14], to: [-5, 6, 1], look: [0, 5, -38], seconds: 9 },
  poster: { from: [7, 5.5, 1], look: [-1, 6, -38] },
}

const nhaRong: WorldSpec = {
  eventId: 'tim-duong-1911',
  time: 'day',
  weather: 'clear',
  ground: 'stone',
  style: 'tranh-in',
  terrain: { rivers: [{ path: [[-130, -42], [130, -42]], width: 50 }] },
  spawn: [0, 34],
  goal: 'Ra bến xem con tàu lớn',
  npcs: [
    {
      id: 'co-ban-nuoc', name: 'Cô bán nước', at: [5, 21], look: { top: '#8A6E8E', bottom: '#2A2522', hat: 'non', hold: 'basket' },
      lines: ['Hôm nay mồng 5 tháng 6 năm 1911, bến đông ghê!', 'Cậu tôi đi Đông Du sang Nhật, rồi cũng phải về.'],
    },
    {
      id: 'thay-giao', name: 'Thầy giáo trẻ', at: [-10, 9], look: { top: '#E4DED0', bottom: '#4A4238', hat: 'turban', hold: 'scroll', robe: true },
      lines: ['Cụ Phan Bội Châu nhờ Nhật giúp đánh Pháp.', 'Cụ Phan Châu Trinh muốn mở trường, đổi mới trong nước.', 'Hai lối ấy đều bị chặn. Phải tìm lối khác.'],
      ask: {
        question: 'Vì sao cần tìm con đường cứu nước mới?',
        options: [
          { text: 'Các con đường cũ chưa thành công', reply: 'Đúng vậy. Phải đi xa để hiểu rộng hơn.', right: true },
          { text: 'Vì đất nước đã độc lập', reply: 'Chưa đâu, nước ta vẫn bị Pháp cai trị.' },
        ],
      },
    },
    {
      id: 'phu-khuan-vac', name: 'Anh phu khuân vác', at: [8, -8], look: { top: '#6B5A48', bottom: '#33302C', hat: 'non', hold: 'none' },
      lines: ['Tàu Amiral Latouche-Tréville sắp nhổ neo.', 'Anh phụ bếp mới tên Ba, dáng gầy, đang lên tàu kìa.'],
    },
  ],
  build(kit, three) {
    const { nhan2 } = kit.theme
    // Mặt bến lát đá, kè bờ sông
    kit.path([[0, 60], [0, -12]], 8, '#B3A892')
    kit.add(kit.box(200, 3, 3, '#8E867A'), 0, -14.5).position.y = -2.85
    // Nhà Rồng: nhà hai tầng, mái ngói, cặp rồng trên nóc
    const nha = kit.house(-30, -1, { kind: 'french', rot: Math.PI / 2, s: 1.7 })
    const hop = new three.Box3().setFromObject(nha)
    for (const s of [-1, 1]) {
      const than = new three.Mesh(
        new three.TubeGeometry(new three.CatmullRomCurve3([[3, 0], [2.2, 0.9], [1.4, 0.3], [0.9, 1.1], [0.5, 1.6]].map(([a, y]) => new three.Vector3(0, y, s * a!))), 14, 0.17, 6),
        kit.mat('#4F7D6E'),
      )
      kit.root.add(than)
      than.position.set(-30, hop.max.y - 0.15, -1)
    }
    const mat = new three.Mesh(new three.SphereGeometry(0.4, 8, 6), kit.mat(nhan2))
    mat.position.set(-30, hop.max.y + 0.6, -1)
    kit.root.add(mat)
    // Con tàu lớn cập bến
    const tau = kit.boat(6, -28, { kind: 'steamer', rot: -Math.PI / 2, s: 2 })
    // Tàu đời 1900 chạy chân vịt, không có guồng nước
    an(three, tau, (d) => {
      const x = d.map((v) => Math.abs(v.x))
      if (d.some((v) => Math.abs(v.z + 0.6) > 2.1)) return false
      return x.some((v) => v > 2.85) || (x.every((v) => v > 2.6 && v < 2.78) && Math.max(...x) - Math.min(...x) < 0.002)
    })
    const tauX = tau.position.x
    // Cầu thang lên tàu
    const cau = new three.Group()
    const van = kit.box(1.8, 0.16, 10, GO)
    van.position.z = -5
    cau.add(van)
    for (const x of [-0.9, 0.9]) {
      const tay = kit.box(0.08, 0.9, 10, '#C9BFA8')
      tay.scale.y = 0.12
      tay.position.set(x, 0.95, -5)
      cau.add(tay)
      for (const z of [-1, -4, -7, -9.5]) {
        const coc = kit.box(0.08, 0.95, 0.08, '#C9BFA8')
        coc.position.set(x, 0, z)
        cau.add(coc)
      }
    }
    cau.rotation.x = 0.28
    kit.add(cau, 0, -14).position.y = 0.15
    const anhBa = kit.person(0, -13, { top: '#E8E2D2', bottom: '#4A4238', hat: 'none', hold: 'none' }, { rot: Math.PI, pose: 'walk' })
    // Hàng hóa, phu khuân vác, xe
    for (const [x, z] of [[-16, -7], [-20, -10], [16, -6], [22, -9], [28, -5], [-12, -11], [36, -9]] as const) kit.crates(x, z, 6)
    for (const [x, z] of [[18, 4], [21, 5], [19.5, 7], [-17, 6]] as const) kit.add(kit.cyl(0.6, 0.6, 1.3, GO, 10), x, z)
    for (const x of [-9, 14, 26, 40]) kit.add(kit.cyl(0.28, 0.35, 0.9, '#3A3B40', 8), x, -11.8)
    kit.crowd({ x: 24, z: -1, w: 20, d: 6 }, 22, { top: '#6B5A48', bottom: '#33302C', hat: 'non', hold: 'basket' }, { rot: Math.PI, pose: 'walk' })
    kit.crowd({ x: -11, z: -8, w: 7, d: 4 }, 9, { top: '#7A6A55', bottom: '#33302C', hat: 'non' }, { rot: Math.PI })
    kit.crowd({ x: 16, z: 16, w: 12, d: 14 }, 16, { top: '#5B4A7A', bottom: '#2A2522', hat: 'non', robe: true }, { rot: Math.PI })
    kit.crowd({ x: -18, z: 22, w: 12, d: 12 }, 14, { top: '#D9D2C2', bottom: '#4A4238', hat: 'turban', robe: true }, { rot: 2.6 })
    for (const [x, z] of [[11, 24], [13, 30], [-12, 28]] as const) kit.stall(x, z, { rot: x > 0 ? -Math.PI / 2 : Math.PI / 2, color: nhan2 })
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) kit.house(s * (i % 2 ? 58 : 44), 48 - i * 13, { kind: i % 2 ? 'shop' : 'french', rot: -s * Math.PI / 2, s: 1.1 })
      for (let i = 0; i < 5; i++) kit.tree(s * 7.5, 42 - i * 9, { kind: 'palm', s: 1.2 })
      kit.forest('broad', { x: s * 78, z: 24, w: 26, d: 70 }, 26, { s: 1.4 })
    }
    for (let i = -3; i <= 3; i++) kit.house(i * 16, 64, { kind: 'shop' })
    // Ghe thuyền và bờ Thủ Thiêm
    for (const [x, z, r] of [[-34, -30, 0.4], [-50, -44, 1.2], [44, -46, -0.8], [60, -34, 1], [-20, -56, 1.5], [26, -58, 1.6]] as const) kit.boat(x, z, { kind: 'sampan', rot: r, crew: 2 })
    kit.boat(-72, -52, { kind: 'junk', rot: 1.3, sail: '#B58A58' })
    kit.boat(80, -56, { kind: 'junk', rot: -1.2, sail: '#A87848' })
    kit.forest('palm', { x: 0, z: -80, w: 230, d: 14 }, 100, { s: 1.4 })
    kit.forest('broad', { x: 0, z: -96, w: 240, d: 16 }, 70, { s: 1.5 })
    for (const x of [-60, -22, 30, 66]) kit.house(x, -76, { kind: 'thatch' })
    const banY = anhBa.position.y
    return (t, _dt, f) => {
      const len = doan(f, 0, 0.42)
      anhBa.position.z = -13 - 9.5 * len
      anhBa.position.y = banY + 0.1 + Math.max(0, -14 - anhBa.position.z) * 0.29 + (f > 0 && len < 1 ? Math.abs(Math.sin(t * 6)) * 0.06 : 0)
      anhBa.visible = f < 0.45
      cau.visible = f < 0.48
      const di = f <= 0.48 ? 0 : ((f - 0.48) / 0.52) ** 2 * 34
      tau.position.x = tauX - di
    }
  },
  finale: { title: 'Rời bến Nhà Rồng', line: 'Anh Ba lên tàu, bắt đầu hành trình ba mươi năm.', from: [13, 4, -4], to: [30, 19, 12], look: [-10, 5, -22], seconds: 10 },
  poster: { from: [20, 8, 7], look: [-9, 6, -20] },
}

const DE = -24
const ngheTinh: WorldSpec = {
  eventId: 'thanh-lap-dang-1930',
  time: 'dawn',
  weather: 'mist',
  ground: 'grass',
  style: 'tranh-in',
  terrain: {
    // Con đê dài: nhiều gò nhỏ nối liền
    hills: Array.from({ length: 35 }, (_, i) => ({ at: [-102 + i * 6, DE] as [number, number], r: 9, h: 2 })),
    rivers: [{ path: [[-130, -62], [130, -58]], width: 44 }],
  },
  spawn: [0, 34],
  goal: 'Theo tiếng trống lên đê sông Lam',
  npcs: [
    {
      id: 'cu-danh-trong', name: 'Cụ đánh trống', at: [-4, 21], look: { top: '#6B4A34', bottom: '#2A2522', hat: 'turban', hold: 'staff' },
      lines: ['Trống làng gọi đấy! Hôm nay 12 tháng 9 năm 1930.', 'Sưu cao, thuế nặng, dân các làng cùng đứng dậy.'],
    },
    {
      id: 'anh-cong-nhan', name: 'Anh công nhân Bến Thủy', at: [9, 5], look: { top: '#3E5470', bottom: '#2B3444', hat: 'cap', hold: 'none' },
      lines: ['Ba tổ chức cộng sản từng hoạt động riêng rẽ.', 'Đầu năm nay, ông Nguyễn Ái Quốc chủ trì việc hợp nhất.'],
      ask: {
        question: 'Đầu năm 1930, ba tổ chức cộng sản đã làm gì?',
        options: [
          { text: 'Hợp nhất thành một đảng', reply: 'Đúng! Đảng Cộng sản Việt Nam ra đời.', right: true },
          { text: 'Tách ra hoạt động riêng', reply: 'Không, họ đã hợp nhất làm một.' },
        ],
      },
    },
    {
      id: 'chi-nong-dan-lam', name: 'Chị nông dân', at: [-3, -20], look: { top: '#5A4030', bottom: '#2A2522', hat: 'non', hold: 'none' },
      lines: ['Người Nam Đàn, Hưng Nguyên kéo về hàng nghìn.', 'Chúng tôi đi tay không, đòi giảm sưu thuế.'],
    },
  ],
  build(kit) {
    const { phu, nhan } = kit.theme
    kit.path([[0, 48], [0, 18], [3, 4], [0, -16]], 3.6, '#8E7552')
    kit.gate(0, 27, { kind: 'village' })
    // Trống đình trên giá gỗ
    const trong = (x: number, z: number, s: number) => {
      const than = kit.cyl(0.95 * s, 0.95 * s, 2 * s, phu, 14)
      than.geometry.translate(0, -s, 0)
      than.rotation.x = Math.PI / 2
      kit.add(than, x, z, 1.9 * s)
      const da = kit.cyl(0.88 * s, 0.88 * s, 2.06 * s, '#DCC9A0', 14)
      da.geometry.translate(0, -1.03 * s, 0)
      than.add(da)
      for (const a of [-1, 1]) for (const b of [-0.6, 0.6]) kit.add(kit.box(0.16 * s, 2.7 * s, 0.16 * s, GO), x + a * 1.1 * s, z + b * s)
      kit.add(kit.box(2.6 * s, 0.18 * s, 0.18 * s, GO), x, z, 2.75 * s)
      kit.block(x, z, 1.5 * s)
      return than
    }
    const cacTrong = [trong(-8, 19, 1.2), trong(14, -20, 1), trong(-16, -20, 1)]
    kit.house(-17, 16, { kind: 'tile', rot: 0.9, s: 1.2 })
    for (const [x, z, r] of [[22, 22, -1], [32, 12, -1.2], [-32, 22, 1], [26, 36, -1.8], [-26, 36, 1.8], [-42, 10, 1.3]] as const) kit.house(x, z, { kind: 'thatch', rot: r })
    for (const s of [-1, 1]) {
      kit.field(s * 32, -4, 36, 16)
      kit.field(s * 72, -2, 36, 22)
      kit.forest('bamboo', { x: s * 52, z: 30, w: 44, d: 22 }, 44, { s: 1.2 })
      kit.forest('broad', { x: s * 66, z: 44, w: 60, d: 26 }, 34, { s: 1.3 })
      kit.animal(s * 24, 4, { kind: 'buffalo', rot: s })
    }
    kit.forest('bamboo', { x: 0, z: 60, w: 80, d: 12 }, 34, { s: 1.2 })
    // Người đứng chờ bên đường làng
    kit.crowd({ x: 13, z: -8, w: 9, d: 8 }, 18, { top: '#5A4030', bottom: '#2A2522', hat: 'non' }, { rot: Math.PI })
    kit.crowd({ x: -14, z: -8, w: 10, d: 8 }, 20, { top: '#4A4038', bottom: '#2A2522', hat: 'non' }, { rot: Math.PI })
    kit.crowd({ x: 16, z: 6, w: 6, d: 8 }, 10, { top: nhan, bottom: '#2B3444', hat: 'cap' }, { rot: Math.PI })
    // Đoàn người dài trên đê, tay không
    const doanNguoi = [
      { x: -42, top: '#5A4030', hat: 'non' as const, n: 170 },
      { x: -42, top: '#7A6550', hat: 'turban' as const, n: 110 },
      { x: -42, top: '#40444E', hat: 'non' as const, n: 110 },
    ].map((d) => {
      const g = kit.crowd({ x: d.x, z: DE - 1, w: 100, d: 5 }, d.n, { top: d.top, bottom: '#2A2522', hat: d.hat }, { rot: Math.PI / 2, pose: 'walk' })
      return { g, x: g.position.x }
    })
    // Đò ngang chở người qua sông
    const do_ = [-46, -30, -14, 4, 22, 40].map((x, i) => {
      const g = kit.boat(x, -54 - (i % 3) * 7, { kind: 'sampan', rot: 0, s: 1.2, crew: 5 })
      return { g, z: g.position.z }
    })
    kit.boat(64, -60, { kind: 'junk', rot: 1.2, sail: '#A9835A' })
    kit.range({ z: -120, n: 9, h: 44, color: '#565A72' })
    kit.range({ z: -155, n: 12, h: 62, color: '#747890' })
    kit.range({ z: 140, n: 9, h: 26, color: '#6A6E80' })
    kit.forest('bamboo', { x: 0, z: -92, w: 220, d: 10 }, 60, { s: 1.3 })
    return (t, _dt, f) => {
      const nhip = 1 + Math.max(0, Math.sin(t * (f > 0 ? 9 : 5))) * 0.05
      for (const c of cacTrong) c.scale.set(nhip, 1, nhip)
      const k = doan(f, 0, 1)
      for (const d of doanNguoi) d.g.position.x = d.x + 46 * k
      for (const d of do_) d.g.position.z = d.z + 9 * k
    }
  },
  finale: { title: 'Trống giục bên sông Lam', line: 'Có Đảng lãnh đạo, công nông cùng đứng lên đấu tranh.', from: [34, 5, -10], to: [22, 15, -2], look: [-12, 4, -30], seconds: 10 },
  poster: { from: [17, 7.5, -13], look: [-16, 3, -30] },
}

export const scenes: WorldSpec[] = [hue, cuuDinh, nhatTao, huongKhe, nhaRong, ngheTinh]
