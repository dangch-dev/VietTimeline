import type * as THREE from 'three'
import type { Kit } from '../kit'
import type { Look, WorldSpec, XZ } from '../types'

type Three = typeof THREE

const PI = Math.PI
const clamp = (v: number) => Math.min(1, Math.max(0, v))
/** Tiến độ êm của f trong khoảng a → b. */
const span = (f: number, a: number, b: number) => {
  const k = clamp((f - a) / (b - a))
  return k * k * (3 - 2 * k)
}

/** Bọc vật của kit trong một nhóm riêng, để ta dời và nghiêng mà không đụng nhịp bập bềnh có sẵn. */
function hold(kit: Kit, three: Three, obj: THREE.Object3D): THREE.Group {
  const g = new three.Group()
  g.position.set(obj.position.x, 0, obj.position.z)
  obj.position.x = 0
  obj.position.z = 0
  kit.root.add(g)
  g.add(obj)
  return g
}

const linhDo: Look = { top: '#A62C2B', bottom: '#4A3B30', hat: 'turban', hold: 'spear' }
const linhNau: Look = { top: '#6E4A33', bottom: '#3E342C', hat: 'non', hold: 'spear' }
const thuyThu: Look = { top: '#7A5236', bottom: '#3E342C', hat: 'turban', hold: 'oar' }
const dichXam: Look = { top: '#56646B', bottom: '#33393D', hat: 'helmet', hold: 'spear' }
const dan: Look = { top: '#8A6B4A', bottom: '#4A3B30', hat: 'non' }
const danXanh: Look = { top: '#5C7A6B', bottom: '#3E342C', hat: 'non', hold: 'basket' }

// ---------------------------------------------------------------- 938
const bachDang938: WorldSpec = {
  eventId: 'bach-dang-938',
  time: 'dawn',
  weather: 'mist',
  ground: 'mud',
  style: 'dong-ho',
  terrain: {
    rivers: [{ path: [[-160, -40], [160, -40]], width: 68 }],
    hills: [{ at: [-34, 26], r: 22, h: 5 }, { at: [38, 24], r: 20, h: 4 }],
  },
  spawn: [0, 32],
  goal: 'Ra bến sông xem bí mật dưới nước',
  npcs: [
    {
      id: 'co-lai-do', name: 'Cô lái đò', at: [4, 23],
      look: { top: '#7A5236', bottom: '#2F2A26', hat: 'non', hold: 'oar' },
      lines: ['Suỵt! Thuyền Nam Hán đang ngược sông Bạch Đằng.', 'Tướng Ngô Quyền đã chờ sẵn. Bạn theo lối này nhé.'],
    },
    {
      id: 'tho-moc', name: 'Bác thợ mộc', at: [-13, 14], rot: 0.4,
      look: { top: '#8A6B4A', bottom: '#4A3B30', hat: 'turban', hold: 'staff' },
      lines: ['Chúng tôi vót nhọn cọc gỗ, bịt sắt ở đầu.', 'Cọc đóng xuống lòng sông, nước lớn là không thấy nữa.'],
    },
    {
      id: 'ngu-dan', name: 'Cụ ngư dân', at: [15, 9], rot: -0.4,
      look: { top: '#5C7A6B', bottom: '#3E342C', hat: 'non', hold: 'basket' },
      lines: ['Cả đời tôi sống theo con nước ở đây.', 'Triều lên rồi triều xuống, chênh nhau cả mấy mét.'],
      ask: {
        question: 'Nên đánh lớn vào lúc nào?',
        options: [
          { text: 'Khi triều đang lên cao', reply: 'Lúc ấy cọc còn chìm, thuyền địch vẫn đi lại dễ dàng.' },
          { text: 'Khi triều rút mạnh', reply: 'Đúng rồi! Nước cạn, cọc nhô lên chặn thuyền lớn.', right: true },
        ],
      },
    },
    {
      id: 'linh-thuy', name: 'Người lính thủy', at: [-3, 1],
      look: linhDo,
      lines: ['Thuyền nhẹ của ta đã nhử địch qua bãi cọc.', 'Nước bắt đầu rút. Nhìn kìa, mặt sông đang đổi!'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 34], [2, 20], [-6, 10], [-2, 2]], 3)
    // Bến gỗ nhô ra sông
    const wood = '#7B5B3E'
    const pier = kit.box(5, 0.25, 15, wood)
    kit.root.add(pier)
    pier.position.set(5, 0.05, -7)
    for (const z of [-1, -6, -11, -14]) for (const x of [2.8, 7.2]) {
      const p = kit.cyl(0.16, 0.2, 4, '#5E4630', 6)
      kit.root.add(p)
      p.position.set(x, -3, z)
    }
    kit.deck(5, -7, 5, 15, 0.3)
    kit.boat(13, -9, { kind: 'sampan', rot: 1.3, crew: 2 })
    kit.boat(-12, -9, { kind: 'sampan', rot: -1.2, crew: 2 })

    kit.house(-24, 24, { kind: 'thatch', rot: 0.7 })
    kit.house(24, 21, { kind: 'thatch', rot: -0.6 })
    kit.house(30, 34, { kind: 'thatch', rot: -1.4 })
    // Đống cọc chờ đóng
    for (let i = 0; i < 9; i++) {
      const log = kit.cone(0.22, 5, '#8A6842', 6)
      log.rotation.z = PI / 2
      kit.add(log, -15, 9 + (i % 5) * 0.5, 0.25 + Math.floor(i / 5) * 0.42)
    }
    kit.crates(-20, 12, 5)
    for (const x of [-30, -21, 24, 33]) kit.flag(x, 3, { color: kit.theme.nhan, h: 8 })
    kit.crowd({ x: -27, z: 5, w: 20, d: 6 }, 70, linhDo, { rot: PI, pose: 'stand' })
    kit.crowd({ x: 29, z: 5, w: 18, d: 6 }, 60, linhNau, { rot: PI, pose: 'stand' })
    kit.forest('palm', { x: -34, z: 34, w: 24, d: 24 }, 16)
    kit.forest('banana', { x: 32, z: 36, w: 26, d: 14 }, 16)
    kit.forest('broad', { x: 0, z: 54, w: 120, d: 20 }, 60)
    kit.forest('broad', { x: 0, z: -90, w: 240, d: 22 }, 130, { s: 1.2 })
    kit.range({ z: -145, n: 12, h: 26, color: '#7F8F95', spread: 320 })

    // Cọc chìm dưới nước, nhô dần khi triều rút
    const stakes = [kit.stakes(4, -17, { w: 62, d: 7, n: 90, h: 5 }), kit.stakes(12, -34, { w: 56, d: 8, n: 70, h: 5 }), kit.stakes(14, -51, { w: 56, d: 8, n: 60, h: 5 })]
    const stakeY = stakes.map((s) => s.position.y)
    // Doi bùn lộ ra
    const shoals: THREE.Mesh[] = []
    for (const [x, z, r] of [[26, -15, 9], [-24, -13, 8], [2, -33, 10], [30, -46, 12], [-30, -52, 12], [-4, -62, 10]] as const) {
      const m = kit.cyl(r * 0.55, r, 1.3, '#7C6A54', 11)
      m.scale.z = 0.45
      kit.root.add(m)
      m.position.set(x, -3.2, z)
      shoals.push(m)
    }

    const at: XZ[] = [[2, -25], [26, -28], [-22, -29], [14, -41], [39, -43], [-10, -44], [27, -57], [2, -59], [-34, -44], [-24, -60], [-48, -31], [-50, -58]]
    const fleet = at.map(([x, z], i) => {
      const g = hold(kit, three, kit.boat(x, z, { kind: 'junk', rot: PI / 2, sail: i % 2 ? '#59666B' : '#8B8470', crew: 6, s: 1.35 + (i % 3) * 0.12 }))
      return { g, x0: x - 26, x1: x, z, tilt: (i % 2 ? 1 : -1) * (0.2 + (i % 4) * 0.06), stuck: i < 9 }
    })
    const light = Array.from({ length: 12 }, (_, i) => {
      const side = i % 2
      const x = -50 - (i % 6) * 5
      const z = side ? -14 - i * 1.2 : -66 + i * 1.2
      return { g: hold(kit, three, kit.boat(x, z, { kind: i % 4 === 0 ? 'longboat' : 'sampan', rot: PI / 2, sail: i % 4 === 0 ? undefined : kit.theme.nhan, crew: 4 })), x, z, to: -30 + (i % 6) * 7 }
    })

    return (t, _dt, f) => {
      const low = span(f, 0.05, 0.6)
      stakes.forEach((s, i) => { s.position.y = stakeY[i]! - 3.1 + 3.1 * low })
      shoals.forEach((m) => { m.position.y = -2.6 + 1.05 * low })
      const go = span(f, 0, 0.45)
      const list = span(f, 0.35, 0.75)
      for (const s of fleet) {
        s.g.position.x = s.x0 + (s.x1 - s.x0) * go
        if (s.stuck) {
          s.g.rotation.x = s.tilt * list
          s.g.rotation.z = 0.09 * list
          s.g.position.y = -0.35 * list
        } else s.g.position.y = Math.sin(t * 0.7 + s.z) * 0.06
      }
      const rush = span(f, 0.4, 1)
      for (const b of light) b.g.position.x = b.x + (b.to - b.x) * rush
    }
  },
  finale: {
    title: 'Triều rút, cọc nhô lên!', line: 'Thuyền lớn Nam Hán vướng cọc, hơn nghìn năm Bắc thuộc khép lại.',
    from: [-30, 17, 14], to: [18, 7.5, -2], look: [4, 0, -28], seconds: 10,
  },
  poster: { from: [24, 9, 3], look: [0, 2, -30] },
}

// ---------------------------------------------------------------- 1010
/** Rồng thời Lý: thân tròn lẳn, uốn khúc đều, thon dần về đuôi. */
function lyDragon(kit: Kit, three: Three) {
  const N = 130
  const root = new three.Group()
  kit.root.add(root)
  const gold = kit.mat('#E3B34C', { emissive: '#6B4710' })
  const body = new three.InstancedMesh(new three.IcosahedronGeometry(1, 1), gold, N)
  const crest = new three.InstancedMesh(new three.ConeGeometry(0.5, 1.5, 4), kit.mat('#C8452E', { emissive: '#5A150C' }), N)
  body.frustumCulled = false
  crest.frustumCulled = false
  root.add(body, crest)

  const head = new three.Group()
  head.scale.setScalar(1.35)
  root.add(head)
  const put = (m: THREE.Mesh, x: number, y: number, z: number, rx = 0, rz = 0) => {
    m.position.set(x, y, z)
    m.rotation.set(rx, 0, rz)
    m.material = gold
    head.add(m)
    return m
  }
  put(kit.box(2.3, 1.9, 2.6, '#E3B34C'), 0, -0.8, 0)
  put(kit.box(1.5, 0.7, 2.6, '#E3B34C'), 0, 0, 2, -0.18)
  put(kit.box(1.3, 0.4, 2.1, '#E3B34C'), 0, -1, 1.8, 0.3)
  // Mào lửa vươn lên phía trước, bờm bay ra sau
  const flame = kit.mat('#D9532F', { emissive: '#7A1E10' })
  put(kit.cone(0.45, 3, '#D9532F', 5), 0, 0.7, 2.8, 0.35).material = flame
  for (let i = 0; i < 7; i++) put(kit.cone(0.4, 4.2, '#D9532F', 4), (i - 3) * 0.4, 0.5 - Math.abs(i - 3) * 0.35, -0.8, -1.25 - (i % 2) * 0.25, (i - 3) * -0.12).material = flame
  for (const x of [-0.8, 0.8]) {
    const eye = put(kit.cyl(0.28, 0.28, 0.3, '#FFFFFF', 6), x, 0.7, 1)
    eye.material = kit.mat('#FFF6D8', { emissive: '#FFE9A8' })
  }

  const p = new three.Vector3()
  const q = new three.Vector3()
  const obj = new three.Object3D()
  // Đường bay: uốn chữ S từ mái cung điện lên trời
  const at = (u: number, out: THREE.Vector3) => out.set(-6 + Math.sin(u * 3.6) * 30, 9 + u * 21, -66 + Math.cos(u * 3.6) * 13)
  const point = (u: number, tail: number, t: number, out: THREE.Vector3) => {
    at(u, out)
    const w = Math.sin(tail * 44 - t * 2.2) * 2.5 * (1 - tail * 0.75) * Math.min(1, tail * 8)
    out.y += w
    return out
  }
  return (t: number, f: number) => {
    const h = 0.95 + 0.75 * f + Math.sin(t * 0.25) * 0.02
    for (let i = 0; i < N; i++) {
      const k = i / N
      point(h - k * 0.85, k, t, p)
      point(h - (k + 0.01) * 0.85, k + 0.01, t, q)
      const r = 1.45 * (1 - k) ** 0.75 * 1.35 + 0.15
      obj.position.copy(p)
      obj.lookAt(q)
      obj.scale.set(r, r, r * 1.15)
      obj.updateMatrix()
      body.setMatrixAt(i, obj.matrix)
      obj.position.y += r * 1.1
      obj.rotation.set(0, 0, 0)
      obj.scale.setScalar(r * 0.7)
      obj.updateMatrix()
      crest.setMatrixAt(i, obj.matrix)
    }
    body.instanceMatrix.needsUpdate = true
    crest.instanceMatrix.needsUpdate = true
    point(h, 0, t, head.position)
    at(h + 0.02, q)
    head.position.y += 0.4
    head.lookAt(q)
  }
}

const doiDo1010: WorldSpec = {
  eventId: 'doi-do-1010',
  time: 'day',
  weather: 'petals',
  ground: 'grass',
  style: 'dong-ho',
  terrain: {
    rivers: [{ path: [[90, 60], [40, 24], [32, -18], [62, -70], [150, -100]], width: 26 }],
  },
  spawn: [-6, 32],
  goal: 'Theo đoàn thuyền tới kinh đô mới',
  npcs: [
    {
      id: 'chi-gong-ganh', name: 'Chị gồng gánh', at: [-2, 22], look: danXanh,
      lines: ['Tôi theo đoàn thuyền từ Hoa Lư ra đây.', 'Hoa Lư đẹp, nhưng núi vây quanh nên chật lắm.'],
    },
    {
      id: 'nguoi-cheo-thuyen', name: 'Người chèo thuyền', at: [12, 9], rot: -0.7, look: thuyThu,
      lines: ['Sông rộng thế này, thuyền bốn phương về đều tiện.', 'Vua Lý Công Uẩn đã ban Chiếu dời đô.'],
      ask: {
        question: 'Vì sao vua chọn thành Đại La?',
        options: [
          { text: 'Đất phẳng, trung tâm, tiện sông nước', reply: 'Đúng thế! Nơi đây hợp để đất nước lớn mạnh lâu dài.', right: true },
          { text: 'Núi cao che kín bốn bề', reply: 'Đó là Hoa Lư. Đại La thì bằng phẳng, thoáng đãng.' },
        ],
      },
    },
    {
      id: 'tho-nung-ngoi', name: 'Bác thợ ngói', at: [-13, 3], rot: 0.6,
      look: { top: '#8A6B4A', bottom: '#4A3B30', hat: 'turban', hold: 'basket' },
      lines: ['Ngói mới ra lò, còn ấm tay đây này.', 'Cung điện, chùa chiền đang mọc lên từng ngày.'],
    },
    {
      id: 'linh-gac-cong', name: 'Lính gác cổng thành', at: [-2, -15], look: linhDo,
      lines: ['Chuyện kể thuyền vua tới, rồng vàng bay lên.', 'Vì thế nơi này mang tên Thăng Long. Ngước nhìn đi!'],
    },
  ],
  build(kit, three) {
    kit.path([[-6, 36], [-4, 18], [-6, 0], [-7, -26], [-7, -60]], 6, '#C9B48C')
    kit.path([[-4, 12], [14, 8]], 3.5, '#C9B48C')
    kit.gate(-7, -30, { kind: 'citadel' })
    kit.wall([-58, -30], [-19, -30], { kind: 'brick', h: 6 })
    kit.wall([5, -30], [15, -30], { kind: 'brick', h: 6 })
    kit.wall([15, -30], [24, -70], { kind: 'brick', h: 6 })
    // Cung điện và chùa tháp trong thành
    kit.house(-7, -62, { kind: 'tile', s: 2.6 })
    kit.house(-30, -52, { kind: 'tile', s: 1.7 })
    kit.house(12, -56, { kind: 'tile', s: 1.6 })
    kit.house(-46, -58, { kind: 'tile', s: 1.5 })
    kit.tower(-26, -76, { kind: 'pagoda', s: 1.5 })
    kit.tower(16, -84, { kind: 'pagoda', s: 1.2 })
    for (const x of [-50, -40, -30, -22, 8, 14]) kit.flag(x, -27, { color: x % 4 ? kit.theme.nhan : kit.theme.nhan2, h: 10 })
    // Phố mới và công trường
    kit.house(-30, 14, { kind: 'thatch', rot: PI / 2 })
    kit.house(-32, 26, { kind: 'thatch', rot: PI / 2 })
    kit.house(-32, -6, { kind: 'tile', rot: PI / 2 })
    kit.stall(-14, 20, { rot: PI / 2, color: kit.theme.nhan2 })
    kit.stall(-15, 13, { rot: PI / 2, color: kit.theme.nhan })
    kit.crates(-23, -4, 6)
    kit.crates(18, 5, 5)
    kit.animal(-19, -10, { kind: 'buffalo', rot: 0.8 })
    kit.animal(5, -20, { kind: 'elephant', rot: 0.3, rider: linhDo })
    kit.animal(-19, -21, { kind: 'elephant', rot: -0.2, rider: linhDo })
    // Dân chúng đứng hai bên đường và bờ sông
    kit.crowd({ x: -13, z: -9, w: 5, d: 14 }, 34, dan, { rot: PI / 2, pose: 'cheer' })
    kit.crowd({ x: 12, z: -9, w: 9, d: 14 }, 46, danXanh, { rot: PI / 2, pose: 'cheer' })
    kit.crowd({ x: -36, z: -22, w: 26, d: 5 }, 50, linhDo, { pose: 'stand' })
    kit.field(-54, 6, 22, 40)
    kit.field(66, -14, 26, 40)
    kit.forest('bamboo', { x: -38, z: 38, w: 30, d: 14 }, 24)
    kit.forest('broad', { x: 0, z: 56, w: 130, d: 20 }, 60)
    kit.forest('broad', { x: 0, z: -108, w: 260, d: 24 }, 110)
    kit.forest('palm', { x: 62, z: -40, w: 14, d: 30 }, 14)
    kit.range({ z: -160, n: 12, h: 24, color: '#8FA79E', spread: 340 })

    // Đoàn thuyền ngự xuôi khúc sông trước thành
    const line: XZ[] = [[96, 65], [40, 24], [32, -18], [56, -60]]
    const curve = new three.CatmullRomCurve3(line.map(([x, z]) => new three.Vector3(x, 0, z)))
    const boats = Array.from({ length: 9 }, (_, i) => {
      const royal = i === 2
      const side = royal ? 0 : i % 2 ? 4 : -4
      const g = hold(kit, three, kit.boat(40, 20, {
        kind: royal ? 'junk' : i % 3 === 0 ? 'junk' : 'longboat',
        sail: royal ? '#E0B040' : i % 3 === 0 ? kit.theme.nhan : kit.theme.nhan2, crew: 8, s: royal ? 1.5 : i % 3 === 0 ? 1.2 : 0.9,
      }))
      return { g, side, u: 0.62 - i * 0.055 }
    })
    const p = new three.Vector3()
    const d = new three.Vector3()
    const fly = lyDragon(kit, three)
    return (t, _dt, f) => {
      fly(t, span(f, 0, 1))
      for (const b of boats) {
        const u = clamp(b.u + 0.22 * span(f, 0, 1))
        curve.getPoint(u, p)
        curve.getTangent(u, d)
        b.g.position.set(p.x - d.z * b.side, 0, p.z + d.x * b.side)
        b.g.rotation.y = Math.atan2(d.x, d.z)
      }
    }
  },
  finale: {
    title: 'Thăng Long, rồng bay lên', line: 'Từ đây, vùng đất bên sông Hồng trở thành kinh đô Đại Việt.',
    from: [6, 5, 26], to: [4, 9, 12], look: [2, 24, -50], seconds: 10,
  },
  poster: { from: [14, 9, 26], look: [2, 16, -46] },
}

// ---------------------------------------------------------------- 1077
const chongTong1077: WorldSpec = {
  eventId: 'chong-tong-1077',
  time: 'dusk',
  weather: 'clear',
  ground: 'grass',
  style: 'dong-ho',
  terrain: {
    rivers: [{ path: [[-160, -22], [-50, -34], [0, -31], [50, -36], [160, -20]], width: 28 }],
    hills: [{ at: [0, 1], r: 16, h: 3 }, { at: [-44, 14], r: 18, h: 6 }, { at: [44, 12], r: 18, h: 5 }],
  },
  spawn: [0, 33],
  goal: 'Lên lũy tre bên sông Như Nguyệt',
  npcs: [
    {
      id: 'chi-nau-com', name: 'Chị nấu cơm', at: [4, 24], look: danXanh,
      lines: ['Nắm cơm nóng đây, ăn rồi hãy ra lũy!', 'Quân Tống đông lắm, đang dừng ở bờ bên kia.'],
    },
    {
      id: 'bac-dan-luy', name: 'Bác đắp lũy', at: [-12, 12], rot: 0.5,
      look: { top: '#8A6B4A', bottom: '#4A3B30', hat: 'non', hold: 'staff' },
      lines: ['Lũy đất này chúng tôi đắp dọc bờ nam.', 'Bên ngoài còn mấy lớp giậu tre dày.'],
      ask: {
        question: 'Phòng tuyến dựa vào vật cản nào?',
        options: [
          { text: 'Sa mạc rộng', reply: 'Ở đây làm gì có sa mạc! Nhìn dòng sông kia kìa.' },
          { text: 'Sông Như Nguyệt', reply: 'Phải rồi! Sông rộng chặn ngang đường vào Thăng Long.', right: true },
        ],
      },
    },
    {
      id: 'tai-luong', name: 'Cô gái tải lương', at: [12, 7], rot: -0.5,
      look: { top: '#5C7A6B', bottom: '#3E342C', hat: 'non', hold: 'basket' },
      lines: ['Quân Tống mấy lần vượt sông đều bị đánh lui.', 'Chờ lâu, lương cạn, họ mệt mỏi rồi.'],
    },
    {
      id: 'linh-gac-luy', name: 'Người lính giữ lũy', at: [0, -2], look: linhDo,
      lines: ['Tướng Lý Thường Kiệt vừa truyền lệnh vượt sông.', 'Đánh xong, ta sẽ chủ động giảng hòa.'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 36], [3, 22], [-6, 12], [0, 0]], 3.5)
    // Lũy đất và giậu tre dọc bờ nam, chừa khoảng nhìn ở giữa
    kit.wall([-70, -9], [-9, -9], { kind: 'earth', h: 2.6 })
    kit.wall([9, -9], [70, -11], { kind: 'earth', h: 2.6 })
    kit.wall([-70, -12.5], [-7, -12.5], { kind: 'bamboo', h: 3.6 })
    kit.wall([7, -12.5], [70, -14.5], { kind: 'bamboo', h: 3.6 })
    kit.wall([-7, -13], [7, -13], { kind: 'bamboo', h: 1.4 })
    kit.stakes(0, -15.5, { w: 90, d: 2.5, n: 80, h: 2.4 })
    kit.tower(-22, -3, { kind: 'watch' })
    kit.tower(24, -3, { kind: 'watch' })
    for (let i = 0; i < 10; i++) {
      const x = (i < 5 ? -58 : 12) + (i % 5) * 11
      kit.flag(x, -6, { color: i % 2 ? kit.theme.nhan : kit.theme.nhan2, h: 8 })
    }
    kit.crowd({ x: -34, z: -4, w: 48, d: 6 }, 130, linhDo, { rot: PI, pose: 'stand' })
    kit.crowd({ x: 38, z: -4, w: 44, d: 6 }, 120, linhNau, { rot: PI, pose: 'stand' })
    // Trại phía sau
    kit.house(-26, 26, { kind: 'thatch', rot: 0.6 })
    kit.house(26, 26, { kind: 'thatch', rot: -0.6 })
    kit.house(-38, 32, { kind: 'thatch', rot: 0.9 })
    kit.fire(9, 25, { s: 0.6 })
    kit.crates(20, 14, 6)
    kit.crates(9, 28, 4)
    kit.animal(-20, 17, { kind: 'elephant', rot: 2.6, rider: linhDo })
    kit.animal(28, 14, { kind: 'horse', rot: -2.4, rider: linhDo })
    kit.forest('bamboo', { x: 0, z: 48, w: 130, d: 20 }, 80)

    // Bờ bắc: doanh trại quân Tống
    kit.crowd({ x: -34, z: -60, w: 54, d: 12 }, 170, dichXam, { pose: 'stand' })
    kit.crowd({ x: 34, z: -62, w: 54, d: 12 }, 170, dichXam, { pose: 'stand' })
    for (let i = 0; i < 14; i++) {
      const x = -72 + i * 11
      const z = -76 - (i % 3) * 6
      kit.add(kit.cone(4.2, 5, i % 2 ? '#B9B19C' : '#9E9A8C', 6), x, z)
      if (i % 2) kit.flag(x + 5, z + 7, { color: '#4C5C66', h: 8 })
    }
    for (const x of [-50, -18, 14, 48]) kit.fire(x, -68, { s: 0.8 })
    kit.forest('pine', { x: 0, z: -104, w: 260, d: 16 }, 90)
    kit.range({ z: -140, n: 14, h: 34, color: '#6E6472', spread: 330 })

    // Thuyền ta vượt sông trong phim
    const boats = Array.from({ length: 16 }, (_, i) => {
      const x = -52 + i * 7
      const z = -21 - (i % 2) * 2
      return { g: hold(kit, three, kit.boat(x, z, { kind: i % 3 ? 'sampan' : 'longboat', rot: PI, crew: 6, sail: i % 3 ? undefined : kit.theme.nhan })), z, lag: (i * 7 % 5) * 0.05 }
    })
    const landing = kit.crowd({ x: 0, z: -52, w: 90, d: 5 }, 110, { ...linhDo, hold: 'sword' }, { rot: PI, pose: 'fight' })
    const burn = [-44, -16, 20, 46].map((x) => kit.fire(x, -73, { s: 2.6 }))
    const smoke = [-44, 20].map((x) => kit.smoke(x, -74, { s: 2.4 }))
    const z0 = landing.position.z
    return (_t, _dt, f) => {
      for (const b of boats) b.g.position.z = b.z - 18 * span(f, b.lag, 0.55 + b.lag)
      landing.visible = f > 0.55
      landing.position.z = z0 + 3 - 5 * span(f, 0.55, 1)
      for (const g of burn) g.visible = f > 0.65
      for (const g of smoke) g.visible = f > 0.65
    }
  },
  finale: {
    title: 'Vượt sông Như Nguyệt', line: 'Đòn phản công bất ngờ mở đường cho hòa bình.',
    from: [-26, 9, 12], to: [12, 20, 0], look: [0, 0, -46], seconds: 9,
  },
  poster: { from: [-9, 9, 9], look: [12, 0, -40] },
}

// 1288 là truyện nhiều hồi: src/world/stories/bach-dang-1288.ts

// ---------------------------------------------------------------- 1400
const nhaHo1400: WorldSpec = {
  eventId: 'nha-ho-1400',
  time: 'day',
  weather: 'clear',
  ground: 'sand',
  style: 'dong-ho',
  terrain: { hills: [{ at: [-70, -50], r: 34, h: 14 }, { at: [72, -60], r: 36, h: 16 }] },
  spawn: [0, 33],
  goal: 'Khám phá tòa thành đá khổng lồ',
  npcs: [
    {
      id: 'phu-keo-da', name: 'Người kéo đá', at: [4, 23],
      look: { top: '#8A6B4A', bottom: '#4A3B30', hat: 'turban', hold: 'staff' },
      lines: ['Cẩn thận! Phiến đá này nặng hơn chục tấn.', 'Voi kéo, người đẩy, từng chút một.'],
    },
    {
      id: 'ba-ban-nuoc', name: 'Bà bán nước', at: [-12, 12], rot: 0.6,
      look: { top: '#5C7A6B', bottom: '#2F2A26', hat: 'non' },
      lines: ['Triều đình đổi tiền đồng lấy tiền giấy.', 'Tôi quen cầm đồng xu, vẫn thấy lạ tay lắm.'],
      ask: {
        question: 'Hồ Quý Ly cho dùng loại tiền mới nào?',
        options: [
          { text: 'Tiền giấy', reply: 'Đúng! Rất mới, nhưng nhiều người chưa kịp tin dùng.', right: true },
          { text: 'Tiền vàng', reply: 'Không phải. Tờ tiền ấy nhẹ và gấp lại được cơ.' },
        ],
      },
    },
    {
      id: 'nong-dan', name: 'Bác nông dân', at: [13.5, 3], rot: -0.6, look: { ...dan, hold: 'basket' },
      lines: ['Nhà nước hạn chế ruộng tư của người giàu.', 'Mong dân nghèo bớt khổ, nhưng thay đổi nhanh quá.'],
    },
    {
      id: 'tho-da', name: 'Bác thợ đá', at: [-6, -9], rot: 0.2,
      look: { top: '#6E4A33', bottom: '#3E342C', hat: 'turban', hold: 'staff' },
      lines: ['Đá xếp khít nhau, chẳng cần vữa kết dính.', 'Thành cao, nhưng lòng dân mới là bức thành vững nhất.'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 38], [2, 20], [0, 0], [0, -60]], 8, '#CBB894')
    const stone = '#A39C8B'
    const light = '#B7AF9C'
    kit.gate(0, -28, { kind: 'three-arch', s: 1.25 })
    kit.wall([-75, -28], [-17, -28], { kind: 'stone', h: 7 })
    kit.wall([17, -28], [27, -28], { kind: 'stone', h: 7 })
    kit.wall([27, -28], [75, -28], { kind: 'stone', h: 3.5 })

    // Dốc đất đưa đá lên mặt thành
    const ramp = kit.box(7, 0.5, 19, '#A98C63')
    ramp.rotation.x = 0.19
    kit.add(ramp, 58, -17, 1.4)
    const fill = kit.box(6.4, 1.7, 9, '#9A7F5A')
    kit.add(fill, 58, -21)
    kit.block(58, -19, 7)
    // Giàn giáo tre
    for (const x0 of [-44, 36]) {
      for (let i = 0; i < 5; i++) for (const z of [-25.5, -23]) kit.add(kit.cyl(0.1, 0.12, 9, '#B79A5B', 5), x0 + i * 3.5, z)
      for (const y of [2.5, 5, 7.5]) for (const z of [-25.5, -23]) kit.add(kit.box(15, 0.14, 0.14, '#B79A5B'), x0 + 7, z, y)
      for (const y of [2.6, 5.1]) kit.add(kit.box(14.5, 0.12, 2.4, '#94754A'), x0 + 7, -24.2, y)
    }
    // Đá khối chờ xây
    for (let i = 0; i < 26; i++) {
      const side = i % 2 ? 1 : -1
      const x = side * (20 + kit.rand() * 22)
      const z = -14 + kit.rand() * 34
      if (z < -8 && x > 30) continue
      const b = kit.box(2 + kit.rand() * 1.6, 1.3 + kit.rand() * 0.5, 1.5, i % 3 ? stone : light)
      b.rotation.y = kit.rand() * 0.6
      kit.add(b, x, z)
      kit.block(x, z, 1.7)
    }
    // Voi kéo đá trên con lăn
    const haul = [[8, 8, 0.02], [-10, -2, 0], [9, -8, 0.05], [-24, -16, 0]].map(([x = 0, z = 0]) => {
      const g = new three.Group()
      const e = kit.animal(x, z, { kind: 'elephant', rot: PI, rider: { ...dan, hold: 'staff' } })
      e.position.x = 0
      e.position.z = -3
      const block = kit.box(2.4, 1.5, 3.2, light)
      block.position.set(0, 0.45, 4.2)
      g.add(e, block)
      for (let k = 0; k < 4; k++) {
        const r = kit.cyl(0.2, 0.2, 3, '#7B5B3E', 7)
        r.rotation.z = PI / 2
        r.position.set(1.5, 0.22, 3 + k * 0.8)
        g.add(r)
      }
      for (const s of [-0.8, 0.8]) {
        const rope = kit.box(0.07, 0.07, 4.6, '#C9AE76')
        rope.position.set(s, 1.3, 0.8)
        g.add(rope)
      }
      kit.root.add(g)
      g.position.set(x, 0, z)
      return { g, z }
    })
    kit.crowd({ x: -34, z: -10, w: 26, d: 14 }, 60, { ...dan, hold: 'basket' }, { rot: 2.4, pose: 'walk' })
    kit.crowd({ x: 26, z: 14, w: 12, d: 18 }, 40, { top: '#A8845A', bottom: '#4A3B30', hat: 'turban', hold: 'staff' }, { rot: PI, pose: 'walk' })
    kit.crowd({ x: 54, z: -14, w: 26, d: 12 }, 60, { ...danXanh }, { rot: 2.8, pose: 'walk' })
    kit.crowd({ x: 0, z: -58, w: 60, d: 14 }, 90, linhDo, { pose: 'stand' })
    kit.stall(-19, 15, { rot: PI / 2, color: kit.theme.nhan })
    kit.stall(-20, 8, { rot: PI / 2, color: kit.theme.phu })
    kit.house(-34, 24, { kind: 'thatch', rot: 0.8 })
    kit.house(-24, 34, { kind: 'thatch', rot: 0.4 })
    kit.house(30, 34, { kind: 'thatch', rot: -0.5 })
    kit.house(0, -76, { kind: 'tile', s: 2.4 })
    kit.house(-30, -66, { kind: 'tile', s: 1.6 })
    kit.house(30, -66, { kind: 'tile', s: 1.6 })
    kit.field(-60, 18, 30, 34)
    kit.field(60, 24, 26, 30)
    kit.forest('bamboo', { x: 0, z: 54, w: 140, d: 18 }, 80)
    kit.forest('broad', { x: 0, z: -104, w: 240, d: 16 }, 70)
    for (const [x, z, s] of [[-80, -84, 1], [-56, -112, 1.2], [64, -106, 1.2], [92, -84, 1.1]] as const) kit.karst(x, z, { s })
    kit.range({ z: -155, n: 12, h: 36, color: '#8FA3A6', spread: 330 })

    // Hàng đá cuối cùng hạ xuống mặt thành
    const caps = Array.from({ length: 12 }, (_, i) => {
      const b = kit.box(4.4, 1.8, 3, i % 2 ? stone : light)
      kit.root.add(b)
      return { b, x: 29.5 + (i % 6) * 4.5 + (i > 5 ? 1.2 : 0), y: 3.4 + Math.floor(i / 6) * 1.8, i }
    })
    const flags = [-44, -30, -18, 18, 30, 42].map((x) => kit.flag(x, -31, { color: kit.theme.nhan, h: 14 }))
    const flagY = flags.map((g) => g.position.y)
    return (t, _dt, f) => {
      for (const c of caps) {
        const k = span(f, 0.05 + c.i * 0.05, 0.3 + c.i * 0.05)
        c.b.visible = k > 0
        c.b.position.set(c.x, c.y + (1 - k) * 9, -28)
      }
      for (const h of haul) h.g.position.z = h.z - 3.5 * f + Math.sin(t * 0.8 + h.z) * 0.08
      flags.forEach((g, i) => { g.position.y = flagY[i]! - 8 * (1 - span(f, 0.45 + i * 0.05, 0.75 + i * 0.05)) })
    }
  },
  finale: {
    title: 'Thành đá Tây Đô', line: 'Tòa thành còn mãi, triều Hồ chỉ tồn tại bảy năm.',
    from: [-30, 4, 8], to: [20, 15, 14], look: [11, 4, -30], seconds: 9,
  },
  poster: { from: [-20, 7, 9], look: [6, 5, -28] },
}

// ---------------------------------------------------------------- 1418
const lamSon1418: WorldSpec = {
  eventId: 'lam-son-1418',
  time: 'dawn',
  weather: 'mist',
  ground: 'forest',
  style: 'dong-ho',
  terrain: {
    hills: [
      { at: [-46, -8], r: 34, h: 17 }, { at: [46, -14], r: 34, h: 18 },
      { at: [-42, -58], r: 34, h: 20 }, { at: [44, -64], r: 34, h: 20 },
      { at: [-44, 36], r: 26, h: 9 }, { at: [46, 32], r: 26, h: 10 },
    ],
  },
  spawn: [0, 34],
  goal: 'Theo nghĩa quân vào ải Chi Lăng',
  npcs: [
    {
      id: 'co-hai-thuoc', name: 'Cô hái thuốc', at: [4, 24], look: danXanh,
      lines: ['Từ ngày Lê Lợi dựng cờ ở Lam Sơn, đã gần mười năm.', 'Giờ nghĩa quân mạnh lắm. Vào đây với tôi!'],
    },
    {
      id: 'nghia-binh-gia', name: 'Bác nghĩa binh', at: [-9, 11], rot: 0.4,
      look: { top: '#6E4A33', bottom: '#3E342C', hat: 'turban', hold: 'spear' },
      lines: ['Hồi đầu chúng tôi thiếu cơm, thiếu áo.', 'Nhờ dân đùm bọc, nghĩa quân càng đánh càng đông.'],
    },
    {
      id: 'nguoi-dan-duong', name: 'Người dẫn đường', at: [9, -2], rot: -0.5,
      look: { top: '#2C4A5E', bottom: '#26323A', hat: 'turban', hold: 'bow' },
      lines: ['Viện binh nhà Minh sắp qua lối hẹp này.', 'Hai bên núi cao, ở giữa chỉ một con đường.'],
      ask: {
        question: 'Ở địa thế này nên đánh thế nào?',
        options: [
          { text: 'Mai phục hai bên sườn núi', reply: 'Đúng ý tôi! Địch đông cũng khó xoay trong lối hẹp.', right: true },
          { text: 'Dàn quân giữa đồng trống', reply: 'Ở đây toàn núi mà. Hãy để núi rừng giúp ta.' },
        ],
      },
    },
    {
      id: 'linh-giu-co', name: 'Người lính giữ cờ', at: [-4, -17], rot: 0.1, look: linhDo,
      lines: ['Cờ này giương lên là quân mai phục xông ra.', 'Bạn nắm cán cờ cùng tôi nhé?'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 38], [2, 22], [-3, 8], [3, -6], [0, -24], [0, -110]], 5, '#A08C68')
    for (const [x, z, s] of [[-42, -36, 0.9], [44, -40, 1], [-62, -30, 1.4], [64, -38, 1.4], [-38, -88, 1.6], [40, -94, 1.6], [-70, 8, 1.1], [72, 4, 1.1], [-20, -128, 1.5], [26, -134, 1.7]] as const) kit.karst(x, z, { s })
    kit.range({ z: -160, n: 14, h: 46, color: '#7C8C94', spread: 330 })
    kit.forest('pine', { x: -44, z: 0, w: 34, d: 60 }, 70)
    kit.forest('pine', { x: 45, z: -4, w: 34, d: 60 }, 70)
    kit.forest('broad', { x: -44, z: -62, w: 34, d: 40 }, 40)
    kit.forest('broad', { x: 46, z: -66, w: 34, d: 40 }, 40)
    kit.forest('bamboo', { x: 0, z: 54, w: 120, d: 18 }, 70)
    for (const [x, z] of [[-14, 18], [13, 14], [-13, -4], [15, -14], [-12, -28], [14, -30]] as const) kit.rock(x, z, { s: 1.4 })
    kit.fire(-13, 13, { s: 0.6 })
    kit.crates(-15, 9, 4)
    kit.house(17, 27, { kind: 'thatch', rot: -0.9 })
    kit.animal(11, 9, { kind: 'horse', rot: 2.6 })
    kit.animal(-12, -12, { kind: 'elephant', rot: 2.7, rider: linhDo })

    // Quân mai phục trên sườn núi, tràn xuống khi cờ lên
    const left = [kit.crowd({ x: -25, z: -22, w: 12, d: 34 }, 110, linhNau, { rot: PI / 2, pose: 'fight' }), kit.crowd({ x: -25, z: -56, w: 12, d: 30 }, 100, linhDo, { rot: PI / 2, pose: 'fight' })]
    const right = [kit.crowd({ x: 25, z: -26, w: 12, d: 34 }, 110, linhDo, { rot: -PI / 2, pose: 'fight' }), kit.crowd({ x: 25, z: -62, w: 12, d: 30 }, 100, linhNau, { rot: -PI / 2, pose: 'fight' })]
    // Đoàn quân Minh kéo dài trong ải
    const minh = kit.crowd({ x: 0, z: -68, w: 7, d: 50 }, 190, dichXam, { pose: 'walk' })
    const minhZ = minh.position.z
    const sides = [...left.map((g) => ({ g, d: 1, x: g.position.x })), ...right.map((g) => ({ g, d: -1, x: g.position.x }))]

    // Đại kỳ
    const banner = new three.Group()
    kit.add(banner, -8, -21)
    kit.block(-8, -21, 0.8)
    const pole = kit.cyl(0.16, 0.26, 17, '#5E4630', 8)
    banner.add(pole)
    const geo = new three.PlaneGeometry(10, 6.5, 14, 6)
    geo.translate(5, 0, 0)
    const cloth = new three.Mesh(geo, kit.mat('#B8302C', { emissive: '#4A0E0C' }))
    cloth.castShadow = true
    const edge = new three.Mesh(new three.PlaneGeometry(10, 0.7, 14, 1).translate(5, -3.6, 0), kit.mat(kit.theme.nhan2))
    banner.add(cloth, edge)
    const wave = (m: THREE.Mesh, t: number) => {
      const p = m.geometry.getAttribute('position')
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin(p.getX(i) * 0.8 - t * 3.2) * 0.09 * p.getX(i))
      p.needsUpdate = true
      m.geometry.computeVertexNormals()
    }
    for (const [x, z] of [[-22, -12], [-24, -36], [-23, -58], [22, -16], [24, -42], [23, -62]] as const) kit.flag(x, z, { color: kit.theme.nhan, h: 8 })
    return (t, _dt, f) => {
      const up = span(f, 0, 0.3)
      cloth.position.y = 6 + 7.4 * up
      edge.position.y = 6 + 7.4 * up
      wave(cloth, t)
      wave(edge, t)
      const run = span(f, 0.25, 0.9)
      for (const s of sides) {
        s.g.position.x = s.x + s.d * 13 * run
      }
      minh.position.z = minhZ + 8 * span(f, 0, 0.3) - 12 * span(f, 0.45, 1)
    }
  },
  finale: {
    title: 'Cờ nghĩa giương cao', line: 'Chi Lăng, Xương Giang toàn thắng, đất nước sạch bóng quân Minh.',
    from: [7, 5, -4], to: [9, 14, -6], look: [-2, 5, -44], seconds: 9,
  },
  poster: { from: [10, 9, 0], look: [-4, 8, -40] },
}

// ---------------------------------------------------------------- 1460
const leThanhTong1460: WorldSpec = {
  eventId: 'le-thanh-tong-1460',
  time: 'day',
  weather: 'petals',
  ground: 'stone',
  style: 'dong-ho',
  spawn: [0, 34],
  goal: 'Tìm tên người đỗ trên bia đá',
  npcs: [
    {
      id: 'si-tu', name: 'Anh sĩ tử', at: [4, 24],
      look: { top: '#3F5F73', bottom: '#F1EADB', hat: 'turban', hold: 'scroll', robe: true },
      lines: ['Tôi đi bộ từ quê ra Thăng Long dự thi.', 'Nhà nghèo, nhưng học giỏi vẫn có thể làm quan.'],
    },
    {
      id: 'chi-ban-giay', name: 'Chị bán giấy bút', at: [-15, 13], rot: 0.7,
      look: { top: '#A62C2B', bottom: '#2F2A26', hat: 'non', hold: 'basket' },
      lines: ['Giấy tốt, mực thơm cho sĩ tử đây!', 'Luật mới còn che chở cả quyền lợi phụ nữ.'],
      ask: {
        question: 'Bộ luật nổi tiếng thời này tên là gì?',
        options: [
          { text: 'Luật Hồng Đức', reply: 'Đúng! Còn gọi là Quốc triều hình luật.', right: true },
          { text: 'Hình thư', reply: 'Đó là bộ luật thời Lý, ra đời trước lâu rồi.' },
        ],
      },
    },
    {
      id: 'tho-khac-bia', name: 'Bác thợ khắc bia', at: [11.5, 1], rot: -0.7,
      look: { top: '#8A6B4A', bottom: '#4A3B30', hat: 'turban', hold: 'staff' },
      lines: ['Từ năm 1484, tên Tiến sĩ được khắc vào đá.', 'Tôi gõ thật chậm, để nghìn năm sau còn đọc.'],
    },
    {
      id: 'thay-do', name: 'Thầy đồ', at: [-4, -14], rot: 0.1,
      look: { top: '#EFE6D2', bottom: '#EFE6D2', hat: 'turban', hold: 'scroll', robe: true },
      lines: ['Hôm nay triều đình vinh danh người đỗ đạt.', 'Bạn nghe trống chưa? Các tân khoa đang tới!'],
    },
  ],
  build(kit, three) {
    const brick = '#B5654A'
    kit.path([[0, 40], [0, -44]], 7, '#C98F6E')
    kit.path([[-22, 13], [22, 1]], 3, '#C98F6E')
    // Cổng và tường bao
    kit.gate(0, -26, { kind: 'van-mieu', s: 1.15 })
    kit.wall([-46, -26], [-12, -26], { kind: 'brick', h: 3 })
    kit.wall([12, -26], [46, -26], { kind: 'brick', h: 3 })
    kit.wall([-46, 44], [-46, -84], { kind: 'brick', h: 3 })
    kit.wall([46, 44], [46, -84], { kind: 'brick', h: 3 })
    // Hai hàng bia trên lưng rùa
    for (let i = 0; i < 7; i++) {
      const z = 20 - i * 6
      for (const side of [-1, 1]) {
        if (side > 0 && z === 2) continue
        if (side < 0 && Math.abs(z - 13) < 6) continue
        kit.stele(side * 15.5, z, { rot: side < 0 ? PI / 2 : -PI / 2, s: 1.15 })
        kit.stele(side * 21.5, z, { rot: side < 0 ? PI / 2 : -PI / 2, s: 1.15 })
      }
    }
    // Bia đang khắc
    kit.stele(15.5, 2, { rot: -PI / 2, s: 1.4 })
    kit.crates(20, 2, 3)
    kit.stall(-20, 14, { rot: PI / 2, color: kit.theme.nhan })
    // Điện thờ chính trên nền đá cao
    const base = kit.box(46, 1.6, 20, '#B9B0A0')
    kit.add(base, 0, -62)
    for (let i = 0; i < 4; i++) kit.add(kit.box(18, 1.6 - i * 0.4, 1, '#C6BEAE'), 0, -51.5 + i)
    kit.house(0, -63, { kind: 'tile', s: 3 }).position.y = 1.6
    kit.house(-34, -46, { kind: 'tile', s: 1.8, rot: PI / 2 })
    kit.house(34, -46, { kind: 'tile', s: 1.8, rot: -PI / 2 })
    kit.tower(-30, -84, { kind: 'pagoda', s: 1 })
    for (const x of [-6, 6]) for (const z of [30, 6, -20]) kit.lantern(x, z, { h: 3, color: '#FFC46B' })
    for (const x of [-20, -14, 14, 20]) kit.flag(x, -30, { color: x % 4 ? kit.theme.nhan2 : kit.theme.nhan, h: 11 })
    // Khán giả và quan viên
    const quan: Look = { top: '#A62C2B', bottom: '#A62C2B', hat: 'crown', robe: true, hold: 'scroll' }
    const siTu: Look = { top: '#3F5F73', bottom: '#F1EADB', hat: 'turban', robe: true, hold: 'scroll' }
    kit.crowd({ x: -18, z: -42, w: 16, d: 14 }, 50, siTu, { rot: 0, pose: 'stand' })
    kit.crowd({ x: 18, z: -42, w: 16, d: 14 }, 50, { ...siTu, top: '#5C7A6B' }, { rot: 0, pose: 'stand' })
    kit.crowd({ x: -9.5, z: 2, w: 4, d: 12 }, 20, danXanh, { rot: PI / 2, pose: 'cheer' })
    kit.crowd({ x: 9.5, z: 14, w: 4, d: 12 }, 20, dan, { rot: -PI / 2, pose: 'cheer' })
    kit.crowd({ x: -9.5, z: -13, w: 5, d: 11 }, 24, siTu, { rot: PI / 2, pose: 'cheer' })
    kit.crowd({ x: 9, z: -11, w: 5, d: 13 }, 26, { ...siTu, top: '#5C7A6B' }, { rot: -PI / 2, pose: 'cheer' })
    // Tân khoa rước về, có lọng che
    const parade = new three.Group()
    kit.root.add(parade)
    const adopt = (o: THREE.Object3D) => parade.add(o)
    adopt(kit.crowd({ x: 0, z: -52, w: 5, d: 12 }, 26, quan, { rot: 0, pose: 'walk' }))
    for (let i = 0; i < 4; i++) {
      const z = -40 - i * 4
      adopt(kit.animal(0, z, { kind: 'horse', rider: quan }))
      const parasol = new three.Group()
      parasol.add(kit.cyl(0.05, 0.05, 4.2, '#7B5B3E', 5))
      const top = kit.cone(1.4, 0.7, i % 2 ? '#D9A93F' : kit.theme.nhan, 10)
      top.position.y = 3.9
      parasol.add(top)
      parasol.position.set(1.5, 0, z)
      adopt(parasol)
      adopt(kit.person(1.9, z, { top: '#6E4A33', bottom: '#3E342C', hat: 'turban' }, { pose: 'walk' }))
    }
    for (const x of [-37, 37]) for (const z of [30, 8, -14]) kit.tree(x, z, { kind: 'broad', s: 1.6 })
    kit.forest('broad', { x: -62, z: -10, w: 26, d: 110 }, 50)
    kit.forest('broad', { x: 62, z: -10, w: 26, d: 110 }, 50)
    kit.forest('broad', { x: 0, z: 58, w: 130, d: 18 }, 46)
    kit.forest('broad', { x: 0, z: -100, w: 200, d: 22 }, 80)
    kit.range({ z: -155, n: 10, h: 22, color: '#9FB0A8', spread: 330 })
    for (const x of [-10, 10]) kit.add(kit.cyl(1.1, 0.8, 1.2, brick, 10), x, -48, 0)
    return (_t, _dt, f) => { parade.position.z = 26 * span(f, 0.05, 1) }
  },
  finale: {
    title: 'Ngày vinh danh tân khoa', line: 'Đại Việt trọng người tài, bước vào thời thịnh trị.',
    from: [16, 15, 10], to: [-5, 5, 10], look: [1, 3.5, -26], seconds: 9,
  },
  poster: { from: [-6, 7, 13], look: [5, 3, -24] },
}

export const scenes: WorldSpec[] = [bachDang938, doiDo1010, chongTong1077, nhaHo1400, lamSon1418, leThanhTong1460]
