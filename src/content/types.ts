export type Grade = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12

export interface CurriculumLink {
  grade: Grade
  topic: string
  /** Số bài trong sách, ví dụ "Bài 14". */
  lesson?: string
  /**
   * direct: bài học đúng nội dung này; indirect: chỉ nhắc qua nhân vật, bối cảnh;
   * suggested: chương trình không có, dự án gợi ý để làm quen (lớp 1).
   */
  mention: 'direct' | 'indirect' | 'suggested'
  bookEdition: string
}

export interface Source {
  title: string
  url: string
}

export interface Era {
  id: string
  title: string
  /** Năm dạng số, âm là trước Công nguyên. */
  yearStart: number
  yearEnd: number
  span: string
  summary: string
}

export interface Cause {
  eventId: string
  /** Vì sao sự kiện trước dẫn tới sự kiện này, tối đa 40 kí tự. */
  label: string
}

export interface HistoryEvent {
  id: string
  eraId: string
  yearStart: number
  yearEnd: number
  yearDisplay: string
  /** Triều đại hoặc bối cảnh, 1–3 từ. */
  dynasty: string
  /** Tên ngắn, tối đa 5 từ nếu được. */
  title: string
  /** Một câu gợi mở, tối đa 12 từ. Đây là dòng chữ duy nhất trên thẻ. */
  hook: string
  /** 1–3 từ khóa. */
  keywords: string[]
  causes: Cause[]
  /** Chỉ hiện trong Sổ tay. Mỗi mục tối đa 28 từ. */
  detail: { context: string; course: string; result: string; meaning: string }
  curriculumLinks: CurriculumLink[]
  sources: Source[]
  reviewStatus: 'draft' | 'approved'
}
