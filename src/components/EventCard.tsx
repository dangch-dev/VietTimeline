import { useState } from 'react'
import type { HistoryEvent } from '../content/types'
import { linkFor, type GradeFilter } from '../lib/curriculum'
import type { Density } from '../lib/urlState'

interface Props {
  event: HistoryEvent
  density: Density
  grade: GradeFilter
  dimmed: boolean
  active: boolean
  related: boolean
  visited: boolean
  onOpen: () => void
  onHover: (on: boolean) => void
}

/** Thẻ trưng bày: khung ảnh có viền đệm, dải màu thời kỳ ở cạnh trái. */
export function EventCard({ event, density, grade, dimmed, active, related, visited, onOpen, onHover }: Props) {
  const link = linkFor(event, grade)
  return (
    <article
      data-event={event.id}
      data-dimmed={dimmed}
      data-active={active}
      onPointerEnter={(e) => e.pointerType === 'mouse' && onHover(true)}
      onPointerLeave={() => onHover(false)}
      onFocus={() => onHover(true)}
      onBlur={() => onHover(false)}
      className={`group relative rounded-sm border border-l-[5px] border-toc border-l-nhan bg-giay p-2.5 transition-[opacity,filter,box-shadow] duration-500 ease-out ${
        active ? 'shadow-[0_0_0_1.5px_var(--color-nhan)]' : related ? 'shadow-[0_0_0_1.5px_var(--color-nhan2)]' : ''
      } ${dimmed ? 'opacity-40 grayscale focus-within:opacity-100 focus-within:grayscale-0 hover:opacity-100 hover:grayscale-0' : ''}`}
    >
      <div className="relative overflow-hidden border border-toc md:h-[clamp(9rem,36vh,22rem)] thap:h-[20.5vh]">
        <Poster id={event.id} title={event.title} />
        <span className="absolute right-2 bottom-2 rounded-sm bg-dem/85 px-2.5 py-1.5 text-sm font-medium text-white transition-colors duration-300 group-hover:bg-nhan">
          {visited ? 'Ghé lại' : 'Bước vào'}
        </span>
      </div>
      <div className="px-1 pt-2.5 pb-0.5">
        <p className="flex items-baseline justify-between gap-2 text-sm text-muc-nhat tabular-nums">
          <span className="font-semibold text-chu">{event.yearDisplay}</span>
          <span>{visited ? 'Đã ghé thăm' : event.dynasty}</span>
        </p>
        <h3 className="mt-0.5 font-serif text-[1.45rem] leading-[1.15] font-semibold">
          <button type="button" onClick={onOpen} className="text-left outline-none after:absolute after:inset-0 focus-visible:after:outline-3 focus-visible:after:outline-nhan">
            {event.title}
          </button>
        </h3>
        {density !== 'scan' && <p className="mt-1.5 text-[0.9375rem] leading-snug">{event.hook}</p>}
        {link && (
          <p className="mt-1.5 line-clamp-2 text-sm leading-snug font-medium text-chu" data-testid="lesson">
            {link.lesson ? `${link.lesson}: ` : ''}
            {link.topic}
          </p>
        )}
        <ul className="mt-2 flex flex-wrap gap-x-2 text-xs text-muc-nhat tabular-nums" aria-label="Các lớp gặp mốc này">
          {event.curriculumLinks.map((l) => (
            <li key={l.grade} className={l.grade === grade ? 'font-semibold text-chu' : ''}>
              Lớp {l.grade}
            </li>
          ))}
        </ul>
      </div>
    </article>
  )
}

export function Poster({ id, title }: { id: string; title: string }) {
  const [failed, setFailed] = useState(false)
  if (failed) return <div className="aspect-video size-full bg-linear-to-b from-nen to-phu" />
  return (
    <img
      src={`${import.meta.env.BASE_URL}canh/${id}.jpg`}
      alt={`Khung cảnh dựng lại: ${title}`}
      width={960}
      height={600}
      loading="lazy"
      onError={() => setFailed(true)}
      className="block aspect-video size-full object-cover transition-transform duration-[600ms] ease-out group-hover:scale-[1.04]"
    />
  )
}
