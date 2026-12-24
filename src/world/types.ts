import type * as THREE from 'three'
import type { Kit } from './kit'
import type { Style } from './looks'

/** Hệ tọa độ: mét, y hướng lên. Người chơi xuất phát quanh z = +30 và nhìn về -z (phía xa). */
export type XZ = [x: number, z: number]

export interface Look {
  /** Người già: tóc bạc; 'ong' thêm râu. Hiện chỉ lối Đông Hồ vẽ. */
  old?: 'ong' | 'ba'
  /** Màu áo và quần, mã hex. */
  top?: string
  bottom?: string
  hat?: 'non' | 'turban' | 'helmet' | 'feather' | 'crown' | 'pith' | 'cap' | 'mu-coi' | 'none'
  /** Vật cầm tay. */
  hold?: 'spear' | 'sword' | 'bow' | 'oar' | 'scroll' | 'basket' | 'flag' | 'rifle' | 'staff' | 'none'
  /** Áo dài chấm gối trở xuống. */
  robe?: boolean
  child?: boolean
}

export interface Npc {
  id: string
  pose?: 'stand' | 'cheer' | 'fight' | 'kneel'
  /** Người dân, người lính... Không đặt lời bịa vào miệng nhân vật có thật. */
  name: string
  at: XZ
  /** Góc quay quanh trục y, radian. 0 là nhìn về +z (phía người chơi tới). */
  rot?: number
  look: Look
  /** 2–3 câu nói, mỗi câu tối đa 14 từ. Giọng kể như đang sống trong thời điểm đó. */
  lines: string[]
  /** Câu hỏi chọn, để người chơi tham gia. Mỗi cảnh tối đa một. */
  ask?: { question: string; options: { text: string; reply: string; right?: boolean }[] }
}

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night'

export interface WorldSpec {
  /** Trùng id sự kiện. */
  eventId: string
  time: TimeOfDay
  /** Giờ cuối, khi cảnh đổi giờ trong lúc chơi (kit.hour từ 0 tới 1). */
  timeTo?: TimeOfDay
  weather?: 'clear' | 'mist' | 'rain' | 'embers' | 'petals'
  ground: 'grass' | 'mud' | 'sand' | 'stone' | 'forest'
  /** Lối vẽ theo thời kỳ (looks.ts). Bỏ trống là 3D thường. */
  style?: Style
  terrain?: {
    /** Lòng sông, nước ở y = -0.6. Người chơi không lội được, chỉ đi trên cầu hoặc kit.deck. */
    rivers?: { path: XZ[]; width: number }[]
    hills?: { at: XZ; r: number; h: number }[]
    /** Biển phủ mọi nơi có z nhỏ hơn giá trị này. */
    seaBeyondZ?: number
    /** Chỉnh độ cao cuối cùng, cho địa hình có hình dạng riêng. */
    shape?: (x: number, z: number, y: number) => number
    /** Có mặt nước dù không khai sông, biển. */
    water?: boolean
    /** Thấp hơn mức này thì không đi được, mặc định -0.45. */
    minY?: number
  }
  /** Trang phục người chơi, mặc định là người du hành. */
  player?: Look
  spawn: XZ
  /** Nửa cạnh vùng đi lại được quanh gốc tọa độ, mặc định 45. */
  bounds?: number
  /** Dòng mục tiêu khi vào cảnh, tối đa 8 từ. */
  goal: string
  /** 3–4 nhân vật, cách nhau 12–25 m, dẫn người chơi đi sâu dần vào cảnh. */
  npcs: Npc[]
  /** Dựng cảnh bằng kit. Trả về hàm cập nhật nếu cần chuyển động. */
  build(kit: Kit, three: typeof THREE): void | WorldAnimation
  /** Đoạn phim khi đã gặp đủ nhân vật. */
  finale: {
    /** Tối đa 6 từ. */
    title: string
    /** Tối đa 14 từ. */
    line: string
    /** Camera bay từ from tới to, luôn nhìn về look. */
    from: [number, number, number]
    to: [number, number, number]
    look: [number, number, number]
    /** Giây, 7–10. */
    seconds: number
  }
  /** Góc máy đẹp nhất, dùng chụp ảnh cho thẻ sự kiện. */
  poster: { from: [number, number, number]; look: [number, number, number] }
}

/** t: giây từ lúc vào cảnh; dt: giây từ khung trước; f: tiến độ phim cao trào 0–1 (0 khi chưa chiếu, giữ 1 khi xong). */
export type WorldAnimation = (t: number, dt: number, f: number) => void
