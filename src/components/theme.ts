import type { CSSProperties } from 'react'
import type { EraTheme } from '../content/themes'

/** Gắn bảng màu của một thời kỳ vào phần tử; mọi lớp màu bên trong tự đổi theo. */
export const themeStyle = (t: EraTheme): CSSProperties =>
  ({
    '--color-nen': t.nen,
    '--color-giay': t.giay,
    '--color-nhan': t.nhan,
    '--color-nhan2': t.nhan2,
    '--color-phu': t.phu,
    '--color-chu': t.chu,
  }) as CSSProperties
