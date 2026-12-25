import { useCallback, useEffect, useRef, useState } from 'react'
import { Hud } from '../../components/Hud'
import { Notebook } from '../../components/Notebook'
import { themeStyle } from '../../components/theme'
import { eventById, events, themeOf } from '../../content'
import type { HistoryEvent } from '../../content/types'
import { markVisited } from '../../lib/visited'
import { loadModels } from '../models'
import { RoughEdge } from '../RoughEdge'
import { Ambience } from '../sound'
import { Stick } from '../Stick'
import { loadStory, photoUrl } from '.'
import { StoryEngine, type StoryState } from './engine'
import { Closing, Pages } from './Pages'
import { Panel } from './Panels'
import type { Story } from './types'

interface Props {
  event: HistoryEvent
  onExit: () => void
  onGo: (id: string) => void
  /** Tên ảnh cần chụp, chỉ dùng cho npm run chup-canh. */
  photo?: string | null
}

const saveKey = (id: string) => `viettimeline-truyen-${id}`
function saved(id: string): number {
  try {
    return Number(localStorage.getItem(saveKey(id))) || 0
  } catch {
    return 0
  }
}

/** Những câu em đã chọn, để các hồi sau nhắc lại. */
const memoryKey = (id: string) => `viettimeline-nho-${id}`
function remembered(id: string): Record<string, string> {
  try {
    return JSON.parse(localStorage.getItem(memoryKey(id)) ?? '{}')
  } catch {
    return {}
  }
}
function remember(id: string, m: Record<string, string>) {
  try {
    localStorage.setItem(memoryKey(id), JSON.stringify(m))
  } catch {
    // Không lưu được thì hồi sau dùng câu nói chung.
  }
}

/** Một truyện nhiều hồi: màn mở đầu, từng hồi, ôn bài, kết. */
export default function StoryWorld({ event, onExit, onGo, photo = null }: Props) {
  const [story, setStory] = useState<Story | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [place, setPlace] = useState<number | 'mo-dau' | 'on-bai' | 'ket'>('mo-dau')
  /** Trang đọc: hiện trước mỗi hồi, hoặc mở lại giữa chừng. 'het' là màn khép hồi. */
  const [brief, setBrief] = useState<'truoc' | 'lai' | 'het' | null>(null)
  const [notes, setNotes] = useState(false)
  const [menu, setMenu] = useState(false)
  const [muted, setMuted] = useState(false)
  const theme = themeOf(event.eraId)
  const next = events[events.findIndex((e) => e.id === event.id) + 1]

  useEffect(() => {
    let alive = true
    Promise.all([loadStory(event.id), loadModels()]).then(
      ([s]) => alive && (s ? setStory(s) : setError('Truyện này chưa dựng xong.')),
      () => alive && setError('Không tải được truyện.'),
    )
    return () => {
      alive = false
    }
  }, [event.id])

  const go = useCallback(
    (to: number | 'on-bai' | 'ket') => {
      setMenu(false)
      setPlace(to)
      setBrief(typeof to === 'number' ? 'truoc' : null)
      if (to === 'ket') markVisited(event.id)
      try {
        localStorage.setItem(saveKey(event.id), String(typeof to === 'number' ? to : 0))
      } catch {
        // Trình duyệt chặn lưu trữ thì chỉ mất chỗ đang chơi.
      }
    },
    [event.id],
  )

  /** Hết hồi: lưu sẵn chỗ hồi sau, phòng khi em thoát ngay ở màn khép hồi. */
  const close = useCallback(
    (index: number) => {
      setBrief('het')
      try {
        localStorage.setItem(saveKey(event.id), String(index + 1))
      } catch {
        // Trình duyệt chặn lưu trữ thì chỉ mất chỗ đang chơi.
      }
    },
    [event.id],
  )

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      if (notes) setNotes(false)
      else if (menu) setMenu(false)
      else if (brief === 'lai') setBrief(null)
      else onExit()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [brief, menu, notes, onExit])

  const now = typeof place === 'number' ? story?.chapters[place] : undefined
  /** Khung chữ, nút theo cùng lối vẽ với hồi đang chơi. */
  const style = (now ?? story?.chapters[0])?.world.style
  const folk = !story || !!style

  const shell = (children: React.ReactNode) => (
    <div role="dialog" aria-modal="true" data-loi={style} aria-label={`Truyện: ${event.title}`} style={themeStyle(theme)} className={`fixed inset-0 z-50 overflow-hidden bg-dem text-white ${folk ? 'tranh' : ''}`}>
      {folk && <RoughEdge />}
      {children}
    </div>
  )

  if (photo) {
    const p = story?.photos[photo]
    return shell(story && p && <Shot story={story} name={photo} />)
  }

  const resume = saved(event.id)
  const chapter = now

  return shell(
    <>
      {place !== 'mo-dau' && !chapter && <Backdrop id={event.id} />}
      <div inert={notes || menu} className="absolute inset-0">
        {chapter && story && (!brief || brief === 'lai') && (
          <div inert={brief === 'lai'} className="absolute inset-0">
          <ChapterView
            key={chapter.id}
            story={story}
            index={place as number}
            muted={muted}
            paused={notes || menu || brief === 'lai'}
            onDone={() => close(place as number)}
          />
          </div>
        )}
        {chapter && story && (brief === 'truoc' || brief === 'lai') && <Pages key={chapter.id} story={story} index={place as number} again={brief === 'lai'} onStart={() => setBrief(null)} />}
        {chapter && story && brief === 'het' && (
          <Closing
            story={story}
            index={place as number}
            onAgain={() => go(place as number)}
            onNext={() => go((place as number) + 1 < story.chapters.length ? (place as number) + 1 : 'on-bai')}
          />
        )}

        {place === 'mo-dau' && (
          <>
            <Backdrop id={event.id} />
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 overflow-y-auto px-5 py-20 text-center">
              <div className="khung flex max-w-4xl flex-col items-center gap-4 md:px-14">
              <p className="font-serif text-2xl tabular-nums md:text-3xl">{event.yearDisplay}</p>
              <h2 className="font-serif text-4xl font-semibold text-balance md:text-7xl">{story?.title ?? event.title}</h2>
              {story ? (
                <>
                  <p className="max-w-[34ch] font-serif text-xl text-balance md:text-2xl">{story.question}</p>
                  <p className="max-w-[44ch] text-balance text-white/85">{story.role}</p>
                  <div className="mt-2 flex flex-wrap justify-center gap-2">
                    {resume > 0 && story.chapters[resume] ? (
                      <>
                        <Hud primary autoFocus onClick={() => go(resume)}>
                          Chơi tiếp hồi {resume + 1}
                        </Hud>
                        <Hud
                          onClick={() => {
                            remember(event.id, {})
                            go(0)
                          }}
                        >
                          Chơi từ đầu
                        </Hud>
                      </>
                    ) : (
                      <Hud
                        primary
                        autoFocus
                        onClick={() => {
                          remember(event.id, {})
                          go(0)
                        }}
                      >
                        Bắt đầu
                      </Hud>
                    )}
                  </div>
                </>
              ) : (
                <p className="font-serif text-2xl">{error ?? 'Đang mở truyện…'}</p>
              )}
              </div>
            </div>
          </>
        )}

        {place === 'on-bai' && story && <Review story={story} onDone={() => go('ket')} />}

        {place === 'ket' && story && (
          <div className="absolute inset-0 flex flex-col items-center justify-center px-6 text-center">
            <div className="khung flex max-w-4xl flex-col items-center gap-4 md:px-14">
            <h2 className="hien font-serif text-4xl font-semibold text-balance md:text-6xl">{story.title}</h2>
            <p className="hien max-w-[42ch] font-serif text-xl text-balance md:text-2xl">{story.ending}</p>
            <div className="mt-2 flex flex-wrap justify-center gap-2">
              {next && (
                <Hud primary autoFocus onClick={() => onGo(next.id)}>
                  Tới {next.title}
                </Hud>
              )}
              <Hud
                onClick={() => {
                  remember(event.id, {})
                  go(0)
                }}
              >
                Chơi lại
              </Hud>
              <Hud onClick={onExit}>Về dòng thời gian</Hud>
            </div>
            </div>
          </div>
        )}
      </div>

      <header inert={notes} className={`absolute inset-x-0 top-0 z-10 flex items-center gap-2 p-3 md:p-4 ${notes ? 'opacity-0' : ''}`}>
        <Hud onClick={onExit}>
          <span className="max-sm:hidden">Dòng thời gian</span>
          <span className="sm:hidden">Thoát</span>
        </Hud>
        <span className="ml-auto" />
        {chapter && !brief && (
          <span className="max-sm:hidden">
            <Hud onClick={() => setBrief('lai')}>Tóm tắt</Hud>
          </span>
        )}
        {story && place !== 'mo-dau' && (
          <Hud aria-expanded={menu} onClick={() => setMenu((m) => !m)}>
            {typeof place === 'number' ? `Hồi ${place + 1}/${story.chapters.length}` : 'Các hồi'}
          </Hud>
        )}
        <Hud onClick={() => setMuted((m) => !m)}>{muted ? 'Bật tiếng' : 'Tắt tiếng'}</Hud>
        <Hud onClick={() => setNotes(true)}>Sổ tay</Hud>
      </header>

      {menu && story && (
        <nav aria-label="Các hồi" className="khung hien absolute top-16 right-3 z-10 w-72 rounded-lg border border-white/20 bg-dem/95 p-2 md:top-20 md:right-4">
          {chapter && !brief && (
            <button
              type="button"
              onClick={() => {
                setMenu(false)
                setBrief('lai')
              }}
              className="min-h-11 w-full rounded-md border-b border-white/20 px-3 py-2 text-left transition-colors hover:bg-white/15 sm:hidden"
            >
              Xem tóm tắt hồi này
            </button>
          )}
          <ol>
            {[...story.chapters.map((c, i) => ({ to: i as number | 'on-bai', name: `${i + 1}. ${c.title}` })), { to: 'on-bai' as const, name: 'Ôn bài' }].map((c) => (
              <li key={c.name}>
                <button
                  type="button"
                  aria-current={place === c.to}
                  onClick={() => go(c.to)}
                  className="min-h-11 w-full rounded-md px-3 py-2 text-left transition-colors hover:bg-white/15 aria-[current=true]:ten-nguoi text-[#f0c987]"
                >
                  {c.name}
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}
      {notes && (
        <Notebook
          event={event}
          onClose={() => setNotes(false)}
          onGo={(id) => {
            setNotes(false)
            if (eventById.has(id)) onGo(id)
          }}
        />
      )}
    </>,
  )
}

function Backdrop({ id }: { id: string }) {
  return (
    <>
      <img src={photoUrl(id, 'the')} alt="" className="absolute inset-0 size-full object-cover" />
      <div aria-hidden="true" className="man-mo absolute inset-0 bg-dem/70" />
    </>
  )
}

function Shot({ story, name }: { story: Story; name: string }) {
  const canvas = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const p = story.photos[name]!
    const e = new StoryEngine(canvas.current!, story.eventId, story.chapters.find((c) => c.id === p.chapter)!, themeOf(eventById.get(story.eventId)!.eraId), {
      photo: p,
      onChange: () => {},
      onSound: () => {},
    })
    Object.assign(window, { __anh: Object.keys(story.photos) })
    return () => e.dispose()
  }, [name, story])
  return <canvas ref={canvas} className="absolute inset-0 size-full" />
}

function Review({ story, onDone }: { story: Story; onDone: () => void }) {
  const list = story.review
  const [i, setI] = useState(0)
  return (
    <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 p-3 pt-20">
      <p className="dai-chu tabular-nums">
        Ôn bài {i + 1}/{list.length}
      </p>
      <div className="flex min-h-0 w-full justify-center">
        <Panel key={i} panel={list[i]!} eventId={story.eventId} onDone={() => (i + 1 < list.length ? setI(i + 1) : onDone())} />
      </div>
    </div>
  )
}

const HOLD_KEYS = [
  { key: 'left', label: 'Trái' },
  { key: 'up', label: 'Nhanh' },
  { key: 'down', label: 'Chậm' },
  { key: 'right', label: 'Phải' },
]
const ROW_KEYS = [
  { key: 'left', label: 'Trái' },
  { key: 'up', label: 'Tiến' },
  { key: 'down', label: 'Lùi' },
  { key: 'right', label: 'Phải' },
]

function ChapterView({ story, index, muted, paused, onDone }: { story: Story; index: number; muted: boolean; paused: boolean; onDone: () => void }) {
  const chapter = story.chapters[index]!
  const theme = themeOf(eventById.get(story.eventId)!.eraId)
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<StoryEngine | null>(null)
  const sound = useRef<Ambience | null>(null)
  const [s, setS] = useState<StoryState | null>(null)
  const [error, setError] = useState(false)

  useEffect(() => {
    // Chờ một nhịp để dòng "Đang dựng cảnh" kịp hiện, vì mức Đẹp cần 1–3 giây.
    const wait = setTimeout(() => {
    try {
      const e = new StoryEngine(canvas.current!, story.eventId, chapter, theme, { index, memory: remembered(story.eventId), onRemember: (m) => remember(story.eventId, m), onChange: setS, onSound: (c) => sound.current?.play(c) })
      engine.current = e
      Object.assign(window, { __truyen: e })
    } catch (err) {
      console.error(err)
      setError(true)
    }
    }, 60)
    return () => {
      clearTimeout(wait)
      engine.current?.dispose()
      engine.current = null
    }
  }, [chapter, index, story.eventId, theme])

  useEffect(() => {
    if (muted) return
    const a = new Ambience()
    a.start(chapter.world)
    sound.current = a
    return () => {
      a.stop()
      sound.current = null
    }
  }, [chapter, muted])

  useEffect(() => {
    if (engine.current) engine.current.paused = paused
  }, [paused])

  // Hết hồi: tối dần rồi mới sang hồi sau.
  const over = s?.mode === 'done'
  /** Việc phải giữ phím lấy đà rồi thả. */
  const holding = useRef(false)
  holding.current = !!s?.hud.work?.hold
  const finish = useRef(onDone)
  finish.current = onDone
  useEffect(() => {
    if (!over) return
    const id = setTimeout(() => finish.current(), 900)
    return () => clearTimeout(id)
  }, [over])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (paused || e.repeat) return
      const onButton = (e.target as HTMLElement).closest?.('button')
      if (e.code === 'KeyE' || (e.code === 'Space' && !onButton)) {
        e.preventDefault()
        if (holding.current) engine.current?.hold(true)
        else engine.current?.act()
      } else if (e.code === 'KeyF') engine.current?.touch()
      else if (e.code === 'KeyQ') engine.current?.putDown()
    }
    const onUp = (e: KeyboardEvent) => {
      if (holding.current && (e.code === 'KeyE' || e.code === 'Space' || e.code === 'Enter')) engine.current?.hold(false)
    }
    addEventListener('keydown', onKey)
    addEventListener('keyup', onUp)
    return () => {
      removeEventListener('keydown', onKey)
      removeEventListener('keyup', onUp)
    }
  }, [paused])

  const step = s?.step
  const mode = s?.mode
  const film = mode === 'film' && !!s
  const act = () => engine.current?.act()

  return (
    <>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full touch-none outline-none" />
      {['top-0', 'bottom-0'].map((side) => (
        <div key={side} aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bg-dem transition-[height] duration-700 ease-out ${side}`} style={{ height: film ? '9vh' : 0 }} />
      ))}
      <div aria-hidden="true" className={`pointer-events-none absolute inset-0 bg-dem transition-opacity duration-[900ms] ${over || error ? 'opacity-100' : 'opacity-0'}`} />
      {/* Giữ tờ tranh của hồi trong lúc dựng cảnh, rồi tan dần vào cảnh thật. */}
      {!error && (
        <div aria-hidden={!!s} className={`pointer-events-none absolute inset-0 transition-opacity duration-[1200ms] ${s ? 'opacity-0' : 'opacity-100'}`}>
          <img src={photoUrl(story.eventId, chapter.brief.photo)} alt="" className="size-full object-cover" />
          {!s && <p className="dai-chu absolute inset-x-0 bottom-[12vh] mx-auto font-serif text-2xl">Đang dựng cảnh…</p>}
        </div>
      )}
      {error && <p className="absolute inset-0 flex items-center justify-center px-6 text-center font-serif text-2xl">Máy này không mở được cảnh 3D.</p>}

      {film && s && (
        <div className="absolute inset-x-0 bottom-[12vh] flex flex-col items-center gap-4 px-6 text-center [text-shadow:0_2px_18px_rgb(0_0_0/.85)]">
          {s.line && (
            <p key={s.line.text} className="dai-chu hien max-w-[46ch] font-serif text-2xl text-balance">
              <span className="mr-2 font-sans text-base font-semibold ten-nguoi text-[#f0c987]">{s.speaker}</span>
              {s.line.text}
            </p>
          )}
          {s.filmNote && <p className="dai-chu font-medium">{s.filmNote}</p>}
          {s.caption && (
            <p key={s.caption} className="dai-chu hien max-w-[30ch] font-serif text-3xl font-semibold text-balance md:text-5xl">
              {s.caption}
            </p>
          )}
          <Hud onClick={() => engine.current?.skipFilm()}>Bỏ qua</Hud>
        </div>
      )}

      {s?.line && (mode === 'talk' || mode === 'reply') && (
        <div className="absolute inset-x-0 bottom-0 flex justify-center p-3 md:pb-10">
          <div className="khung w-full max-w-2xl rounded-lg border border-white/15 bg-dem/88 p-4 md:p-6">
            <p className="text-sm font-semibold ten-nguoi text-[#f0c987]">{s.speaker}</p>
            <p key={s.line.text} aria-live="polite" className="hien mt-1 min-h-[2.6em] font-serif text-[1.45rem] leading-snug md:text-[1.7rem]">
              {s.line.text}
            </p>
            {s.line.source && <p className="text-sm text-white/75">Theo {s.line.source}</p>}
            <div className="mt-3 flex justify-end">
              <Hud key={s.line.text} primary autoFocus onClick={act}>
                Nghe tiếp
              </Hud>
            </div>
          </div>
        </div>
      )}

      {mode === 'choose' && step?.kind === 'choose' && (
        <div className="absolute inset-x-0 bottom-0 flex justify-center p-3 md:pb-10">
          <div className="khung hien w-full max-w-3xl rounded-lg border border-white/15 bg-dem/88 p-4 md:p-6">
            <p className="font-serif text-[1.45rem] leading-snug md:text-[1.7rem]">{step.question}</p>
            <div className="mt-3 flex flex-wrap gap-2" onPointerLeave={() => engine.current?.glance(null)}>
              {step.options.map((o, i) => (
                <Hud key={o.text} onPointerEnter={() => engine.current?.glance(i)} onFocus={() => engine.current?.glance(i)} onClick={() => engine.current?.pick(i)}>
                  {o.text}
                </Hud>
              ))}
            </div>
          </div>
        </div>
      )}

      {mode === 'panel' && step?.kind === 'panel' && (
        <div className="absolute inset-x-0 top-16 bottom-0 flex items-end justify-center p-3 md:top-20 md:pb-8">
          <Panel
            key={s!.index}
            panel={step.panel}
            eventId={story.eventId}
            onStep={(n) => step.panel.kind === 'order' && step.panel.value && engine.current?.setValue(step.panel.value, n)}
            onDone={() => engine.current?.next()}
          />
        </div>
      )}

      {mode === 'game' && step && 'goal' in step && (
        <p className="dai-chu pointer-events-none absolute inset-x-0 top-18 mx-auto w-fit max-w-[92vw] text-center font-serif text-2xl text-balance [text-shadow:0_1px_10px_rgb(0_0_0/.9)] md:top-20">{step.goal}</p>
      )}

      {s?.note && mode === 'game' && (
        <p key={s.note.text} aria-live="polite" className="khung hien absolute inset-x-0 top-34 mx-auto w-fit max-w-[92vw] rounded-lg border border-white/15 bg-dem/88 px-4 py-3 font-serif text-xl text-balance">
          <span className="mr-2 font-sans text-sm font-semibold ten-nguoi text-[#f0c987]">{s.noteName}</span>
          {s.note.text}
        </p>
      )}

      {s && (mode === 'walk' || mode === 'game') && (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4 pb-6 [&_button]:pointer-events-auto">
          {mode === 'game' && step?.kind === 'sneak' && (
            <div className="flex items-center gap-3 max-sm:flex-col max-sm:items-end max-sm:gap-2 max-sm:self-end max-sm:[&>div]:w-40">
              <p data-on={!!s.hud.hidden} className={`dau-hieu whitespace-nowrap rounded-lg border px-3 py-1.5 ${s.hud.hidden ? 'border-[#f0c987] bg-dem/90 ten-nguoi text-[#f0c987]' : 'border-white/15 bg-dem/60'}`}>{[s.hud.hidden ? 'Đang nấp kín' : (s.hud.alert ?? 0) > 0 ? 'Sắp bị thấy!' : !step.call && 'Tránh vệt đuốc', step.call && (s.hud.hush ? step.call.off : step.call.on)].filter(Boolean).join('. ')}</p>
              <Bar value={s.hud.alert ?? 0} label="Bị để ý" />
            </div>
          )}

          {mode === 'game' && (step?.kind === 'steer' || step?.kind === 'row') && !s.hud.work && (
            <>
              {s.hud.gap && <Gap {...s.hud.gap} />}
              <Bar value={s.hud.progress ?? 0} label="Đường đi" />
              {step.kind === 'row' && (
                <Hud key={`${s.near}-${s.target}`} primary onClick={act}>
                  {s.near ? s.hud.action : `Chèo tới ${s.target}`}
                </Hud>
              )}
              <div className="flex gap-2">
                {(step.kind === 'row' ? ROW_KEYS : HOLD_KEYS).map((k) => (
                  <button
                    key={k.key}
                    type="button"
                    className="nut min-h-14 min-w-16 touch-none rounded-lg border border-white/25 bg-dem/75 px-3 font-medium select-none active:bg-white active:text-dem"
                    onPointerDown={(e) => {
                      e.currentTarget.setPointerCapture(e.pointerId)
                      engine.current?.press(k.key, true)
                    }}
                    onPointerUp={() => engine.current?.press(k.key, false)}
                    onPointerCancel={() => engine.current?.press(k.key, false)}
                    onContextMenu={(e) => e.preventDefault()}
                  >
                    {k.label}
                  </button>
                ))}
              </div>
            </>
          )}

          {mode === 'game' && step?.kind === 'signal' && (
            <>
              <Bar value={s.hud.progress ?? 0} label="Lệnh đã chuyển" />
              <div className="flex gap-2">
                {['Trái', 'Giữa', 'Phải'].map((name, i) => (
                  <Hud key={name} primary disabled={!!s.hud.waving} onClick={() => engine.current?.send(i)}>
                    <span className="block min-w-14 py-1 text-xl">{name}</span>
                  </Hud>
                ))}
              </div>
            </>
          )}

          {mode === 'game' && step?.kind === 'watch' && (
            <div className="flex items-end gap-4">
              <Gauge level={s.hud.level ?? 1} />
              <ul className="flex flex-col gap-1.5">
                {s.hud.signs?.map((g) => (
                  <li key={g.text} data-on={g.on} className={`dau-hieu rounded-lg border px-3 py-1.5 transition-colors duration-500 ${g.on ? 'border-[#f0c987] bg-dem/90 ten-nguoi text-[#f0c987]' : 'border-white/15 bg-dem/60 text-white/70'}`}>
                    {g.text}
                  </li>
                ))}
              </ul>
              <Hud primary autoFocus onClick={act}>
                <span className="px-2 text-xl">{step.action}</span>
              </Hud>
            </div>
          )}

          {mode === 'game' && step?.kind === 'rhythm' && (
            <>
              <Bar value={s.hud.progress ?? 0} label="Cây gỗ" />
              <button
                type="button"
                autoFocus
                onPointerDown={act}
                onKeyDown={(e) => {
                  if (e.repeat || (e.key !== 'Enter' && e.key !== ' ')) return
                  e.preventDefault()
                  act()
                }}
                className="relative flex size-32 items-center justify-center rounded-full border-4 border-[#f0c987] bg-dem/80 vong-tron font-serif text-2xl font-semibold"
              >
                {step.word}
                <span key={s.hud.beat} aria-hidden="true" className="vong-nhip absolute inset-[-4px] rounded-full border-4 border-white" style={{ animationDuration: `${step.period}s` }} />
              </button>
              <p className="dai-chu text-sm [text-shadow:0_1px_6px_rgb(0_0_0/.9)]">Bấm khi hai vòng chạm nhau.</p>
            </>
          )}

          {mode === 'game' && s.hud.work && (
            <>
              <Bar value={s.hud.progress ?? 0} label="Việc đang làm" />
              <Strike key={s.hud.work.word} {...s.hud.work} onPress={() => (s.hud.work!.hold ? engine.current?.hold(true) : act())} onRelease={() => engine.current?.hold(false)} />
              <p className="dai-chu text-sm [text-shadow:0_1px_6px_rgb(0_0_0/.9)]">{!s.hud.work.hold ? <>Bấm từng nhát<span className="pointer-coarse:hidden">, hoặc phím E</span>.</> : s.hud.work.weak ? 'Hơi nhẹ. Giữ lâu hơn rồi hãy thả.' : 'Giữ để lấy đà, thả để giáng xuống.'}</p>
            </>
          )}

          {(mode === 'walk' || step?.kind === 'errand' || step?.kind === 'sneak') && !s.hud.work && (
            <>
              {mode === 'game' && s.hud.carrying && !s.hud.busy && <p className="dai-chu text-sm [text-shadow:0_1px_6px_rgb(0_0_0/.9)]">Đang mang {s.hud.carrying}</p>}
              <div className={`flex flex-wrap items-center justify-center gap-2 ${s.hud.busy ? 'invisible' : ''}`}>
              <Hud key={`${s.near}-${s.target}`} primary autoFocus onClick={act}>
                {mode === 'game' ? (s.near ? s.hud.action : `Đi tới ${s.target}`) : s.near ? (typeof step?.at === 'string' ? `Nói chuyện với ${s.target}` : 'Tới nơi rồi') : `Đi tới ${s.target}`}
              </Hud>
              {mode === 'game' && s.hud.carrying && <Hud onClick={() => engine.current?.putDown()}>Đặt xuống</Hud>}
              {s.extra && <Hud onClick={() => engine.current?.touch()}>{s.extra}</Hud>}
              </div>
              <p className="dai-chu text-center text-sm [text-shadow:0_1px_6px_rgb(0_0_0/.85)]">
                <span className="pointer-coarse:hidden">WASD để đi, giữ Shift để chạy, kéo chuột để nhìn quanh.</span>
                <span className="hidden pointer-coarse:inline">Kéo cần tròn hoặc chạm để đi.</span>
              </p>
            </>
          )}

          {(mode === 'walk' || step?.kind === 'errand' || step?.kind === 'sneak') && !s.hud.work && <Stick onTilt={(x, y) => engine.current?.tilt(x, y)} />}
          {s.canHelp && <Hud onClick={() => engine.current?.help()}>Nhờ Chim Lạc giúp</Hud>}
        </div>
      )}
    </>
  )
}

/** Nút tròn cho việc tay chân. Việc cần lấy đà thì vòng đầy dần khi giữ. */
function Strike({ word, hold, onPress, onRelease }: { word: string; hold: boolean; weak: boolean; onPress: () => void; onRelease: () => void }) {
  const [down, setDown] = useState(false)
  const press = (on: boolean) => {
    setDown(on)
    if (on) onPress()
    else onRelease()
  }
  return (
    <button
      type="button"
      autoFocus
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        press(true)
      }}
      onPointerUp={() => press(false)}
      onPointerCancel={() => press(false)}
      onContextMenu={(e) => e.preventDefault()}
      onKeyDown={(e) => {
        if (e.repeat || e.key !== 'Enter') return
        e.preventDefault()
        press(true)
      }}
      onKeyUp={(e) => e.key === 'Enter' && press(false)}
      className="vong-tron relative flex size-28 touch-none items-center justify-center overflow-hidden rounded-full border-4 border-[#f0c987] bg-dem/80 px-2 text-center font-serif text-xl leading-tight font-semibold text-balance transition-transform duration-100 select-none active:scale-95"
    >
      {hold && <span aria-hidden="true" className="muc-day absolute inset-x-0 bottom-0 bg-[#f0c987]/50" style={{ height: down ? '100%' : 0, transition: `height ${down ? 0.75 : 0.12}s linear` }} />}
      <span className="relative">{word}</span>
    </button>
  )
}

function Bar({ value, label }: { value: number; label: string }) {
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={Math.round(value * 100)} className="thanh h-2.5 w-64 max-w-[70vw] overflow-hidden rounded-full bg-dem/80">
      <div className="muc-day h-full rounded-full bg-[#f0c987] transition-[width] duration-150" style={{ width: `${value * 100}%` }} />
    </div>
  )
}

/** Khoảng cách với thuyền đuổi theo: giữ con thuyền trong vùng sáng. */
function Gap({ value, near, far, max }: { value: number; near: number; far: number; max: number }) {
  const at = (x: number) => `${Math.min(100, (x / max) * 100)}%`
  const good = value >= near && value <= far
  return (
    <div className="w-72 max-w-[80vw]">
      <div className="dai-chu flex justify-between gap-6 text-sm [text-shadow:0_1px_6px_rgb(0_0_0/.9)]">
        <span>Gần quá</span>
        <span>Vừa tầm</span>
        <span>Xa quá</span>
      </div>
      <div className="thanh relative mt-1 h-4 rounded-full bg-dem/80">
        <div className="muc-day absolute inset-y-0 bg-[#f0c987]/60" style={{ left: at(near), width: at(far - near) }} />
        <div className={`absolute -top-1 h-6 w-2 -translate-x-1/2 rounded-full ${good ? 'bg-white' : 'bg-[#ff8d7a]'}`} style={{ left: at(value) }} />
      </div>
    </div>
  )
}

/** Cột đo nước. */
function Gauge({ level }: { level: number }) {
  return (
    <div role="img" aria-label={`Mực nước ${Math.round(level * 100)} phần trăm`} className="thanh relative h-36 w-12 overflow-hidden rounded-lg border-2 border-[#c9a26a] bg-dem/80">
      <div className="absolute inset-x-0 bottom-0 bg-[#5d9aa5] transition-[height] duration-150" style={{ height: `${12 + level * 82}%` }} />
      {[1, 2, 3, 4, 5].map((i) => (
        <span key={i} className="absolute left-0 h-0.5 w-4 bg-[#f0dcb4]" style={{ bottom: `${i * 16}%` }} />
      ))}
    </div>
  )
}
