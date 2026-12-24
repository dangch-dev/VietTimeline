import type { TimeOfDay, WorldSpec } from './types'

/**
 * Lối vẽ đổi dần theo thời kỳ, cùng một máy vẽ ở dongho.ts:
 * khắc trống đồng → đất nung → tranh Đông Hồ → men lam, Hàng Trống → tranh in cũ → tranh cổ động → hiện đại.
 * Càng về sau nét viền càng mảnh, ánh sáng càng thật.
 */
export type Style = 'dong-son' | 'dat-nung' | 'dong-ho' | 'men-lam' | 'tranh-in' | 'co-dong' | 'hien-dai'

export interface Look2D {
  /** Màu nét viền, độ dày so với Đông Hồ, độ đậm 0–1, và độ rõ của nét ở gờ trong khối. */
  ink: string
  width: number
  bold: number
  inner: number
  /** Mảng màu lệch khỏi nét như in tay. */
  shift: number
  /** Độ đậm phần khuất nắng; hard: ranh sáng tối cắt gọn. */
  shade: number
  hard: boolean
  /** Độ tươi và ám màu chung. */
  sat: number
  tint: [number, number, number]
  /** Trời: cuon mây cuộn, sao mặt trời trống đồng, dai mây dải, von mây cuộn có vờn màu, that mây thật, tia nắng cổ động, moi trời xanh. */
  clouds: 'cuon' | 'sao' | 'dai' | 'von' | 'that' | 'tia' | 'moi'
  sky: Record<TimeOfDay, [top: string, low: string, disc: string]>
  ground: Record<WorldSpec['ground'], string>
  bank: string
  water: string
  wave: string
  tuft: string
  /** Núi xa: tông lạnh, tông ấm, và màu nhạt dần về phía sau. */
  hills: [cool: string, warm: string, fade: string]
}

const DONG_HO: Look2D = {
  ink: '#231a17', width: 1, bold: 1, inner: 1, shift: 1, shade: 0, hard: false, sat: 1, tint: [1, 1, 1], clouds: 'cuon',
  sky: {
    dawn: ['#f3e4c1', '#f3bd8b', '#d63f24'],
    day: ['#f3e4c1', '#cfdcc6', '#e2572f'],
    dusk: ['#f0c48c', '#e8916a', '#c9321d'],
    night: ['#2c4660', '#6f93a0', '#f7e6b4'],
  },
  ground: { grass: '#b4c078', mud: '#d3ad74', sand: '#f0d79c', stone: '#d9cda9', forest: '#8fae5f' },
  bank: '#e2bf82', water: '#9cc3bd', wave: '#457885', tuft: '#5f9450',
  hills: ['#8fb3b4', '#a9b78f', '#efe2c4'],
}

export const LOOKS: Record<Style, Look2D> = {
  'dong-ho': DONG_HO,
  'dong-son': {
    ...DONG_HO, ink: '#3a2412', width: 1.2, sat: 0.95, tint: [1.03, 0.98, 0.87], clouds: 'sao',
    sky: {
      dawn: ['#ecd9a8', '#dd9a55', '#8c3f22'],
      day: ['#ead9ab', '#cdbf86', '#a5522a'],
      dusk: ['#e9bd78', '#cf7a45', '#7a2a1a'],
      night: ['#2b2f38', '#77684f', '#e8c987'],
    },
    ground: { grass: '#b9ac62', mud: '#c39a62', sand: '#e6c686', stone: '#cbbd93', forest: '#8f9850' },
    bank: '#c99a5c', water: '#86b3a6', wave: '#4d6f63', tuft: '#7d8a3c',
    hills: ['#8f9f8c', '#ab9a68', '#e6d3a4'],
  },
  'dat-nung': {
    ...DONG_HO, ink: '#47200f', width: 1, sat: 0.86, tint: [1.04, 0.95, 0.88], shade: 0.16, hard: true, clouds: 'dai',
    sky: {
      dawn: ['#e9dcc4', '#d98f6a', '#a8321f'],
      day: ['#dfe2d6', '#eac9a0', '#c5512f'],
      dusk: ['#cf8f68', '#9a4431', '#e9b05c'],
      night: ['#262f3f', '#6d5c5f', '#f0d9a4'],
    },
    ground: { grass: '#a8a964', mud: '#b88a60', sand: '#e6bd80', stone: '#c9b698', forest: '#7e9553' },
    bank: '#c8875a', water: '#8fb0a8', wave: '#50706e', tuft: '#5f7d3c',
    hills: ['#93a39c', '#b3916c', '#ead6b6'],
  },
  'men-lam': {
    ...DONG_HO, ink: '#1d3459', width: 0.8, sat: 1.02, tint: [0.97, 1, 1.05], shade: 0.24, clouds: 'von',
    sky: {
      dawn: ['#c9dfe6', '#f6cfaa', '#cf4c28'],
      day: ['#a6cbda', '#f3ead6', '#d9652f'],
      dusk: ['#6d93b4', '#f3b07c', '#c9432a'],
      night: ['#15304f', '#4b7d99', '#f8efcf'],
    },
    ground: { grass: '#9fc088', mud: '#d0b385', sand: '#f3e0b0', stone: '#d8d7c8', forest: '#74a26a' },
    bank: '#e2c692', water: '#7fb3cc', wave: '#1f5b86', tuft: '#3f8560',
    hills: ['#6f9dbb', '#8fb3a6', '#dfe9e4'],
  },
  'tranh-in': {
    ...DONG_HO, ink: '#3a3128', width: 0.55, bold: 0.85, inner: 0.8, shift: 0, sat: 0.74, tint: [1.05, 1.02, 0.94], shade: 0.3, clouds: 'that',
    sky: {
      dawn: ['#b9c1bf', '#ecd6b0', '#f2dcae'],
      day: ['#a9b9bb', '#ece5d2', '#f6e9c8'],
      dusk: ['#97a0ab', '#eab68a', '#f6cf98'],
      night: ['#22304a', '#647a8c', '#ece3c8'],
    },
    ground: { grass: '#a3ab74', mud: '#bfa57a', sand: '#dfcc9f', stone: '#d2cab6', forest: '#7f9660' },
    bank: '#c9b186', water: '#86a9b0', wave: '#4a6a76', tuft: '#6b8450',
    hills: ['#8b9ba3', '#a0a48c', '#e2dcc9'],
  },
  'co-dong': {
    ...DONG_HO, ink: '#33150f', width: 0.6, bold: 0.6, inner: 0.35, shift: 0, sat: 1.12, shade: 0.5, hard: true, clouds: 'tia',
    sky: {
      // Mặt trời vàng, không dùng mặt trời đỏ với tia đỏ trắng để khỏi giống cờ quân Nhật.
      dawn: ['#f7dfa6', '#f2a552', '#ffe27a'],
      day: ['#f9e6b0', '#f3bd5c', '#ffe27a'],
      dusk: ['#e35a30', '#f8b04c', '#fff0bd'],
      night: ['#0f2b45', '#2c7082', '#fbe9a9'],
    },
    ground: { grass: '#98b84c', mud: '#cf9450', sand: '#f0cf84', stone: '#ead9b0', forest: '#4f8f4c' },
    bank: '#d9a55c', water: '#3f98a3', wave: '#1c5c6b', tuft: '#3f8040',
    hills: ['#5b8f9c', '#7d9a5c', '#f3cf8c'],
  },
  'hien-dai': {
    ...DONG_HO, ink: '#24414f', width: 0.45, bold: 0.22, inner: 0.2, shift: 0, sat: 1.08, tint: [1.04, 1.04, 1.05], shade: 0.32, clouds: 'moi',
    sky: {
      dawn: ['#58a6e0', '#ffe3c2', '#fff7e0'],
      day: ['#3f97dc', '#dff1f8', '#fffbe8'],
      dusk: ['#4d7fc6', '#ffc391', '#fff0cc'],
      night: ['#0d1f3c', '#3a5f8c', '#f4f1e0'],
    },
    ground: { grass: '#83c46c', mud: '#c9b48c', sand: '#f1dfb0', stone: '#dcdedb', forest: '#5fa85c' },
    bank: '#c9ccc6', water: '#3b9cc6', wave: '#e6f6fb', tuft: '#4f9e52',
    hills: ['#86b3d6', '#8fbfa0', '#dcecf4'],
  },
}
