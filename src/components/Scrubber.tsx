import { useRef, type KeyboardEvent, type PointerEvent } from 'react'
import { eras, events, eventsOf, themeOf } from '../content'
import { isDimmed, type GradeView } from '../lib/curriculum'

interface Props {
  view: GradeView
  activeId: string
  onActive: (id: string) => void
}

const n = events.length
const at = (i: number) => `${((i + 0.5) / n) * 100}%`

/** Toàn cảnh sáu thời kỳ. Các mốc cách đều để dễ chọn, không theo tỉ lệ năm. */
export function Scrubber({ view, activeId, onActive }: Props) {
  const bar = useRef<HTMLDivElement>(null)
  const index = events.findIndex((e) => e.id === activeId)
  const active = events[index]!
  const go = (i: number) => onActive(events[Math.min(n - 1, Math.max(0, i))]!.id)

  const seek = (e: PointerEvent) => {
    const r = bar.current!.getBoundingClientRect()
    go(Math.floor(((e.clientX - r.left) / r.width) * n))
  }
  const onKeyDown = (e: KeyboardEvent) => {
    const to = { ArrowRight: index + 1, ArrowUp: index + 1, ArrowLeft: index - 1, ArrowDown: index - 1, Home: 0, End: n - 1 }[e.key]
    if (to === undefined) return
    e.preventDefault()
    go(to)
  }
  const arrow = 'flex size-11 shrink-0 items-center justify-center rounded-sm border border-toc bg-giay hover:border-nhan hover:text-chu disabled:opacity-35 disabled:cursor-default'
  let start = 0

  return (
    <nav aria-label="Toàn cảnh sáu thời kỳ" className="z-10 flex items-center gap-3 border-t border-toc bg-nen px-4 py-2 max-md:fixed max-md:inset-x-0 max-md:bottom-0 md:gap-5 md:px-12">
      <button type="button" className={arrow} disabled={index === 0} onClick={() => go(index - 1)} aria-label="Mốc trước">
        <Chevron flip />
      </button>
      <div
        ref={bar}
        role="slider"
        tabIndex={0}
        aria-label="Chọn mốc thời gian"
        aria-valuemin={1}
        aria-valuemax={n}
        aria-valuenow={index + 1}
        aria-valuetext={`${active.yearDisplay}, ${active.title}`}
        onKeyDown={onKeyDown}
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId)
          seek(e)
        }}
        onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && seek(e)}
        className="relative h-12 min-w-0 grow touch-none select-none"
      >
        {eras.map((era) => {
          const count = eventsOf(era.id).length
          const left = start
          start += count
          const on = era.id === active.eraId
          return (
            <div key={era.id} className="absolute inset-y-0 px-px" style={{ left: `${(left / n) * 100}%`, width: `${(count / n) * 100}%` }}>
              <p className={`truncate pt-0.5 text-xs transition-opacity duration-500 max-md:hidden ${on ? 'font-semibold' : 'text-muc-nhat'}`}>{era.title}</p>
              <div className="absolute inset-x-px bottom-2.5 h-1.5" style={{ background: themeOf(era.id).nhan, opacity: on ? 1 : 0.4 }} />
            </div>
          )
        })}
        {events.map((e, i) => (
          <span
            key={e.id}
            data-dot={e.id}
            className={`absolute bottom-[0.8125rem] -translate-x-1/2 translate-y-1/2 rounded-full border-2 border-giay transition-all duration-300 ${
              e.id === activeId ? 'z-10 size-5' : isDimmed(view, e.id) ? 'size-1.5 border-0 opacity-50' : 'size-3 max-md:size-2 max-md:border'
            }`}
            style={{ left: at(i), background: themeOf(e.eraId).nhan }}
          />
        ))}
      </div>
      <button type="button" className={arrow} disabled={index === n - 1} onClick={() => go(index + 1)} aria-label="Mốc sau">
        <Chevron />
      </button>
    </nav>
  )
}

function Chevron({ flip = false }: { flip?: boolean }) {
  return (
    <svg viewBox="0 0 24 24" className={`size-5 ${flip ? 'rotate-180' : ''}`} aria-hidden="true">
      <path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" strokeWidth="2" />
    </svg>
  )
}
