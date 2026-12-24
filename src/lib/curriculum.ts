import type { CurriculumLink, Grade, HistoryEvent } from '../content/types'

export type GradeFilter = Grade | null
export const GRADES: Grade[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]

export function linkFor(event: HistoryEvent, grade: GradeFilter): CurriculumLink | undefined {
  return grade === null ? undefined : event.curriculumLinks.find((l) => l.grade === grade)
}

export interface GradeView {
  /** null nghĩa là không lọc. */
  matched: Set<string> | null
  message: string
}

export function viewForGrade(grade: GradeFilter, events: HistoryEvent[]): GradeView {
  if (grade === null) return { matched: null, message: 'Đang hiện tất cả các lớp.' }
  const ids = events.filter((e) => linkFor(e, grade)).map((e) => e.id)
  const n = ids.length
  // Lớp 1–3 chưa có môn Lịch sử, phải nói rõ để không hiểu lầm.
  const message =
    grade === 1
      ? `Lớp 1 chưa học lịch sử. Đây là ${n} nơi dễ khám phá để làm quen.`
      : grade <= 3
        ? `Lớp ${grade} chưa có môn Lịch sử, nhưng gặp ${n} mốc này trong môn khác.`
        : `Lớp ${grade} học ${n} mốc.`
  return { matched: new Set(ids), message }
}

export const isDimmed = (view: GradeView, id: string) => view.matched !== null && !view.matched.has(id)
