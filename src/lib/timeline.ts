import type { HistoryEvent } from '../content/types'

/**
 * Vạch chuẩn trượt từ mép trái (đầu trang) sang mép phải (cuối trang),
 * nhờ vậy thẻ đầu và thẻ cuối đều có thể trở thành thẻ đang xem.
 */
export function indexAtScroll(centers: number[], scroll: number, viewport: number, maxScroll: number): number {
  const line = scroll + (maxScroll > 0 ? (scroll / maxScroll) * viewport : 0)
  let best = 0
  centers.forEach((c, i) => {
    if (Math.abs(c - line) < Math.abs((centers[best] ?? 0) - line)) best = i
  })
  return best
}

/** Nghịch đảo của indexAtScroll: cần cuộn tới đâu để thẻ này là thẻ đang xem. */
export function scrollForCenter(center: number, viewport: number, maxScroll: number): number {
  if (maxScroll <= 0) return 0
  return Math.min(maxScroll, Math.max(0, center / (1 + viewport / maxScroll)))
}

/** Các sự kiện nối trực tiếp với một sự kiện: tiền đề và hệ quả. */
export function relatedIds(id: string, events: HistoryEvent[]): Set<string> {
  const out = new Set<string>()
  for (const e of events)
    for (const c of e.causes) {
      if (e.id === id) out.add(c.eventId)
      if (c.eventId === id) out.add(e.id)
    }
  return out
}
