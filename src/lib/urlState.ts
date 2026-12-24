import type { Grade } from '../content/types'
import { GRADES, type GradeFilter } from './curriculum'

export type Density = 'scan' | 'core' | 'deep'
export const DENSITIES: Density[] = ['scan', 'core', 'deep']

export interface ViewState {
  grade: GradeFilter
  density: Density
  eventId: string
}

/** Đọc trạng thái từ #lop=7&muc=core&sk=..., bỏ qua giá trị không hợp lệ. */
export function parseHash(hash: string, eventIds: string[]): ViewState {
  const p = new URLSearchParams(hash.replace(/^#/, ''))
  const grade = Number(p.get('lop')) as Grade
  const density = p.get('muc') as Density
  const eventId = p.get('sk') ?? ''
  return {
    grade: GRADES.includes(grade) ? grade : null,
    density: DENSITIES.includes(density) ? density : 'scan',
    eventId: eventIds.includes(eventId) ? eventId : (eventIds[0] ?? ''),
  }
}

export function toHash(s: ViewState): string {
  const p = new URLSearchParams()
  if (s.grade !== null) p.set('lop', String(s.grade))
  p.set('muc', s.density)
  p.set('sk', s.eventId)
  return `#${p}`
}
