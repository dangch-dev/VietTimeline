import { eventById, events, themeOf } from '../content'
import type { HistoryEvent } from '../content/types'
import { themeStyle } from './theme'

const SECTIONS = [
  ['context', 'Bối cảnh'],
  ['course', 'Diễn biến'],
  ['result', 'Kết quả'],
  ['meaning', 'Ý nghĩa'],
] as const

/** Sổ tay: phần đọc thêm, chỉ mở khi người dùng muốn. */
export function Notebook({ event, onGo, onClose }: { event: HistoryEvent; onGo: (id: string) => void; onClose: () => void }) {
  const effects = events.flatMap((e) => e.causes.filter((c) => c.eventId === event.id).map((c) => ({ event: e, label: c.label })))
  const links = [
    ...event.causes.flatMap((c) => {
      const from = eventById.get(c.eventId)
      return from ? [{ kind: 'Bắt nguồn từ', event: from, label: c.label }] : []
    }),
    ...effects.map((x) => ({ kind: 'Dẫn tới', ...x })),
  ]
  return (
    <aside
      aria-label={`Sổ tay: ${event.title}`}
      data-testid="notebook"
      style={themeStyle(themeOf(event.eraId))}
      className="hien absolute inset-y-0 right-0 z-30 flex w-full flex-col border-l-[5px] border-nhan bg-giay text-muc sm:w-[26rem]"
    >
      <header className="flex shrink-0 items-start justify-between gap-3 px-5 pt-4 pb-3">
        <div>
          <p className="text-sm font-semibold text-chu tabular-nums">{event.yearDisplay}</p>
          <h2 className="font-serif text-3xl leading-tight font-semibold">{event.title}</h2>
        </div>
        <button type="button" autoFocus onClick={onClose} className="h-11 shrink-0 rounded-sm border border-toc px-3 text-sm font-medium hover:border-nhan">
          Đóng
        </button>
      </header>
      <div className="min-h-0 grow overflow-y-auto overscroll-contain px-5 pb-8">
        <dl className="space-y-3.5">
          {SECTIONS.map(([key, title]) => (
            <div key={key}>
              <dt className="font-serif text-lg font-semibold text-chu">{title}</dt>
              <dd className="leading-relaxed">{event.detail[key]}</dd>
            </div>
          ))}
        </dl>
        {links.length > 0 && (
          <section className="mt-6 space-y-2">
            <h3 className="font-semibold">Mạch nhân quả</h3>
            {links.map((l) => (
              <button key={l.kind + l.event.id} type="button" onClick={() => onGo(l.event.id)} className="block w-full rounded-sm border border-toc px-3 py-2 text-left hover:border-nhan">
                <span className="block text-sm text-muc-nhat">
                  {l.kind} ({l.event.yearDisplay})
                </span>
                <span className="block font-semibold">{l.event.title}</span>
                <span className="block text-sm">{l.label}</span>
              </button>
            ))}
          </section>
        )}
        <section className="mt-6">
          <h3 className="font-semibold">Gặp ở lớp nào?</h3>
          <ul className="mt-1.5 divide-y divide-toc border-y border-toc text-sm">
            {event.curriculumLinks.map((l) => (
              <li key={l.grade} className="grid grid-cols-[4rem_1fr] gap-2 py-2">
                <span className="font-semibold tabular-nums">Lớp {l.grade}</span>
                <span>
                  {l.lesson ? `${l.lesson}: ` : ''}
                  {l.topic}
                  <span className="block text-muc-nhat">
                    {l.bookEdition}
                    {l.mention === 'indirect' && ', nhắc gián tiếp'}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </section>
        <section className="mt-6">
          <h3 className="font-semibold">Nguồn tham khảo</h3>
          <ul className="mt-1 space-y-1 text-sm">
            {event.sources.map((s) => (
              <li key={s.url}>
                <a href={s.url} target="_blank" rel="noreferrer" className="text-chu underline underline-offset-2">
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
        {event.reviewStatus === 'draft' && <p className="mt-6 bg-nen px-3 py-2 text-sm">Bản nháp, chờ giáo viên Lịch sử duyệt. Khung cảnh và lời các nhân vật do dự án dựng lại.</p>}
      </div>
    </aside>
  )
}
