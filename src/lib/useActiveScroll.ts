import { useCallback, useEffect, useRef, type RefObject } from 'react'
import { indexAtScroll, scrollForCenter } from './timeline'

/** Điện thoại: tâm vùng nhìn, lệch xuống vì đầu trang cao hơn thanh dưới. */
const MID = 0.54

interface Options {
  horizontal: boolean
  scroller: RefObject<HTMLElement | null>
  /** Các phần tử thẻ, theo thứ tự thời gian. */
  cards: RefObject<(HTMLElement | null)[]>
  activeIndex: number
  onActive: (index: number) => void
}

/** Đồng bộ hai chiều giữa vị trí cuộn và sự kiện đang xem. */
export function useActiveScroll({ horizontal, scroller, cards, activeIndex, onActive }: Options) {
  const shown = useRef(0)
  const autoScrolling = useRef(false)
  const firstRun = useRef(true)
  const latest = useRef({ activeIndex, onActive })
  useEffect(() => {
    latest.current = { activeIndex, onActive }
  })

  const measure = useCallback(() => {
    const el = scroller.current
    if (!el) return null
    if (horizontal) {
      const left = el.getBoundingClientRect().left
      const centers = cards.current.map((c) => {
        const r = c!.getBoundingClientRect()
        return r.left - left + el.scrollLeft + r.width / 2
      })
      return { centers, scroll: el.scrollLeft, viewport: el.clientWidth, max: el.scrollWidth - el.clientWidth }
    }
    const centers = cards.current.map((c) => {
      const r = c!.getBoundingClientRect()
      return r.top + scrollY + r.height / 2
    })
    return { centers, scroll: scrollY, viewport: innerHeight, max: document.documentElement.scrollHeight - innerHeight }
  }, [cards, horizontal, scroller])

  const goTo = useCallback(
    (index: number, smooth: boolean) => {
      const m = measure()
      if (!m) return
      const center = m.centers[index] ?? 0
      const target =
        index === 0 && horizontal
          ? 0
          : horizontal && index === m.centers.length - 1
            ? m.max
            : horizontal
            ? scrollForCenter(center, m.viewport, m.max)
            : Math.min(m.max, Math.max(0, center - m.viewport * MID))
      if (Math.abs(target - m.scroll) < 2) return
      autoScrolling.current = true
      const calm = matchMedia('(prefers-reduced-motion: reduce)').matches
      const behavior = smooth && !calm ? 'smooth' : 'instant'
      if (horizontal) scroller.current!.scrollTo({ left: target, behavior })
      else window.scrollTo({ top: target, behavior })
    },
    [horizontal, measure, scroller],
  )

  // Chọn sự kiện bằng nút, phím, thanh kéo: cuộn tới thẻ đó.
  useEffect(() => {
    const first = firstRun.current
    firstRun.current = false
    if (shown.current === activeIndex) return
    shown.current = activeIndex
    goTo(activeIndex, !first)
  }, [activeIndex, goTo])

  // Người dùng tự cuộn: đổi sự kiện đang xem.
  useEffect(() => {
    const el = scroller.current
    if (!el) return
    const source: HTMLElement | Document = horizontal ? el : document

    const onScroll = () => {
      if (autoScrolling.current) return
      const m = measure()
      if (!m) return
      const index = horizontal
        ? indexAtScroll(m.centers, m.scroll, m.viewport, m.max)
        : indexAtScroll(m.centers, m.scroll + m.viewport * MID, 0, 0)
      shown.current = index
      if (index !== latest.current.activeIndex) latest.current.onActive(index)
    }
    const release = () => {
      autoScrolling.current = false
    }
    const onWheel = (e: WheelEvent) => {
      release()
      if (!horizontal || e.ctrlKey || e.shiftKey || Math.abs(e.deltaY) <= Math.abs(e.deltaX)) return
      // Trang còn cuộn dọc được thì không giành con lăn.
      if (document.documentElement.scrollHeight > innerHeight + 1) return
      const max = el.scrollWidth - el.clientWidth
      if ((e.deltaY < 0 && el.scrollLeft <= 0) || (e.deltaY > 0 && el.scrollLeft >= max - 1)) return
      e.preventDefault()
      el.scrollLeft += e.deltaY * (e.deltaMode === 1 ? 36 : 1)
    }

    source.addEventListener('scroll', onScroll, { passive: true })
    source.addEventListener('scrollend', release)
    el.addEventListener('wheel', onWheel, { passive: false })
    el.addEventListener('pointerdown', release)
    el.addEventListener('touchstart', release, { passive: true })
    return () => {
      source.removeEventListener('scroll', onScroll)
      source.removeEventListener('scrollend', release)
      el.removeEventListener('wheel', onWheel)
      el.removeEventListener('pointerdown', release)
      el.removeEventListener('touchstart', release)
    }
  }, [horizontal, measure, scroller])

  // Mở/đóng ngăn chi tiết làm đổi bề rộng: giữ nguyên thẻ đang xem.
  useEffect(() => {
    const el = scroller.current
    if (!el || !horizontal) return
    let width = el.clientWidth
    const ro = new ResizeObserver(() => {
      if (el.clientWidth === width) return
      width = el.clientWidth
      goTo(latest.current.activeIndex, false)
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [goTo, horizontal, scroller])
}
