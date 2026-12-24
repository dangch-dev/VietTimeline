import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { Scrubber } from './components/Scrubber'
import { Segmented } from './components/Segmented'
import { Texture } from './components/Texture'
import { Timeline } from './components/Timeline'
import { themeStyle } from './components/theme'
import { eventById, events, themeOf } from './content'
import { GRADES, viewForGrade, type GradeFilter } from './lib/curriculum'
import { parseHash, toHash, type Density, type ViewState } from './lib/urlState'
import { useMediaQuery } from './lib/useMediaQuery'
import { hasStory } from './world/story'

const World = lazy(() => import('./world/World'))
const StoryWorld = lazy(() => import('./world/story/StoryWorld'))
const EVENT_IDS = events.map((e) => e.id)

const GRADE_OPTIONS = [
  { value: null as GradeFilter, label: 'Tất cả', fullLabel: 'Tất cả các lớp' },
  ...GRADES.map((g) => ({ value: g as GradeFilter, label: String(g), fullLabel: `Lớp ${g}` })),
]
const DENSITY_OPTIONS: { value: Density; label: string }[] = [
  { value: 'scan', label: 'Lướt' },
  { value: 'core', label: 'Cốt lõi' },
  { value: 'deep', label: 'Nhập vai' },
]

// Tham số chỉ dùng để chụp ảnh khung cảnh: ?canh=<id>&poster=1 hoặc &cao-trao=1; truyện nhiều hồi: &anh=<tên ảnh>
const query = new URLSearchParams(location.search)
const shot = eventById.get(query.get('canh') ?? '')

export function App() {
  if (shot) {
    return (
      <Suspense>
        {hasStory(shot.id) ? (
          <StoryWorld event={shot} photo={query.get('anh') ?? 'the'} onExit={() => {}} onGo={() => {}} />
        ) : (
        <World event={shot} still={query.has('poster') ? 'poster' : query.has('cao-trao') ? 'finale' : null} onExit={() => {}} onGo={() => {}} />
        )}
      </Suspense>
    )
  }
  return <Main />
}

function Main() {
  const [state, setState] = useState<ViewState>(() => parseHash(location.hash, EVENT_IDS))
  const { grade, density, eventId } = state
  const horizontal = useMediaQuery('(min-width: 768px)')
  const lastDensity = useRef<Density>('scan')
  const patch = useCallback((p: Partial<ViewState>) => setState((s) => ({ ...s, ...p })), [])

  const event = eventById.get(eventId)!
  const theme = themeOf(event.eraId)
  const view = viewForGrade(grade, events)
  const inWorld = density === 'deep'

  useEffect(() => {
    history.replaceState(null, '', toHash(state))
    if (state.density !== 'deep') lastDensity.current = state.density
  }, [state])

  useEffect(() => {
    const onHash = () => setState(parseHash(location.hash, EVENT_IDS))
    addEventListener('hashchange', onHash)
    return () => removeEventListener('hashchange', onHash)
  }, [])

  const chooseGrade = (g: GradeFilter) => {
    const { matched } = viewForGrade(g, events)
    // Mốc đang xem không thuộc lớp vừa chọn thì nhảy tới mốc đầu tiên của lớp.
    const jump = matched && !matched.has(eventId) ? [...matched][0] : undefined
    patch({ grade: g, ...(jump ? { eventId: jump } : {}) })
  }

  useEffect(() => {
    if (inWorld) return
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return
      if ((e.target as HTMLElement).closest('input, [role=slider]')) return
      const step = { ArrowRight: 1, ArrowLeft: -1 }[e.key]
      const next = step && EVENT_IDS[EVENT_IDS.indexOf(eventId) + step]
      if (!next) return
      e.preventDefault()
      patch({ eventId: next })
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [eventId, inWorld, patch])

  const exit = useCallback(() => patch({ density: lastDensity.current }), [patch])

  return (
    <div style={themeStyle(theme)} className="doi-mau bg-nen">
      <Texture eraId={event.eraId} />
      <div inert={inWorld} className="relative flex min-h-dvh flex-col md:h-dvh md:min-h-[34rem]">
        <div className="z-20 shrink-0 bg-nen max-md:sticky max-md:top-0">
          <header className="flex flex-wrap items-center gap-x-2 gap-y-2 border-b border-toc px-4 py-2.5 md:gap-x-6 md:px-12">
            <p className="mr-auto font-serif text-2xl font-semibold md:text-[1.75rem]">
              Viet<span className="text-chu">Timeline</span>
            </p>
            <Segmented fill legend="Lớp" name="lop" options={GRADE_OPTIONS} value={grade} onChange={chooseGrade} />
            <Segmented legend="Mức" name="muc" options={DENSITY_OPTIONS} value={density} onChange={(d) => patch({ density: d })} />
          </header>
          <p role="status" className={grade === null ? 'sr-only' : 'border-b border-toc px-4 py-1.5 text-center text-[0.9375rem] font-medium text-chu md:px-12'}>
            {view.message}
          </p>
        </div>
        <main className="flex min-h-0 min-w-0 grow flex-col">
          <Timeline
            key={String(horizontal)}
            horizontal={horizontal}
            density={inWorld ? lastDensity.current : density}
            grade={grade}
            view={view}
            activeId={eventId}
            onActive={(id) => patch({ eventId: id })}
            onOpen={(id) => patch({ eventId: id, density: 'deep' })}
          />
          <Scrubber view={view} activeId={eventId} onActive={(id) => patch({ eventId: id })} />
        </main>
      </div>
      {inWorld && (
        <Suspense fallback={<div className="fixed inset-0 z-50 flex items-center justify-center bg-dem font-serif text-2xl text-white">Đang mở khung cảnh…</div>}>
          {hasStory(eventId) ? (
            <StoryWorld key={eventId} event={event} onExit={exit} onGo={(id) => patch({ eventId: id })} />
          ) : (
            <World key={eventId} event={event} onExit={exit} onGo={(id) => patch({ eventId: id })} />
          )}
        </Suspense>
      )}
    </div>
  )
}
