import * as THREE from 'three'
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js'

/** Mô hình dựng bằng Blender (scripts/blender), xuất ra public/models. */
const NAMES = [
  'nguoi', 'voi',
  'gate-ngo-mon', 'gate-citadel', 'gate-three-arch', 'gate-van-mieu',
  'house-stilt', 'house-thatch', 'house-tile', 'house-shop',
  'tower-cham', 'tower-pagoda', 'boat-junk',
] as const
export type ModelName = (typeof NAMES)[number]

const ready = new Map<string, GLTF>()
let loading: Promise<void> | null = null

/** Tải một lần cho cả phiên. File nào lỗi thì cảnh dùng mô hình dựng bằng code. */
export function loadModels(): Promise<void> {
  const loader = new GLTFLoader()
  loading ??= Promise.all(
    NAMES.map(async (n) => {
      try {
        const g = await loader.loadAsync(`${import.meta.env.BASE_URL}models/${n}.glb`)
        g.scene.traverse((o) => {
          if (!(o instanceof THREE.Mesh)) return
          o.castShadow = true
          o.receiveShadow = true
          // Dùng chung cho mọi cảnh nên không được giải phóng khi rời cảnh.
          o.geometry.dispose = () => {}
          o.geometry.userData.shared = true
          // Nhà, cổng, tháp đã có pháp tuyến đúng từ Blender; mái nhiều lớp mà bo cong thì cắt vào nhau.
          if (/^(house|gate|tower)/.test(n)) o.geometry.userData.min = true
        })
        ready.set(n, g)
      } catch (e) {
        console.warn(`Không tải được mô hình ${n}`, e)
      }
    }),
  ).then(() => {})
  return loading
}

export const model = (name: string) => ready.get(name)

/** Thay phần hình của một công trình, giữ nguyên vị trí và vùng va chạm. */
export function dress(group: THREE.Group, name: string): THREE.Group {
  const m = model(name)
  if (!m) return group
  for (const c of [...group.children]) if (c instanceof THREE.Mesh) group.remove(c)
  group.add(m.scene.clone())
  return group
}
