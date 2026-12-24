import { useRef, useState } from 'react'
import { eras, events, eventsOf, themeOf } from '../content'
import type { Era } from '../content/types'
import { isDimmed, type GradeFilter, type GradeView } from '../lib/curriculum'
import { relatedIds } from '../lib/timeline'
import type { Density } from '../lib/urlState'
import { useActiveScroll } from '../lib/useActiveScroll'
import { useVisited } from '../lib/visited'
import { EventCard } from './EventCard'
import { themeStyle } from './theme'

const CARD = 330
const GAP = 48
const INTRO = 290
const PAD = 48

// Mỗi thời kỳ: một tấm giới thiệu rồi tới các thẻ, xếp nối nhau theo chiều ngang.
const centers = new Map<string, number>()
const introX = new Map<string, number>()
let cursor = PAD
for (const era of eras) {
  introX.set(era.id, cursor)
  cursor += INTRO + GAP
  for (const e of eventsOf(era.id)) {
    centers.set(e.id, cursor + CARD / 2)
    cursor += CARD + GAP
  }
  cursor += GAP
}
const TRACK = cursor

const position = new Map(events.map((e, i) => [e.id, i]))
const arcs = events.flatMap((to) =>
  to.causes
    .filter((c) => centers.has(c.eventId))
    .map((c) => ({ key: `${c.eventId}-${to.id}`, from: c.eventId, to: to.id, label: c.label, near: position.get(to.id)! - position.get(c.eventId)! === 1 })),
)

interface Props {
  horizontal: boolean
  density: Density
  grade: GradeFilter
  view: GradeView
  activeId: string
  onActive: (id: string) => void
  onOpen: (id: string) => void
}

export function Timeline({ horizontal, density, grade, view, activeId, onActive, onOpen }: Props) {
  const scroller = useRef<HTMLDivElement>(null)
  const cards = useRef<(HTMLElement | null)[]>([])
  const [hoverId, setHoverId] = useState<string | null>(null)
  const visited = useVisited()
  const focusId = hoverId ?? activeId
  const related = relatedIds(focusId, events)

  useActiveScroll({
    horizontal,
    scroller,
    cards,
    activeIndex: position.get(activeId) ?? 0,
    onActive: (i) => onActive(events[i]!.id),
  })

  const cardsOf = (era: Era) =>
    eventsOf(era.id).map((e) => (
      <li
        key={e.id}
        ref={(el) => {
          cards.current[position.get(e.id)!] = el
        }}
        className="shrink-0"
        style={horizontal ? { width: CARD } : undefined}
      >
        <EventCard
          event={e}
          density={density}
          grade={grade}
          dimmed={isDimmed(view, e.id)}
          active={e.id === activeId}
          related={related.has(e.id)}
          visited={visited.has(e.id)}
          onOpen={() => onOpen(e.id)}
          onHover={(on) => setHoverId(on ? e.id : null)}
        />
      </li>
    ))

  const intro = (era: Era, index: number) => {
    const all = eventsOf(era.id)
    const Tag = index === 0 ? 'h1' : 'h2'
    return (
      <div className="shrink-0" style={horizontal ? { width: INTRO } : undefined}>
        <Tag className="font-serif text-[2.5rem] leading-[1.04] font-semibold text-chu md:text-[2.75rem]">{era.title}</Tag>
        <p className="mt-3 font-medium tabular-nums">{era.span}</p>
        <p className="mt-1 max-w-[32ch] leading-relaxed text-muc-nhat">{era.summary}</p>
        <p className="mt-3 text-sm tabular-nums">
          Đã ghé {all.filter((e) => visited.has(e.id)).length}/{all.length} nơi
        </p>
      </div>
    )
  }

  if (!horizontal) {
    return (
      <div ref={scroller} className="relative z-1 px-4 pt-6 pb-[25vh]">
        {eras.map((era, i) => (
          <section key={era.id} style={themeStyle(themeOf(era.id))} className="mb-14">
            {intro(era, i)}
            <ol className="mt-5 space-y-5">{cardsOf(era)}</ol>
          </section>
        ))}
      </div>
    )
  }

  const zone = density === 'scan' ? 62 : 92
  return (
    <div
      ref={scroller}
      role="region"
      aria-label="Dòng thời gian, cuộn ngang"
      tabIndex={0}
      className="relative z-1 flex min-h-0 min-w-0 grow overflow-auto [scrollbar-color:var(--color-nhan)_transparent] [scrollbar-width:thin]"
    >
      <div className="relative my-auto py-2" style={{ width: TRACK, minWidth: TRACK }}>
        <div className="relative" style={{ height: zone + 18 }}>
          <svg aria-hidden="true" className="absolute inset-0 overflow-visible" width={TRACK} height={zone + 18}>
            {eras.map((era, i) => {
              const x1 = introX.get(era.id)!
              const next = eras[i + 1]
              return <line key={era.id} x1={x1} x2={next ? introX.get(next.id)! : TRACK - PAD} y1={zone} y2={zone} stroke={themeOf(era.id).nhan} strokeWidth="1.5" />
            })}
            {arcs.map((a) => {
              const on = a.from === focusId || a.to === focusId
              const x1 = centers.get(a.from)!
              const x2 = centers.get(a.to)!
              const top = a.near ? zone - 34 : 14
              const r = Math.min(60, (x2 - x1) / 2)
              return (
                <path
                  key={a.key}
                  d={`M${x1},${zone} Q${x1},${top} ${x1 + r},${top} H${x2 - r} Q${x2},${top} ${x2},${zone}`}
                  fill="none"
                  stroke={on ? 'var(--color-nhan)' : 'var(--color-nhan2)'}
                  strokeWidth={on ? 2.25 : 1}
                  opacity={on ? 1 : a.near ? 0.7 : 0.25}
                  className="transition-[stroke,opacity] duration-500"
                />
              )
            })}
            {events.map((e) => (
              <circle
                key={e.id}
                cx={centers.get(e.id)}
                cy={zone}
                r={e.id === activeId ? 7 : 4.5}
                fill={isDimmed(view, e.id) ? 'var(--color-nen)' : themeOf(e.eraId).nhan}
                stroke={themeOf(e.eraId).nhan}
                strokeWidth="1.5"
                className="transition-[r] duration-300"
              />
            ))}
          </svg>
          {density !== 'scan' &&
            arcs
              .filter((a) => a.near || a.from === focusId || a.to === focusId)
              .map((a) => {
                const on = a.from === focusId || a.to === focusId
                // Nhãn của đường nối xa đặt cạnh sự kiện đang xem để luôn nhìn thấy.
                const x = a.near ? (centers.get(a.from)! + centers.get(a.to)!) / 2 : a.to === focusId ? centers.get(a.to)! - 190 : centers.get(a.from)! + 190
                return (
                  <p
                    key={a.key}
                    className={`absolute -translate-x-1/2 bg-nen px-1.5 text-[0.8125rem] leading-tight whitespace-nowrap ${on ? 'font-medium text-chu' : 'text-muc-nhat'}`}
                    style={{ left: x, top: a.near ? zone - 42 : 6 }}
                  >
                    {a.label}
                  </p>
                )
              })}
        </div>
        <div className="flex items-start" style={{ paddingInline: PAD, gap: GAP * 2 }}>
          {eras.map((era, i) => (
            <section key={era.id} className="flex items-center" style={{ ...themeStyle(themeOf(era.id)), gap: GAP }}>
              {intro(era, i)}
              <ol className="flex items-start" style={{ gap: GAP }}>
                {cardsOf(era)}
              </ol>
            </section>
          ))}
        </div>
      </div>
    </div>
  )
}
