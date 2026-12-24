import * as THREE from 'three'
import type { EraTheme } from '../content/themes'
import { WATER_Y, groundHeight, type Kit } from './kit'
import type { WorldSpec } from './types'

const MOOD = {
  dawn: { top: '#5f82a8', horizon: '#f4cda2', sun: '#ffd3a0', power: 2.6, sky: 1.1, dir: [-60, 26, -70], water: '#5f8590' },
  day: { top: '#4f8bb8', horizon: '#dce7e4', sun: '#fff1d6', power: 3, sky: 1.35, dir: [50, 70, 40], water: '#4d8489' },
  dusk: { top: '#37355c', horizon: '#ec8f55', sun: '#ff9a58', power: 2.7, sky: 0.95, dir: [55, 20, -75], water: '#5a5f78' },
  night: { top: '#0a1226', horizon: '#2b4766', sun: '#a9c3f0', power: 1.7, sky: 0.8, dir: [-45, 50, -60], water: '#1f3b52' },
} as const

const GROUND = {
  grass: ['#7f9560', '#93a56c', '#6c8252'],
  mud: ['#8d7a5a', '#9c8a66', '#7b694c'],
  sand: ['#d3bd8d', '#deca9d', '#c4ac7b'],
  stone: ['#a39d8f', '#b2ac9e', '#8f897c'],
  forest: ['#566a42', '#65794c', '#485a38'],
} as const

const mix = (a: string, b: string, t: number) => new THREE.Color(a).lerp(new THREE.Color(b), t)

function noise(x: number, z: number) {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453
  return s - Math.floor(s)
}

const NOISE = `
  float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
  float vs(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
    return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }`
type Shader = Parameters<THREE.Material['onBeforeCompile']>[0]
const worldPos = (s: Shader) => {
  s.vertexShader = 'varying vec3 vW;\n' + s.vertexShader.replace('#include <project_vertex>', '#include <project_vertex>\nvW = (modelMatrix * vec4(transformed, 1.0)).xyz;')
}

/** Mặt đất loang màu mịn từng điểm ảnh thay vì từng ô tam giác. */
function grain(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (s) => {
    worldPos(s)
    s.fragmentShader = 'varying vec3 vW;' + NOISE + '\n' + s.fragmentShader.replace(
      '#include <color_fragment>',
      `#include <color_fragment>
      float far = exp(-distance(vW, cameraPosition) * 0.03);
      float g1 = vs(vW.xz * 0.35) * 0.6 + vs(vW.xz * 1.1) * 0.4;
      float g2 = vs(vW.xz * 5.0) * 0.5 + vs(vW.xz * 13.0) * 0.5;
      diffuseColor.rgb *= 0.86 + 0.24 * g1 + (g2 - 0.5) * 0.13 * far;`,
    )
  }
}

/** Gợn nước li ti, càng xa càng phẳng để không nhấp nháy. */
function ripple(s: Shader) {
  worldPos(s)
  s.fragmentShader = 'varying vec3 vW; uniform float wt;' + NOISE + `
    float hw(vec2 p){ return vs(p * vec2(0.4, 0.75) + vec2(wt * 0.3, wt * 0.12)) + 0.45 * vs(p * vec2(0.9, 1.5) - vec2(wt * 0.3, -wt * 0.4)) + 0.13 * vs(p * 2.6 + vec2(-wt * 0.5, wt * 0.4)); }\n` +
    s.fragmentShader.replace(
      '#include <normal_fragment_maps>',
      `float dw = distance(vW, cameraPosition);
      float aw = 0.36 * exp(-dw * 0.032) + 0.015;
      float h0 = hw(vW.xz);
      vec3 nw = normalize(vec3((h0 - hw(vW.xz + vec2(0.18, 0.0))) * aw * 2.4, 1.0, (h0 - hw(vW.xz + vec2(0.0, 0.18))) * aw * 2.4));
      normal = normalize((viewMatrix * vec4(nw, 0.0)).xyz);`,
    )
}

/** Trời, nắng, sương, mặt đất, mặt nước và hạt bay trong không khí. */
export function buildEnvironment(scene: THREE.Scene, spec: WorldSpec, theme: EraTheme, kit: Kit, renderer: THREE.WebGLRenderer) {
  const fine = kit.quality === 'dep'
  const m = MOOD[spec.time]
  const later = spec.timeTo ? MOOD[spec.timeTo] : null
  const night = spec.time === 'night'
  const horizon = mix(m.horizon, night ? theme.nhan2 : theme.nen, night ? 0.12 : 0.28)
  const sunDir = new THREE.Vector3(...m.dir).normalize()
  const misty = spec.weather === 'mist'

  scene.fog = new THREE.Fog(horizon, misty ? 18 : 45, misty ? 130 : 230)

  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(420, 32, 20),
    new THREE.ShaderMaterial({
      side: THREE.BackSide,
      depthWrite: false,
      fog: false,
      uniforms: {
        top: { value: new THREE.Color(m.top) },
        low: { value: horizon },
        sun: { value: new THREE.Color(m.sun) },
        dir: { value: sunDir },
        night: { value: night ? 1 : 0 },
        wt: { value: 0 },
        soft: { value: fine && !night ? (spec.weather === 'mist' || spec.weather === 'rain' ? 0.45 : 0.8) : 0 },
      },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 d; uniform vec3 top, low, sun, dir; uniform float night, wt, soft;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
          return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
        float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int k = 0; k < 5; k++) { s += a * vn(p); p = p * 2.03 + 17.1; a *= 0.5; } return s; }
        void main(){
          vec3 n = normalize(d);
          vec3 c = mix(low, top, pow(clamp(n.y * 1.25, 0.0, 1.0), 0.6));
          float a = max(dot(n, dir), 0.0);
          c += sun * (pow(a, 12.0) * 0.22 + smoothstep(0.9975, 0.9985, a) * 0.9);
          if (soft > 0.0 && n.y > 0.02) {
            vec2 q = n.xz / (n.y + 0.12) * 1.3 + wt * 0.008;
            float cl = smoothstep(0.48, 0.78, fbm(q + fbm(q * 0.7) * 0.6));
            vec3 lit = mix(low, vec3(1.0), 0.45) + sun * 0.12 * pow(a, 3.0);
            c = mix(c, lit, cl * soft * smoothstep(0.03, 0.28, n.y));
          }
          vec2 gp = vec2(atan(n.z, n.x) * 90.0, n.y * 130.0);
          vec2 g = floor(gp);
          c += night * step(0.9965, h(g)) * smoothstep(0.32, 0.1, distance(fract(gp), vec2(0.5))) * smoothstep(0.08, 0.4, n.y) * 0.75;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  if (spec.style) sky.userData.sky = sunDir
  scene.add(sky)

  // Mức Đẹp có thêm ánh sáng phản chiếu từ trời nên giảm bớt đèn trời.
  const dim = fine ? 1.05 : 1.5
  const hemi = new THREE.HemisphereLight(mix(m.top, '#ffffff', 0.45), mix(GROUND[spec.ground][0], '#000000', 0.2), m.sky * dim)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(m.sun, m.power)
  sun.castShadow = fine
  sun.shadow.mapSize.set(3072, 3072)
  sun.shadow.radius = 2.2
  const cam = sun.shadow.camera
  cam.left = cam.bottom = -48
  cam.right = cam.top = 48
  cam.near = 10
  cam.far = 260
  sun.shadow.bias = -0.0006
  sun.shadow.normalBias = 0.05
  scene.add(sun, sun.target)

  // Mặt đất
  const size = 380
  const geo = new THREE.PlaneGeometry(size, size, fine ? 300 : 110, fine ? 300 : 110).rotateX(-Math.PI / 2)
  const pos = geo.attributes.position as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)
  const [a, b, c] = GROUND[spec.ground].map((h) => new THREE.Color(h)) as [THREE.Color, THREE.Color, THREE.Color]
  const bank = new THREE.Color('#a8946c')
  const col = new THREE.Color()
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i)
    const z = pos.getZ(i)
    const y = groundHeight(spec, x, z)
    pos.setY(i, y)
    const patch = Math.sin(x * 0.09) * Math.cos(z * 0.07) * 0.5 + 0.5
    col.copy(a).lerp(b, patch).lerp(c, noise(x, z) * 0.55)
    if (y < -0.12) col.lerp(bank, Math.min(1, -y))
    colors.set([col.r, col.g, col.b], i * 3)
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  const earth = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: !fine, roughness: 1 })
  if (fine) grain(earth)
  const ground = new THREE.Mesh(geo, earth)
  geo.computeVertexNormals()
  ground.receiveShadow = true
  ground.userData.net = 'dat'
  scene.add(ground)

  // Mặt nước
  const waves = { value: 0 }
  let sea: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null
  if (spec.terrain?.water || spec.terrain?.rivers?.length || spec.terrain?.seaBeyondZ !== undefined) {
    const mat = new THREE.MeshStandardMaterial({ color: mix(m.water, theme.phu, 0.2), flatShading: !fine, roughness: fine ? (night ? 0.4 : 0.16) : night ? 0.6 : 0.34, metalness: night ? 0.05 : 0.2, transparent: true, opacity: 0.93 })
    mat.onBeforeCompile = (s) => {
      s.uniforms.wt = waves
      s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed = position; transformed.y += sin(position.x * 0.45 + wt * 1.1) * 0.09 + sin(position.z * 0.6 - wt * 0.9 + position.x * 0.2) * 0.09;',
      )
      if (fine) ripple(s)
    }
    const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, fine ? 230 : 90, fine ? 230 : 90).rotateX(-Math.PI / 2), mat)
    water.position.y = WATER_Y
    water.receiveShadow = true
    water.userData.net = 'nuoc'
    scene.add(water)
    sea = water
  }

  // Mây trôi
  const clouds = new THREE.Group()
  if (!night) {
    const cm = new THREE.MeshBasicMaterial({ color: mix(m.horizon, '#ffffff', 0.6), transparent: true, opacity: 0.55, fog: false })
    for (let i = 0; i < 9; i++) {
      const g = new THREE.Group()
      for (let k = 0; k < 4; k++) {
        const puff = new THREE.Mesh(new THREE.IcosahedronGeometry(7 + kit.rand() * 8, 1), cm)
        puff.position.set((k - 1.5) * 11, kit.rand() * 3, kit.rand() * 6)
        puff.scale.y = 0.32
        g.add(puff)
      }
      const ang = (i / 9) * Math.PI * 2
      g.position.set(Math.cos(ang) * 210, 72 + kit.rand() * 45, Math.sin(ang) * 210)
      g.rotation.y = -ang + Math.PI / 2
      if (!fine && !spec.style) clouds.add(g)
    }
    scene.add(clouds)
  }

  // Hạt bay
  const kind = spec.weather ?? 'clear'
  const P = {
    clear: { n: 90, color: '#fff6dc', size: 0.07, vy: 0.08, vx: 0.25, op: 0.6 },
    mist: { n: 120, color: '#ffffff', size: 0.09, vy: 0.05, vx: 0.4, op: 0.5 },
    rain: { n: 1100, color: '#cfe0ea', size: 0.07, vy: -19, vx: -2, op: 0.6 },
    embers: { n: 260, color: '#ffab4a', size: 0.12, vy: 1.3, vx: 0.8, op: 0.95 },
    petals: { n: 260, color: '#f2a3b0', size: 0.17, vy: -0.9, vx: 0.9, op: 0.95 },
  }[kind]
  if (!fine) P.n = Math.ceil(P.n / 2)
  const pts = new Float32Array(P.n * 3)
  for (let i = 0; i < pts.length; i += 3) pts.set([(kit.rand() - 0.5) * 60, kit.rand() * 18, (kit.rand() - 0.5) * 60], i)
  const pg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3))
  const dot = new THREE.PointsMaterial({ color: P.color, size: P.size, transparent: true, opacity: P.op, depthWrite: false })
  dot.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= smoothstep(0.5, 0.3, distance(gl_PointCoord, vec2(0.5)));')
  }
  const points = new THREE.Points(pg, dot)
  points.frustumCulled = false
  scene.add(points)

  // Đổi giờ trong ngày: pha dần màu trời, nắng, nước từ giờ đầu tới giờ cuối.
  const u = (sky.material as THREE.ShaderMaterial).uniforms
  const horizon2 = later && mix(later.horizon, theme.nen, 0.28)
  const horizon1 = horizon.clone()
  const water1 = sea?.material.color.clone()
  const water2 = later && mix(later.water, theme.phu, 0.2)
  const sun1 = sunDir.clone()
  const sun2 = later && new THREE.Vector3(...later.dir).normalize()
  let shown = 0

  // Ánh sáng và phản chiếu lấy từ chính bầu trời.
  const pmrem = fine && !spec.style ? new THREE.PMREMGenerator(renderer) : null
  let glow: THREE.WebGLRenderTarget | null = null
  let glowAt = -1
  const reflect = (k: number) => {
    if (!pmrem || Math.abs(k - glowAt) < 0.12) return
    glowAt = k
    const box = new THREE.Scene()
    box.add(new THREE.Mesh(sky.geometry, sky.material))
    glow?.dispose()
    glow = pmrem.fromScene(box, 0, 1, 1000)
    scene.environment = glow.texture
    scene.environmentIntensity = night ? 0.5 : 0.55
  }
  reflect(0)
  const setHour = (k: number) => {
    if (!later || k === shown) return
    shown = k
    horizon.copy(horizon1).lerp(horizon2!, k)
    ;(scene.fog as THREE.Fog).color.copy(horizon)
    u.top!.value.copy(mix(m.top, later.top, k))
    u.sun!.value.copy(mix(m.sun, later.sun, k))
    sunDir.copy(sun1).lerp(sun2!, k)
    // Giữa ngày nắng lên cao rồi mới xuống.
    sunDir.setY(sunDir.y + Math.sin(k * Math.PI) * 0.6).normalize()
    sun.color.copy(u.sun!.value)
    sun.intensity = m.power + (later.power - m.power) * k
    hemi.color.copy(mix(m.top, later.top, k)).lerp(new THREE.Color('#ffffff'), 0.45)
    hemi.intensity = (m.sky + (later.sky - m.sky) * k) * dim
    if (sea && water1) sea.material.color.copy(water1).lerp(water2!, k)
    reflect(k)
  }

  return (t: number, dt: number, focus: THREE.Vector3) => {
    waves.value = t
    u.wt!.value = t
    setHour(kit.hour)
    if (sea) sea.position.y = WATER_Y + kit.tide
    clouds.rotation.y = t * 0.004
    sun.position.copy(focus).addScaledVector(sunDir, 120)
    sun.target.position.copy(focus)
    points.position.set(focus.x, 0, focus.z)
    for (let i = 0; i < P.n; i++) {
      let y = pts[i * 3 + 1]! + P.vy * dt
      let x = pts[i * 3]! + (P.vx + Math.sin(t + i) * 0.3) * dt
      if (y < 0) y += 18
      if (y > 18) y -= 18
      if (x > 30) x -= 60
      if (x < -30) x += 60
      pts[i * 3] = x
      pts[i * 3 + 1] = y
    }
    pg.attributes.position!.needsUpdate = true
    sky.position.set(focus.x, 0, focus.z)
  }
}

/** Thảm cỏ quanh chỗ chơi. Chụp cảnh từ trên xuống để biết chỗ nào có đường, nhà, sân thì chừa ra. */
export function growGrass(scene: THREE.Scene, spec: WorldSpec, kit: Kit, renderer: THREE.WebGLRenderer) {
  if (spec.ground !== 'grass' && spec.ground !== 'forest') return null
  const R = 58
  const S = 512
  const cam = new THREE.OrthographicCamera(-R, R, R, -R, 0.1, 60)
  cam.position.set(0, 14, 0)
  cam.up.set(0, 0, -1)
  cam.lookAt(0, 0, 0)
  const rt = new THREE.WebGLRenderTarget(S, S)
  const top = new THREE.Scene()
  top.background = new THREE.Color(0)
  top.overrideMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.DoubleSide })
  const parent = kit.root.parent
  top.add(kit.root)
  renderer.setRenderTarget(rt)
  renderer.render(top, cam)
  renderer.setRenderTarget(null)
  parent?.add(kit.root)
  const px = new Uint8Array(S * S * 4)
  renderer.readRenderTargetPixels(rt, 0, 0, S, S, px)
  rt.dispose()
  top.overrideMaterial.dispose()
  const taken = (x: number, z: number) => {
    const u = Math.round(((x + R) / (2 * R)) * (S - 1))
    const v = Math.round(((R - z) / (2 * R)) * (S - 1))
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
      const q = Math.min(S - 1, Math.max(0, v + b)) * S + Math.min(S - 1, Math.max(0, u + a))
      if (px[q * 4]! > 100) return true
    }
    return false
  }

  const v: number[] = []
  const c: number[] = []
  for (let b = 0; b < 4; b++) {
    const a = b * 1.7
    const lean = 0.1 + 0.05 * (b % 3)
    const w = spec.style ? 0.045 : 0.028
    const [cx, cz] = [Math.cos(a), Math.sin(a)]
    const p = (k: number, side: number, y: number) => [cx * (0.05 + lean * k * k) - cz * side, y, cz * (0.05 + lean * k * k) + cx * side]
    const h = 0.26 + 0.07 * (b % 2)
    const [A, B, C, D, E] = [p(0, w, 0), p(0, -w, 0), p(0.55, w * 0.7, h * 0.6), p(0.55, -w * 0.7, h * 0.6), p(1, 0, h)]
    v.push(...A!, ...B!, ...C!, ...B!, ...D!, ...C!, ...C!, ...D!, ...E!)
    c.push(...[0.95, 0.95, 1.1, 0.95, 1.1, 1.1, 1.1, 1.1, 1.4].flatMap((k) => [k, k, k]))
  }
  const geo = new THREE.BufferGeometry()
  geo.setAttribute('position', new THREE.Float32BufferAttribute(v, 3))
  geo.setAttribute('color', new THREE.Float32BufferAttribute(c, 3))
  // Cỏ nhận sáng như mặt đất nên hòa vào nền, không lấm tấm.
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => (i % 3 === 1 ? 1 : 0)), 3))
  const [lo, hi] = [new THREE.Color(GROUND[spec.ground][2]), new THREE.Color(GROUND[spec.ground][1])]
  const spots: THREE.Matrix4[] = []
  const tones: THREE.Color[] = []
  const q = new THREE.Quaternion()
  const up = new THREE.Vector3(0, 1, 0)
  let seed = 11
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 34000 && spots.length < 18000; i++) {
    const x = (rand() * 2 - 1) * R
    const z = (rand() * 2 - 1) * R
    // Tranh khắc chỉ điểm vài khóm cỏ.
    if (spec.style && i % 14) continue
    const clump = noise(Math.floor(x / 2.5), Math.floor(z / 2.5))
    if (rand() > 0.35 + clump * 0.8) continue
    const y = kit.height(x, z)
    if (y < -0.25 || taken(x, z)) continue
    const s = (0.7 + rand() * 0.75) * (spec.style ? 1.5 : 1)
    spots.push(new THREE.Matrix4().compose(new THREE.Vector3(x, y - 0.02, z), q.setFromAxisAngle(up, rand() * 6.28), new THREE.Vector3(s, s * (0.8 + rand() * 0.5), s)))
    tones.push(lo.clone().lerp(hi, rand()).multiplyScalar(0.95))
  }
  if (!spots.length) return null
  const time = { value: 0 }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1, side: THREE.DoubleSide })
  mat.onBeforeCompile = (s) => {
    s.uniforms.wt = time
    s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position;
      vec3 root = instanceMatrix[3].xyz;
      transformed.x += sin(wt * 1.6 + root.x * 0.35 + root.z * 0.2) * 0.35 * position.y;
      transformed.z += cos(wt * 1.2 + root.z * 0.4) * 0.2 * position.y;`)
    // Mặt sau của lá cũng sáng như mặt trước.
    s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);')
  }
  const m = new THREE.InstancedMesh(geo, mat, spots.length)
  spots.forEach((k, i) => {
    m.setMatrixAt(i, k)
    m.setColorAt(i, tones[i]!)
  })
  m.receiveShadow = true
  m.frustumCulled = false
  m.userData.net = 'co'
  scene.add(m)
  return (t: number) => {
    time.value = t
  }
}
