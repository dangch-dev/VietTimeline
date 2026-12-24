import * as THREE from 'three'
import { WATER_Y } from './kit'
import { LOOKS, type Look2D } from './looks'
import type { Quality } from './quality'
import type { WorldSpec } from './types'

/**
 * Lối vẽ tranh Đông Hồ: mỗi vật tô phẳng một màu trong bảng màu cố định, không sáng tối, không bóng đổ;
 * nét khắc đen vẽ sau từ độ sâu và ranh giới màu; nền trời là màu giấy điệp.
 * Kênh alpha của ảnh màu không phải độ trong mà là "mã nét": loại * 32 + số thứ tự màu.
 */

const GIAY = '#f3e4c1'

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
  ['#434b53', '#34485a'], // buồm đen của địch
  ['#2f73c4', '#2f6fb3'], // xanh cờ
]
/** Vật liệu có tên trong mô hình Blender thì chỉ định thẳng. */
const NAMED: Record<string, string> = {
  thatch: '#e0a840', thatchDark: '#bf7d34', wall: '#f4dcae', bamboo: '#86ab4d', earth: '#b97a48', woodDark: '#5a3427', wood: '#a8683a',
  Da: '#f4c9a1', DaOng: '#f0c29a', DaBa: '#f0c29a', TocBac: '#efe6d2', Toc: '#2b2220', Mat: '#2b2220', Giay: '#7d4630',
}

/**
 * dat: nền đất; san: đường, bờ ruộng; dan, linh: người trong đám đông, lính mặc đồng phục; co: khóm cỏ, không viền;
 * hat: lúa, tàn lửa, vật li ti không viền; nui: núi xa, giữ đúng màu đã cho và chỉ chia hai mảng sáng tối; voi: da voi.
 */
export type Kind = 'dat' | 'san' | 'nuoc' | 'vat' | 'nguoi' | 'dan' | 'linh' | 'co' | 'hat' | 'nui' | 'voi'
const CODE: Record<Kind, number> = { dat: 1, san: 1, nuoc: 2, vat: 3, nguoi: 4, dan: 4, linh: 4, co: 1, hat: 0, nui: 3, voi: 3 }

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

const NOISE = `
      float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
      float vs(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f);
        return mix(mix(hs(i), hs(i+vec2(1,0)), f.x), mix(hs(i+vec2(0,1)), hs(i+vec2(1,1)), f.x), f.y); }
      float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * vs(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }`

const WAVES = `
  uniform vec3 WAVE;
  vec3 waves(vec3 c, vec3 w, float far){
    float ink = 0.0;
    for (int i = 0; i < 2; i++) {
      float k = float(i);
      vec2 q = w.xz * (i == 0 ? vec2(1.5) : vec2(1.25, 1.5)) + vec2(uT * (0.35 - 0.6 * k), k * 1.15);
      float row = floor(q.y / 2.3), v = fract(q.y / 2.3) - 0.5;
      float u = q.x / 2.6 + sin(row * 12.7) * 3.0, id = floor(u), f = fract(u);
      float h = fract(sin(row * 91.7 + id * 37.3 + k * 5.0) * 4375.5);
      // Mỗi con sóng là một nét cong lên rồi cuộn xuống, như sóng trong tranh khắc.
      float curve = 0.17 * sin(f * 3.1416) - 0.06;
      float len = smoothstep(0.02, 0.16, f) * smoothstep(0.98, 0.7, f);
      float d = abs(v - curve), aa = max(fwidth(q.y) / 2.3, 0.0006);
      float on = step(0.58, h) * step(0.05, len) * smoothstep(0.075, 0.03, aa);
      ink = max(ink, (1.0 - smoothstep(-0.6 * aa, 0.6 * aa, d - max(0.017 * len, 0.7 * aa))) * on);
    }
    return mix(c, WAVE, ink * far);
  }`

/** Nước thời nay: xanh trong, phản trời ở xa và lấp lánh, không vẽ nét sóng. */
const SEA = `
  ${NOISE}
  vec3 sea(vec3 c, vec3 sky, vec3 w){
    vec3 v = normalize(cameraPosition - w);
    float d = distance(cameraPosition, w);
    float h = vs(w.xz * vec2(0.5, 0.9) + uT * 0.35) * 0.6 + vs(w.xz * vec2(1.3, 2.1) - uT * 0.5) * 0.4;
    vec3 o = mix(c * (0.82 + 0.30 * h), sky, pow(1.0 - clamp(v.y, 0.0, 1.0), 3.0) * 0.75);
    return mix(o, vec3(1.0), smoothstep(0.80, 0.86, h) * 0.55 * exp(-d * 0.012));
  }`

/** Dân thường trong đám đông: mỗi người một màu áo. Lính mặc đồng phục thì giữ nguyên. */
const DRESS = `
  #ifdef USE_INSTANCING
    if (abs(vPig.a - 17.0) < 0.5 || abs(vPig.a - 9.0) < 0.5) {
      float who = fract(sin(float(gl_InstanceID) * 12.9898 + floor(modelMatrix[3].x)) * 43758.5453) * 5.0;
      vPig.rgb = who < 1.0 ? vec3(.44,.57,.34) : who < 2.0 ? vec3(.64,.34,.20) : who < 3.0 ? vec3(.24,.42,.53) : who < 4.0 ? vec3(.91,.70,.36) : vec3(.80,.47,.36);
    }
  #endif`

/** Mây cuộn, mây dải: hình cắt rời đặt quanh trời. */
const CUT_CLOUDS = (band: boolean, wash: number) => `
        for (int i = 0; i < 11; i++) {
          float k = float(i), sz = 0.62 + 0.45 * fract(k * 0.618);
          vec2 at = vec2(k * 0.5712 - 3.1416 + uT * 0.0016, 0.21 + 0.17 * fract(k * 0.41 + 0.1));
          vec2 q = vec2(mod(az - at.x + 3.1416, 6.2832) - 3.1416, el - at.y) / sz;
          if (abs(q.x) > 0.30 || abs(q.y) > 0.12) continue;
          float e = px / sz, m = 1.0, curl = 0.0;
          ${band ? `
          // Mây dải: ba vệt bo tròn đầu xếp so le.
          for (int j = 0; j < 3; j++) {
            float g = float(j), len = 0.09 + 0.09 * fract(k * 0.37 + g * 0.53);
            vec2 o = q - vec2((fract(k * 0.71 + g * 0.43) - 0.5) * 0.16, (g - 1.0) * 0.021);
            m = min(m, length(vec2(max(abs(o.x) - len, 0.0), o.y)) - 0.0105);
          }` : `
          for (int j = 0; j < 5; j++) {
            float g = float(j) - 2.0, r = 0.047 - 0.0075 * abs(g) + 0.008 * fract(k * 0.7 + g * 0.37);
            vec2 o = q - vec2(g * 0.052, 0.012 - 0.006 * g * g + 0.01 * fract(k * 1.3 + g * 0.61));
            float l = length(o);
            // Nét cuộn xoáy bên trong mỗi cụm mây
            float a = atan(o.y, o.x), sp = abs(l - r * (0.38 + 0.07 * a));
            if (l - r < m) curl = smoothstep(e * 1.5, 0.0, sp - 0.0009) * step(-1.9, a);
            m = min(m, l - r);
          }
          m = max(m, -q.y - 0.030);`}
          vec3 cl = mix(CLOUD, CLOUD2, step(0.62, fract(k * 0.618 + 0.2)));
          cl = mix(cl, cl * vec3(.50,.64,.76), night);
          // Vờn màu: đậm ở chân mây, nhạt dần lên trên.
          cl = mix(cl, mix(top, INK, 0.25), ${wash.toFixed(2)} * smoothstep(0.03, -0.03, q.y));
          cl = mix(cl, INK, curl * 0.7);
          c = mix(c, cl, smoothstep(e, -e, m));
          c = mix(c, INK, smoothstep(e * 1.7, e * 0.4, abs(m) - 0.0006) * 0.85);
        }`

/** Mây thật, không viền. steps: cắt thành mảng như tranh in. */
const SOFT_CLOUDS = (steps: boolean) => `
        if (el > 0.02) {
          vec2 q = n.xz / (n.y + 0.16) * vec2(1.05, 1.5) + vec2(uT * 0.006, 0.0);
          float f = fbm(q + 3.0), lit = fbm(q + 3.0 + dir.xz * 0.22);
          float edge = smoothstep(${steps ? '0.50, 0.56' : '0.52, 0.74'}, f) * smoothstep(0.03, 0.20, el);
          float s2 = clamp(0.55 + (f - lit) * 3.2, 0.0, 1.0);
          ${steps ? 's2 = floor(s2 * 3.0 + 0.5) / 3.0;' : ''}
          vec3 cl = mix(mix(low, top, 0.35) * ${steps ? '0.92' : '1.02'}, mix(CLOUD, low, 0.12), s2);
          cl = mix(cl, cl * vec3(.40,.52,.68), night);
          c = mix(c, cl, edge * ${steps ? '0.9' : '0.95'});
        }`

const SUN = `
        float s = acos(clamp(dot(n, dir), -1.0, 1.0)), R = 0.075;
        c = mix(c, disc, smoothstep(R + px, R - px, s));
        c = mix(c, INK, smoothstep(px * 1.6, px * 0.4, abs(s - R - 0.001)) * 0.9);`

/** Mặt trời mười bốn cánh và các vành như mặt trống đồng Đông Sơn. */
const DRUM_SUN = `
        vec3 sx = normalize(cross(vec3(0,1,0), dir)), sy = cross(dir, sx);
        float s = acos(clamp(dot(n, dir), -1.0, 1.0)), phi = atan(dot(n, sy), dot(n, sx));
        float ray = abs(fract(phi / 6.28319 * 14.0) - 0.5) * 2.0;
        float spike = s - mix(0.040, 0.092, pow(ray, 1.6));
        float in1 = smoothstep(0.200 + px, 0.200 - px, s);
        c = mix(c, mix(c, disc, 0.16), in1);
        c = mix(c, disc, smoothstep(px, -px, spike));
        for (int i = 0; i < 4; i++) { float r = i == 0 ? 0.102 : i == 1 ? 0.122 : i == 2 ? 0.170 : 0.200; c = mix(c, disc, smoothstep(px * 1.5, 0.0, abs(s - r) - 0.0014)); }
        float tick = abs(fract(phi / 6.28319 * 72.0) - 0.5);
        c = mix(c, disc, step(0.122, s) * step(s, 0.170) * smoothstep(0.30, 0.24, abs(tick - 0.25) * 2.0) * 0.75);
        float dots = length(vec2((fract(phi / 6.28319 * 48.0) - 0.5) * 0.0242, s - 0.185)) - 0.005;
        c = mix(c, disc, smoothstep(px, -px, dots));`

/** Nắng xoè thành tia từ chân trời, như tranh cổ động. */
const RAYS = `
        vec3 o = normalize(vec3(dir.x * 0.35, 0.06, -1.0));
        vec3 sx = normalize(cross(vec3(0,1,0), o)), sy = cross(o, sx);
        float s = acos(clamp(dot(n, o), -1.0, 1.0)), phi = atan(dot(n, sy), dot(n, sx)) + uT * 0.004;
        float w = fract(phi / 6.28319 * 18.0), aw = max(px / max(s, 0.02) * 2.9, 0.002);
        float beam = smoothstep(0.0, aw, w) * smoothstep(0.5 + aw, 0.5, w);
        c = mix(c, mix(low, vec3(1.0,.96,.78), 0.62), beam * mix(0.8, 0.12, night) * smoothstep(1.5, 0.15, s));
        float R = 0.14;
        c = mix(c, disc, smoothstep(R + px, R - px, s));`

const SOFT_SUN = `
        float s = acos(clamp(dot(n, dir), -1.0, 1.0));
        c = mix(c, disc, 0.55 * exp(-s * 5.0));
        c = mix(c, disc, smoothstep(0.05 + px, 0.05 - px, s));`

const SKIES: Record<Look2D['clouds'], string> = {
  cuon: SUN + CUT_CLOUDS(false, 0),
  von: SUN + CUT_CLOUDS(false, 0.55),
  dai: SUN + CUT_CLOUDS(true, 0),
  sao: DRUM_SUN + CUT_CLOUDS(true, 0),
  tia: RAYS,
  that: SOFT_SUN + SOFT_CLOUDS(true),
  moi: SOFT_SUN + SOFT_CLOUDS(false),
}

/** Bầu trời của từng lối vẽ. */
function skyMaterial(dir: THREE.Vector3, time: WorldSpec['time'], look: Look2D) {
  const [top, low, disc] = look.sky[time].map(srgb)
  return new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, toneMapped: false, blending: THREE.NoBlending,
    uniforms: { dir: { value: dir }, night: { value: time === 'night' ? 1 : 0 }, uT: { value: 0 }, top: { value: top }, low: { value: low }, disc: { value: disc } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `
      varying vec3 d; uniform vec3 dir, top, low, disc; uniform float uT, night;
      const vec3 INK = ${n3(srgb(look.ink))};
      const vec3 CLOUD = ${look.clouds === 'sao' ? n3(srgb('#f3e2b6')) : look.clouds === 'dai' ? n3(srgb('#f6ead2')) : 'vec3(.985,.955,.88)'}, CLOUD2 = ${look.clouds === 'sao' ? n3(srgb('#b98a50')) : look.clouds === 'dai' ? n3(srgb('#d9a582')) : 'vec3(.62,.77,.76)'};
      ${NOISE}
      void main(){
        vec3 n = normalize(d);
        float el = asin(n.y), az = atan(n.x, -n.z), px = fwidth(el) * 0.9;
        vec3 c = mix(low, top, smoothstep(0.0, 0.34, el));
        // Sao đêm: chấm tròn cắt gọn, thưa dần về chân trời.
        vec2 g = vec2(az * 9.0, el * 11.0), id = floor(g);
        float h = fract(sin(dot(id, vec2(12.99, 78.23))) * 43758.5);
        float star = length((fract(g) - 0.2 - 0.6 * vec2(h, fract(h * 9.7))) / vec2(9.0 * cos(el), 11.0) * vec2(cos(el) * cos(el), 1.0));
        c = mix(c, vec3(.97,.90,.70), night * step(0.45, h) * smoothstep(0.08, 0.2, el) * smoothstep(px, -px, star - 0.0016 - 0.0016 * fract(h * 5.3)));
        ${SKIES[look.clouds]}
        gl_FragColor = vec4(c, 0.0);
      }`,
  })
}

const PRINT = `
  varying vec2 vUv; uniform sampler2D tC, tD; uniform vec2 px; uniform float near, far, k, w, crease, night;
  uniform vec3 INK, AIR, tint; uniform float bold, inner, shift, sat, bold2;
  float inv(vec2 u){ return (far - texture2D(tD, u).r * (far - near)) / (near * far); }
  // Lá nhỏ và dày: càng xa càng bớt nét, nếu không cả khóm sẽ thành mảng đen.
  float leaf(float c){ float i = mod(c, 32.0); return step(95.5, c) * step(17.5, i) * step(i, 20.5); }
  float code(vec2 u){ return floor(texture2D(tC, u).a * 255.0 + 0.5); }
  void main(){
    // Không phủ vân giấy hay vết mực lên màn hình: lớp đứng yên khi cảnh di chuyển trông như kính bẩn.
    // Mảng màu lệch nhẹ so với bản nét, như tranh in tay.
    vec4 c = texture2D(tC, vUv + vec2(1.1, -0.8) * px * w * shift);
    // Bám đúng tâm điểm ảnh, nếu không mặt phẳng nhìn xiên sẽ bị nhận nhầm là gờ.
    vec2 u = (floor(vUv / px) + 0.5) * px;
    float me = code(u), i0 = inv(u);
    // Vật gần nhất quanh điểm này quyết định nét dày hay mảnh.
    float nearI = i0; vec2 e = px * w * 1.5;
    nearI = max(nearI, max(max(inv(u + e), inv(u - e)), max(inv(u + vec2(e.x, -e.y)), inv(u + vec2(-e.x, e.y)))));
    float z = 1.0 / nearI;
    float r = w * bold2 * mix(1.55, 0.5, smoothstep(5.0, 85.0, z));
    // Bề ngang một điểm ảnh tính ra mét: vật càng nhỏ trên màn hình thì nét càng nhạt, nếu không sẽ thành mảng đen.
    float tiny = smoothstep(0.02, 0.10, z * k);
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
        // Đám đông ở xa cũng vậy: giữ dáng người, bớt nét bên trong.
        float man = step(127.5, hi) * step(hi, 159.5);
        thin *= mix(1.0, 0.18, step(127.5, lo) * man * max(tiny, smoothstep(14.0, 42.0, z)));
        thin *= mix(1.0, 0.55, man * tiny);
        rim += (step(0.5, abs(ka - me)) + step(0.5, abs(kb - me))) * mix(1.0, 0.45, soft) * thin;
        // Độ sâu nghịch đảo là tuyến tính trên mặt phẳng, nên sai khác bậc hai chính là gờ và mép.
        float lap = abs(inv(u + o1) + inv(u - o1) - 2.0 * i0) / nearI / (l * k);
        cut += smoothstep(crease, crease * 2.2, lap) * 2.0 * step(95.5, me) * thin * (1.0 - 0.75 * tiny) * inner;
      }
    }
    float ink = clamp(max(rim, cut) / 7.0, 0.0, 1.0);
    ink = smoothstep(0.12, 0.62, ink);
    float haze = c.a < 0.002 ? 0.0 : smoothstep(42.0, 240.0, 1.0 / i0);
    vec3 col = c.rgb;
    if (c.a > 0.002) col = clamp(mix(vec3(dot(col, vec3(.3,.59,.11))), col, sat) * tint, 0.0, 1.0);
    // Đêm: phủ màu chàm lên mọi mảng, trừ lửa, đèn và màu nóng giữ sáng hơn.
    float warm = smoothstep(0.42, 0.72, col.r - col.b);
    col = mix(col, mix(col * vec3(.52,.66,.82) + vec3(.03,.05,.08), col, warm * 0.6), night * step(0.002, c.a));
    vec3 air = mix(AIR, vec3(.36,.50,.58), night);
    col = mix(col, mix(air, col, 0.22), haze * 0.55);
    ink *= (1.0 - 0.8 * smoothstep(50.0, 230.0, z)) * (1.0 - 0.4 * tiny) * bold;
    col = mix(col, INK, ink);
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
  private look: Look2D
  private sun = { value: new THREE.Vector3(0.4, 0.7, 0.5) }

  constructor(private renderer: THREE.WebGLRenderer, private spec: WorldSpec, quality: Quality) {
    renderer.toneMapping = THREE.NoToneMapping
    const look = (this.look = LOOKS[spec.style ?? 'dong-ho'])
    this.target = new THREE.WebGLRenderTarget(4, 4, { samples: quality === 'dep' ? 4 : 0, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) })
    const mat = new THREE.ShaderMaterial({
      depthTest: false, depthWrite: false, toneMapped: false,
      uniforms: {
        tC: { value: this.target.texture }, tD: { value: this.target.depthTexture }, px: { value: new THREE.Vector2() },
        near: { value: 0.1 }, far: { value: 900 }, k: { value: 0.001 }, night: { value: 0 }, bold: { value: look.bold }, bold2: { value: look.width }, inner: { value: look.inner }, shift: { value: look.shift }, sat: { value: look.sat },
        tint: { value: new THREE.Vector3(...look.tint) }, INK: { value: srgb(look.ink) }, AIR: { value: srgb(spec.style === 'dong-ho' ? GIAY : look.sky[spec.time][1]) }, w: { value: 1 },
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
  }

  /** Đổi vật liệu của mọi vật chưa đổi sang màu in. */
  paint(root: THREE.Object3D) {
    root.traverse((o) => {
      const m = o as THREE.Mesh
      if (!m.material) return
      if (o.userData.sky) {
        this.sun.value = o.userData.sky as THREE.Vector3
        this.sky ??= skyMaterial(this.sun.value, this.spec.time, this.look)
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
    const solid = kind !== 'hat' && (puff || flame || !src.transparent || src.opacity > 0.85)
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
    // Mô hình voi cũng đặt tên da là Da, trùng với da người.
    const beast = kind === 'voi'
    const look = this.look
    const fixed = beast ? { Da: '#aaa294', Nga: '#fbf4e2' }[src.name] : NAMED[src.name]
    const tag = beast ? '' : src.name
    const draw =
      kind === 'dat' ? `pig = vP.y < ${(WATER_Y + 0.42).toFixed(2)} ? vec4(${n3(srgb(look.bank))}, 30.0) : vec4(${n3(srgb(look.ground[this.spec.ground]))}, 31.0);${this.spec.ground === 'mud' ? ` if (vP.y > 1.7) pig = vec4(turf(${n3(srgb(look.ground.grass))}, vP), 27.0);` : ''}${this.spec.ground === 'grass' || this.spec.ground === 'forest' ? ' if (pig.a > 30.5) pig.rgb = turf(pig.rgb, vP);' : ''}`
      : kind === 'nuoc' && look.clouds === 'moi' ? `pig = vec4(sea(${n3(srgb(look.water))}, ${n3(srgb(look.sky[this.spec.time][1]))}, vP), 29.0);`
      : kind === 'nuoc' ? `pig = vec4(waves(${n3(srgb(look.water))}, vP, exp(-distance(vP, cameraPosition) * 0.012)), 29.0);`
      : kind === 'co' ? `pig = vec4(${n3(srgb(look.tuft))}, 31.0);`
      : kind === 'san' ? `if (pig.a > 5.5 && pig.a < 6.5) pig.rgb = ${n3(srgb('#e6b98c'))}; else if (pig.a > 7.5 && pig.a < 10.5) pig.rgb = ${n3(srgb('#dcb078'))}; else if (pig.a > 10.5 && pig.a < 13.5) pig.rgb = ${n3(srgb('#c08a58'))};`
      : kind === 'nui' ? 'vec3 nn = normalize(cross(dFdx(vP), dFdy(vP))); pig.rgb *= dot(nn, vec3(0.75, 0.25, 0.6)) > 0.42 ? 1.0 : 0.9;'
      : line && src.transparent ? `pig = vec4(${n3(srgb('#3f7187'))}, 27.0);`
      : puff ? `pig = vec4(${n3(srgb('#f7ecd2'))}, 28.0);`
      : kind === 'dan' || kind === 'linh' ? 'if (abs(pig.a - 6.0) < 0.5) pig.rgb = face(pig.rgb, vec3(vR.x * 0.8, 1.53 + (vR.y - 1.552) * 0.86, vR.z));'
      : tag === 'Da' ? 'pig.rgb = face(pig.rgb, vR);'
      : tag === 'DaOng' || tag === 'DaBa' ? `pig.rgb = aged(face(pig.rgb, vR), vR, ${tag === 'DaOng' ? '1.0' : '0.0'});`
      : tag === 'Ao' ? 'pig.rgb = cloth(pig.rgb, vR, pig.rgb);'
      : tag === 'Quan' ? 'pig.rgb = pants(pig.rgb, vR);' : ''
    // Phần khuất nắng ngả lạnh; lửa, nước, hạt li ti và vật tự sáng (cờ, đèn) không tính sáng tối.
    const lamp = !!from.emissive && from.emissive.getHex() > 0
    const deep = look.shade * (this.spec.time === 'night' ? 0.5 : 1)
    const shade = !look.shade || lamp || flame || line || kind === 'nuoc' || kind === 'hat' || kind === 'co' || (kind === 'dat' && look.hard) ? '' : `
          vec3 gN = normalize(cross(dFdx(vP), dFdy(vP)));
          vec3 sN = dot(vN, vN) < 0.0001 ? gN : normalize(vN);
          if (dot(sN, gN) < 0.0) sN = -sN;
          float lit = dot(sN, sun)${kind === 'dat' || kind === 'san' ? ' - sun.y + 0.6' : ''}; // Đất bằng luôn sáng, dù nắng thấp.
          lit = ${look.hard ? 'smoothstep(-0.03, 0.03, lit - 0.04)' : 'smoothstep(-0.55, 0.75, lit)'};
          pig.rgb *= mix(vec3(1.0) - ${deep.toFixed(2)} * vec3(0.74, 0.80, 0.60), vec3(1.0), lit);`
    const people = tag.startsWith('Da') || tag === 'TocBac' || tag === 'Ao' || tag === 'Quan' || tag === 'Vien' || tag === 'Toc' || tag === 'Giay' || kind === 'dan' || kind === 'linh'
    const code = CODE[people ? 'nguoi' : kind] * 32
    m.onBeforeCompile = (s, r) => {
      // Lấy lại phần lay động (gió, sóng) của vật liệu cũ, bỏ phần tính sáng.
      const frag = s.fragmentShader
      if (!puff) src.onBeforeCompile(s, r)
      s.fragmentShader = frag
      s.uniforms.uT = this.time
      s.uniforms.sun = this.sun
      s.uniforms.WAVE = { value: srgb(look.wave) }
      s.vertexShader = `flat varying vec4 vPig; varying vec3 vP, vR, vN; uniform vec3 diffuse;\n${TABLE}\n` + s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vP = (modelMatrix * wp).xyz; vR = position;
        #ifdef USE_SKINNING
          vN = objectNormal;
        #else
          vN = normal;
        #endif
        #ifdef USE_INSTANCING
          vN = mat3(instanceMatrix) * vN;
        #endif
        vN = mat3(modelMatrix) * vN;
        vec3 base = diffuse;
        #if defined( USE_COLOR ) || defined( USE_COLOR_ALPHA ) || defined( USE_INSTANCING_COLOR )
          base *= vColor.rgb;
        #endif
        vPig = ${kind === 'nui' ? 'vec4(mix(base * 12.92, 1.055 * pow(max(base, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, base)), 23.0)' : fixed ? `vec4(${n3(srgb(fixed))}, ${(25 + (Math.max(0, Object.keys(NAMED).indexOf(src.name)) % 3)).toFixed(1)})` : 'pigment(base)'};
        ${kind === 'dan' ? DRESS : ''}`)
      s.fragmentShader = `flat varying vec4 vPig; varying vec3 vP, vR, vN; uniform vec3 sun; uniform float uT;\n${people ? FIGURE : ''}${kind === 'nuoc' ? WAVES + SEA : ''}${kind === 'dat' ? TURF : ''}\n` + s.fragmentShader
        .replace('#include <opaque_fragment>', `vec4 pig = vPig; ${draw}
          ${shade}
          gl_FragColor = vec4(pig.rgb, ${solid ? `(${code.toFixed(1)} + pig.a) / 255.0` : 'diffuseColor.a'});`)
        .replace('#include <tonemapping_fragment>', '').replace('#include <colorspace_fragment>', '')
    }
    const id = `${this.spec.style}|${kind}|${src.name}|${solid}|${puff}|${line && src.transparent}|${lamp}|${flame}|${src.onBeforeCompile.toString().length}`
    m.customProgramCacheKey = () => id
    this.made.set(src.uuid + kind, m)
    this.old.add(src)
    this.mine.add(m)
    return m
  }

  render(scene: THREE.Scene, camera: THREE.PerspectiveCamera, t: number, hour = 0) {
    // Vật thêm vào giữa chừng cũng phải đổi màu.
    if (this.count++ % 20 === 0) this.paint(scene)
    for (const [a, b] of this.live) b.opacity = a.opacity
    this.time.value = t
    if (this.sky) {
      const s = this.sky.uniforms
      s.uT!.value = t
      if (this.spec.timeTo) ['top', 'low', 'disc'].forEach((k, i) => s[k]!.value.copy(srgb(this.look.sky[this.spec.time][i]!)).lerp(srgb(this.look.sky[this.spec.timeTo!][i]!), hour))
    }
    const u = this.quad.material.uniforms
    const n = (this.spec.time === 'night' ? 1 - (this.spec.timeTo ? hour : 0) : 0) + (this.spec.timeTo === 'night' ? hour : 0)
    u.night!.value = n
    if (this.sky) this.sky.uniforms.night!.value = n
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
    this.quad.material.dispose()
    this.quad.geometry.dispose()
    for (const m of this.old) m.dispose()
  }
}
