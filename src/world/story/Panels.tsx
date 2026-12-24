import { useState } from 'react'
import { Hud } from '../../components/Hud'
import { photoUrl } from '.'
import type { AnyPanel, CardPanel, OrderPanel, PickPanel, SortPanel } from './types'

interface Props<P> {
  panel: P
  eventId: string
  /** Báo tiến độ về cảnh, ví dụ mắt lưới thứ mấy. */
  onStep?: (n: number) => void
  onDone: () => void
}

/** Xáo cố định theo độ dài, để mỗi lần chơi thứ tự đều khác đáp án nhưng không nhảy khi vẽ lại. */
const mixed = <T,>(a: T[]) => a.map((x, i) => ({ x, i })).sort((p, q) => ((p.i * 7 + 3) % (a.length + 2)) - ((q.i * 7 + 3) % (a.length + 2)) || q.i - p.i)

export function Panel(p: Props<AnyPanel>) {
  const { panel } = p
  return (
    <section aria-label={panel.title} className="khung hien max-h-full w-full max-w-3xl overflow-y-auto rounded-lg border border-white/15 bg-dem/92 p-4 md:p-6">
      <h3 className="font-serif text-2xl leading-snug font-semibold md:text-3xl">{panel.title}</h3>
      {panel.kind === 'order' && <Order {...p} panel={panel} />}
      {panel.kind === 'sort' && <Sort {...p} panel={panel} />}
      {panel.kind === 'pick' && <Pick {...p} panel={panel} />}
      {panel.kind === 'card' && <Card {...p} panel={panel} />}
    </section>
  )
}

function Foot({ note, done, onDone }: { note: string; done: boolean; onDone: () => void }) {
  return (
    <div className="mt-4 flex min-h-11 flex-wrap items-center justify-between gap-3">
      <p aria-live="polite" className="text-lg">
        {note}
      </p>
      {done && (
        <Hud primary autoFocus onClick={onDone}>
          Đi tiếp
        </Hud>
      )}
    </div>
  )
}

const tile = 'relative overflow-hidden rounded-lg border text-left transition-colors duration-200 focus-visible:outline-white'

function Order({ panel, eventId, onStep, onDone }: Props<OrderPanel>) {
  const [list] = useState(() => mixed(panel.items))
  const [n, setN] = useState(0)
  const [wrong, setWrong] = useState<number | null>(null)
  const done = n === panel.items.length
  const tap = (i: number) => {
    if (i < n) return
    if (i !== n) return setWrong(i)
    setWrong(null)
    setN(n + 1)
    onStep?.(n + 1)
  }
  return (
    <>
      <ul className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
        {list.map(({ x, i }) => (
          <li key={x.text}>
            <button
              type="button"
              onClick={() => tap(i)}
              className={`${tile} w-full ${i < n ? 'border-[#f0c987]' : wrong === i ? 'border-[#ff8d7a]' : 'border-white/25 hover:border-white/70'}`}
            >
              {x.photo && <img src={photoUrl(eventId, x.photo)} alt="" className={`aspect-[4/3] w-full object-cover ${i < n ? '' : 'opacity-80'}`} />}
              <span className="block px-2 py-2 text-[0.9375rem] leading-snug">{x.text}</span>
              {i < n && <span className="absolute top-1.5 left-1.5 flex size-8 items-center justify-center rounded-full bg-[#f0c987] font-semibold text-dem tabular-nums">{i + 1}</span>}
            </button>
          </li>
        ))}
      </ul>
      <Foot done={done} onDone={onDone} note={done ? 'Đúng cả rồi!' : wrong !== null ? 'Chưa phải. Chuyện nào xảy ra trước nhỉ?' : 'Bấm theo thứ tự trước sau.'} />
    </>
  )
}

function Sort({ panel, onDone }: Props<SortPanel>) {
  const [list] = useState(() => mixed(panel.items))
  const [placed, setPlaced] = useState<number[]>([])
  const [held, setHeld] = useState<number | null>(null)
  const [wrong, setWrong] = useState(false)
  const done = placed.length === panel.items.length
  const drop = (col: number) => {
    if (held === null) return
    if (panel.items[held]!.col !== col) return setWrong(true)
    setPlaced([...placed, held])
    setHeld(null)
    setWrong(false)
  }
  return (
    <>
      {!done && (
        <ul className="mt-4 flex flex-wrap gap-2">
          {list
            .filter(({ i }) => !placed.includes(i))
            .map(({ x, i }) => (
              <li key={x.text}>
                <button
                  type="button"
                  aria-pressed={held === i}
                  onClick={() => (setHeld(i), setWrong(false))}
                  className={`min-h-11 rounded-lg border px-3 py-2 text-left transition-colors ${held === i ? 'border-[#f0c987] bg-[#f0c987] text-dem' : 'border-white/30 hover:border-white/70'}`}
                >
                  {x.text}
                </button>
              </li>
            ))}
        </ul>
      )}
      <div className="mt-4 grid gap-2" style={{ gridTemplateColumns: `repeat(${panel.columns.length}, minmax(0, 1fr))` }}>
        {panel.columns.map((c, col) => (
          <button
            key={c}
            type="button"
            disabled={held === null}
            onClick={() => drop(col)}
            className={`flex min-h-32 flex-col gap-1.5 rounded-lg border border-dashed p-3 text-left transition-colors ${held === null ? 'border-white/25' : 'border-[#f0c987] hover:bg-white/10'}`}
          >
            <span className="font-serif text-xl font-semibold ten-nguoi text-[#f0c987]">{c}</span>
            {placed
              .filter((i) => panel.items[i]!.col === col)
              .map((i) => (
                <span key={i} className="hien leading-snug">
                  {panel.items[i]!.text}
                </span>
              ))}
          </button>
        ))}
      </div>
      <Foot done={done} onDone={onDone} note={done ? (panel.after ?? 'Đúng cả rồi!') : wrong ? 'Chưa phải ô này, thử ô khác nhé.' : held === null ? 'Chọn một thẻ.' : 'Giờ chọn ô cho thẻ này.'} />
    </>
  )
}

function Pick({ panel, eventId, onDone }: Props<PickPanel>) {
  const [chosen, setChosen] = useState<number | null>(null)
  const o = chosen === null ? null : panel.options[chosen]!
  const photos = panel.options.some((x) => x.photo)
  return (
    <>
      <ul className={`mt-4 grid gap-2 ${photos ? 'sm:grid-cols-3' : ''}`}>
        {panel.options.map((x, i) => (
          <li key={x.text}>
            <button
              type="button"
              disabled={o?.right}
              onClick={() => setChosen(i)}
              className={`${tile} min-h-11 w-full ${chosen === i ? (x.right ? 'border-[#f0c987]' : 'border-[#ff8d7a]') : 'border-white/25 hover:border-white/70'}`}
            >
              {x.photo && <img src={photoUrl(eventId, x.photo)} alt="" className="aspect-[4/3] w-full object-cover" />}
              <span className="block px-3 py-2">{x.text}</span>
            </button>
          </li>
        ))}
      </ul>
      <Foot done={!!o?.right} onDone={onDone} note={o ? (o.reply ?? (o.right ? 'Đúng rồi!' : 'Chưa đúng, thử lại nhé.')) : ''} />
    </>
  )
}

function Card({ panel, onDone }: Props<CardPanel>) {
  return (
    <>
      <p className="mt-3 max-w-[60ch] font-serif text-xl leading-relaxed">{panel.text}</p>
      {panel.source && <p className="mt-2 text-sm text-white/75">{panel.source}</p>}
      {panel.question && <p className="mt-4 max-w-[60ch] text-lg ten-nguoi text-[#f0c987]">{panel.question}</p>}
      <Foot done onDone={onDone} note="" />
    </>
  )
}
