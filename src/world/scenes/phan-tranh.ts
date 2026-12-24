import type * as THREE from 'three'
import type { Kit } from '../kit'
import type { Look, WorldSpec } from '../types'

/** Tiến độ của một đoạn a..b trong phim, đã làm mượt. */
const part = (f: number, a: number, b: number) => {
  const c = Math.min(1, Math.max(0, (f - a) / (b - a)))
  return c * c * (3 - 2 * c)
}
const mix = (a: number, b: number, k: number) => a + (b - a) * k

const TAY_SON: Look = { top: '#B23A24', bottom: '#4A2A1E', hat: 'turban', hold: 'spear' }

/** Cây đào nở hoa ngày Tết. */
function peach(kit: Kit, three: typeof THREE, x: number, z: number, s = 1) {
  const g = new three.Group()
  g.add(kit.cyl(0.12, 0.25, 1.8, '#5A4032', 6))
  const geo = new three.IcosahedronGeometry(0.55, 0)
  for (let i = 0; i < 9; i++) {
    const a = (i / 4.5) * Math.PI * 2
    const m = new three.Mesh(geo, kit.mat(i % 2 ? '#F0A0AE' : '#E57F94'))
    m.position.set(Math.cos(a) * (i > 4 ? 0.5 : 1.1), 1.9 + i * 0.16 + kit.rand() * 0.4, Math.sin(a) * (i > 4 ? 0.5 : 1.1))
    m.castShadow = true
    g.add(m)
  }
  g.scale.setScalar(s)
  kit.add(g, x, z)
}

/** Súng thần công nòng đồng trên giá gỗ, nòng hướng về -z. Súng của kit là kiểu thế kỉ XX. */
function oldCannon(kit: Kit, three: typeof THREE, x: number, z: number) {
  const g = new three.Group()
  g.add(kit.box(0.9, 0.35, 2, '#5E4630'))
  const barrel = kit.cyl(0.2, 0.32, 2.6, '#7D6A3C', 10)
  barrel.position.set(0, 0.8, 1)
  barrel.rotation.x = -Math.PI / 2 + 0.12
  g.add(barrel)
  for (const [wx, wz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]] as const) {
    const w = kit.cyl(0.36, 0.36, 0.16, '#3E2E22', 10)
    w.rotation.z = Math.PI / 2
    w.position.set(wx + 0.08, 0.3, wz)
    g.add(w)
  }
  g.scale.setScalar(1.3)
  kit.block(x, z, 1.6)
  return kit.add(g, x, z)
}

const trinhNguyen: WorldSpec = {
  eventId: 'trinh-nguyen',
  time: 'day',
  weather: 'mist',
  ground: 'mud',
  style: 'men-lam',
  terrain: {
    rivers: [{ path: [[-150, -30], [-40, -26], [40, -30], [150, -24]], width: 32 }],
    hills: [{ at: [-62, 34], r: 34, h: 12 }, { at: [66, 40], r: 36, h: 14 }],
  },
  spawn: [0, 32],
  goal: 'Vượt lũy, tới bờ sông Gianh',
  npcs: [
    {
      id: 'linh-gac', name: 'Anh lính giữ lũy', at: [3.5, 21], look: { top: '#2C4A5E', bottom: '#3A3530', hat: 'non', hold: 'spear' },
      lines: ['Trước mặt là Lũy Thầy, đắp để chặn quân Trịnh.', 'Họ Trịnh, họ Nguyễn cùng thờ vua Lê, vậy mà đánh nhau.'],
    },
    {
      id: 'tho-dap-luy', name: 'Bác thợ đắp lũy', at: [-8, 7], rot: 0.5, look: { top: '#7A6248', bottom: '#4B3B2C', hat: 'turban', hold: 'basket' },
      lines: ['Ông nội tôi kể, nhà Mạc lên thì đất nước đã loạn.', 'Hết Nam triều, Bắc triều, nay lại tới Trịnh – Nguyễn.', 'Bảy lần giao tranh, ruộng quanh đây bỏ hoang cả.'],
    },
    {
      id: 'nguoi-me', name: 'Bà mẹ chờ con', at: [10, -2], rot: -0.4, look: { top: '#6B4A3A', bottom: '#2E2622', hat: 'none', robe: true },
      lines: ['Con cả tôi ở bờ bắc, con út ở bờ nam.', 'Hai anh em mặc áo lính của hai bên.'],
      ask: {
        question: 'Dòng sông nào chia Đàng Trong với Đàng Ngoài?',
        options: [
          { text: 'Sông Gianh', reply: 'Phải, chính là dòng sông trước mặt cháu.', right: true },
          { text: 'Sông Bạch Đằng', reply: 'Không, sông ấy ở tận ngoài Bắc. Đây là sông Gianh.' },
          { text: 'Sông Tiền', reply: 'Sông Tiền ở mãi phía nam. Đây là sông Gianh.' },
        ],
      },
    },
    {
      id: 'co-lai-do', name: 'Cô lái đò', at: [-1, -8], look: { top: '#5C4938', bottom: '#2A2420', hat: 'non', hold: 'oar' },
      lines: ['Ngày trước, tôi chở khách qua sông suốt ngày.', 'Bên kia là Đàng Ngoài, bên này là Đàng Trong.', 'Chỉ mong có ngày được chèo đò sang như cũ.'],
    },
  ],
  build(kit, three) {
    const nam = kit.theme.nhan2
    const bac = '#7A2E26'
    kit.wall([-90, 13], [-6, 13], { kind: 'earth', h: 5 })
    kit.wall([6, 13], [90, 13], { kind: 'earth', h: 5 })
    kit.tower(-9, 17, { kind: 'watch' })
    kit.tower(9, 17, { kind: 'watch' })
    kit.path([[0, 38], [0, 12], [-2, -7]], 4)
    for (let i = 0; i < 7; i++) {
      if (i !== 3) kit.flag(-36 + i * 12, 16.5, { color: nam, h: 9 })
      kit.flag(-54 + i * 18, -54, { color: bac, h: 11 })
    }
    // Quân Đàng Trong sau và trước lũy
    kit.crowd({ x: -27, z: 2, w: 26, d: 6 }, 60, { top: nam, bottom: '#3A3530', hat: 'non', hold: 'spear' }, { rot: Math.PI })
    kit.crowd({ x: 31, z: 3, w: 26, d: 6 }, 60, { top: nam, bottom: '#3A3530', hat: 'non', hold: 'spear' }, { rot: Math.PI })
    for (const x of [-40, -30, -20, 22, 32, 42]) oldCannon(kit, three, x, -5)
    // Quân Đàng Ngoài bên kia sông
    const far = [-34, 0, 34].map((x) =>
      kit.crowd({ x, z: -60, w: 30, d: 12 }, 90, { top: bac, bottom: '#2E2622', hat: 'helmet', hold: 'spear' }))
    const farZ = far.map((g) => g.position.z)
    kit.wall([-80, -72], [80, -72], { kind: 'earth', h: 4 })
    for (const x of [-46, -16, 16, 46]) kit.tower(x, -69, { kind: 'watch' })
    // Làng xóm sau lũy
    kit.house(-15, 25, { kind: 'thatch', rot: 0.5 })
    kit.house(16, 27, { kind: 'thatch', rot: -0.6 })
    kit.house(-27, 33, { kind: 'thatch', rot: 0.8 })
    kit.house(29, 34, { kind: 'thatch', rot: -0.9 })
    kit.forest('bamboo', { x: -34, z: 26, w: 18, d: 10 }, 24)
    kit.forest('bamboo', { x: 38, z: 25, w: 18, d: 10 }, 24)
    kit.forest('broad', { x: 0, z: 56, w: 120, d: 16 }, 50)
    kit.forest('pine', { x: 0, z: -86, w: 170, d: 18 }, 60)
    kit.range({ z: -125, n: 9, h: 34, color: '#7C8784' })
    kit.range({ z: 120, n: 8, h: 26, color: '#87908A' })
    // Đò nhỏ mỗi bờ, lửa hiệu hai phía
    const south = kit.boat(3, -17, { kind: 'sampan', rot: 0.5, crew: 1 })
    const north = kit.boat(-3, -38, { kind: 'sampan', rot: 0.5, crew: 1 })
    for (const x of [-52, 52]) kit.boat(x, -30, { kind: 'warship', rot: Math.PI / 2, crew: 6 })
    const fires = [-44, -26, 26, 44].flatMap((x, i) => [
      { g: kit.fire(x, -8.5, { s: 1.6 }), at: 0.1 + i * 0.12 },
      { g: kit.fire(x * 0.8, -52, { s: 2 }), at: 0.16 + i * 0.12 },
    ])
    return (_t, _dt, f) => {
      for (const { g, at } of fires) g.visible = f > at
      const k = part(f, 0, 0.9)
      far.forEach((g, i) => { g.position.z = farZ[i]! + k * 5 })
      // Hai con đò gặp giữa dòng rồi phải quay về hai bờ
      south.position.z = mix(-26, -15, k)
      south.position.x = mix(4, 9, k)
      north.position.z = mix(-29, -42, k)
      north.position.x = mix(-4, -10, k)
    }
  },
  finale: {
    title: 'Đôi bờ sông Gianh', line: 'Cùng một dòng máu, đứng ở hai bờ một dòng sông.',
    from: [-26, 9, 16], to: [16, 24, 24], look: [0, 1, -34], seconds: 9,
  },
  poster: { from: [3, 13, 15], look: [-10, 0, -26] },
}

const hoiAn: WorldSpec = {
  eventId: 'hoi-an',
  time: 'dusk',
  weather: 'clear',
  ground: 'stone',
  style: 'men-lam',
  terrain: { rivers: [{ path: [[-150, -38], [150, -38]], width: 48 }, { path: [[-150, 6], [150, 6]], width: 7 }] },
  spawn: [0, 34],
  goal: 'Qua cầu, xuống bến thuyền',
  npcs: [
    {
      id: 'co-ban-lua', name: 'Cô bán lụa', at: [3, 23], look: { top: '#C2522B', bottom: '#2E2622', hat: 'non', robe: true, hold: 'basket' },
      lines: ['Mời bạn vào phố! Thuyền theo gió mùa vừa cập bến.', 'Tơ lụa Đàng Trong được khách xa chuộng lắm.'],
    },
    {
      id: 'tho-cau', name: 'Bác thợ sửa cầu', at: [-5, 15], rot: 0.5, look: { top: '#6E5A42', bottom: '#3A3028', hat: 'turban', hold: 'staff' },
      lines: ['Cây cầu có mái này, thương nhân Nhật góp tiền dựng đấy.', 'Bên này phố Nhật, bên kia phố của người Hoa.'],
    },
    {
      id: 'thuong-nhan', name: 'Thương nhân Nhật Bản', at: [5, -5], rot: -0.3, look: { top: '#2C4A5E', bottom: '#4A4A50', hat: 'none', robe: true, hold: 'scroll' },
      lines: ['Tôi chở bạc và đồ đồng sang đây đổi tơ lụa.', 'Tôi quý Hội An, nên dựng nhà ở lại.'],
      ask: {
        question: 'Vì sao thuyền buôn thích ghé Hội An?',
        options: [
          { text: 'Gần cửa sông, hàng hóa phong phú', reply: 'Đúng vậy! Lại được chúa Nguyễn cho lập phố.', right: true },
          { text: 'Vì nơi đây có mỏ vàng lớn', reply: 'Không phải. Họ đến vì bến tốt và nhiều hàng quý.' },
        ],
      },
    },
    {
      id: 'phu-ben', name: 'Anh phu bến', at: [-7, -9], rot: 0.3, look: { top: '#8A6A46', bottom: '#4B3B2C', hat: 'non', hold: 'basket' },
      lines: ['Gốm này lên thuyền kia, trầm hương lên thuyền nọ!', 'Nhìn sông xem, buồm từ khắp phương trời.'],
    },
  ],
  build(kit, three) {
    const colors = ['#D9482B', '#E0A030', '#C2522B', '#E8B84A']
    kit.path([[0, 40], [0, 12]], 6, '#A89880')
    kit.path([[0, 0], [0, -11]], 6, '#A89880')
    kit.path([[-60, -6], [60, -6]], 7, '#A89880')
    kit.bridge([0, 12.5], [0, -0.5], { kind: 'covered', width: 5 })
    for (const z of [19, 28, 37]) {
      kit.house(-13, z, { kind: 'shop', rot: Math.PI / 2 })
      kit.house(13, z, { kind: 'shop', rot: -Math.PI / 2 })
    }
    for (const x of [-52, -41, -30, -19, 19, 30, 41, 52]) {
      kit.house(x, -1.5, { kind: 'shop', rot: Math.PI, s: 0.9 })
      kit.house(x, 21, { kind: 'tile', rot: 0 })
    }
    for (let i = 0; i < 5; i++) {
      kit.lantern(-6.2, 17 + i * 5, { h: 3.4, color: colors[i % 4] })
      kit.lantern(6.2, 17 + i * 5, { h: 3.4, color: colors[(i + 1) % 4] })
    }
    for (let i = 0; i < 9; i++) if (i !== 4) kit.lantern(-44 + i * 11, -10, { h: 3.2, color: colors[i % 4] })
    kit.stall(-14, -7.5, { color: '#C99632' })
    kit.stall(14, -7.5, { color: '#2C4A5E' })
    kit.stall(24, -8, { color: '#C2522B' })
    kit.crates(-11, -10, 6)
    kit.crates(10, -9.5, 6)
    kit.crates(20, -10, 5)
    kit.crowd({ x: -27, z: -7, w: 20, d: 3 }, 22, { top: '#7A6248', bottom: '#3A3028', hat: 'non', hold: 'basket' }, { pose: 'walk', rot: 1.4 })
    kit.crowd({ x: 34, z: -7, w: 18, d: 3 }, 20, { top: '#4F6D6A', bottom: '#2E2622', hat: 'none', robe: true }, { rot: -1.2 })
    kit.crowd({ x: 0, z: 40, w: 18, d: 5 }, 14, { top: '#A8763E', bottom: '#3A3028', hat: 'non' }, { rot: Math.PI })
    // Thuyền buôn đang neo
    kit.boat(-22, -24, { kind: 'junk', rot: 1.2, sail: '#B5533A', crew: 5 })
    kit.boat(24, -26, { kind: 'junk', rot: -1.3, sail: '#D8C49A', crew: 5 })
    for (const [x, z] of [[-36, -17], [-9, -18], [9, -19], [38, -17], [48, -22]] as const)
      kit.boat(x, z, { kind: 'sampan', rot: kit.rand() * 3, crew: 1 })
    // Đoàn thuyền tiến vào bến trong phim
    const fleet = [[-60, -40, '#C2522B'], [-82, -50, '#D9B26A'], [-104, -38, '#E3D6B8'], [-126, -48, '#8F4632']].map(
      ([x, z, sail]) => ({ x: x as number, b: kit.boat(x as number, z as number, { kind: 'junk', rot: Math.PI / 2, s: 1.15, sail: sail as string, crew: 6 }) }))
    // Hoa đăng trên sông, sáng dần
    const lamps = new three.InstancedMesh(new three.BoxGeometry(0.45, 0.5, 0.45), kit.mat('#FFC874', { emissive: '#FF9A3C' }), 220)
    const m = new three.Matrix4()
    const spots = Array.from({ length: 220 }, () => [kit.rand() * 120 - 60, -16 - kit.rand() * 42] as const)
    spots.forEach(([x, z], i) => lamps.setMatrixAt(i, m.makeTranslation(x, -0.35, z)))
    lamps.frustumCulled = false
    kit.root.add(lamps)
    // Bờ bên kia
    kit.forest('palm', { x: 0, z: -72, w: 150, d: 14 }, 60)
    kit.forest('bamboo', { x: 0, z: -80, w: 170, d: 12 }, 50)
    for (const x of [-40, -12, 18, 46]) kit.house(x, -68, { kind: 'thatch' })
    kit.forest('broad', { x: 0, z: 56, w: 130, d: 18 }, 45)
    kit.range({ z: -140, n: 10, h: 30, color: '#6E6A7C' })
    kit.range({ z: 130, n: 8, h: 26, color: '#7A7280' })
    return (t, _dt, f) => {
      const k = part(f, 0, 1)
      fleet.forEach(({ x, b }) => { b.position.x = x + k * 86 })
      lamps.count = Math.floor(14 + 206 * part(f, 0.05, 0.8))
      lamps.position.set(Math.sin(t * 0.15) * 1.5, Math.sin(t * 1.4) * 0.05, 0)
    }
  },
  finale: {
    title: 'Hội An lên đèn', line: 'Một bến sông nhỏ mở ra cả thế giới.',
    from: [-20, 5, -8], to: [14, 19, 8], look: [2, 1, -34], seconds: 9,
  },
  poster: { from: [16, 17, 26], look: [-5, 0, -14] },
}

const hoangSa: WorldSpec = {
  eventId: 'hoang-sa',
  time: 'dawn',
  weather: 'clear',
  ground: 'sand',
  style: 'men-lam',
  terrain: {
    seaBeyondZ: -12,
    hills: [{ at: [-58, 30], r: 40, h: 24 }, { at: [62, 14], r: 34, h: 18 }],
  },
  spawn: [0, 32],
  goal: 'Tiễn hải đội ra khơi',
  npcs: [
    {
      id: 'nguoi-vo', name: 'Chị vợ người lính', at: [3.5, 22], look: { top: '#7A4B3A', bottom: '#2E2622', hat: 'non', hold: 'basket' },
      lines: ['Nhà tôi được chọn vào đội Hoàng Sa năm nay.', 'Tháng Hai đi, tháng Tám mới về.', 'Tôi gói thêm gạo, thêm nước ngọt cho anh ấy.'],
    },
    {
      id: 'thay-le', name: 'Cụ chủ lễ', at: [-5, 10], rot: 0.4, look: { top: '#A3401E', bottom: '#5A2A1E', hat: 'turban', robe: true, hold: 'staff' },
      lines: ['Làng làm lễ khao lề thế lính, cầu người đi bình an.', 'Hình nhân trên thuyền nhỏ sẽ nhận sóng gió thay người.'],
    },
    {
      id: 'linh-hoang-sa', name: 'Anh lính Hoàng Sa', at: [7, 2], rot: -0.3, look: { top: '#3F5A66', bottom: '#4B3B2C', hat: 'turban', hold: 'oar' },
      lines: ['Chúa Nguyễn giao chúng tôi trông coi Hoàng Sa.', 'Đội Bắc Hải thì lo Trường Sa, đảo phía nam.'],
      ask: {
        question: 'Hằng năm hải đội ra Hoàng Sa để làm gì?',
        options: [
          { text: 'Trông coi đảo, thu sản vật', reply: 'Đúng! Đó là việc giữ chủ quyền, năm nào cũng làm.', right: true },
          { text: 'Đi chơi ngắm biển', reply: 'Không đâu. Đây là việc nước, gian nan lắm.' },
        ],
      },
    },
    {
      id: 'ong-thoi-oc', name: 'Ông lão thổi ốc u', at: [-2, -5], look: { top: '#6E5A42', bottom: '#3A3028', hat: 'none', hold: 'none' },
      lines: ['Tiếng ốc u vang lên là thuyền nhổ neo.', 'Có người đi không trở lại. Làng nhớ tên từng người.'],
    },
  ],
  build(kit) {
    kit.path([[0, 40], [0, 14], [1, -5]], 4, '#CDB98F')
    // Đình làng và bàn lễ
    kit.house(-17, 15, { kind: 'tile', rot: 0.9, s: 1.4 })
    for (const x of [-3, 0, 3]) {
      kit.add(kit.box(2.4, 1, 1.2, '#8A3A24'), x + 1, 5.5)
      // Thuyền lễ nhỏ trên bàn
      const hull = kit.box(1.8, 0.28, 0.5, '#C99632')
      kit.add(hull, x + 1, 5.5, 1)
      kit.add(kit.cyl(0.03, 0.04, 1.3, '#5A4032', 5), x + 1, 5.5, 1.2)
      kit.add(kit.box(0.7, 0.7, 0.05, '#F0E7D5'), x + 1.1, 5.5, 1.6)
    }
    for (const [i, x] of [-24, -21, 24, 27, 30].entries()) kit.flag(x, 0, { color: i % 2 ? kit.theme.phu : kit.theme.nhan, h: 8 })
    kit.smoke(1, 6.3, { s: 0.4, y: 1 })
    kit.crowd({ x: -15, z: 3, w: 12, d: 6 }, 32, { top: '#6B4A3A', bottom: '#2E2622', hat: 'non' }, { rot: Math.PI })
    kit.crowd({ x: 19, z: 1, w: 12, d: 6 }, 32, { top: '#8A6A46', bottom: '#3A3028', hat: 'non' }, { rot: Math.PI })
    kit.crowd({ x: 18, z: 10, w: 10, d: 4 }, 14, { top: '#3F5A66', bottom: '#4B3B2C', hat: 'turban', hold: 'oar' }, { rot: Math.PI })
    kit.crates(11, 0, 5)
    // Xóm chài
    for (const [x, z, r] of [[18, 22, -0.5], [28, 27, -0.7], [-27, 30, 0.6], [14, 34, -0.4], [-14, 32, 0.4]] as const)
      kit.house(x, z, { kind: 'thatch', rot: r })
    kit.forest('palm', { x: -27, z: 14, w: 14, d: 20 }, 16)
    kit.forest('palm', { x: 33, z: 14, w: 14, d: 22 }, 18)
    kit.forest('palm', { x: 0, z: 50, w: 100, d: 14 }, 36)
    for (const [x, z, s] of [[-32, -8, 2.2], [-38, -13, 3], [-27, -11, 1.5], [36, -9, 2.6], [43, -14, 3.2], [30, -11, 1.4]] as const)
      kit.rock(x, z, { s })
    kit.boat(-19, -17, { kind: 'sampan', rot: 0.7 })
    kit.boat(25, -18, { kind: 'sampan', rot: -0.5 })
    // Năm chiếc thuyền câu của hải đội
    const fleet = [[1, -23], [-12, -27], [14, -28], [-25, -36], [28, -37]].map(([x, z], i) => ({
      x: x!, z: z!, b: kit.boat(x!, z!, { kind: 'junk', rot: Math.PI, s: 0.62, sail: i % 2 ? '#C9A66B' : '#E8DCC0', crew: 6 }),
    }))
    return (_t, _dt, f) => {
      const k = part(f, 0, 1)
      fleet.forEach(({ x, z, b }, i) => {
        b.position.x = x * (1 + k * 0.35)
        b.position.z = z - k * (26 + (i % 3) * 5)
      })
    }
  },
  finale: {
    title: 'Hướng về Hoàng Sa', line: 'Thuyền nhỏ, biển lớn, chủ quyền được giữ qua nhiều đời.',
    from: [-15, 5, 9], to: [6, 11, 0], look: [1, 2, -48], seconds: 10,
  },
  poster: { from: [-9, 7.5, 13], look: [4, 0, -20] },
}

const khaiPha: WorldSpec = {
  eventId: 'khai-pha-nam-bo',
  time: 'day',
  weather: 'clear',
  ground: 'grass',
  style: 'men-lam',
  terrain: { rivers: [{ path: [[-150, -18], [-50, -30], [10, -32], [60, -44], [150, -90]], width: 34 }, { path: [[32, -34], [36, 10], [70, 60]], width: 9 }] },
  spawn: [0, 34],
  goal: 'Gặp những người dựng làng',
  npcs: [
    {
      id: 'nguoi-khan-hoang', name: 'Bác nông dân miền Trung', at: [3, 23], look: { top: '#7A5A3A', bottom: '#3A3028', hat: 'non', hold: 'staff' },
      lines: ['Nhà tôi đi thuyền từ Quảng Nam vào đây.', 'Đất rộng, sông nhiều, nhưng cỏ cao quá đầu người.'],
    },
    {
      id: 'co-khmer', name: 'Cô gái Khmer', at: [-9, 11], rot: 0.5, look: { top: '#C99632', bottom: '#7A2E4A', hat: 'none', hold: 'basket' },
      lines: ['Ông bà tôi sống ở vùng này từ rất lâu rồi.', 'Tôi chỉ bác ấy chọn giống lúa hợp nước nổi.'],
    },
    {
      id: 'chu-hoa', name: 'Chú buôn người Hoa', at: [9, 1], rot: -0.5, look: { top: '#2C4A5E', bottom: '#33302E', hat: 'cap', hold: 'scroll' },
      lines: ['Tôi mở tiệm ở Cù lao Phố, chở gạo đi bán.', 'Người Việt, Khmer, Chăm, Hoa làm ăn cùng nhau.'],
      ask: {
        question: 'Năm 1698, Nguyễn Hữu Cảnh lập phủ nào ở đây?',
        options: [
          { text: 'Phủ Gia Định', reply: 'Đúng rồi! Gồm hai huyện Phước Long và Tân Bình.', right: true },
          { text: 'Phủ Thiên Trường', reply: 'Phủ ấy ở ngoài Bắc. Ở đây là phủ Gia Định.' },
        ],
      },
    },
    {
      id: 'thu-lai', name: 'Anh thư lại', at: [-4, -8], rot: 0.2, look: { top: '#5C4938', bottom: '#2E2622', hat: 'turban', robe: true, hold: 'scroll' },
      lines: ['Tôi ghi tên từng làng, từng thửa ruộng vào sổ.', 'Có sổ, có làng, bà con yên tâm ở lại.', 'Kìa, thêm một đoàn thuyền nữa đang tới!'],
    },
  ],
  build(kit) {
    kit.path([[0, 40], [0, 20], [-2, -9]], 3.5)
    kit.field(-26, 22, 20, 16)
    kit.field(-28, 3, 18, 14)
    kit.field(18, 26, 15, 14)
    kit.animal(-20, 13.2, { kind: 'buffalo', rot: 1.3 })
    kit.animal(12, 16, { kind: 'buffalo', rot: -0.8 })
    kit.crowd({ x: -27, z: 22, w: 14, d: 10 }, 16, { top: '#7A5A3A', bottom: '#3A3028', hat: 'non' }, { pose: 'kneel' })
    kit.crowd({ x: 17, z: 26, w: 10, d: 9 }, 10, { top: '#C99632', bottom: '#7A2E4A', hat: 'none' }, { pose: 'kneel' })
    kit.house(-16, -5, { kind: 'thatch', rot: 0.4 })
    kit.house(18, -5, { kind: 'thatch', rot: -0.3 })
    kit.house(17, 9, { kind: 'thatch', rot: -0.8 })
    kit.house(-15, 32, { kind: 'thatch', rot: 0.7 })
    kit.house(-31, -8, { kind: 'thatch', rot: 0.2 })
    kit.crates(12, -4, 4)
    kit.stall(13, 3, { rot: -0.7, color: '#C2522B' })
    for (const [x, z] of [[-7, 19], [9, 12], [-12, 4], [6, -8], [-23, -9]] as const) kit.tree(x, z, { kind: 'palm', s: 1.2 })
    for (const [x, z] of [[-19, 1], [-12, 29], [21, 5]] as const) kit.tree(x, z, { kind: 'banana' })
    // Rừng ngập mặn và dừa dày hai bờ
    kit.forest('palm', { x: 0, z: 52, w: 130, d: 18 }, 60, { s: 1.2 })
    kit.forest('broad', { x: -62, z: 14, w: 34, d: 50 }, 60)
    kit.forest('broad', { x: 66, z: 0, w: 36, d: 44 }, 60)
    kit.forest('palm', { x: -20, z: -66, w: 130, d: 18 }, 80, { s: 1.3 })
    kit.forest('broad', { x: -10, z: -88, w: 190, d: 24 }, 130, { s: 1.5 })
    kit.forest('broad', { x: 0, z: 78, w: 180, d: 24 }, 70, { s: 1.3 })
    // Xóm làng mới mọc lên bên kia sông khi phim chiếu
    const village = [[-46, -53], [-34, -56], [-22, -55], [-10, -57], [2, -55], [14, -59], [26, -61]].map(([x, z], i) =>
      kit.house(x!, z!, { kind: i === 3 ? 'tile' : 'thatch', rot: (i % 2 ? 0.2 : -0.2) }))
    const homes = village.map((g) => g.scale.x)
    const banners = [-28, -4, 20].map((x) => kit.flag(x, -52, { color: kit.theme.phu, h: 7 }))
    kit.boat(-10, -20, { kind: 'sampan', rot: 0.8, crew: 1 })
    kit.boat(13, -22, { kind: 'sampan', rot: -0.7, crew: 2 })
    const fleet = [[-62, -30], [-76, -24], [-88, -32], [-102, -24], [-116, -28], [-128, -22]].map(([x, z], i) => ({
      x: x!, z: z!, b: kit.boat(x!, z!, { kind: i % 2 ? 'sampan' : 'junk', rot: Math.PI / 2, s: i % 2 ? 1.1 : 0.75, sail: '#E3D6B8', crew: i % 2 ? 2 : 6 }),
    }))
    return (_t, _dt, f) => {
      const k = part(f, 0, 1)
      fleet.forEach(({ x, z, b }) => {
        b.position.x = x + k * 92
        b.position.z = z - k * 3
      })
      village.forEach((g, i) => {
        const p = part(f, 0.15 + i * 0.09, 0.32 + i * 0.09)
        g.visible = p > 0
        g.scale.setScalar(Math.max(0.01, homes[i]! * p))
      })
      banners.forEach((b, i) => { b.visible = f > 0.4 + i * 0.15 })
    }
  },
  finale: {
    title: 'Xóm làng bên sông lớn', line: 'Nhiều cộng đồng chung tay, đất phương Nam thành trù phú.',
    from: [22, 7, 0], to: [-12, 24, 8], look: [-6, 0, -44], seconds: 9,
  },
  poster: { from: [10, 20, 36], look: [-12, 0, -8] },
}

const rachGam: WorldSpec = {
  eventId: 'rach-gam-1785',
  time: 'night',
  weather: 'embers',
  ground: 'mud',
  style: 'men-lam',
  terrain: {
    rivers: [
      { path: [[-160, -28], [160, -28]], width: 34 },
      { path: [[-160, -84], [160, -84]], width: 30 },
      { path: [[-40, -28], [-44, 60]], width: 9 },
    ],
  },
  spawn: [0, 34],
  goal: 'Tới trận địa phục kích',
  npcs: [
    {
      id: 'chi-tiep-luong', name: 'Chị tiếp lương', at: [-3, 23], look: { top: '#5C4938', bottom: '#2A2420', hat: 'non', hold: 'basket' },
      lines: ['Suỵt, nói khẽ! Quân Tây Sơn đang nấp trong rặng dừa.', 'Quân Xiêm cướp thóc, đốt nhà, dân làng oán lắm.'],
    },
    {
      id: 'linh-binh-dinh', name: 'Anh lính Bình Định', at: [7, 11], rot: -0.4, look: { ...TAY_SON, hold: 'sword' },
      lines: ['Tôi theo ba anh em Tây Sơn từ năm 1771.', 'Khi ấy sưu thuế nặng quá, dân nghèo cùng đứng dậy.'],
    },
    {
      id: 'ong-cheo-xuong', name: 'Ông lão chèo xuồng', at: [-8, 0], rot: 0.5, look: { top: '#6E5A42', bottom: '#33302E', hat: 'turban', hold: 'oar' },
      lines: ['Khúc sông này rộng, có cù lao, có rạch nhỏ hai đầu.', 'Giấu thuyền trong rạch, giặc đi qua chẳng hay biết.'],
      ask: {
        question: 'Nếu là chủ tướng, bạn đánh thế nào?',
        options: [
          { text: 'Nhử địch vào rồi khóa hai đầu sông', reply: 'Đúng kế Nguyễn Huệ! Vào rồi thì hết đường ra.', right: true },
          { text: 'Chặn đánh ngay ngoài biển', reply: 'Thuyền họ đông lắm. Khúc sông hẹp mới có lợi cho ta.' },
        ],
      },
    },
    {
      id: 'phao-thu', name: 'Anh pháo thủ', at: [3, -7], look: { ...TAY_SON, hold: 'staff' },
      lines: ['Đại bác đã kê sẵn ở bờ này và trên cù lao.', 'Thuyền Xiêm kia rồi! Chờ hiệu lệnh, cùng khai hỏa!'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 40], [2, 12], [0, -7]], 3)
    const guns = [-34, -24, -14, 11, 21, 31, 41]
    for (const x of guns) oldCannon(kit, three, x, -7.5)
    kit.crowd({ x: -23, z: -3, w: 20, d: 4 }, 40, TAY_SON, { rot: Math.PI, pose: 'kneel' })
    kit.crowd({ x: 26, z: -2, w: 28, d: 5 }, 60, TAY_SON, { rot: Math.PI, pose: 'kneel' })
    kit.forest('palm', { x: -23, z: 8, w: 22, d: 12 }, 26, { s: 1.2 })
    kit.forest('palm', { x: 28, z: 10, w: 28, d: 14 }, 34, { s: 1.2 })
    kit.forest('palm', { x: 0, z: 50, w: 70, d: 16 }, 40, { s: 1.2 })
    kit.forest('banana', { x: 22, z: 24, w: 20, d: 8 }, 16)
    kit.forest('broad', { x: 66, z: 20, w: 34, d: 60 }, 50)
    kit.forest('broad', { x: -72, z: 24, w: 40, d: 50 }, 50)
    kit.house(-15, 27, { kind: 'thatch', rot: 0.6 })
    kit.house(15, 31, { kind: 'thatch', rot: -0.6 })
    kit.lantern(-5.5, 24, { h: 1.8, color: '#E0A030' })
    kit.lantern(5.5, -5, { h: 1.8, color: '#E0A030' })
    // Cù lao giữa sông
    kit.forest('palm', { x: 0, z: -60, w: 130, d: 11 }, 90, { s: 1.3 })
    kit.crowd({ x: 0, z: -51, w: 90, d: 3 }, 70, TAY_SON, { rot: 0 })
    kit.forest('broad', { x: 0, z: -112, w: 200, d: 16 }, 80, { s: 1.5 })
    // Thuyền Xiêm trong bẫy
    const siam = Array.from({ length: 9 }, (_, i) => {
      const x = i > 4 ? -33 + (i - 5) * 23 : -46 + i * 23
      const z = i > 4 ? -38 : -26
      return { x, z, b: kit.boat(x, z, { kind: 'warship', rot: Math.PI / 2 + (kit.rand() - 0.5) * 0.3, s: 0.72, sail: '#CDBE9A', crew: 6 }), roll: kit.rand() > 0.5 ? 1 : -1 }
    })
    // Lửa và khói bám theo từng thuyền
    const burn = siam.map(({ x, z, b }, i) => {
      const fire = kit.fire(x, z, { s: 2, y: 0 })
      const smoke = i % 3 === 0 ? kit.smoke(x, z, { s: 2, y: 0 }) : undefined
      return { b, fire, smoke, at: 0.22 + ((i * 5) % 9) * 0.055 }
    })
    // Hai cánh thuyền Tây Sơn khóa hai đầu
    const lock = [-1, 1].flatMap((side) => [-20, -27, -34, -41].map((z, i) => ({
      side, z, i, b: kit.boat(side * (88 + (i % 2) * 7), z, { kind: 'junk', rot: (-side * Math.PI) / 2, s: 0.65, sail: '#B23A24', crew: 8 }),
    })))
    const shots = guns.map((x, i) => ({ g: kit.smoke(x, -10, { s: 1.1, y: 1.2 }), at: 0.1 + ((i * 3) % 7) * 0.04 }))
    const flags = [-46, -28, 28, 46].map((x) => kit.flag(x, -9, { color: '#B23A24', h: 9 }))
    return (_t, _dt, f) => {
      const k = part(f, 0, 0.5)
      siam.forEach(({ x, b }) => { b.position.x = x + (x < 0 ? 1 : -1) * k * 4 })
      lock.forEach(({ side, i, b }) => { b.position.x = side * mix(88 + (i % 2) * 7, 58 + (i % 2) * 6, k) })
      for (const { b, fire, smoke, at } of burn) {
        const on = f > at
        fire.visible = on
        fire.position.x = b.position.x
        fire.position.y = b.position.y + 1
        if (smoke) {
          smoke.visible = on
          smoke.position.x = b.position.x
          smoke.position.y = b.position.y + 3
        }
      }
      for (const { g, at } of shots) g.visible = f > at && f < at + 0.45
      flags.forEach((g) => { g.visible = f > 0.12 })
    }
  },
  finale: {
    title: 'Sông Tiền rực lửa', line: 'Chỉ một đêm, đoàn thuyền Xiêm bị đánh tan.',
    from: [-30, 8, 4], to: [20, 26, 12], look: [0, 0, -32], seconds: 9,
  },
  poster: { from: [-15, 11, 3], look: [5, 1, -30] },
}

const dongDa: WorldSpec = {
  eventId: 'dong-da-1789',
  time: 'day',
  weather: 'petals',
  ground: 'grass',
  style: 'men-lam',
  terrain: { hills: [{ at: [-66, -8], r: 26, h: 9 }, { at: [70, 6], r: 28, h: 10 }] },
  spawn: [0, 36],
  goal: 'Theo đại quân vào Thăng Long',
  npcs: [
    {
      id: 'co-nghe-an', name: 'Cô tân binh Nghệ An', at: [3.5, 26], look: { ...TAY_SON, hat: 'non' },
      lines: ['Quân đi qua Nghệ An, tôi xin theo luôn.', 'Vua Quang Trung cho ăn Tết trước, rồi mới lên đường.'],
    },
    {
      id: 'linh-khieng-van', name: 'Anh lính khiêng ván', at: [-4, 14], rot: 0.3, look: { ...TAY_SON, hold: 'sword' },
      lines: ['Ván gỗ phủ rơm ướt, che được đạn lửa đấy.', 'Mười người khiêng một tấm, cứ thế xông tới!'],
    },
    {
      id: 'quan-tuong', name: 'Bác quản tượng', at: [5, 2], rot: -0.4, look: { ...TAY_SON, hold: 'staff' },
      lines: ['Voi của ta gầm lên, ngựa giặc hoảng sợ quay đầu.', 'Sáng nay mùng 5 Tết, đồn Ngọc Hồi đã vỡ!'],
      ask: {
        question: 'Vì sao đánh đúng dịp Tết?',
        options: [
          { text: 'Quân Thanh chủ quan, mải ăn Tết', reply: 'Đúng! Ta đến nhanh, họ trở tay không kịp.', right: true },
          { text: 'Vì trời Tết ấm áp', reply: 'Không phải. Ta chọn lúc giặc lơ là nhất.' },
        ],
      },
    },
    {
      id: 'cu-gia', name: 'Cụ già Thăng Long', at: [-4, -11], rot: 0.2, look: { top: '#7A6248', bottom: '#3A3028', hat: 'turban', robe: true, hold: 'basket' },
      lines: ['Cả phố mang bánh chưng ra đón đại quân.', 'Hoa đào vẫn nở. Thăng Long lại có Tết rồi!'],
    },
  ],
  build(kit, three) {
    const red = '#B23A24'
    kit.path([[0, 44], [0, -44]], 8)
    // Thành Thăng Long
    kit.gate(0, -40, { kind: 'citadel', s: 1.3 })
    kit.wall([-95, -40], [-15, -40], { kind: 'brick', h: 7 })
    kit.wall([15, -40], [95, -40], { kind: 'brick', h: 7 })
    kit.tower(-34, -48, { kind: 'watch', s: 1.3 })
    kit.tower(34, -48, { kind: 'watch', s: 1.3 })
    kit.tower(20, -74, { kind: 'pagoda', s: 1.2 })
    for (const [x, z] of [[-26, -60], [-12, -64], [8, -62], [28, -60], [44, -64], [-44, -62]] as const) kit.house(x, z, { kind: 'tile', s: 1.2 })
    kit.forest('broad', { x: 0, z: -92, w: 180, d: 20 }, 60)
    kit.range({ z: -145, n: 9, h: 30, color: '#8B948C' })
    kit.range({ z: 130, n: 8, h: 26, color: '#8B948C' })
    // Phố nhỏ, hoa đào
    for (const [x, z, r] of [[-20, 30, 0.8], [22, 32, -0.8], [-46, 24, 0.9], [46, 26, -0.9]] as const) kit.house(x, z, { kind: 'tile', rot: r })
    for (const [x, z] of [[-9, 30], [9.5, 31], [-9, 20], [9.5, 13], [-9.5, 5], [9.5, -8], [-9, -17], [9, -20], [-24, -28], [25, -29]] as const)
      peach(kit, three, x, z, 1 + kit.rand() * 0.5)
    kit.forest('bamboo', { x: -58, z: 34, w: 26, d: 20 }, 34)
    kit.forest('bamboo', { x: 58, z: 38, w: 26, d: 20 }, 34)
    kit.forest('broad', { x: 0, z: 62, w: 130, d: 14 }, 40)
    // Tấm ván phủ rơm
    const shields = [-19, -14, 14, 19].map((x) => {
      const g = new three.Group()
      g.add(kit.box(4, 2.3, 0.25, '#7A5A3A'))
      const straw = kit.box(4.1, 2, 0.2, '#C9A95A')
      straw.position.set(0, 0.2, -0.2)
      g.add(straw)
      return kit.add(g, x, -13)
    })
    // Đoàn voi trận hai bên đường
    const herd = [[-15, -3], [15, -4], [-24, -1], [24, 0], [-33, 3], [33, 2], [-19, 9], [20, 10], [-29, 14], [30, 14]].map(([x, z], i) =>
      ({ z: z!, g: kit.animal(x!, z!, { kind: 'elephant', rot: Math.PI, s: 1.15, rider: { ...TAY_SON, hold: i % 2 ? 'flag' : 'spear' } }) }))
    const army = [
      kit.crowd({ x: -25, z: 20, w: 26, d: 9 }, 90, TAY_SON, { rot: Math.PI, pose: 'fight' }),
      kit.crowd({ x: 26, z: 20, w: 26, d: 9 }, 90, TAY_SON, { rot: Math.PI, pose: 'fight' }),
      kit.crowd({ x: -25, z: -9, w: 24, d: 5 }, 50, { ...TAY_SON, hold: 'sword' }, { rot: Math.PI, pose: 'fight' }),
      kit.crowd({ x: 26, z: -9, w: 24, d: 5 }, 50, { ...TAY_SON, hold: 'sword' }, { rot: Math.PI, pose: 'fight' }),
    ]
    const starts = army.map((g) => g.position.z)
    for (const x of [-38, -20, 20, 38]) {
      kit.flag(x, 16, { color: red, h: 9 })
      kit.flag(x, 28, { color: kit.theme.phu, h: 8 })
    }
    // Người dân đón quân bên cổng
    kit.crowd({ x: 9, z: -26, w: 5, d: 8 }, 14, { top: '#8A6A46', bottom: '#3A3028', hat: 'non' }, { rot: -0.6, pose: 'cheer' })
    kit.crowd({ x: -9, z: -26, w: 5, d: 8 }, 14, { top: '#4F6D6A', bottom: '#2E2622', hat: 'none', robe: true }, { rot: 0.6, pose: 'cheer' })
    // Vua Quang Trung trên voi, xuất hiện từ xa, không nói
    const king = kit.animal(0, 48, { kind: 'elephant', rot: Math.PI, s: 1.35, rider: { top: '#C99632', bottom: '#7A2E26', hat: 'helmet', hold: 'sword', robe: true } })
    const smokes = [-46, -28, 28, 46].map((x) => kit.smoke(x, -46, { s: 2.2, y: 0 }))
    const fires = [-52, 52].map((x) => kit.fire(x, -44, { s: 2, y: 7 }))
    const banners = [-24, -18, 18, 24].map((x) => kit.flag(x, -37.5, { color: red, h: 13 }))
    return (t, _dt, f) => {
      const k = part(f, 0, 0.95)
      herd.forEach(({ z, g }, i) => {
        g.position.z = z - k * 21
        g.position.y = kit.height(g.position.x, g.position.z) + (f > 0 && f < 1 ? Math.abs(Math.sin(t * 5 + i)) * 0.18 : 0)
      })
      army.forEach((g, i) => { g.position.z = starts[i]! - k * 17 })
      shields.forEach((g) => { g.position.z = -13 - k * 19 })
      king.position.z = mix(48, -14, k)
      king.visible = f > 0
      smokes.forEach((g) => { g.visible = f > 0.12 })
      fires.forEach((g) => { g.visible = f > 0.2 })
      banners.forEach((g, i) => { g.visible = f > 0.55 + i * 0.08 })
    }
  },
  finale: {
    title: 'Mùa xuân chiến thắng', line: 'Mùng 5 Tết Kỷ Dậu, đại quân tiến vào Thăng Long.',
    from: [-13, 5, 24], to: [13, 18, 14], look: [0, 4, -34], seconds: 9,
  },
  poster: { from: [12, 11, 26], look: [-3, 3, -28] },
}

export const scenes: WorldSpec[] = [trinhNguyen, hoiAn, hoangSa, khaiPha, rachGam, dongDa]
