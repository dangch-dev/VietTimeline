import { useCallback, useEffect, useRef, useState } from 'react'
import { Hud } from '../components/Hud'
import { Stick } from './Stick'
import { Notebook } from '../components/Notebook'
import { themeStyle } from '../components/theme'
import { eventById, events, themeOf } from '../content'
import type { HistoryEvent } from '../content/types'
import { markVisited } from '../lib/visited'
import { Brief } from './Brief'
import { WorldEngine, type EngineState } from './engine'
import { loadModels } from './models'
import { RoughEdge } from './RoughEdge'
import { loadScene } from './scenes'
import { Ambience } from './sound'
import { photoUrl } from './story'
import type { WorldSpec } from './types'

interface Props {
  event: HistoryEvent
  onExit: () => void
  onGo: (id: string) => void
  still?: 'poster' | 'finale' | null
}

const START: EngineState = { phase: 'intro', near: null, met: [], talking: null }

/** Thế giới 3D của một mốc: đi lại, gặp nhân vật, xem đoạn phim. */
export default function World({ event, onExit, onGo, still = null }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const engine = useRef<WorldEngine | null>(null)
  const sound = useRef<Ambience | null>(null)
  const [spec, setSpec] = useState<WorldSpec | null>(null)
  const [state, setState] = useState<EngineState>(START)
  const [error, setError] = useState<string | null>(null)
  const [notes, setNotes] = useState(false)
  /** Đã đọc xong tóm tắt, bắt đầu vào cảnh. */
  const [built, setBuilt] = useState(false)
  const [ready, setReady] = useState(!!still)
  const [muted, setMuted] = useState(false)
  const theme = themeOf(event.eraId)

  useEffect(() => {
    let alive = true
    Promise.all([loadScene(event), loadModels()]).then(
      ([s]) => alive && (s ? setSpec(s) : setError('Khung cảnh này chưa dựng xong.')),
      () => alive && setError('Không tải được khung cảnh.'),
    )
    return () => {
      alive = false
    }
  }, [event])

  useEffect(() => {
    if (!spec || !ready || !canvas.current) return
    // Chờ một nhịp để dòng "Đang dựng khung cảnh" kịp hiện, vì mức Đẹp cần 1–3 giây.
    const wait = setTimeout(() => {
      try {
        engine.current = new WorldEngine(canvas.current!, spec, theme, { still, onChange: setState })
        setBuilt(true)
      } catch (err) {
        console.error(err)
        setError('Máy này không mở được cảnh 3D.')
      }
    }, 60)
    return () => {
      clearTimeout(wait)
      engine.current?.dispose()
      engine.current = null
      setBuilt(false)
    }
  }, [ready, spec, still, theme])

  useEffect(() => {
    if (engine.current) engine.current.paused = notes
  }, [notes])

  // Âm thanh bắt đầu sau khi người dùng đã bấm vào thẻ.
  useEffect(() => {
    if (!spec || !ready || still || muted) return
    const a = new Ambience()
    a.start(spec)
    sound.current = a
    return () => {
      a.stop()
      sound.current = null
    }
  }, [ready, spec, still, muted])

  useEffect(() => {
    if (state.phase === 'finale' && spec) sound.current?.drums(spec.finale.seconds)
    if (state.phase === 'end') markVisited(event.id)
  }, [event.id, spec, state.phase])

  const act = useCallback(() => engine.current?.talk(), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (notes) setNotes(false)
        else onExit()
      } else if (e.code === 'KeyE') act()
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [act, notes, onExit])

  const { phase } = state
  const near = spec?.npcs.find((n) => n.id === state.near)
  const talking = spec?.npcs.find((n) => n.id === state.talking)
  const next = events[events.findIndex((e) => e.id === event.id) + 1]
  const film = phase === 'intro' || phase === 'finale' || phase === 'end'
  /** Khung chữ, nút theo cùng lối vẽ với cảnh. */
  const folk = !spec || !!spec.style
  const remaining = spec ? spec.npcs.length - state.met.length : 0

  return (
    <div role="dialog" aria-modal="true" data-loi={spec?.style} aria-label={`Khung cảnh: ${event.title}`} style={themeStyle(theme)} className={`fixed inset-0 z-50 overflow-hidden bg-dem text-white ${folk ? 'tranh' : ''}`}>
      {folk && <RoughEdge />}
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full touch-none outline-none" />
      {!still && (
        <>
          <div inert={notes} className={`transition-opacity duration-300 ${notes ? 'opacity-0' : ''}`}>
          {/* Khung phim: hai dải tối khép lại khi vào đoạn phim hoặc hội thoại */}
          {['top-0', 'bottom-0'].map((side) => (
            <div key={side} aria-hidden="true" className={`pointer-events-none absolute inset-x-0 bg-dem transition-[height] duration-700 ease-out ${side}`} style={{ height: film ? '9vh' : 0 }} />
          ))}

          <header className="absolute inset-x-0 top-0 z-10 flex items-center gap-2 p-3 md:p-4">
            <Hud onClick={onExit}>Dòng thời gian</Hud>
            <p className="dai-chu ml-2 min-w-0 truncate text-sm font-medium [text-shadow:0_1px_6px_rgb(0_0_0/.7)] max-sm:hidden">
              {event.yearDisplay}, {event.title}
            </p>
            <span className="ml-auto" />
            <Hud onClick={() => setMuted((m) => !m)}>{muted ? 'Bật tiếng' : 'Tắt tiếng'}</Hud>
            <Hud onClick={() => setNotes(true)}>Sổ tay</Hud>
          </header>

          {(!spec || (ready && !built)) && !error && <p className="absolute inset-0 flex items-center justify-center font-serif text-2xl">Đang dựng khung cảnh…</p>}
          {error && (
            <div className="absolute inset-0 flex flex-col items-center justify-center gap-4 px-6 text-center">
              <p className="font-serif text-2xl">{error}</p>
              <Hud primary onClick={() => setNotes(true)}>
                Đọc Sổ tay
              </Hud>
            </div>
          )}

          {spec && !ready && (
            <Brief
              image={photoUrl(event.id, 'the')}
              when={event.yearDisplay}
              title={event.title}
              rows={[
                { label: 'Bối cảnh', text: event.detail.context },
                { label: 'Chuyện gì xảy ra', text: event.detail.course },
                { label: 'Việc của em', text: `${spec.goal}.` },
              ]}
              action="Vào chơi"
              onStart={() => setReady(true)}
            />
          )}

          {spec && built && phase === 'intro' && (
            <div className="absolute inset-x-0 bottom-[15vh] flex flex-col items-center gap-2 px-6 text-center [text-shadow:0_2px_18px_rgb(0_0_0/.75)]">
              <p className="dai-chu hien font-serif text-3xl tabular-nums md:text-5xl">{event.yearDisplay}</p>
              <h2 className="dai-chu hien font-serif text-4xl font-semibold md:text-7xl" style={{ animationDelay: '.35s' }}>
                {event.title}
              </h2>
              <p className="dai-chu hien text-lg" style={{ animationDelay: '.9s' }}>
                {spec.goal}
              </p>
              <Hud autoFocus onClick={() => engine.current?.skipIntro()}>
                Vào cảnh
              </Hud>
            </div>
          )}

          {spec && phase === 'walk' && (
            <div className="absolute inset-x-0 bottom-0 flex flex-col items-center gap-3 p-4 pb-6">
              {near && !state.met.includes(near.id) ? (
                <Hud primary autoFocus onClick={act}>
                  Nói chuyện với {near.name}
                </Hud>
              ) : remaining > 0 ? (
                <Hud primary autoFocus onClick={() => engine.current?.walkToNext()}>
                  Đi tới người kế tiếp
                </Hud>
              ) : (
                <Hud primary autoFocus onClick={() => engine.current?.replayFinale()}>
                  Xem lại đoạn phim
                </Hud>
              )}
              <p className="dai-chu text-center text-sm [text-shadow:0_1px_6px_rgb(0_0_0/.85)]">
                <span className="tabular-nums">
                  Đã gặp {state.met.length}/{spec.npcs.length}.
                </span>{' '}
                <span className="pointer-coarse:hidden">WASD để đi, giữ Shift để chạy, kéo chuột để nhìn quanh.</span>
                <span className="hidden pointer-coarse:inline">Kéo cần tròn hoặc chạm để đi.</span>
              </p>
              <Stick onTilt={(x, y) => engine.current?.tilt(x, y)} />
            </div>
          )}

          {talking && <Dialogue key={talking.id} npc={talking} onEnd={() => engine.current?.endTalk()} />}

          {spec && (phase === 'finale' || phase === 'end') && (
            <div className="absolute inset-x-0 bottom-[12vh] flex flex-col items-center gap-3 px-6 text-center [text-shadow:0_2px_18px_rgb(0_0_0/.8)]">
              <h2 className="dai-chu hien font-serif text-4xl font-semibold md:text-6xl" style={{ animationDelay: '1s' }}>
                {spec.finale.title}
              </h2>
              <p className="dai-chu hien max-w-[40ch] text-lg text-balance" style={{ animationDelay: '2.4s' }}>
                {spec.finale.line}
              </p>
              {phase === 'end' ? (
                <div className="hien mt-1 flex flex-wrap justify-center gap-2 [text-shadow:none]">
                  {next && (
                    <Hud primary autoFocus onClick={() => onGo(next.id)}>
                      Tới {next.title}
                    </Hud>
                  )}
                  <Hud onClick={() => engine.current?.roam()}>Đi dạo tiếp</Hud>
                  <Hud onClick={onExit}>Về dòng thời gian</Hud>
                </div>
              ) : (
                <Hud onClick={() => engine.current?.finishFinale()}>Bỏ qua</Hud>
              )}
            </div>
          )}
          </div>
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
        </>
      )}
    </div>
  )
}

function Dialogue({ npc, onEnd }: { npc: WorldSpec['npcs'][number]; onEnd: () => void }) {
  const [step, setStep] = useState(0)
  const [answer, setAnswer] = useState<number | null>(null)
  const asking = npc.ask && step === npc.lines.length && answer === null
  const text = step < npc.lines.length ? npc.lines[step] : answer === null ? npc.ask?.question : npc.ask?.options[answer]?.reply
  const last = answer !== null || (!npc.ask && step === npc.lines.length - 1)

  return (
    <div className="absolute inset-x-0 bottom-0 flex justify-center p-3 md:pb-10">
      <div className="khung hien w-full max-w-2xl rounded-lg border border-white/15 bg-dem/88 p-4 md:p-6">
        <p className="ten-nguoi text-sm font-semibold text-[#f0c987]">{npc.name}</p>
        <p key={`${step}-${answer}`} aria-live="polite" className="hien mt-1 min-h-[2.6em] font-serif text-[1.45rem] leading-snug md:text-[1.7rem]">
          {text}
        </p>
        <div className="mt-3 flex flex-wrap justify-end gap-2">
          {asking ? (
            npc.ask!.options.map((o, i) => (
              <Hud key={o.text} autoFocus={i === 0} onClick={() => setAnswer(i)}>
                {o.text}
              </Hud>
            ))
          ) : (
            <Hud key="tiep" primary autoFocus onClick={() => (last ? onEnd() : setStep((s) => s + 1))}>
              {last ? 'Đi tiếp' : 'Nghe tiếp'}
            </Hud>
          )}
        </div>
      </div>
    </div>
  )
}
