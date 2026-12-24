import type * as THREE from 'three'
import type { Kit } from '../kit'
import type { Look, WorldSpec, XZ } from '../types'

const DA = '#A9744F' // da trần, nâu nắng
const DONG = '#8A6A35' // đồng
const GO = '#5B4330'

const ease = (x: number) => {
  const c = Math.min(1, Math.max(0, x))
  return c * c * (3 - 2 * c)
}

/** Đàn chim cánh dài, mỏ dài kiểu chim trên trống đồng. Trả về hàm cập nhật. */
function flock(kit: Kit, three: typeof THREE, n: number, color: string, s: number) {
  const birds = Array.from({ length: n }, (_, i) => {
    const g = new three.Group()
    const mat = kit.mat(color, { emissive: '#7A7464' })
    const tri = (pts: number[]) => {
      const geo = new three.BufferGeometry()
      geo.setAttribute('position', new three.Float32BufferAttribute(pts, 3))
      geo.computeVertexNormals()
      return new three.Mesh(geo, mat)
    }
    // Bay về +x: thân, mỏ và đuôi dài, hai cánh.
    const body = tri([1.7, 0, 0, 0, 0.12, 0.2, 0, 0.12, -0.2, -1.6, 0.05, 0.28, 0, 0.12, 0, -1.6, 0.05, -0.28])
    const left = tri([0.45, 0, 0, -0.45, 0, 0, -0.5, 0, 1.7])
    const right = tri([0.45, 0, 0, -0.45, 0, 0, -0.5, 0, -1.7])
    g.add(body, left, right)
    g.scale.setScalar(s * (0.8 + kit.rand() * 0.4))
    kit.root.add(g)
    // Đội hình chữ V nhiều lớp.
    const row = Math.floor(i / 2)
    const side = i % 2 ? 1 : -1
    return { g, left, right, dx: -row * 2.6 * s, dz: side * row * 1.9 * s, dy: kit.rand() * 2.5, p: kit.rand() * 6 }
  })
  return (t: number, x: number, y: number, z: number, heading = 0) => {
    const c = Math.cos(heading)
    const sn = Math.sin(heading)
    for (const b of birds) {
      b.g.position.set(x + b.dx * c + b.dz * sn, y + b.dy + Math.sin(t + b.p) * 0.5, z - b.dx * sn + b.dz * c)
      b.g.rotation.y = heading
      const flap = Math.sin(t * 4 + b.p) * 0.5
      b.left.rotation.x = -flap
      b.right.rotation.x = flap
    }
  }
}

/** Voi rừng cổ ngà dài. Tự dựng vì voi của kit có bành chiến. Đầu hướng +x. */
function wildHerd(kit: Kit, three: typeof THREE, herd: { x: number; z: number; s: number; p: number }[]) {
  const skin = kit.mat('#5F5750')
  const ivory = kit.mat('#EFE4C8')
  const ball = (sx: number, sy: number, sz: number, x: number, y: number, z: number) => new three.IcosahedronGeometry(1, 1).scale(sx, sy, sz).translate(x, y, z)
  const tube = (pts: [number, number, number][], r: number) =>
    new three.TubeGeometry(new three.CatmullRomCurve3(pts.map((v) => new three.Vector3(...v))), 8, r, 6)
  type Part = { geo: THREE.BufferGeometry; mat: THREE.Material; leg?: { x: number; ph: number } }
  const parts: Part[] = [
    { geo: ball(1.75, 1.15, 1, 0, 2.5, 0), mat: skin },
    { geo: ball(0.95, 1.05, 0.9, 1.1, 2.75, 0), mat: skin },
    { geo: ball(0.75, 0.85, 0.65, 2.25, 3.15, 0), mat: skin },
    { geo: ball(0.12, 0.65, 0.5, 1.95, 3.05, 0.75), mat: skin },
    { geo: ball(0.12, 0.65, 0.5, 1.95, 3.05, -0.75), mat: skin },
    { geo: tube([[2.8, 3, 0], [3.25, 2.2, 0], [3.2, 1.2, 0], [3.5, 0.6, 0]], 0.2), mat: skin },
    { geo: tube([[-1.65, 2.8, 0], [-2.05, 2, 0], [-2, 1.4, 0]], 0.06), mat: skin },
    ...[0.38, -0.38].map((z) => ({ geo: tube([[2.6, 2.6, z], [3.4, 1.9, z * 1.3], [4.4, 1.9, z * 1.4], [5, 2.4, z * 1.2]], 0.1), mat: ivory })),
    ...([[1.1, 0.5, 0], [1.1, -0.5, 3.1], [-1.1, 0.5, 4.4], [-1.1, -0.5, 1.3]] as const).map(([x, z, ph]) => ({
      geo: new three.CylinderGeometry(0.36, 0.33, 2, 7).translate(0, -1, z), mat: skin, leg: { x, ph },
    })),
  ]
  const meshes = parts.map((part) => {
    const m = new three.InstancedMesh(part.geo, part.mat, herd.length)
    m.castShadow = true
    m.frustumCulled = false
    kit.root.add(m)
    return m
  })
  const base = new three.Object3D()
  const joint = new three.Object3D()
  const out = new three.Matrix4()
  return (t: number, go: number) => {
    herd.forEach((h, i) => {
      const x = h.x + go
      base.position.set(x, kit.height(x, h.z) + Math.abs(Math.sin(t * 1.5 + h.p)) * 0.08, h.z)
      base.scale.setScalar(h.s)
      base.updateMatrix()
      parts.forEach((part, k) => {
        joint.position.set(part.leg?.x ?? 0, part.leg ? 2 : 0, 0)
        joint.rotation.z = part.leg ? Math.sin(t * 2.2 + h.p + part.leg.ph) * 0.3 : 0
        joint.updateMatrix()
        meshes[k]!.setMatrixAt(i, out.multiplyMatrices(base.matrix, joint.matrix))
      })
    })
    for (const m of meshes) m.instanceMatrix.needsUpdate = true
  }
}

// ---------------------------------------------------------------- An Khê

const LONG_THU: Look = { top: '#8F6846', bottom: '#BD8A60', hat: 'none' }

const nguoiCo: WorldSpec = {
  eventId: 'nguoi-co',
  time: 'dawn',
  weather: 'mist',
  ground: 'grass',
  style: 'dong-son',
  terrain: {
    rivers: [{ path: [[-140, -14], [-60, -24], [0, -30], [60, -26], [140, -40]], width: 17 }],
    hills: [
      { at: [-34, 14], r: 20, h: 6 },
      { at: [38, 6], r: 20, h: 5 },
      { at: [-60, -85], r: 38, h: 14 },
      { at: [55, -90], r: 42, h: 17 },
    ],
  },
  spawn: [0, 30],
  goal: 'Tìm người ghè đá bên sông Ba',
  npcs: [
    {
      id: 'khao-co',
      name: 'Cô khảo cổ',
      at: [4, 20],
      rot: -0.2,
      look: { top: '#C9B583', bottom: '#5C5A4A', hat: 'non', hold: 'scroll' },
      lines: ['Chào em! Ta đang ở An Khê, khoảng 800.000 năm trước.', 'Cảnh này do người nay hình dung từ những công cụ đá.', 'Em đi về phía sông Ba nhé!'],
    },
    {
      id: 'ghe-da',
      name: 'Người ghè đá',
      at: [-10, 8],
      rot: 0.6,
      look: { ...LONG_THU, hold: 'none' },
      lines: ['Cốc! Cốc! Đá cuội sông này cứng lắm.', 'Tôi ghè cả hai mặt để có lưỡi sắc.'],
      ask: {
        question: 'Nhờ đâu ta biết từng có người ở đây?',
        options: [
          { text: 'Công cụ đá', reply: 'Đúng! Vết ghè trên đá là dấu tay người.', right: true },
          { text: 'Chữ khắc', reply: 'Chưa đâu, thời này chưa có chữ viết.' },
          { text: 'Trống đồng', reply: 'Trống đồng ra đời muộn hơn rất nhiều.' },
        ],
      },
    },
    {
      id: 'hai-luom',
      name: 'Người hái lượm',
      at: [12, -1],
      rot: -0.4,
      look: { ...LONG_THU, hold: 'basket', top: '#A07850' },
      lines: ['Hôm nay có củ rừng và quả chín.', 'Chúng tôi đi theo nhóm, có gì cũng chia nhau.'],
    },
    {
      id: 'canh-song',
      name: 'Người canh bến sông',
      at: [-2, -13],
      rot: 0,
      look: { ...LONG_THU, hold: 'staff' },
      lines: ['Suỵt! Mặt đất đang rung.', 'Nhìn sang bờ kia, đàn voi lớn đang tới!'],
    },
  ],
  build(kit, three) {
    kit.path([[0, 34], [2, 20], [-8, 9], [10, 0], [0, -12]], 2.4, '#8C7B55')
    // Bãi ghè đá: đá cuội, mảnh tước, rìu tay
    for (let i = 0; i < 26; i++) {
      const p = kit.add(kit.cone(0.12 + kit.rand() * 0.2, 0.15 + kit.rand() * 0.2, i % 3 ? '#8B8880' : '#6E6A62', 5), -13.5 + kit.rand() * 5, 3.5 + kit.rand() * 3)
      p.rotation.y = kit.rand() * 6
    }
    const biface = (x: number, z: number, y: number) => {
      const m = kit.cone(0.32, 0.95, '#75716A', 5)
      m.scale.z = 0.4
      kit.add(m, x, z, y).rotation.set(0.25, 0.5, 0)
    }
    kit.rock(-14, 6, { s: 0.9 })
    biface(-12.2, 5.4, 0.1)
    biface(-11.2, 4.6, 0.1)
    for (const [x, z, s] of [[-18, 2, 1.6], [17, 9, 1.4], [20, -8, 1.8], [-20, -7, 1.5], [7, -14, 1], [-26, 26, 2], [24, 28, 1.8], [-9, 34, 1.2]] as const) kit.rock(x, z, { s })
    // Nhóm người
    kit.person(-13, 8, LONG_THU, { rot: 1.4, pose: 'kneel' })
    kit.person(-12, 10.5, { ...LONG_THU, child: true }, { rot: 2.4 })
    kit.person(14.5, 0.5, { ...LONG_THU, hold: 'basket' }, { rot: -1.2, pose: 'kneel' })
    kit.person(15, -3, { ...LONG_THU, child: true }, { rot: -0.6 })
    // Người thời đá cũ chỉ khoác da thú, không đổi màu áo theo từng người.
    for (const c of [kit.crowd({ x: 9, z: -13, w: 11, d: 3 }, 9, LONG_THU, { rot: Math.PI }), kit.crowd({ x: -13, z: -9, w: 9, d: 4 }, 7, LONG_THU, { rot: Math.PI })])
      c.children.forEach((m) => (m.userData.net = 'linh'))
    // Rừng bốn phía
    kit.forest('broad', { x: -34, z: 12, w: 24, d: 54 }, 48, { s: 1.4 })
    kit.forest('broad', { x: 36, z: 12, w: 24, d: 54 }, 48, { s: 1.4 })
    kit.forest('broad', { x: 0, z: 50, w: 100, d: 20 }, 50, { s: 1.6 })
    kit.forest('palm', { x: -40, z: -8, w: 24, d: 12 }, 12, { s: 1.2 })
    kit.forest('banana', { x: 30, z: -10, w: 18, d: 8 }, 14)
    kit.forest('broad', { x: 0, z: -92, w: 170, d: 26 }, 90, { s: 1.5 })
    kit.forest('palm', { x: 15, z: -72, w: 120, d: 10 }, 16, { s: 1.3 })
    kit.range({ z: -120, n: 9, h: 34, color: '#6E8583', spread: 260 })
    kit.range({ z: -155, n: 8, h: 58, color: '#93A5A6', spread: 340 })

    // Đàn voi cổ bên kia sông
    const walk = wildHerd(kit, three, Array.from({ length: 16 }, (_, i) => ({
      x: -(i % 8) * 9 - kit.rand() * 4,
      z: -47 - Math.floor(i / 8) * 11 - kit.rand() * 4,
      s: i % 4 === 3 ? 0.75 : 1.3 + kit.rand() * 0.5,
      p: kit.rand() * 6,
    })))
    const birds = flock(kit, three, 16, '#F2EBDC', 0.9)
    return (t, _dt, f) => {
      walk(t, 14 + Math.sin(t * 0.08) * 5 + f * 34)
      birds(t, f > 0 ? -45 + f * 65 : ((t * 5 + 130) % 260) - 130 + 5, 17 + f * 4, -40, 0.1)
    }
  },
  finale: {
    title: 'Bình minh của con người',
    line: 'Từ hòn đá ghè bên sông, câu chuyện dài của chúng ta bắt đầu.',
    from: [-16, 5, 4],
    to: [10, 13, 6],
    look: [2, 3, -48],
    seconds: 9,
  },
  poster: { from: [-9, 4.5, 3], look: [2, 4, -45] },
}

// ---------------------------------------------------------------- Văn Lang

const TRAI: Look = { top: '#B0693F', bottom: '#BD8A60', hat: 'feather' }
const GAI: Look = { top: '#9A4A30', bottom: '#5E3B2A', hat: 'feather' }

const vanLang: WorldSpec = {
  eventId: 'van-lang',
  time: 'day',
  weather: 'petals',
  ground: 'grass',
  style: 'dong-son',
  terrain: {
    rivers: [{ path: [[-150, -44], [-70, -34], [0, -31], [70, -36], [150, -52]], width: 28 }],
    hills: [
      { at: [-70, -90], r: 34, h: 12 },
      { at: [60, -95], r: 40, h: 14 },
    ],
  },
  spawn: [0, 32],
  goal: 'Theo tiếng trống ra bến sông',
  npcs: [
    {
      id: 'ban-nho',
      name: 'Bạn nhỏ trong chạ',
      at: [4, 23],
      rot: -0.2,
      look: { top: DA, bottom: '#7A4A2C', child: true, hat: 'feather' },
      lines: ['Bạn đến kịp hội mùa rồi!', 'Nước mình tên là Văn Lang, đứng đầu là Vua Hùng.', 'Đi theo tiếng trống với tớ nhé!'],
    },
    {
      id: 'tho-duc',
      name: 'Bác thợ đúc đồng',
      at: [-14, 11],
      rot: 0.7,
      look: { top: DA, bottom: '#3F332A', hat: 'turban' },
      lines: ['Đồng nóng chảy, rót nhanh vào khuôn!', 'Giữa mặt trống luôn là ngôi sao nhiều cánh.'],
      ask: {
        question: 'Ngôi sao giữa mặt trống gợi điều gì?',
        options: [
          { text: 'Mặt Trời', reply: 'Đúng! Người trồng lúa luôn quý nắng trời.', right: true },
          { text: 'Con thuyền', reply: 'Thuyền được khắc ở thân trống cơ.' },
          { text: 'Bông lúa', reply: 'Gần gũi đấy, nhưng hãy nhìn các tia sáng!' },
        ],
      },
    },
    {
      id: 'co-cay',
      name: 'Cô gái trồng lúa',
      at: [15, 0],
      rot: -0.6,
      look: { ...GAI, hold: 'basket' },
      lines: ['Lúa năm nay đầy sàn, nhà nào cũng gói bánh.', 'Tương truyền Thánh Gióng từng giúp Vua Hùng đánh giặc đấy!'],
    },
    {
      id: 'cheo-thuyen',
      name: 'Anh chèo thuyền',
      at: [-6, -12],
      rot: 0.2,
      look: { ...TRAI, hold: 'oar' },
      lines: ['Thuyền các chạ đã về đủ.', 'Nghe trống nổi lên là chúng tôi đua!'],
    },
  ],
  build(kit, three) {
    const { theme } = kit
    kit.path([[0, 36], [2, 22], [0, 12]], 3, '#A88F62')
    kit.path([[0, 12], [-13, 10]], 2, '#A88F62')
    kit.path([[6, 3], [14, 0]], 2, '#A88F62')
    kit.path([[0, -5], [-4, -13]], 2.6, '#A88F62')

    // Sân hội vẽ như mặt trống đồng: các vành tròn và ngôi sao 14 cánh
    const C: XZ = [0, 3]
    const flat = (geo: THREE.BufferGeometry, color: string, y: number) => {
      const m = new three.Mesh(geo.rotateX(-Math.PI / 2), kit.mat(color))
      m.receiveShadow = true
      kit.add(m, C[0], C[1], y)
    }
    flat(new three.CircleGeometry(9.5, 56), '#B79A68', 0.05)
    for (const [r, w, c] of [[9, 0.35, theme.nhan], [7.9, 0.2, DONG], [5.9, 0.25, theme.nhan], [4.7, 0.18, DONG]] as const) flat(new three.RingGeometry(r - w, r, 56), c, 0.08)
    const star = new three.Shape()
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2
      const r = i % 2 ? 1.5 : 4.2
      if (i) star.lineTo(Math.cos(a) * r, Math.sin(a) * r)
      else star.moveTo(r, 0)
    }
    flat(new three.ShapeGeometry(star), theme.nhan, 0.1)
    kit.drum(C[0], C[1], { s: 2 })
    kit.block(C[0], C[1], 1.8)

    // Vòng người múa quanh trống
    const dancers = Array.from({ length: 16 }, (_, i) => ({
      a: (i / 16) * Math.PI * 2,
      g: kit.person(C[0], C[1] + 7, i % 2 ? GAI : TRAI, { pose: 'cheer' }),
    }))

    // Trống nhỏ, lò đúc
    for (const x of [-5, 5]) {
      kit.drum(x, -9.5, { s: 1 })
      kit.person(x + 1.3, -9.2, TRAI, { rot: -1.4, pose: 'fight' })
    }
    kit.add(kit.cone(1.3, 2, '#7B5139', 8), -18, 9)
    kit.block(-18, 9, 1.5)
    kit.fire(-18, 9, { s: 0.8, y: 1.7 })
    kit.smoke(-18, 9, { s: 0.9, y: 2.6 })
    kit.drum(-16.5, 13.5, { s: 0.8 })
    kit.person(-16.3, 7, { top: DA, bottom: '#3F332A' }, { rot: -1.5, pose: 'kneel' })

    // Nhà sàn hai bên và sau lưng
    for (const [x, z, r, s] of [
      [-17, 23, 0.9, 1], [-29, 14, 1.3, 1.1], [-27, 1, 1.5, 1], [17, 22, -0.9, 1], [29, 12, -1.3, 1.1], [30, -2, -1.5, 1], [-13, 40, 2.6, 1.1], [13, 41, -2.6, 1.1], [-34, 30, 1.2, 1], [35, 30, -1.2, 1],
    ] as const) kit.house(x, z, { kind: 'stilt', rot: r, s })
    for (const [x, z] of [[-36, -62], [-18, -64], [2, -63], [20, -65], [38, -66]] as const) kit.house(x, z, { kind: 'stilt', s: 1.3 })
    kit.field(46, 8, 18, 40)
    kit.field(-48, 8, 18, 40)
    kit.animal(24, 6, { kind: 'buffalo', rot: -0.8 })
    kit.crates(18, 3, 4)

    // Người xem hội
    kit.crowd({ x: 14, z: -11.5, w: 20, d: 4 }, 42, GAI, { rot: Math.PI, pose: 'cheer' })
    kit.crowd({ x: -22, z: -11, w: 20, d: 4 }, 42, TRAI, { rot: Math.PI, pose: 'cheer' })
    kit.crowd({ x: 0, z: -53, w: 110, d: 7 }, 190, GAI, { pose: 'cheer' })
    for (let i = 0; i < 8; i++) kit.flag(-42 + i * 12, -51, { color: i % 2 ? theme.nhan : theme.nhan2, h: 7 })
    for (const x of [-11, 11]) kit.flag(x, -13.5, { color: theme.nhan, h: 8 })

    // Thiên nhiên
    kit.forest('palm', { x: 0, z: -70, w: 150, d: 10 }, 40, { s: 1.3 })
    kit.forest('bamboo', { x: -44, z: 32, w: 20, d: 30 }, 26, { s: 1.2 })
    kit.forest('bamboo', { x: 45, z: 34, w: 20, d: 26 }, 26, { s: 1.2 })
    kit.forest('broad', { x: 0, z: 56, w: 110, d: 16 }, 44, { s: 1.4 })
    kit.forest('banana', { x: -24, z: 30, w: 8, d: 8 }, 7)
    kit.forest('banana', { x: 24, z: 31, w: 8, d: 8 }, 7)
    for (const [x, z, s] of [[-78, -98, 1.3], [-52, -108, 1.6], [70, -100, 1.5], [96, -92, 1.2]] as const) kit.karst(x, z, { s })
    kit.range({ z: -145, n: 9, h: 48, color: '#56756C', spread: 320 })

    // Đoàn thuyền đua
    const boats = Array.from({ length: 12 }, (_, i) => {
      const lane = i % 4
      const g = kit.boat(0, -24, { kind: 'longboat', rot: Math.PI / 2, s: 1.15, crew: 10 })
      return { g, x: -Math.floor(i / 4) * 24 - lane * 5 + 8, z: -22.5 - lane * 5.6, v: 0.9 + kit.rand() * 0.25 }
    })
    const birds = flock(kit, three, 26, '#FBF5E6', 1.1)

    return (t, _dt, f) => {
      const spin = t * 0.12
      for (const d of dancers) {
        const a = d.a + spin
        const x = C[0] + Math.cos(a) * 6.9
        const z = C[1] + Math.sin(a) * 6.9
        d.g.position.set(x, kit.height(x, z) + 0.1 + Math.abs(Math.sin(t * 3 + d.a * 8)) * 0.18, z)
        d.g.rotation.y = -a
      }
      for (const b of boats) {
        b.g.position.x = b.x + Math.sin(t * 0.3 + b.z) * 1.2 + f * 46 * b.v
        b.g.position.z = b.z
      }
      birds(t, f > 0 ? -50 + ease(f) * 75 : ((t * 4 + 140) % 270) - 130, 19, -44, 0.05)
    }
  },
  finale: {
    title: 'Hội nước Văn Lang',
    line: 'Tiếng trống đồng gọi các chạ về chung một nhà nước đầu tiên.',
    from: [-20, 7, 14],
    to: [14, 20, 20],
    look: [0, 2, -32],
    seconds: 10,
  },
  poster: { from: [9, 10, 20], look: [-2, 2, -26] },
}

// ---------------------------------------------------------------- Âu Lạc

const TAM: XZ = [0, -62] // giữa thành nội
/** Điểm trên vòng thành, a = 0 là chính nam (+z). Vòng méo nhẹ như thành thật, không xoáy ốc. */
const ring = (r: number, a: number): XZ => {
  const k = r * (1 + 0.05 * Math.sin(3 * a))
  return [TAM[0] + Math.sin(a) * k, TAM[1] + Math.cos(a) * k]
}
const loop = (r: number, n: number): XZ[] => Array.from({ length: n + 1 }, (_, i) => ring(r, (i / n) * Math.PI * 2))

const LINH: Look = { top: '#A5563A', bottom: '#BD8A60', hat: 'feather', hold: 'bow' }
const GIAO: Look = { ...LINH, hold: 'spear' }

const auLac: WorldSpec = {
  eventId: 'au-lac',
  time: 'dusk',
  weather: 'clear',
  ground: 'grass',
  style: 'dong-son',
  terrain: {
    rivers: [
      { path: loop(70.5, 28), width: 8 },
      { path: loop(38.5, 22), width: 7 },
    ],
    hills: [
      { at: [19, -13], r: 8.5, h: 5 },
      { at: TAM, r: 26, h: 4 },
    ],
  },
  spawn: [0, 33],
  goal: 'Vào thành Cổ Loa tìm nỏ mạnh',
  npcs: [
    {
      id: 'ganh-dat',
      name: 'Chị gánh đất',
      at: [2, 23],
      rot: 0,
      look: { top: '#8C4A2F', bottom: '#4F3527', hat: 'non', hold: 'basket' },
      lines: ['Đào hào tới đâu, chúng tôi đắp lũy tới đó.', 'Ba vòng thành, vòng nào cũng có hào nước.', 'Qua cầu đi, chú lính gác đang chờ!'],
    },
    {
      id: 'linh-cong',
      name: 'Người lính gác cổng',
      at: [1.8, -10],
      rot: -0.2,
      look: GIAO,
      lines: ['Quân Triệu đã mấy lần phải rút lui.', 'Nay họ xin giảng hòa. Tôi vẫn thấy lo.'],
      ask: {
        question: 'Giặc xin hòa, ta nên làm gì?',
        options: [
          { text: 'Vẫn canh phòng', reply: 'Phải! Thành cao đến mấy cũng cần cảnh giác.', right: true },
          { text: 'Bỏ gác về nhà', reply: 'Nguy lắm! Lơ là là mất thành.' },
          { text: 'Khoe hết bí mật nỏ', reply: 'Chớ! Lộ bí mật thì nỏ mạnh cũng vô ích.' },
        ],
      },
    },
    {
      id: 'tho-no',
      name: 'Bác thợ làm nỏ',
      at: [-16, -10],
      rot: 0.8,
      look: { top: DA, bottom: '#3F332A', hat: 'turban' },
      lines: ['Mũi tên đồng ba cạnh, đúc hàng vạn chiếc.', 'Tương truyền thần Kim Quy tặng vua móng làm lẫy nỏ.'],
    },
    {
      id: 'linh-u',
      name: 'Cô lính trên ụ đất',
      at: [19, -13],
      rot: 0,
      look: LINH,
      lines: ['Từ đây thấy cả ba vòng thành.', 'Lửa hiệu cháy là mọi tay nỏ vào vị trí!'],
    },
  ],
  build(kit, three) {
    const { theme } = kit
    const DAT = '#8A6B48'
    kit.path([[0, 38], [0, 17]], 4, DAT)
    kit.path([[0, 0], [0, -15]], 4, DAT)
    kit.path([[0, -6], [-14, -9]], 2.4, DAT)
    kit.path([[0, -8], [14, -12]], 2.4, DAT)
    kit.bridge([0, 17], [0, 0.5], { width: 5, kind: 'wood' })
    kit.bridge([0, -15.5], [0, -31], { width: 4.5, kind: 'wood' })

    // Ba vòng thành khép kín: ngoại, trung, nội
    const rampart = (r: number, n: number, h: number, gap: number) => {
      const pts: XZ[] = [ring(r, gap)]
      for (let i = 1; i < n; i++) pts.push(ring(r, (i / n) * Math.PI * 2))
      pts.push(ring(r, -gap))
      for (let i = 1; i < pts.length; i++) kit.wall(pts[i - 1]!, pts[i]!, { kind: 'earth', h })
      return pts
    }
    const ngoai = rampart(62, 20, 4.5, 0.075)
    const trung = rampart(30, 14, 5.5, 0.18)
    const [cx, cz] = TAM
    const noi: XZ[] = [[cx + 3, cz + 13], [cx + 17, cz + 13], [cx + 17, cz - 12], [cx - 17, cz - 12], [cx - 17, cz + 13], [cx - 3, cz + 13]]
    for (let i = 1; i < noi.length; i++) kit.wall(noi[i - 1]!, noi[i]!, { kind: 'earth', h: 5 })

    // Cổng gỗ tự dựng
    const cong = (z: number, w: number, h: number) => {
      for (const s of [-1, 1]) {
        kit.add(kit.box(1.1, h, 1.6, GO), s * w, z)
        kit.block(s * w, z, 1)
      }
      kit.add(kit.box(w * 2 + 3, 0.6, 2.6, GO), 0, z, h - 0.6)
      const mai = kit.cone(w * 1.25, 2.6, '#7C6238', 4)
      mai.rotation.y = Math.PI / 4
      mai.scale.z = 0.7
      kit.add(mai, 0, z, h)
    }
    cong(0, 4, 6.5)
    cong(-32, 3.6, 7)
    cong(cz + 13, 3, 6.5)
    for (const x of [-10, 10]) kit.tower(x, -3.6, { kind: 'watch', s: 0.9 })

    // Cung điện gỗ mái cong nhiều tầng giữa thành nội
    kit.add(kit.box(18, 1.6, 12, '#7A5C3E'), cx, cz)
    kit.add(kit.box(13, 5, 8, '#6B3F2A'), cx, cz, 1.6)
    for (const [w, y, h] of [[13, 6.2, 4.2], [8.5, 9.6, 5]] as const) {
      const roof = kit.cone(w, h, '#6E5230', 4)
      roof.rotation.y = Math.PI / 4
      const g = new three.Group()
      g.add(roof)
      g.scale.z = 0.72
      kit.add(g, cx, cz, y)
    }
    for (const s of [-1, 1]) {
      const horn = kit.cone(0.5, 4, DONG, 5)
      kit.add(horn, cx + s * 0.9, cz, 13.4).rotation.z = -s * 0.7
      kit.flag(cx + s * 11, cz + 8, { color: theme.nhan, h: 11 })
      kit.house(cx + s * 11.5, cz - 4, { kind: 'stilt', rot: -s * 0.6, s: 0.9 })
    }
    kit.drum(cx, cz + 9, { s: 1.4 })

    // Xưởng nỏ
    kit.house(-25, -17, { kind: 'thatch', rot: 1.1 })
    kit.add(kit.box(3, 0.8, 1.1, GO), -18, -12.2)
    kit.block(-18, -12.2, 1.6)
    const crossbow = (x: number, z: number, y: number, s: number, rot: number) => {
      const g = new three.Group()
      g.add(kit.box(0.16, 0.16, 1.8, GO))
      for (const e of [-1, 1]) {
        const arm = kit.box(1.1, 0.12, 0.14, '#8A6A45')
        arm.position.set(e * 0.5, 0.04, 0.6)
        arm.rotation.y = e * 0.35
        g.add(arm)
      }
      const lay = kit.box(0.2, 0.22, 0.3, DONG)
      lay.position.set(0, 0.1, -0.4)
      g.add(lay)
      g.scale.setScalar(s)
      g.rotation.y = rot
      return kit.add(g, x, z, y)
    }
    crossbow(-18.6, -12.2, 0.85, 0.8, 0.5)
    crossbow(-17.4, -12.2, 0.85, 0.8, -0.4)
    // Nỏ lớn trên giá, chĩa ra ngoài thành
    for (const [x, z] of [[-6.5, -5.5], [6.5, -5.5]] as const) {
      kit.add(kit.box(0.5, 1.2, 0.5, GO), x, z)
      crossbow(x, z, 1.2, 2, 0).rotation.x = -0.35
      kit.block(x, z, 1.4)
    }
    for (let i = 0; i < 14; i++) kit.add(kit.cone(0.07, 0.5, DONG, 3), -19.2 + (i % 7) * 0.4, -14 - Math.floor(i / 7) * 0.4)
    kit.add(kit.cone(1, 1.6, '#7B5139', 8), -13, -14)
    kit.block(-13, -14, 1.2)
    kit.fire(-13, -14, { s: 0.6, y: 1.3 })
    kit.person(-19.5, -10.5, { top: DA, bottom: '#3F332A' }, { rot: 2.6, pose: 'kneel' })
    kit.crates(-21, -16, 4)

    // Lính trên mặt thành, quân trong thành, dân đắp lũy
    const guards = [...ngoai.slice(0, 4), ...ngoai.slice(-4)]
    for (const [x, z] of guards) kit.person(x, z, LINH, { s: 1.1 }).position.y = 4.5
    for (const [x, z] of [...trung.slice(0, 4), ...trung.slice(-4)]) kit.person(x, z, GIAO, { s: 1.1 }).position.y = kit.height(x, z) + 5.5
    const troops = [-1, 1].map((s) => ({ s, g: kit.crowd({ x: s * 9, z: -39, w: 9, d: 7 }, 36, GIAO) }))
    for (const i of [1, 2, 19, 20]) {
      const [a, b] = [ngoai[i - 1]!, ngoai[i]!]
      const w = Math.hypot(b[0] - a[0], b[1] - a[1])
      const g = kit.crowd({ x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, w: w - 2, d: 0.9 }, 14, LINH)
      g.position.y = 4.5
      g.rotation.y = Math.atan2(a[1] - b[1], b[0] - a[0])
    }
    kit.crowd({ x: -26, z: 23, w: 20, d: 7 }, 26, { top: DA, bottom: '#4F3527', hat: 'non', hold: 'basket' }, { rot: Math.PI, pose: 'walk' })
    kit.crowd({ x: 27, z: 23, w: 20, d: 7 }, 26, { top: '#8C4A2F', bottom: '#4F3527', hat: 'non', hold: 'basket' }, { rot: Math.PI, pose: 'walk' })
    kit.boat(-15, 6.8, { kind: 'sampan', rot: Math.PI / 2, crew: 1 })
    kit.boat(17, 6.5, { kind: 'longboat', rot: Math.PI / 2, crew: 6, s: 0.8 })

    // Làng và đồng ruộng bốn phía
    for (const [x, z, r] of [[-22, 34, 0.8], [22, 35, -0.8], [-34, 40, 1], [35, 41, -1], [-30, -26, 0.7], [31, -28, -0.7], [-44, -40, 1.2], [45, -42, -1.2]] as const) kit.house(x, z, { kind: 'stilt', rot: r })
    kit.field(-60, 34, 34, 26)
    kit.field(60, 34, 34, 26)
    kit.animal(13, 29, { kind: 'elephant', rot: -0.9, s: 1.2, rider: GIAO })
    kit.forest('bamboo', { x: 0, z: 56, w: 120, d: 14 }, 46, { s: 1.3 })
    kit.forest('palm', { x: -46, z: -14, w: 10, d: 30 }, 12)
    kit.forest('palm', { x: 46, z: -14, w: 10, d: 30 }, 12)
    kit.forest('broad', { x: 0, z: -146, w: 220, d: 18 }, 80, { s: 1.7 })
    kit.range({ z: -165, n: 9, h: 46, color: '#7C6A6B', spread: 340 })

    // Lửa hiệu lan từ thành ngoại vào thành nội
    const beacons = [...[ngoai[0]!, ngoai[20]!, ngoai[2]!, ngoai[18]!, ngoai[4]!, ngoai[16]!].map((p) => ({ p, y: 4.6 })), ...[trung[2]!, trung[12]!, trung[4]!, trung[10]!].map((p) => ({ p, y: 5.6 })), { p: noi[1]!, y: 5.1 }, { p: noi[4]!, y: 5.1 }].map(({ p, y }, i) => {
      kit.add(kit.cyl(0.9, 0.6, 0.7, '#4A3A2C'), p[0], p[1], y)
      const g = kit.fire(p[0], p[1], { s: 1.7, y: y + 0.6 })
      g.visible = false
      return { g, at: 0.04 + i * 0.035 }
    })

    // Loạt tên bắn qua hào
    const N = 260
    const tip = new three.ConeGeometry(0.1, 2.6, 4).rotateX(Math.PI / 2)
    const arrows = new three.InstancedMesh(tip, kit.mat('#E7C98A', { emissive: '#7A4A18' }), N)
    arrows.frustumCulled = false
    arrows.visible = false
    kit.root.add(arrows)
    const seeds = Array.from({ length: N }, () => ({ x: (kit.rand() - 0.5) * 60, d: kit.rand() * 0.14 + Math.floor(kit.rand() * 3) * 0.17, v: 0.85 + kit.rand() * 0.3 }))
    const o = new three.Object3D()

    return (_t, _dt, f) => {
      for (const b of beacons) b.g.visible = f > b.at
      const march = ease(f / 0.6) * 4
      for (const t of troops) t.g.position.z = -39 + march
      arrows.visible = f > 0.3 && f < 1
      if (!arrows.visible) return
      seeds.forEach((s, i) => {
        const k = (f - 0.32 - s.d) / 0.24
        const on = k > 0 && k < 1
        o.position.set(s.x * (1 + k * 0.15), 5 + 60 * s.v * k * (1 - k) - 5 * k, -2 + 85 * s.v * k)
        o.rotation.set(-Math.atan2(60 * (1 - 2 * k) - 5, 85), 0, 0)
        o.scale.setScalar(on ? 1 : 0)
        o.updateMatrix()
        arrows.setMatrixAt(i, o.matrix)
      })
      arrows.instanceMatrix.needsUpdate = true
    }
  },
  finale: {
    title: 'Lửa hiệu trên Loa thành',
    line: 'Thành cao, nỏ mạnh, nhưng mất cảnh giác thì mất nước.',
    from: [34, 13, 34],
    to: [0, 36, 34],
    look: [0, 2, -42],
    seconds: 10,
  },
  poster: { from: [16, 26, 32], look: [0, 1, -36] },
}

export const scenes: WorldSpec[] = [nguoiCo, vanLang, auLac]
