import * as THREE from 'three'
import { WATER_Y } from './kit'
import type { Quality } from './quality'
import type { WorldSpec } from './types'

/**
 * Lối vẽ tranh Đông Hồ: mỗi vật tô phẳng một màu trong bảng màu cố định, không sáng tối, không bóng đổ;
 * nét khắc đen vẽ sau từ độ sâu và ranh giới màu; cả bức in trên giấy điệp.
 * Kênh alpha của ảnh màu không phải độ trong mà là "mã nét": loại * 32 + số thứ tự màu.
 */

const GIAY = '#f3e4c1'
const THAN = '#231a17'

/** Màu gốc của vật → màu in. Sửa bảng này là đổi màu cho mọi cảnh. */
const PIGMENTS: [from: string, to: string][] = [
  ['#f4ecd8', '#fbf4e2'], // trắng điệp
  ['#ddd0b4', '#f6e8c8'], // vải mộc, bát sứ
  ['#dfcb97', '#f5d47f'], // nón lá
  ['#d9b45c', '#efb431'], // thóc, vàng hoè
  ['#b59d76', '#ecd3a0'], // đường đất
  ['#c99a70', '#f4c9a1'], // da
  ['#c9a26a', '#e9a94a'], // áo vàng đất
  ['#a9854d', '#c98a45'], // tre nứa
  ['#8a6a42', '#a8683a'], // gỗ
  ['#8e5a3a', '#b04a2c'], // áo nâu đỏ
  ['#5e4636', '#7d4630'], // áo nâu
  ['#3f352d', '#4b3a35'], // quần thâm
  ['#241d1a', '#2b2220'], // tóc, khăn
  ['#a62c2b', '#cc3a22'], // son
  ['#d0261f', '#d9341d'], // chỉ đỏ
  ['#d98a7a', '#e8937a'], // hồng đào
  ['#6e7a5c', '#6f9157'], // áo xanh rêu
  ['#58784a', '#4f8a4c'], // lá
  ['#7d9a4e', '#86ab4d'], // lá non
  ['#3c5a38', '#38704a'], // lá già
  ['#4c5a63', '#2f5f7d'], // áo chàm
  ['#7b9099', '#8db4b4'], // núi xa, chàm nhạt
  ['#8f8b82', '#c3b898'], // đá
]
/** Vật liệu có tên trong mô hình Blender thì chỉ định thẳng. */
const NAMED: Record<string, string> = {
  thatch: '#e0a840', thatchDark: '#bf7d34', wall: '#f4dcae', bamboo: '#86ab4d', earth: '#b97a48', woodDark: '#5a3427', wood: '#a8683a',
  Da: '#f4c9a1', DaOng: '#f0c29a', DaBa: '#f0c29a', TocBac: '#efe6d2', Toc: '#2b2220', Mat: '#2b2220', Giay: '#7d4630',
}
const GROUND = { grass: '#b4c078', mud: '#d3ad74', sand: '#f0d79c', stone: '#d9cda9', forest: '#8fae5f' } as const
const BANK = '#e2bf82'
const NUOC = '#9cc3bd'

/** dat: nền đất; san: đường, vẽ theo màu riêng; dan: người trong đám đông; co: khóm cỏ, không viền. */
export type Kind = 'dat' | 'san' | 'nuoc' | 'vat' | 'nguoi' | 'dan' | 'co'
const CODE: Record<Kind, number> = { dat: 1, san: 1, nuoc: 2, vat: 3, nguoi: 4, dan: 4, co: 1 }

const srgb = (hex: string) => {
  const n = parseInt(hex.slice(1), 16)
  return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}
/** Không gian màu gần với mắt người, để tìm màu in gần nhất. */
function lab(c: { r: number; g: number; b: number }) {
  const l = Math.cbrt(0.4122 * c.r + 0.5363 * c.g + 0.0515 * c.b)
  const m = Math.cbrt(0.2119 * c.r + 0.6807 * c.g + 0.1074 * c.b)
  const s = Math.cbrt(0.0883 * c.r + 0.2817 * c.g + 0.63 * c.b)
  return new THREE.Vector3(0.2105 * l + 0.7936 * m - 0.0041 * s, 1.978 * l - 2.4286 * m + 0.4506 * s, 0.0259 * l + 0.7828 * m - 0.8087 * s)
}

const n3 = (v: THREE.Vector3) => `vec3(${v.toArray().map((x) => x.toFixed(4)).join(',')})`
const N = PIGMENTS.length
const TABLE = `
  const vec3 PIN[${N}] = vec3[${N}](${PIGMENTS.map((p) => n3(lab(new THREE.Color(p[0])))).join(',')});
  const vec3 PUT[${N}] = vec3[${N}](${PIGMENTS.map((p) => n3(srgb(p[1]))).join(',')});
  vec3 toLab(vec3 c){
    vec3 k = pow(max(vec3(dot(c, vec3(.4122,.5363,.0515)), dot(c, vec3(.2119,.6807,.1074)), dot(c, vec3(.0883,.2817,.63))), 1e-6), vec3(1.0 / 3.0));
    return vec3(dot(k, vec3(.2105,.7936,-.0041)), dot(k, vec3(1.978,-2.4286,.4506)), dot(k, vec3(.0259,.7828,-.8087)));
  }
  vec4 pigment(vec3 c){
    vec3 q = toLab(c); int b = 0; float best = 9.0;
    for (int i = 0; i < ${N}; i++) { vec3 e = (q - PIN[i]) * vec3(0.6, 1.7, 1.7); float d = dot(e, e); if (d < best) { best = d; b = i; } }
    return vec4(PUT[b], float(b + 1));
  }`

/** Mặt người và nếp áo, vẽ theo tọa độ lúc người đứng yên nên không trượt khi cử động. */
const FIGURE = `
  float seg(vec2 p, vec2 a, vec2 b){ vec2 q = p - a, d = b - a; return length(q - d * clamp(dot(q, d) / dot(d, d), 0.0, 1.0)); }
  float arc(vec2 p, vec2 a, vec2 b, float bend){ vec2 d = b - a; float k = clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0); p.y -= bend * 4.0 * k * (1.0 - k); return seg(p, a, b); }
  float nib(float d, float w, float px){ return smoothstep(w + px, w - px, d) * smoothstep(w * 5.0, w * 1.4, px); }
  vec3 face(vec3 c, vec3 r){
    vec2 p = vec2(abs(r.x), r.y - 1.53);
    float px = max(fwidth(r.x), fwidth(r.y)) * 0.7;
    if (r.z < 0.035 || r.y < 1.44 || r.y > 1.62) return c;
    float ck = length((p - vec2(0.05, -0.03)) * vec2(1.0, 1.15));
    c = mix(c, vec3(.91,.50,.40), smoothstep(0.019 + px, 0.012 - px, ck) * 0.75);
    vec2 e = p - vec2(0.036, 0.002);
    e.y -= e.x * 0.16;
    float white = max(abs(e.x) / 0.0215, 0.0); white = abs(e.y) - 0.0092 * (1.0 - white * white);
    c = mix(c, vec3(1.0,.98,.93), smoothstep(px, -px, white) * step(abs(e.x), 0.0215));
    c = mix(c, vec3(.13,.09,.08), smoothstep(0.0075 + px, 0.0075 - px, length(e * vec2(1.0, .9))));
    float ink = nib(arc(p, vec2(0.013, -0.001), vec2(0.061, 0.007), 0.0105), 0.0022, px);
    ink = max(ink, 0.8 * nib(arc(p, vec2(0.016, -0.003), vec2(0.055, 0.004), -0.007), 0.0009, px));
    ink = max(ink, nib(arc(p, vec2(0.014, 0.029), vec2(0.065, 0.029), 0.010), 0.0027, px));
    ink = max(ink, 0.9 * nib(arc(p, vec2(0.0, -0.0275), vec2(0.0105, -0.024), -0.003), 0.0012, px));
    c = mix(c, vec3(.14,.10,.09), ink);
    float lip = nib(arc(p, vec2(0.0, -0.0485), vec2(0.0165, -0.0455), -0.0035), 0.0036, px);
    c = mix(c, vec3(.80,.20,.13), lip);
    return c;
  }
  /** Nếp nhăn, và râu bạc của ông cụ. */
  vec3 aged(vec3 c, vec3 r, float beard){
    vec2 p = vec2(abs(r.x), r.y - 1.53);
    float px = max(fwidth(r.x), fwidth(r.y)) * 0.7;
    if (r.z < 0.02 || r.y < 1.452) return c;
    float ink = nib(arc(p, vec2(0.022, -0.026), vec2(0.036, -0.045), 0.004), 0.0011, px);
    ink = max(ink, nib(arc(p, vec2(0.0, 0.052), vec2(0.03, 0.050), 0.003), 0.0010, px));
    if (beard > 0.5) {
      float chin = max(p.x - 0.034, p.y + 0.056 - p.x * 0.25);
      float lip = arc(p, vec2(0.003, -0.036), vec2(0.036, -0.047), 0.006) - 0.0052;
      float m = min(chin, lip);
      c = mix(c, vec3(.96,.93,.85), smoothstep(px, -px, m));
      ink = max(ink * step(0.0, m), 0.85 * nib(abs(m), 0.0011, px));
      ink = max(ink, 0.7 * step(chin, 0.0) * nib(abs(fract(r.x * 75.0) - 0.5) / 75.0, 0.0008, px));
    }
    return mix(c, vec3(.14,.10,.09), ink);
  }
  vec3 cloth(vec3 c, vec3 r, vec3 trim){
    float px = max(fwidth(r.x), fwidth(r.y)) * 0.7;
    float s = sign(r.z), ink = 0.0;
    vec2 p = vec2(abs(r.x), r.y);
    if (r.y > 0.3 && p.x < 0.225) {
      // Dưới thắt lưng: nếp buông xoè ra. Trên thắt lưng: nếp dồn lên ngực.
      float down = 0.965 - r.y;
      for (int i = 0; i < 3; i++) {
        float k = float(i), x0 = 0.022 + k * 0.05;
        if (down > 0.0) ink = max(ink, nib(abs(p.x - x0 * (1.0 + down * 0.55) - 0.006 * sin(down * 16.0 + k * 2.0)), 0.0027 * smoothstep(0.34 + k * 0.07, 0.02, down) + 0.0004, px) * step(down, 0.24 + mod(k, 2.0) * 0.1));
        else if (r.y > 1.0 && p.x < 0.15) ink = max(ink, nib(abs(p.x - x0 - (r.y - 1.0) * (0.16 + 0.12 * k)), 0.0023, px) * step(r.y, 1.075 + k * 0.03));
      }
    }
    // Nếp ở khuỷu và cổ tay áo
    if (p.x > 0.19) {
      float a = r.y + p.x * 0.35;
      ink = max(ink, nib(abs(a - 1.205 - 0.010 * sin(r.z * 40.0)), 0.0024, px) * step(-0.02, r.z));
      ink = max(ink, nib(abs(a - 1.175 + 0.012 * sin(r.z * 30.0)), 0.0022, px) * step(r.z, 0.04));
      ink = max(ink, nib(abs(a - 1.02), 0.002, px));
    }
    return mix(c, vec3(.14,.10,.09), ink * 0.92);
  }
  vec3 pants(vec3 c, vec3 r){
    float px = max(fwidth(r.x), fwidth(r.y)) * 0.7;
    float x = abs(abs(r.x) - 0.085);
    float ink = nib(abs(x - 0.02 - (r.y - 0.12) * 0.04), 0.0022, px) * step(r.y, 0.55);
    ink = max(ink, nib(abs(r.y - 0.48 - x * 0.5), 0.0022, px) * step(x, 0.045));
    return mix(c, c * 0.45, ink);
  }`

/** Nền cỏ: vài vệt dao khắc cùng tông, để bãi rộng không trống trơn. */
const TURF = `
  vec3 turf(vec3 c, vec3 w){
    vec2 q = w.xz / vec2(1.7, 1.15); vec2 id = floor(q);
    float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);
    vec2 f = fract(q) - 0.5 - (vec2(h, fract(h * 7.3)) - 0.5) * 0.45;
    float aa = max(fwidth(q.x), fwidth(q.y));
    float l = 0.12 + 0.16 * fract(h * 3.7);
    float d = abs(f.y - 0.10 * sin(f.x * 7.0 + h * 6.0));
    float s = smoothstep(0.03 + aa, 0.03 - aa * 0.5, d + 0.05 * abs(f.x) / l) * smoothstep(l + aa, l - aa, abs(f.x));
    return mix(c, c * vec3(0.74, 0.80, 0.66), s * step(0.35, h) * smoothstep(0.5, 0.06, aa));
  }`

const WAVES = `
  vec3 waves(vec3 c, vec3 w, float far){
    float ink = 0.0, pale = 0.0;
    for (int i = 0; i < 2; i++) {
      float k = float(i);
      vec2 q = w.xz * (i == 0 ? vec2(1.0) : vec2(0.8, 1.0)) + vec2(uT * (0.35 - 0.6 * k), k * 1.15);
      float row = floor(q.y / 2.3), v = fract(q.y / 2.3) - 0.5;
      float u = q.x / 2.6 + sin(row * 12.7) * 3.0, id = floor(u), f = fract(u);
      float h = fract(sin(row * 91.7 + id * 37.3 + k * 5.0) * 4375.5);
      // Mỗi con sóng là một nét cong lên rồi cuộn xuống, như sóng trong tranh khắc.
      float curve = 0.17 * sin(f * 3.1416) - 0.06;
      float len = smoothstep(0.02, 0.16, f) * smoothstep(0.98, 0.7, f);
      float d = abs(v - curve), aa = max(fwidth(q.y) / 2.3, 0.0006);
      float on = step(0.42, h) * len * smoothstep(0.09, 0.015, aa);
      ink = max(ink, smoothstep(0.028 * len + aa, 0.028 * len - aa, d) * on);
      pale = max(pale, smoothstep(0.04 + aa, 0.04 - aa, abs(v - curve + 0.095)) * on);
    }
    c = mix(c, vec3(.97,.95,.87), pale * 0.75 * far);
    return mix(c, vec3(.16,.29,.36), ink * 0.85 * far);
  }`

/** Dân thường trong đám đông: mỗi người một màu áo. Lính mặc đồng phục thì giữ nguyên. */
const DRESS = `
  #ifdef USE_INSTANCING
    if (abs(vPig.a - 17.0) < 0.5 || abs(vPig.a - 11.0) < 0.5 || (abs(vPig.a - 9.0) < 0.5 && position.y > 0.5)) {
      float who = fract(sin(float(gl_InstanceID) * 12.9898 + floor(modelMatrix[3].x)) * 43758.5453) * 5.0;
      vPig.rgb = who < 1.0 ? vec3(.44,.57,.34) : who < 2.0 ? vec3(.64,.34,.20) : who < 3.0 ? vec3(.24,.42,.53) : who < 4.0 ? vec3(.91,.70,.36) : vec3(.80,.47,.36);
    }
  #endif`

/** Bầu trời: nền giấy, mặt trời son và mây cuộn viền nét. */
function skyMaterial(dir: THREE.Vector3, time: WorldSpec['time']) {
  const night = time === 'night'
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, blending: THREE.NoBlending,
    uniforms: { dir: { value: dir }, uT: { value: 0 }, top: { value: srgb(night ? '#2c4660' : time === 'dusk' ? '#eeb583' : GIAY) }, low: { value: srgb(night ? '#6f93a0' : time === 'day' ? '#cfdcc6' : '#f3bd8b') }, disc: { value: srgb(night ? '#f7e6b4' : '#d63f24') } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 dir, top, low, disc; uniform float uT;
      const vec3 INK = ${n3(srgb(THAN))};
      void main(){
        vec3 n = normalize(d);
        float el = asin(n.y), az = atan(n.x, -n.z), px = fwidth(el) * 0.9;
        vec3 c = mix(low, top, smoothstep(0.0, 0.34, el));
        float s = acos(clamp(dot(n, dir), -1.0, 1.0)), R = 0.075;
        c = mix(c, disc, smoothstep(R + px, R - px, s));
        c = mix(c, INK, smoothstep(px * 1.6, px * 0.4, abs(s - R - 0.001)) * 0.9);
        for (int i = 0; i < 11; i++) {
          float k = float(i), sz = 0.62 + 0.45 * fract(k * 0.618);
          vec2 at = vec2(k * 0.5712 - 3.1416 + uT * 0.0016, 0.21 + 0.17 * fract(k * 0.41 + 0.1));
          vec2 q = vec2(mod(az - at.x + 3.1416, 6.2832) - 3.1416, el - at.y) / sz;
          if (abs(q.x) > 0.24 || abs(q.y) > 0.12) continue;
          float e = px / sz, m = 1.0, curl = 0.0;
          for (int j = 0; j < 5; j++) {
            float g = float(j) - 2.0, r = 0.047 - 0.0075 * abs(g) + 0.008 * fract(k * 0.7 + g * 0.37);
            vec2 o = q - vec2(g * 0.052, 0.012 - 0.006 * g * g + 0.01 * fract(k * 1.3 + g * 0.61));
            float l = length(o);
            // Nét cuộn xoáy bên trong mỗi cụm mây
            float a = atan(o.y, o.x), sp = abs(l - r * (0.38 + 0.07 * a));
            if (l - r < m) curl = smoothstep(e * 1.5, 0.0, sp - 0.0009) * step(-1.9, a);
            m = min(m, l - r);
          }
          m = max(m, -q.y - 0.030);
          vec3 cl = mix(vec3(.985,.955,.88), vec3(.62,.77,.76), step(0.62, fract(k * 0.618 + 0.2)));
          cl = mix(cl, INK, curl * 0.7);
          c = mix(c, cl, smoothstep(e, -e, m));
          c = mix(c, INK, smoothstep(e * 1.7, e * 0.4, abs(m) - 0.0006) * 0.85);
        }
        gl_FragColor = vec4(c, 0.0);
      }`,
  })
}

/** Giấy điệp: r là vết in mòn, g là thớ giấy, b là vảy điệp óng ánh. */
function paper() {
  const S = 512
  const px = new Uint8Array(S * S * 4)
  let seed = 5
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  // Nhiễu mịn lặp lại được, cộng nhiều cỡ hạt.
  const soft = (cells: number[], stretch = 1) => {
    const out = new Float32Array(S * S)
    let amp = 0.5
    for (const c of cells) {
      const cy = Math.round(c * stretch)
      const g = Float32Array.from({ length: c * cy }, rand)
      for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
        const u = (x / S) * c, v = (y / S) * cy
        const i = Math.floor(u), j = Math.floor(v)
        const a = u - i, b = v - j
        const s = a * a * (3 - 2 * a), t = b * b * (3 - 2 * b)
        const at = (p: number, q: number) => g[(q % cy) * c + (p % c)]!
        out[y * S + x]! += amp * ((at(i, j) * (1 - s) + at(i + 1, j) * s) * (1 - t) + (at(i, j + 1) * (1 - s) + at(i + 1, j + 1) * s) * t)
      }
      amp *= 0.62
    }
    return out
  }
  const worn = soft([12, 40, 128, 256])
  const fibre = soft([6, 14], 24)
  for (let i = 0; i < S * S; i++) px.set([Math.min(255, worn[i]! * 215), Math.min(255, fibre[i]! * 300), rand() > 0.9965 ? 255 : 0, 255], i * 4)
  const t = new THREE.DataTexture(px, S, S)
  t.wrapS = t.wrapT = THREE.RepeatWrapping
  t.magFilter = t.minFilter = THREE.LinearFilter
  t.needsUpdate = true
  return t
}

const PRINT = `
  varying vec2 vUv; uniform sampler2D tC, tD, tP; uniform vec2 px, res; uniform float near, far, k, w, crease;
  const vec3 INK = ${n3(srgb(THAN))}; const vec3 GIAY = ${n3(srgb(GIAY))};
  float inv(vec2 u){ return (far - texture2D(tD, u).r * (far - near)) / (near * far); }
  // Lá nhỏ và dày: càng xa càng bớt nét, nếu không cả khóm sẽ thành mảng đen.
  float leaf(float c){ float i = mod(c, 32.0); return step(95.5, c) * step(17.5, i) * step(i, 20.5); }
  float code(vec2 u){ return floor(texture2D(tC, u).a * 255.0 + 0.5); }
  void main(){
    vec2 q = vUv * res;
    vec3 pp = texture2D(tP, q / 512.0).rgb, p2 = texture2D(tP, q / 1330.0).rgb;
    // Tay in hơi rung, và mảng màu lệch nhẹ so với bản nét.
    vec2 u = vUv + (vec2(p2.r, texture2D(tP, q.yx / 1100.0).r) - 0.5) * px * 3.0 * w;
    vec4 c = texture2D(tC, u + vec2(1.1, -0.8) * px * w);
    // Bám đúng tâm điểm ảnh, nếu không mặt phẳng nhìn xiên sẽ bị nhận nhầm là gờ.
    u = (floor(u / px) + 0.5) * px;
    float me = code(u), i0 = inv(u);
    // Vật gần nhất quanh điểm này quyết định nét dày hay mảnh.
    float nearI = i0; vec2 e = px * w * 1.5;
    nearI = max(nearI, max(max(inv(u + e), inv(u - e)), max(inv(u + vec2(e.x, -e.y)), inv(u + vec2(-e.x, e.y)))));
    float z = 1.0 / nearI;
    float r = w * mix(1.55, 0.5, smoothstep(5.0, 85.0, z));
    float cut = 0.0, rim = 0.0;
    for (int i = 0; i < 4; i++) {
      float a = float(i) * 0.7854;
      vec2 o = vec2(cos(a), sin(a));
      for (int j = 0; j < 2; j++) {
        float l = j == 0 ? r * 0.55 : r * 1.15;
        vec2 step1 = floor(o * max(l, 1.0) + 0.5);
        vec2 o1 = step1 * px;
        l = length(step1);
        float ka = code(u + o1), kb = code(u - o1);
        float hi = max(me, max(ka, kb)), lo = min(me, min(ka, kb));
        float soft = step(hi, 95.5);
        float lv = max(leaf(ka), leaf(kb)) + leaf(me);
        float thin = mix(1.0, lv > 1.5 ? 0.0 : 0.2, step(0.5, lv) * smoothstep(6.0, 24.0, z));
        rim += (step(0.5, abs(ka - me)) + step(0.5, abs(kb - me))) * mix(1.0, 0.45, soft) * thin;
        // Độ sâu nghịch đảo là tuyến tính trên mặt phẳng, nên sai khác bậc hai chính là gờ và mép.
        float lap = abs(inv(u + o1) + inv(u - o1) - 2.0 * i0) / nearI / (l * k);
        cut += smoothstep(crease, crease * 2.2, lap) * 2.0 * step(95.5, me) * thin;
      }
    }
    float ink = clamp(max(rim, cut) / 7.0, 0.0, 1.0);
    ink = smoothstep(0.12, 0.62, ink);
    float haze = c.a < 0.002 ? 0.0 : smoothstep(42.0, 240.0, 1.0 / i0);
    vec3 col = mix(c.rgb, mix(GIAY, c.rgb, 0.22), haze * 0.85);
    // Mực in không đều: lốm đốm lộ nền giấy.
    float worn = smoothstep(0.56, 0.86, pp.r) * 0.24 + smoothstep(0.55, 0.8, p2.r) * 0.10;
    col = mix(col, GIAY, worn * (c.a < 0.002 ? 0.4 : 1.0));
    ink *= (1.0 - 0.8 * smoothstep(50.0, 230.0, z)) * (1.0 - 0.45 * smoothstep(0.60, 0.80, pp.r));
    col = mix(col, INK, ink);
    col *= 1.0 - 0.075 * smoothstep(0.45, 0.95, pp.g);
    col += pp.b * 0.16 * (1.0 - ink);
    float v = length(vUv - 0.5); col *= 1.0 - 0.10 * smoothstep(0.45, 0.75, v);
    gl_FragColor = vec4(col, 1.0);
  }`

export class DongHo {
  private target: THREE.WebGLRenderTarget
  private quad: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>
  private flat = new THREE.Scene()
  private ortho = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private time = { value: 0 }
  private made = new Map<string, THREE.Material>()
  private old = new Set<THREE.Material>()
  private mine = new Set<THREE.Material>()
  /** Vật liệu có thể đổi độ trong khi chơi. */
  private live: [from: THREE.Material, to: THREE.Material][] = []
  private sky: THREE.ShaderMaterial | null = null
  private count = 0

  constructor(private renderer: THREE.WebGLRenderer, private spec: WorldSpec, quality: Quality) {
    renderer.toneMapping = THREE.NoToneMapping
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples: quality === 'dep' ? 4 : 0, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
    const mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tC: { value: this.target.texture }, tD: { value: this.target.depthTexture }, tP: { value: paper() }, px: { value: new THREE.Vector2() }, res: { value: new THREE.Vector2() },
        near: { value: 0.1 }, far: { value: 900 }, k: { value: 0.001 }, w: { value: 1 },
        // Mức Nhẹ hình khối ít mặt: chỉ viền mép ngoài, không viền từng mặt gấp.
        crease: { value: quality === 'dep' ? 0.8 : 6 },
      },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
      fragmentShader: PRINT,
    })
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat)
    this.quad.frustumCulled = false
    this.flat.add(this.quad)
  }

  resize() {
    const s = this.renderer.getDrawingBufferSize(new THREE.Vector2())
    this.target.setSize(s.x, s.y)
    const u = this.quad.material.uniforms
    u.px!.value.set(1 / s.x, 1 / s.y)
    // Nét dày theo cỡ màn hình, không theo số điểm ảnh.
    const w = Math.max(0.8, Math.min(s.x * 1.25, s.y) / 800)
    u.w!.value = w
    u.res!.value.copy(s).divideScalar(w)
  }

  /** Đổi vật liệu của mọi vật chưa đổi sang màu in. */
  paint(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.material) return
      if (o.userData.sky) {
        this.sky ??= skyMaterial(o.userData.sky as THREE.Vector3, this.spec.time)
        m.material = this.sky
        return
      }
      if ((o as THREE.Points).isPoints) return void (o.visible = false)
      const kind = (o.userData.net as Kind | undefined) ?? 'vat'
      m.material = Array.isArray(m.material) ? m.material.map((x) => this.convert(x, kind)) : this.convert(m.material, kind)
    })
  }

  private convert(src: THREE.Material, kind: Kind): THREE.Material {
    if (this.mine.has(src)) return src
    const old = this.made.get(src.uuid + kind)
    if (old) return old
    const from = src as THREE.MeshStandardMaterial
    const line = (src as THREE.LineBasicMaterial).isLineBasicMaterial
    const puff = (src as THREE.MeshLambertMaterial).isMeshLambertMaterial
    const flame = src.transparent && !src.depthWrite && from.isMaterial && /^#?(d8481c|f58a22|ffdc70)$/.test(from.color?.getHexString() ?? '')
    const solid = puff || flame || !src.transparent || src.opacity > 0.85
    const m = line ? new THREE.LineBasicMaterial() : new THREE.MeshBasicMaterial({ side: src.side, wireframe: from.wireframe, map: from.map ?? null })
    m.name = src.name
    m.vertexColors = src.vertexColors
    m.fog = false
    m.toneMapped = false
    if (from.color) m.color = from.color
    m.depthWrite = puff || src.depthWrite
    if (!solid) {
      // Giữ nguyên mã nét của vật phía sau, chỉ pha màu.
      m.transparent = true
      m.opacity = src.opacity
      m.blending = THREE.CustomBlending
      m.blendSrcAlpha = THREE.ZeroFactor
      m.blendDstAlpha = THREE.OneFactor
      this.live.push([src, m])
    }
    const fixed = NAMED[src.name]
    const tag = src.name
    const draw =
      kind === 'dat' ? `pig = vP.y < ${(WATER_Y + 0.42).toFixed(2)} ? vec4(${n3(srgb(BANK))}, 30.0) : vec4(${n3(srgb(GROUND[this.spec.ground]))}, 31.0);${this.spec.ground === 'grass' || this.spec.ground === 'forest' ? ' if (pig.a > 30.5) pig.rgb = turf(pig.rgb, vP);' : ''}`
      : kind === 'nuoc' ? `pig = vec4(waves(${n3(srgb(NUOC))}, vP, exp(-distance(vP, cameraPosition) * 0.012)), 29.0);`
      : kind === 'co' ? `pig = vec4(${n3(srgb('#5f9450'))}, 31.0);`
      : puff ? `pig = vec4(${n3(srgb('#f7ecd2'))}, 28.0);`
      : kind === 'dan' ? 'if (abs(pig.a - 6.0) < 0.5) pig.rgb = face(pig.rgb, vec3(vR.x * 0.8, 1.53 + (vR.y - 1.552) * 0.86, vR.z));'
      : tag === 'Da' ? 'pig.rgb = face(pig.rgb, vR);'
      : tag === 'DaOng' || tag === 'DaBa' ? `pig.rgb = aged(face(pig.rgb, vR), vR, ${tag === 'DaOng' ? '1.0' : '0.0'});`
      : tag === 'Ao' ? 'pig.rgb = cloth(pig.rgb, vR, pig.rgb);'
      : tag === 'Quan' ? 'pig.rgb = pants(pig.rgb, vR);' : ''
    const people = tag.startsWith('Da') || tag === 'TocBac' || tag === 'Ao' || tag === 'Quan' || tag === 'Vien' || tag === 'Toc' || tag === 'Giay' || kind === 'dan'
    const code = CODE[people ? 'nguoi' : kind] * 32
    m.onBeforeCompile = (s, r) => {
      // Lấy lại phần lay động (gió, sóng) của vật liệu cũ, bỏ phần tính sáng.
      const frag = s.fragmentShader
      if (!puff) src.onBeforeCompile(s, r)
      s.fragmentShader = frag
      s.uniforms.uT = this.time
      s.vertexShader = `flat varying vec4 vPig; varying vec3 vP, vR; uniform vec3 diffuse;\n${TABLE}\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vP = (modelMatrix * wp).xyz; vR = position;
        vec3 base = diffuse;
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR )
          base *= vColor.rgb;
        #endif
        vPig = ${fixed ? `vec4(${n3(srgb(fixed))}, ${(24 + (Object.keys(NAMED).indexOf(tag) % 4)).toFixed(1)})` : 'pigment(base)'};
        ${kind === 'dan' ? DRESS : ''}`)
      s.fragmentShader = `flat varying vec4 vPig; varying vec3 vP, vR; uniform float uT;\n${people ? FIGURE : ''}${kind === 'nuoc' ? WAVES : ''}${kind === 'dat' ? TURF : ''}\n` + s.fragmentShader
        .replace('#include <opaque_fragment>', `vec4 pig = vPig; ${draw}
          gl_FragColor = vec4(pig.rgb, ${solid ? `(${code.toFixed(1)} + pig.a) / 255.0` : 'diffuseColor.a'});`)
        .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '')
    }
    const id = `dong-ho|${kind}|${tag}|${solid}|${puff}|${src.onBeforeCompile.toString().length}`
    m.customProgramCacheKey = () => id
    this.made.set(src.uuid + kind, m)
    this.old.add(src)
    this.mine.add(m)
    return m
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, t: number) {
    // Vật thêm vào giữa chừng cũng phải đổi màu.
    if (this.count++ % 20 === 0) this.paint(scene)
    for (const [a, b] of this.live) b.opacity = a.opacity
    this.time.value = t
    if (this.sky) this.sky.uniforms.uT!.value = t
    const u = this.quad.material.uniforms
    u.near!.value = camera.near
    u.far!.value = camera.far
    u.k!.value = (2 * Math.tan((camera.fov * Math.PI) / 360)) / this.target.height
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(scene, camera)
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.flat, this.ortho)
  }

  dispose() {
    this.target.depthTexture?.dispose()
    this.target.dispose()
    this.quad.material.uniforms.tP!.value.dispose()
    this.quad.material.dispose()
    this.quad.geometry.dispose()
    for (const m of this.old) m.dispose()
  }
}
