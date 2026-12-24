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

/** Trời, nắng, sương, mặt đất, mặt nước và hạt bay trong không khí. */
export function buildEnvironment(scene: THREE.Scene, spec: WorldSpec, theme: EraTheme, kit: Kit) {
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
      },
      vertexShader: 'varying vec3 d; void main(){ d = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `
        varying vec3 d; uniform vec3 top, low, sun, dir; uniform float night;
        float h(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
        void main(){
          vec3 n = normalize(d);
          vec3 c = mix(low, top, pow(clamp(n.y * 1.25, 0.0, 1.0), 0.6));
          float a = max(dot(n, dir), 0.0);
          c += sun * (pow(a, 12.0) * 0.22 + smoothstep(0.9975, 0.9985, a) * 0.9);
          vec2 g = floor(vec2(atan(n.z, n.x) * 90.0, n.y * 130.0));
          c += night * step(0.9965, h(g)) * smoothstep(0.08, 0.4, n.y) * 0.75;
          gl_FragColor = vec4(c, 1.0);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  scene.add(sky)

  const hemi = new THREE.HemisphereLight(mix(m.top, '#ffffff', 0.45), mix(GROUND[spec.ground][0], '#000000', 0.2), m.sky * 1.5)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(m.sun, m.power)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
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
  const geo = new THREE.PlaneGeometry(size, size, 190, 190).rotateX(-Math.PI / 2)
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
  const ground = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 1 }))
  geo.computeVertexNormals()
  ground.receiveShadow = true
  scene.add(ground)

  // Mặt nước
  const waves = { value: 0 }
  let sea: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial> | null = null
  if (spec.terrain?.water || spec.terrain?.rivers?.length || spec.terrain?.seaBeyondZ !== undefined) {
    const mat = new THREE.MeshStandardMaterial({ color: mix(m.water, theme.phu, 0.2), flatShading: true, roughness: spec.time === 'night' ? 0.6 : 0.34, metalness: spec.time === 'night' ? 0.05 : 0.2, transparent: true, opacity: 0.93 })
    mat.onBeforeCompile = (s) => {
      s.uniforms.wt = waves
      s.vertexShader = 'uniform float wt;\n' + s.vertexShader.replace(
        '#include <begin_vertex>',
        'vec3 transformed = position; transformed.y += sin(position.x * 0.45 + wt * 1.1) * 0.09 + sin(position.z * 0.6 - wt * 0.9 + position.x * 0.2) * 0.09;',
      )
    }
    const water = new THREE.Mesh(new THREE.PlaneGeometry(700, 700, 230, 230).rotateX(-Math.PI / 2), mat)
    water.position.y = WATER_Y
    water.receiveShadow = true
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
      clouds.add(g)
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
  const pts = new Float32Array(P.n * 3)
  for (let i = 0; i < pts.length; i += 3) pts.set([(kit.rand() - 0.5) * 60, kit.rand() * 18, (kit.rand() - 0.5) * 60], i)
  const pg = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pts, 3))
  const points = new THREE.Points(pg, new THREE.PointsMaterial({ color: P.color, size: P.size, transparent: true, opacity: P.op, depthWrite: false }))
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
    hemi.intensity = (m.sky + (later.sky - m.sky) * k) * 1.5
    if (sea && water1) sea.material.color.copy(water1).lerp(water2!, k)
  }

  return (t: number, dt: number, focus: THREE.Vector3) => {
    waves.value = t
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
