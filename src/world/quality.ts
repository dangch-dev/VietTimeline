/** Hai mức hình ảnh: 'nhe' cho máy yếu, 'dep' cho máy khá, hình tròn mịn. */
export type Quality = 'nhe' | 'dep'

const KEY = 'viettimeline-hinh'
const SLOW = 'viettimeline-may-cham'
const read = (k: string) => {
  try {
    return localStorage.getItem(k)
  } catch {
    return null
  }
}
const write = (k: string, v: string | null) => {
  try {
    if (v === null) localStorage.removeItem(k)
    else localStorage.setItem(k, v)
  } catch {
    // Trình duyệt chặn lưu trữ thì mỗi lần mở lại chọn lại.
  }
}

/** Đoán lần đầu: điện thoại, máy ít RAM hoặc ít nhân dùng mức nhẹ. */
function guess(): Quality {
  const n = navigator as Navigator & { deviceMemory?: number }
  return matchMedia('(pointer: coarse)').matches || (n.deviceMemory ?? 8) <= 4 || (n.hardwareConcurrency ?? 8) <= 4 ? 'nhe' : 'dep'
}

export function getQuality(): Quality {
  const v = read(KEY)
  return v === 'nhe' || v === 'dep' ? v : guess()
}
export function setQuality(q: Quality) {
  write(KEY, q)
  write(SLOW, null)
}

/** Ghi nhớ máy đã chạy chậm ở mức Đẹp, để gợi ý ở màn tóm tắt kế tiếp. */
export const markSlow = () => write(SLOW, '1')
export const wasSlow = () => read(SLOW) === '1'
