import type * as THREE from 'three'
import type { Kit } from '../kit'
import type { WorldSpec } from '../types'

const ease = (a: number, b: number, f: number) => {
  const c = Math.min(1, Math.max(0, (f - a) / (b - a)))
  return c * c * (3 - 2 * c)
}

/** Bụi lau sậy mọc trên mặt nước hoặc bờ bùn. */
function reeds(kit: Kit, three: typeof THREE, areas: { x: number; z: number; w: number; d: number }[], per: number) {
  const geo = new three.ConeGeometry(0.1, 3.4, 3).translate(0, 1.7, 0)
  const tip = new three.ConeGeometry(0.12, 1.1, 4).translate(0, 3.6, 0)
  const n = areas.length * per
  const stems = new three.InstancedMesh(geo, kit.mat('#5E7048'), n)
  const tips = new three.InstancedMesh(tip, kit.mat('#A8936A'), n)
  const o = new three.Object3D()
  let i = 0
  for (const a of areas) {
    for (let k = 0; k < per; k++) {
      const x = a.x + (kit.rand() - 0.5) * a.w
      const z = a.z + (kit.rand() - 0.5) * a.d
      o.position.set(x, Math.max(-0.8, kit.height(x, z) - 0.1), z)
      o.rotation.set((kit.rand() - 0.5) * 0.3, kit.rand() * 6, (kit.rand() - 0.5) * 0.3)
      o.scale.setScalar(0.6 + kit.rand() * 0.6)
      o.updateMatrix()
      stems.setMatrixAt(i, o.matrix)
      tips.setMatrixAt(i, o.matrix)
      i++
    }
  }
  for (const m of [stems, tips]) {
    m.frustumCulled = false
    kit.root.add(m)
  }
}

const haiBaTrung: WorldSpec = {
  eventId: 'hai-ba-trung',
  time: 'dawn',
  weather: 'mist',
  ground: 'grass',
  style: 'dat-nung',
  terrain: {
    rivers: [{ path: [[62, 90], [46, 30], [44, -20], [60, -90]], width: 22 }],
    hills: [
      { at: [0, -62], r: 26, h: 9 },
      { at: [-75, -30], r: 34, h: 13 },
    ],
  },
  spawn: [0, 32],
  goal: 'Theo tiếng trống tới lễ đài Hát Môn',
  npcs: [
    {
      id: 'lai-do', name: 'Cô lái đò', at: [5, 20], rot: -0.3,
      look: { top: '#6B4A3A', bottom: '#2E2A28', hat: 'non', hold: 'oar' },
      lines: ['Cả đêm tôi chở người qua sông Hát.', 'Ai cũng hỏi đường tới chỗ Hai Bà.'],
    },
    {
      id: 'thi-dan', name: 'Bác nông dân', at: [-5, 5], rot: 0.4,
      look: { top: '#5C4938', bottom: '#3A3530', hat: 'turban', hold: 'staff' },
      lines: ['Tô Định vơ vét, dân làng khổ quá rồi.', 'Hắn còn giết ông Thi Sách, chồng bà Trưng Trắc.'],
    },
    {
      id: 'quan-tuong', name: 'Nữ quản tượng', at: [6, -11], rot: -0.4,
      look: { top: '#7A2E26', bottom: '#3F5243', hat: 'feather', hold: 'spear' },
      lines: ['Voi chiến đã no cỏ, chỉ chờ lệnh.', 'Nhiều nữ tướng cũng dẫn quân về đây.'],
      ask: {
        question: 'Hai Bà dựng cờ khởi nghĩa ở đâu?',
        options: [
          { text: 'Hát Môn', reply: 'Đúng! Chính bãi sông bạn đang đứng.', right: true },
          { text: 'Luy Lâu', reply: 'Đó là nơi quân Hán đóng, ta sẽ đánh tới!' },
          { text: 'Núi Nưa', reply: 'Nơi ấy gắn với Bà Triệu, hai trăm năm sau.' },
        ],
      },
    },
    {
      id: 'giu-trong', name: 'Người giữ trống', at: [-4, -27], rot: 0.2,
      look: { top: '#3F5243', bottom: '#2E2A28', hat: 'feather', hold: 'staff' },
      lines: ['Nhìn kìa, Hai Bà trên lưng voi!', 'Trống nổi là quân ta tiến về Mê Linh.'],
    },
  ],
  build(kit) {
    const T = kit.theme
    kit.path([[0, 45], [0, 10], [0, -40]], 7, '#9A8262')
    kit.range({ z: -130, n: 11, h: 34, color: '#56685E', spread: 300 })
    kit.range({ z: -100, n: 8, h: 18, color: '#4A5E4C', spread: 260 })
    kit.forest('broad', { x: -62, z: 0, w: 36, d: 120 }, 90)
    kit.forest('bamboo', { x: 0, z: 58, w: 90, d: 14 }, 50)
    kit.forest('broad', { x: 85, z: -20, w: 30, d: 140 }, 60)
    kit.forest('palm', { x: 27, z: 34, w: 16, d: 16 }, 10)
    kit.house(-26, 32, { kind: 'stilt', rot: 0.9 })
    kit.house(-36, 18, { kind: 'stilt', rot: 1.2 })
    kit.house(-22, 46, { kind: 'stilt', rot: 0.4 })
    ;([[38, 22, 0.2], [40, 8, -0.1], [44, -10, 0.1], [50, 34, 0.4], [48, -34, 0]] as const).forEach(([x, z, r]) =>
      kit.boat(x, z, { kind: 'longboat', rot: r, crew: 5 }))

    // Lễ đài đất ba bậc, trống đồng
    for (const s of [-1, 1]) {
      kit.add(kit.box(5, 0.5, 5, '#8A7154'), s * 11, -30)
      kit.add(kit.box(3.6, 0.5, 3.6, '#9A8262'), s * 11, -30, 0.5)
      kit.block(s * 11, -30, 3.6)
      const d = kit.drum(s * 11, -30, { s: 1.6 })
      d.position.y += 1
      kit.person(s * 11, -33.2, { top: T.nhan2, hat: 'feather', hold: 'staff' }, { s: 1.05 })
    }

    // Nghĩa quân hai bên đường, quay về phía lễ đài rồi tiến ra
    const troops = [
      kit.crowd({ x: -22, z: -12, w: 15, d: 34 }, 170, { top: T.nhan, bottom: '#3A3530', hat: 'feather', hold: 'spear' }),
      kit.crowd({ x: 22, z: -14, w: 13, d: 32 }, 150, { top: T.nhan2, bottom: '#3A3530', hat: 'turban', hold: 'spear' }),
      kit.crowd({ x: -21, z: 13, w: 12, d: 12 }, 30, { top: T.phu, bottom: '#2E2A28', hat: 'non', hold: 'staff' }),
    ]
    const elephants: THREE.Group[] = []
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        elephants.push(kit.animal(s * 12, -16 + i * 9.5, {
          kind: 'elephant', s: 1.15,
          rider: { top: i % 2 ? T.nhan : T.nhan2, hat: 'feather', hold: 'spear' },
        }))
        kit.flag(s * 9, -20 + i * 11, { color: i % 2 ? '#C79A3A' : T.nhan, h: 7 })
      }
    }
    // Hai Bà trên đỉnh gò, chỉ nhìn từ xa
    const ba = [-1, 1].map((s) => kit.animal(s * 4, -56, {
      kind: 'elephant', s: 1.7, rider: { top: s < 0 ? '#C79A3A' : '#B23A2E', bottom: '#7A2E26', hat: 'turban', hold: 'sword', robe: true },
    }))
    for (const x of [-15, -10, 10, 15]) kit.flag(x, -58, { color: T.nhan, h: 10 })
    const main = kit.flag(0, -62, { color: '#C79A3A', h: 15 })
    kit.crowd({ x: 0, z: -66, w: 34, d: 6 }, 40, { top: T.nhan, hat: 'feather', hold: 'flag' })

    const zs = elephants.map((e) => e.position.z)
    const tz = troops.map((e) => e.position.z)
    const my = main.position.y
    return (t, _dt, f) => {
      const m = ease(0.12, 1, f)
      elephants.forEach((e, i) => {
        e.position.z = zs[i]! + m * 14
        if (f > 0.12 && f < 1) e.rotation.z = Math.sin(t * 3 + i) * 0.03
      })
      troops.forEach((e, i) => { e.position.z = tz[i]! + m * 12 })
      ba.forEach((e, i) => {
        e.position.z = -56 + m * 7
        e.position.y = kit.height(e.position.x, e.position.z)
        e.rotation.z = Math.sin(t * 1.4 + i) * 0.012
      })
      main.position.y = my - 5 * (1 - ease(0, 0.3, f))
    }
  },
  finale: {
    title: 'Hai Bà xuất quân',
    line: 'Mùa xuân năm 40, nghĩa quân tiến lên, Tô Định phải bỏ chạy.',
    from: [-4, 3, 8], to: [6, 14, 30], look: [0, 5, -46], seconds: 9,
  },
  poster: { from: [1.5, 4.5, 15], look: [0, 7, -50] },
}

const phuNam: WorldSpec = {
  eventId: 'phu-nam',
  time: 'day',
  weather: 'clear',
  ground: 'sand',
  style: 'dat-nung',
  terrain: {
    seaBeyondZ: -46,
    rivers: [
      { path: [[-110, 8], [110, 8]], width: 8 },
      { path: [[26, 90], [26, -70]], width: 10 },
    ],
  },
  spawn: [0, 33],
  goal: 'Đi qua cầu, tìm bến thuyền lớn',
  npcs: [
    {
      id: 'tho-gom', name: 'Chị thợ gốm', at: [-5, 22], rot: 0.4,
      look: { top: '#B8693C', bottom: '#5C4938', hat: 'turban', hold: 'basket' },
      lines: ['Chào bạn đến Óc Eo!', 'Nhà sàn, kênh đào, chỗ nào cũng rộn ràng.'],
    },
    {
      id: 'tho-hoan', name: 'Bác thợ kim hoàn', at: [5, -5], rot: -0.3,
      look: { top: '#3F5243', bottom: '#5C4938', hat: 'none', hold: 'scroll' },
      lines: ['Tôi xâu hạt thủy tinh, dát lá vàng mỏng.', 'Đồ trang sức này sẽ đi rất xa.'],
      ask: {
        question: 'Hàng từ cảng vào phố bằng đường nào?',
        options: [
          { text: 'Kênh đào', reply: 'Đúng! Kênh nối phố với sông, với biển.', right: true },
          { text: 'Đường hầm', reply: 'Đất phù sa mềm, chẳng ai đào hầm đâu.' },
          { text: 'Đường núi', reply: 'Vùng này thấp và nhiều nước, thuyền tiện hơn.' },
        ],
      },
    },
    {
      id: 'lai-buon', name: 'Lái buôn phương xa', at: [-6, -20], rot: 0.4,
      look: { top: '#E6D3A8', bottom: '#7A2E26', hat: 'turban', robe: true, hold: 'none' },
      lines: ['Tôi theo gió mùa, vượt biển từ Ấn Độ.', 'Ở đây tôi gặp cả đồng tiền La Mã!'],
    },
    {
      id: 'giu-ben', name: 'Người giữ bến', at: [4, -35], rot: -0.2,
      look: { top: '#7A2E26', bottom: '#2E2A28', hat: 'turban', hold: 'staff' },
      lines: ['Gió lên rồi, nhìn ra khơi đi!', 'Đoàn thuyền buôn sắp vào bến.'],
    },
  ],
  build(kit) {
    const T = kit.theme
    kit.path([[0, 45], [0, 15]], 5, '#B79F75')
    kit.path([[0, 1], [0, -40]], 6, '#B79F75')
    kit.bridge([0, 15.5], [0, 0.5], { width: 5, kind: 'wood' })
    // Nhà sàn dọc hai bờ kênh
    for (const x of [-52, -40, -28, -16]) {
      kit.house(x, 19, { kind: 'stilt', rot: Math.PI })
      kit.house(x + 3, -4, { kind: 'stilt', rot: 0 })
    }
    for (const [x, z, r] of [[14, 20, Math.PI / 2], [15, 34, Math.PI / 2], [14, -12, Math.PI / 2], [38, 22, -Math.PI / 2], [38, -4, -Math.PI / 2], [38, -18, -Math.PI / 2], [39, 36, -Math.PI / 2], [-22, 36, 0.4]] as const)
      kit.house(x, z, { kind: 'stilt', rot: r })
    // Đền gạch nhỏ trên gò
    const temple = (x: number, z: number) => {
      kit.add(kit.box(13, 1, 13, '#8C6A52'), x, z)
      kit.add(kit.box(9.5, 1, 9.5, '#9C5B40'), x, z, 1)
      kit.add(kit.box(6, 5, 6, '#A9654A'), x, z, 2)
      kit.add(kit.box(2, 3.2, 0.4, '#3C2A22'), x, z + 3.05, 2)
      kit.add(kit.box(7, 0.6, 7, '#8C4E38'), x, z, 7)
      kit.add(kit.box(4.4, 2, 4.4, '#A9654A'), x, z, 7.6)
      kit.add(kit.box(5, 0.5, 5, '#8C4E38'), x, z, 9.6)
      kit.add(kit.cone(2.4, 2.6, '#A9654A', 4), x, z, 10.1)
      kit.block(x, z, 8)
    }
    temple(-36, -26)
    // Chợ bến
    const cl = ['#B23A2E', '#C79A3A', '#3F6D6A', '#7A5C8A']
    for (let i = 0; i < 4; i++) {
      kit.stall(-13, -14 - i * 6, { rot: Math.PI / 2, color: cl[i]! })
      kit.crates(10 + (i % 2) * 2, -18 - i * 6, 5)
    }
    kit.crowd({ x: -18, z: -24, w: 6, d: 22 }, 24, { top: '#C08A4A', bottom: '#5C4938', hat: 'turban', hold: 'basket' }, { rot: 1.2 })
    kit.crowd({ x: 15, z: -30, w: 8, d: 14 }, 18, { top: '#EADFC4', bottom: T.nhan, hat: 'turban', robe: true }, { rot: -1 })
    kit.crowd({ x: 0, z: -41, w: 34, d: 3 }, 24, { top: T.nhan2, bottom: '#5C4938', hat: 'none' }, { rot: Math.PI, pose: 'cheer' })
    kit.animal(-26, -16, { kind: 'elephant', rot: 1.2, rider: { top: '#C79A3A', hat: 'turban' } })
    kit.animal(-10, 33, { kind: 'buffalo', rot: 0.8 })
    // Cầu tàu
    for (const x of [-20, 0, 17]) {
      kit.add(kit.box(4, 0.3, 18, '#7B5F42'), x, -52).position.y = 0.2
      kit.deck(x, -52, 4, 18, 0.5)
      for (let k = 0; k < 4; k++) for (const s of [-1.9, 1.9]) kit.add(kit.cyl(0.18, 0.18, 4.6, '#5A4632'), x + s, -45 - k * 5).position.y = -3.4
    }
    // Thuyền trong kênh và ở bến
    for (const [x, z, r] of [[-30, 8, 1.57], [-12, 8.5, 1.57], [12, 7.5, 1.57], [26, 26, 0], [25, -10, 0], [27, -28, 0], [50, 8, 1.57]] as const)
      kit.boat(x, z, { kind: 'sampan', rot: r, crew: 2 })
    kit.boat(-28, -58, { kind: 'junk', rot: 0.2, sail: '#C9A46A', crew: 4 })
    kit.boat(9, -62, { kind: 'junk', rot: -0.2, sail: '#B8693C', crew: 4 })
    const sails = ['#D9B87A', '#A8452F', '#E3D3AC', '#C98A3E', '#8F3B2C', '#D9C08A', '#B8693C']
    const fleet = sails.map((sail, i) => {
      const b = kit.boat(-66 + i * 22, -112 - (i % 3) * 16, { kind: 'junk', s: 1.3 + (i % 2) * 0.25, sail, crew: 5 })
      return { b, z: b.position.z }
    })
    kit.forest('palm', { x: -70, z: 0, w: 34, d: 70 }, 46)
    kit.forest('palm', { x: 66, z: 5, w: 40, d: 80 }, 50)
    kit.forest('palm', { x: 0, z: 62, w: 130, d: 26 }, 60)
    kit.forest('banana', { x: -30, z: 28, w: 40, d: 8 }, 14)
    kit.field(-46, 50, 40, 22)
    // Núi Ba Thê thấp phía sau phố
    kit.range({ z: 125, n: 5, h: 20, color: '#6E8470', spread: 160 })
    return (_t, _dt, f) => {
      const m = ease(0, 1, f)
      for (const s of fleet) s.b.position.z = s.z + m * 38
    }
  },
  finale: {
    title: 'Óc Eo đón thuyền',
    line: 'Thuyền buôn theo gió mùa cập bến, mang cả thế giới tới Phù Nam.',
    from: [-14, 5, -26], to: [34, 20, 6], look: [0, 1, -66], seconds: 9,
  },
  poster: { from: [44, 19, 20], look: [-6, 0, -44] },
}

const chamPa: WorldSpec = {
  eventId: 'cham-pa',
  time: 'dusk',
  weather: 'petals',
  ground: 'grass',
  style: 'dat-nung',
  terrain: {
    rivers: [{ path: [[-100, 12], [-20, 10], [20, 14], [100, 8]], width: 6 }],
    hills: [
      { at: [-80, -30], r: 44, h: 24 },
      { at: [82, -34], r: 46, h: 26 },
      { at: [0, -118], r: 60, h: 34 },
    ],
  },
  spawn: [0, 34],
  goal: 'Qua suối, vào thung lũng tháp gạch',
  npcs: [
    {
      id: 'ganh-gach', name: 'Anh gánh gạch', at: [5, 23], rot: -0.4,
      look: { top: '#A9654A', bottom: '#5C4938', hat: 'turban', hold: 'basket' },
      lines: ['Gạch mới ra lò, còn ấm đây!', 'Qua suối là tới thung lũng Mỹ Sơn.'],
    },
    {
      id: 'tho-xay', name: 'Bác thợ xây', at: [-6, 1], rot: 0.4,
      look: { top: '#5C4938', bottom: '#3A3530', hat: 'turban', hold: 'staff' },
      lines: ['Chúng tôi mài từng viên, xếp khít như một khối.', 'Hoa văn thì chạm thẳng lên tường gạch.'],
      ask: {
        question: 'Tháp Chăm xây chủ yếu bằng gì?',
        options: [
          { text: 'Gạch nung', reply: 'Đúng! Đất nung đỏ, bền qua nghìn năm.', right: true },
          { text: 'Gỗ lim', reply: 'Đền gỗ xưa từng cháy, nay xây bằng gạch.' },
          { text: 'Tre nứa', reply: 'Tre chỉ để làm giàn giáo thôi.' },
        ],
      },
    },
    {
      id: 'di-bien', name: 'Người đi biển', at: [6, -13], rot: -0.4,
      look: { top: '#3F6D6A', bottom: '#2E2A28', hat: 'turban', hold: 'oar' },
      lines: ['Năm 192, ông Khu Liên dựng nước, gọi là Lâm Ấp.', 'Nay thuyền Chăm-pa chở trầm hương đi khắp biển.'],
    },
    {
      id: 'vu-nu', name: 'Cô vũ nữ', at: [-4, -26], rot: 0.2,
      look: { top: '#C79A3A', bottom: '#7A2E26', hat: 'crown', robe: true },
      lines: ['Trống nổi rồi, lửa sắp thắp lên!', 'Mời bạn xem điệu múa dưới chân tháp.'],
    },
  ],
  build(kit) {
    const T = kit.theme
    kit.path([[0, 48], [0, 18]], 5, '#A98A62')
    kit.path([[0, 6], [0, -30]], 6, '#B08A66')
    kit.bridge([0, 18], [0, 6], { width: 4.5, kind: 'wood' })
    kit.range({ z: -150, n: 9, h: 50, color: '#4F4A5C', spread: 320 })
    // Đỉnh núi nhọn phía sau thánh địa
    const peak = kit.add(kit.cone(52, 74, '#A3BDB6', 7), 14, -158)
    peak.position.y = -3
    peak.userData.net = 'nui'
    // Sân gạch và cụm tháp
    kit.add(kit.box(44, 0.16, 22, '#A5694D'), 0, -34, -0.04)
    kit.add(kit.box(26, 1.2, 20, '#8C5642'), 0, -56)
    kit.block(0, -56, 11)
    const main = kit.tower(0, -56, { kind: 'cham', s: 1.7 })
    main.position.y += 1.2
    for (const [x, z, s] of [[-21, -50, 1.05], [21, -50, 1.05], [-31, -32, 0.8], [32, -30, 0.8], [-34, -66, 1.1], [35, -68, 1.15], [-26, -12, 0.6]] as const)
      kit.tower(x, z, { kind: 'cham', s })
    // Tháp đang xây với giàn giáo tre
    const bx = 24, bz = -9
    kit.add(kit.box(8, 1, 8, '#8C5642'), bx, bz)
    kit.add(kit.box(6, 4.5, 6, '#A9654A'), bx, bz, 1)
    kit.add(kit.box(4.2, 1.2, 4.6, '#B4714F'), bx - 0.7, bz, 5.5)
    kit.block(bx, bz, 6.5)
    for (const x of [-4.6, 0, 4.6]) for (const z of [-4.6, 4.6]) kit.add(kit.cyl(0.09, 0.11, 9, '#A08A55', 5), bx + x, bz + z)
    for (const y of [3, 5.6]) for (const z of [-4.6, 4.6]) kit.add(kit.box(10.4, 0.14, 1.2, '#97804E'), bx, bz + z, y)
    for (const x of [-3, 0, 3]) kit.person(bx + x, bz + 4.6, { top: '#5C4938', hat: 'turban' }, { rot: Math.PI, pose: 'cheer' }).position.y = kit.height(bx, bz) + 5.74
    // Bãi gạch, lò nung
    for (const [x, z] of [[13, 1], [15, 4], [18, 1.5], [-13, -2], [-15, 2]] as const) kit.add(kit.box(2.2, 1.1 + kit.rand() * 0.5, 1.5, '#B4714F'), x, z).rotation.y = kit.rand()
    kit.add(kit.cone(3.4, 4.6, '#7E4E3A', 8), -22, 28)
    kit.block(-22, 28, 3.8)
    kit.smoke(-22, 28, { s: 1.2, y: 4.4 })
    kit.house(-34, 24, { kind: 'thatch', rot: 0.8 })
    kit.house(26, 32, { kind: 'thatch', rot: -0.6 })
    kit.animal(16, 26, { kind: 'buffalo', rot: -1 })
    kit.animal(-14, -20, { kind: 'elephant', rot: 0.7, rider: { top: T.nhan, hat: 'turban' } })
    kit.crowd({ x: 17, z: 1, w: 12, d: 8 }, 12, { top: '#8A6A4C', hat: 'turban', hold: 'basket' }, { rot: 2.6 })
    // Người dự lễ và đội múa
    kit.crowd({ x: -15, z: -34, w: 9, d: 14 }, 40, { top: '#EADFC4', bottom: T.nhan, hat: 'turban', robe: true }, { rot: 1.4 })
    kit.crowd({ x: 15, z: -34, w: 9, d: 14 }, 40, { top: '#C08A4A', bottom: T.nhan2, hat: 'turban', robe: true }, { rot: -1.4 })
    const dancers = Array.from({ length: 14 }, (_, i) => {
      const a = (i / 14) * Math.PI * 2
      return { a, p: kit.person(Math.sin(a) * 5.5, -37 + Math.cos(a) * 4.6, { top: i % 2 ? '#C79A3A' : '#B23A2E', bottom: '#7A2E26', hat: 'crown', robe: true }, { pose: 'cheer' }) }
    })
    // Đuốc quanh sân, bừng sáng khi lễ bắt đầu
    const flames: THREE.Group[] = []
    for (const [x, z] of [[-9, -26], [9, -26], [-9, -45], [9, -45], [-20, -42], [20, -42], [-12, -52], [12, -52]] as const) {
      kit.add(kit.cyl(0.55, 0.3, 1.3, '#6B4A3A', 7), x, z)
      flames.push(kit.fire(x, z, { s: 0.8, y: 1.3 }))
    }
    flames.push(kit.fire(0, -37, { s: 1.5 }))
    kit.forest('broad', { x: -62, z: -20, w: 34, d: 110 }, 90)
    kit.forest('broad', { x: 64, z: -20, w: 34, d: 110 }, 90)
    kit.forest('broad', { x: 0, z: 60, w: 110, d: 22 }, 60)
    kit.forest('palm', { x: 0, z: -84, w: 100, d: 12 }, 36)
    return (t, _dt, f) => {
      const speed = 0.12
      dancers.forEach(({ a, p }, i) => {
        const b = a + t * speed
        p.position.x = Math.sin(b) * 5.5
        p.position.z = -37 + Math.cos(b) * 4.6
        p.position.y = kit.height(p.position.x, p.position.z) + 0.12 + Math.abs(Math.sin(t * 2.4 + i)) * 0.14
        p.rotation.y = b + Math.sin(t * 1.2 + i) * 0.7
      })
      flames.forEach((g, i) => { g.visible = i < 2 || f > 0.08 + i * 0.07 })
    }
  },
  finale: {
    title: 'Đêm hội Mỹ Sơn',
    line: 'Lửa hội bừng lên, tháp gạch Chăm-pa đứng vững qua nhiều thế kỉ.',
    from: [-10, 3, -16], to: [12, 13, -6], look: [0, 11, -56], seconds: 9,
  },
  poster: { from: [9, 5, -12], look: [-2, 11, -56] },
}

const baTrieu: WorldSpec = {
  eventId: 'ba-trieu',
  time: 'day',
  weather: 'mist',
  ground: 'forest',
  style: 'dat-nung',
  terrain: {
    hills: [
      { at: [0, -84], r: 72, h: 34 },
      { at: [-66, -14], r: 44, h: 24 },
      { at: [68, -20], r: 46, h: 27 },
      { at: [-48, 62], r: 32, h: 12 },
    ],
  },
  spawn: [0, 34],
  goal: 'Leo Núi Nưa tìm nghĩa quân',
  npcs: [
    {
      id: 'hai-cui', name: 'Bà hái củi', at: [-5, 21], rot: 0.4,
      look: { top: '#5C4938', bottom: '#2E2A28', hat: 'non', hold: 'basket' },
      lines: ['Suỵt, quân Ngô vừa đi thu thuế về.', 'Muốn gặp nghĩa quân, cứ theo lối mòn này.'],
    },
    {
      id: 'tho-ren', name: 'Anh thợ rèn', at: [6, 4], rot: -0.4,
      look: { top: '#3A3530', bottom: '#5C4938', hat: 'turban', hold: 'sword' },
      lines: ['Thuế nhà Ngô nặng quá, tôi trốn lên đây.', 'Giờ tôi rèn giáo cho nghĩa quân.'],
    },
    {
      id: 'linh-gac', name: 'Cô lính gác', at: [-5, -13], rot: 0.4,
      look: { top: '#7A2E26', bottom: '#3F5243', hat: 'turban', hold: 'spear' },
      lines: ['Anh em bà Triệu gọi, cả Cửu Chân cùng theo.', 'Từ trên này, địch tới là ta thấy ngay.'],
      ask: {
        question: 'Vì sao chọn Núi Nưa làm căn cứ?',
        options: [
          { text: 'Núi rừng hiểm trở', reply: 'Đúng! Dễ giữ, khó đánh, lại giấu được quân.', right: true },
          { text: 'Gần kinh đô nhà Ngô', reply: 'Kinh đô nhà Ngô ở rất xa, tận phương Bắc.' },
          { text: 'Có cảng biển lớn', reply: 'Đây là núi rừng, không có cảng biển.' },
        ],
      },
    },
    {
      id: 'giu-voi', name: 'Chú giữ voi', at: [5, -30], rot: -0.2,
      look: { top: '#3F5243', bottom: '#2E2A28', hat: 'feather', hold: 'staff' },
      lines: ['Nghe tiếng cồng chưa? Voi trận sắp xuống núi!', 'Người trên lưng voi kia chính là Bà Triệu.'],
    },
  ],
  build(kit) {
    const T = kit.theme
    kit.path([[0, 46], [-2, 20], [2, 4], [-1, -14], [0, -34], [0, -56]], 5, '#8B7355')
    kit.range({ z: -160, n: 9, h: 58, color: '#50665C', spread: 330 })
    kit.range({ z: 130, n: 8, h: 30, color: '#6B7F70', spread: 300 })
    kit.forest('broad', { x: -52, z: -10, w: 48, d: 90 }, 130, { s: 1.1 })
    kit.forest('broad', { x: 54, z: -14, w: 50, d: 90 }, 130, { s: 1.1 })
    kit.forest('pine', { x: -46, z: -74, w: 52, d: 40 }, 70)
    kit.forest('pine', { x: 46, z: -74, w: 52, d: 40 }, 70)
    kit.forest('bamboo', { x: 18, z: 34, w: 16, d: 20 }, 26)
    kit.forest('broad', { x: 0, z: 62, w: 80, d: 16 }, 40)
    kit.forest('bamboo', { x: -20, z: 34, w: 16, d: 18 }, 22)
    for (const [x, z, s] of [[-12, 12, 1.4], [13, -4, 1.8], [-13, -8, 2], [14, -22, 2.2], [-15, -28, 2.4], [22, -40, 3], [-23, -42, 3]] as const) kit.rock(x, z, { s })
    // Lán rèn và trại quân
    kit.house(17, 8, { kind: 'thatch', rot: -1.1 })
    kit.fire(11, 3, { s: 0.7 })
    kit.smoke(11, 3, { s: 0.7, y: 0.8 })
    kit.house(-18, 4, { kind: 'stilt', rot: 1 })
    kit.house(-21, -20, { kind: 'thatch', rot: 1 })
    kit.crates(11, 7, 4)
    kit.tower(17, -30, { kind: 'watch' })
    kit.tower(-17, -36, { kind: 'watch' })
    kit.wall([-34, -33], [-19, -38], { kind: 'bamboo', h: 3 })
    kit.wall([19, -38], [34, -33], { kind: 'bamboo', h: 3 })
    kit.drum(-9, -25, { s: 1.5 })
    kit.person(-9, -28, { top: T.nhan, hat: 'feather', hold: 'staff' })
    // Quân đứng dọc sườn núi
    const ranks = [kit.crowd({ x: -13, z: -47, w: 13, d: 18 }, 110, { top: T.nhan, bottom: '#2E2A28', hat: 'turban', hold: 'spear' }),
      kit.crowd({ x: 13, z: -47, w: 13, d: 18 }, 110, { top: T.nhan2, bottom: '#2E2A28', hat: 'feather', hold: 'spear' })]
    kit.crowd({ x: 0, z: -72, w: 44, d: 10 }, 70, { top: T.phu, bottom: '#2E2A28', hat: 'turban', hold: 'flag' })
    for (const [i, x] of [-20, -14, -8, 8, 14, 20].entries()) kit.flag(x, -60 + Math.abs(x) * 0.3, { color: i % 2 ? T.nhan : '#C79A3A', h: 9 })
    // Bà Triệu trên voi, chỉ nhìn từ xa; đoàn voi theo sau
    const herd: { g: THREE.Group; x: number; z: number }[] = []
    const add = (x: number, z: number, s: number, top: string, hold: 'sword' | 'spear') => {
      const g = kit.animal(x, z, { kind: 'elephant', s, rider: { top, bottom: '#7A2E26', hat: hold === 'sword' ? 'turban' : 'feather', hold } })
      herd.push({ g, x, z })
    }
    add(0, -60, 1.7, '#D9A935', 'sword')
    for (const [x, z] of [[-6, -67], [6, -67], [-12, -74], [12, -74], [0, -76]] as const) add(x, z, 1.25, T.nhan, 'spear')
    return (t, _dt, f) => {
      const m = ease(0.1, 1, f)
      herd.forEach(({ g, x, z }, i) => {
        const nz = z + m * 17
        const nx = x * (1 - m * 0.35)
        g.position.set(nx, kit.height(nx, nz), nz)
        g.rotation.z = f > 0.1 && f < 1 ? Math.sin(t * 3 + i) * 0.03 : 0
      })
      ranks.forEach((g) => { g.position.z = -47 + m * 6 })
    }
  },
  finale: {
    title: 'Voi trận xuống núi',
    line: 'Năm 248, nghĩa quân Bà Triệu tràn xuống, đánh phá thành ấp nhà Ngô.',
    from: [-7, 11, -20], to: [8, 17, -16], look: [0, 17, -58], seconds: 9,
  },
  poster: { from: [6, 10, -20], look: [-1, 17, -60] },
}

const lyBi: WorldSpec = {
  eventId: 'ly-bi',
  time: 'night',
  weather: 'mist',
  ground: 'mud',
  style: 'dat-nung',
  terrain: {
    seaBeyondZ: -36,
    rivers: [
      { path: [[-44, 100], [-26, 30], [-30, 0], [-24, -60]], width: 20 },
      { path: [[46, 100], [28, 34], [26, 4], [32, -60]], width: 20 },
    ],
  },
  spawn: [0, 33],
  goal: 'Men theo bờ sậy tìm thuyền',
  npcs: [
    {
      id: 'bat-ca', name: 'Ông bắt cá', at: [4, 21], rot: -0.4,
      look: { top: '#5C4938', bottom: '#2E2A28', hat: 'non', hold: 'basket' },
      lines: ['Đi khẽ thôi, đây là đầm Dạ Trạch.', 'Lau sậy mịt mù, người lạ vào là lạc.'],
    },
    {
      id: 'cuu-binh', name: 'Người lính già', at: [-5, 6], rot: 0.4,
      look: { top: '#7A2E26', bottom: '#3A3530', hat: 'turban', hold: 'spear' },
      lines: ['Năm 542, tôi theo ông Lý Bí khởi nghĩa.', 'Hai năm sau, nước ta có tên: Vạn Xuân!'],
    },
    {
      id: 'co-gao', name: 'Chị tải gạo', at: [5, -10], rot: -0.4,
      look: { top: '#3F5243', bottom: '#2E2A28', hat: 'non', hold: 'basket' },
      lines: ['Quân Lương quay lại, ông Triệu Quang Phục giữ đầm này.', 'Ban ngày, bếp không được bốc khói.'],
      ask: {
        question: 'Theo bạn, nên đánh quân Lương thế nào?',
        options: [
          { text: 'Đêm, bằng thuyền nhỏ', reply: 'Đúng! Bất ngờ rồi lẩn ngay vào sậy.', right: true },
          { text: 'Ban ngày, dàn trận lớn', reply: 'Quân họ đông, ta sẽ mất lợi thế.' },
          { text: 'Đắp thành chờ địch', reply: 'Bùn lầy thế này khó đắp thành lắm.' },
        ],
      },
    },
    {
      id: 'cheo-thuyen', name: 'Cô chèo thuyền', at: [-3, -26], rot: 0.2,
      look: { top: '#2E2A28', bottom: '#2E2A28', hat: 'turban', hold: 'oar' },
      lines: ['Thấy ánh lửa xa kia không? Trại quân Lương đó.', 'Thuyền đã sẵn trong sậy. Ta đi!'],
    },
  ],
  build(kit, three) {
    const T = kit.theme
    kit.path([[0, 46], [1, 20], [-1, 5], [1, -10], [0, -30]], 3.6, '#5A4C3A')
    kit.range({ z: -165, n: 9, h: 22, color: '#2C3A44', spread: 340 })
    reeds(kit, three, [
      { x: -14, z: 22, w: 8, d: 34 }, { x: 14, z: 24, w: 8, d: 34 }, { x: -14, z: -14, w: 8, d: 30 }, { x: 14, z: -14, w: 8, d: 30 },
      { x: -40, z: 10, w: 9, d: 50 }, { x: 40, z: 10, w: 9, d: 50 }, { x: -19, z: -46, w: 16, d: 14 }, { x: 20, z: -47, w: 16, d: 14 },
      { x: -44, z: -56, w: 26, d: 14 }, { x: 46, z: -58, w: 26, d: 14 }, { x: -30, z: -76, w: 18, d: 8 }, { x: 32, z: -78, w: 18, d: 8 },
      { x: 0, z: 46, w: 26, d: 8 }, { x: -60, z: -30, w: 20, d: 50 }, { x: 62, z: -30, w: 20, d: 50 },
    ], 120)
    kit.forest('broad', { x: -66, z: 20, w: 24, d: 90 }, 50)
    kit.forest('broad', { x: 68, z: 20, w: 24, d: 90 }, 50)
    kit.forest('bamboo', { x: 0, z: 62, w: 50, d: 14 }, 30)
    // Lán của nghĩa quân
    kit.house(-10, 14, { kind: 'thatch', rot: 1.2, s: 0.8 })
    kit.house(11, 6, { kind: 'thatch', rot: -1.2, s: 0.8 })
    kit.crates(9, -7, 5)
    kit.lantern(3.4, 17, { h: 2.2 })
    kit.lantern(-3.6, -1, { h: 2.2 })
    kit.lantern(3.4, -21, { h: 2.2 })
    kit.crowd({ x: 9, z: -21, w: 7, d: 10 }, 18, { top: '#3A3530', bottom: '#2E2A28', hat: 'turban', hold: 'spear' }, { rot: Math.PI })
    kit.crowd({ x: -10, z: -15, w: 6, d: 10 }, 16, { top: T.nhan2, bottom: '#2E2A28', hat: 'turban', hold: 'oar' }, { rot: Math.PI })
    for (const [x, z, r] of [[-24, 24, 0.2], [27, 18, -0.2], [-28, 0, 0], [27, -8, 0.1]] as const) kit.boat(x, z, { kind: 'sampan', rot: r, crew: 1 })

    // Trại quân Lương trên cồn đất giữa đầm
    const camp = new three.Group()
    const put = (m: THREE.Object3D, x: number, z: number, y = 0) => { m.position.set(x, y, z); camp.add(m) }
    put(kit.cyl(26, 31, 3.4, '#4B4234', 14), 0, 0, -3)
    for (const [x, z] of [[-15, 4], [-7, 9], [3, 5], [12, 8], [17, -2], [-2, -6], [-12, -8], [9, -8]] as const) put(kit.cone(3.6, 4.4, '#9C9078', 5), x, z, 0.4)
    for (let i = 0; i < 26; i++) {
      const a = (i / 26) * Math.PI - Math.PI / 2
      put(kit.cyl(0.05, 0.24, 3.2, '#5A4632', 5), Math.sin(a) * 24, Math.cos(a) * 24, 0.2)
    }
    camp.position.set(0, 0, -112)
    kit.root.add(camp)
    for (const x of [-20, 20]) kit.tower(x, -104, { kind: 'watch' }).position.y = 0.4
    const lift = (g: THREE.Group, y: number) => { g.position.y = y; return g }
    for (const [x, z] of [[-10, -100], [8, -99], [0, -108]] as const) lift(kit.fire(x, z, { s: 1 }), 0.4)
    const blaze = [[-15, -108], [-7, -103], [3, -107], [12, -104], [17, -114], [-2, -118]].map(([x, z]) => [lift(kit.fire(x!, z!, { s: 3 }), 1), lift(kit.smoke(x!, z!, { s: 3 }), 4)]).flat()

    // Đoàn thuyền con lao ra từ bãi sậy
    const fleet = Array.from({ length: 22 }, (_, i) => {
      const side = i % 2 ? 1 : -1
      const x = side * (5 + (i % 6) * 5.2 + kit.rand() * 2)
      const z = -44 - Math.floor(i / 6) * 7 - kit.rand() * 4
      const g = kit.boat(x, z, { kind: 'sampan', rot: Math.PI, crew: 3 })
      return { g, x: g.position.x, z: g.position.z, k: 0.8 + kit.rand() * 0.4 }
    })
    const torches = fleet.filter((_, i) => i % 3 === 0).map((b) => ({ b, fire: kit.fire(b.x, b.z, { s: 0.45 }) }))
    return (_t, _dt, f) => {
      const m = ease(0, 1, f)
      for (const b of fleet) {
        b.g.position.x = b.x * (1 - m * 0.25)
        b.g.position.z = b.z + (Math.max(-80 + b.z * 0.03, b.z - 27 * b.k) - b.z) * m
      }
      for (const { b, fire } of torches) {
        fire.visible = f > 0.25
        fire.position.set(b.g.position.x, 0.7, b.g.position.z - 1.8)
      }
      blaze.forEach((g, i) => { g.visible = f > 0.5 + Math.floor(i / 2) * 0.06 })
    }
  },
  finale: {
    title: 'Đêm Dạ Trạch',
    line: 'Từ bãi sậy, nghĩa quân đánh úp trại giặc, giữ lấy nước Vạn Xuân.',
    from: [-8, 3, -28], to: [6, 10, -40], look: [0, 1, -96], seconds: 9,
  },
  poster: { from: [5, 6, -28], look: [-2, 0, -82] },
}

export const scenes: WorldSpec[] = [haiBaTrung, phuNam, chamPa, baTrieu, lyBi]
