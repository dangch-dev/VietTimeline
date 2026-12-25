import { useEffect, useRef, useState } from 'react'
import { Hud } from '../../components/Hud'
import { LookPicker, Sketch } from '../Brief'
import { photoUrl } from '.'
import type { ChapterBrief, Story } from './types'

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches

/** Tờ tranh cuộn mở ra: tên hồi hiện trên ảnh cảnh, rồi tự sang trang đọc. */
function Scroll({ story, index, onOpen }: { story: Story; index: number; onOpen: () => void }) {
  const chapter = story.chapters[index]!
  const open = useRef(onOpen)
  open.current = onOpen
  useEffect(() => {
    const id = setTimeout(() => open.current(), still() ? 1800 : 3600)
    return () => clearTimeout(id)
  }, [])
  return (
    <button type="button" autoFocus data-testid="mo-hoi" aria-label={`Hồi ${index + 1}. ${chapter.title}. Mở trang đọc`} onClick={onOpen} className="absolute inset-0 overflow-hidden">
      <span aria-hidden="true" className="cuon-mo absolute inset-0">
        <img src={photoUrl(story.eventId, chapter.brief.photo)} alt="" className="anh-troi size-full object-cover" />
      </span>
      <span aria-hidden="true" className="truc-cuon truc-trai" />
      <span aria-hidden="true" className="truc-cuon truc-phai" />
      <span className="absolute inset-0 flex items-center justify-center p-5">
        <span className="khung ten-hoi flex max-w-3xl flex-col items-center gap-2 text-center md:px-14">
          <span className="text-xl font-bold text-chu">Hồi {index + 1}</span>
          <span className="font-serif text-4xl font-semibold text-balance md:text-6xl">{chapter.title}</span>
          <span className="text-lg font-medium">
            {chapter.when}, {chapter.brief.where}
          </span>
        </span>
      </span>
    </button>
  )
}

/** Giọng đọc tiếng Việt có sẵn trong máy. Máy không có thì không hiện nút. */
function useReader(text: string) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice | null>(null)
  const [on, setOn] = useState(false)
  useEffect(() => {
    const synth = window.speechSynthesis
    if (!synth) return
    const find = () => setVoice(synth.getVoices().find((v) => v.lang.toLowerCase().startsWith('vi')) ?? null)
    find()
    synth.addEventListener('voiceschanged', find)
    return () => synth.removeEventListener('voiceschanged', find)
  }, [])
  useEffect(() => {
    if (!on || !voice) return
    const say = new SpeechSynthesisUtterance(text)
    say.voice = voice
    say.lang = voice.lang
    say.rate = 0.92
    speechSynthesis.speak(say)
    return () => speechSynthesis.cancel()
  }, [on, text, voice])
  return { can: !!voice, on, toggle: () => setOn((o) => !o) }
}

/** Trang nào có nhắc tới từ khó thì giải nghĩa ngay ở trang ấy; không trang nào nhắc thì để trang cuối. */
function pageOf(w: ChapterBrief['words'][number], texts: string[]) {
  const i = texts.findIndex((t) => t.toLowerCase().includes(w.word.toLowerCase()))
  return w.page ?? (i < 0 ? texts.length - 1 : i)
}

/** Tô đậm từ khó ngay trong câu. */
function Marked({ text, words }: { text: string; words: string[] }) {
  if (!words.length) return text
  const cut = new RegExp(`(${words.join('|')})`, 'giu')
  return text.split(cut).map((t, i) => (i % 2 ? <mark key={i} className="tu-kho">{t}</mark> : t))
}

interface PagesProps {
  story: Story
  index: number
  /** Mở lại giữa chừng: bỏ tranh cuộn, không cho đổi mức hình. */
  again: boolean
  onStart: () => void
}

/** Trước khi vào hồi: tranh cuộn mở ra, rồi đọc như lật sách, mỗi trang một ý. */
export function Pages({ story, index, again, onStart }: PagesProps) {
  const chapter = story.chapters[index]!
  const { brief } = chapter
  const [scroll, setScroll] = useState(!again)
  const [page, setPage] = useState(0)
  const [back, setBack] = useState(false)
  const pages = [
    { label: index === 0 ? 'Bối cảnh' : 'Trước đó', text: brief.before, photo: index ? story.chapters[index - 1]!.closing.photo ?? story.chapters[index - 1]!.brief.photo : brief.photo },
    { label: 'Ở hồi này', text: brief.now, photo: brief.photo, map: true },
    { label: 'Việc của em', text: brief.task, photo: brief.photo },
  ]
  const texts = pages.map((p) => p.text)
  const now = pages[page]!
  const words = brief.words.filter((w) => pageOf(w, texts) === page)
  const last = page === pages.length - 1
  const reader = useReader([now.label, now.text, ...words.map((w) => `${w.word}: ${w.means}`)].join('. '))
  const turn = (to: number) => {
    if (to < 0 || to >= pages.length) return
    setBack(to < page)
    setPage(to)
  }
  const turnRef = useRef(turn)
  turnRef.current = turn
  const at = useRef(page)
  at.current = page
  useEffect(() => {
    if (scroll) return
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).matches?.('input')) return
      if (e.key === 'ArrowRight') turnRef.current(at.current + 1)
      else if (e.key === 'ArrowLeft') turnRef.current(at.current - 1)
    }
    addEventListener('keydown', onKey)
    return () => removeEventListener('keydown', onKey)
  }, [scroll])

  if (scroll) return <Scroll story={story} index={index} onOpen={() => setScroll(false)} />
  const start = again ? 'Chơi tiếp' : 'Vào chơi'
  return (
    <section aria-label={`Tóm tắt: Hồi ${index + 1}. ${chapter.title}`} data-testid="tom-tat" className="absolute inset-0 flex flex-col bg-dem">
      <img src={photoUrl(story.eventId, brief.photo)} alt="" className="absolute inset-0 size-full object-cover" />
      <div className="relative min-h-0 grow overflow-y-auto px-3 pt-20 pb-2 md:px-10">
        <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center">
          <div className="khung quyen-sach text-muc">
            <header className="mb-3 flex md:mb-4 flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
              <h2 className="font-serif text-2xl font-semibold md:text-3xl">
                Hồi {index + 1}. {chapter.title}
              </h2>
              <p className="font-medium text-muc-nhat">
                {chapter.when}. <span className="whitespace-nowrap tabular-nums">Trang {page + 1}/{pages.length}</span>
              </p>
            </header>
            <div key={page} aria-live="polite" className={`trang-sach grid gap-3 md:grid-cols-2 md:gap-10 ${back ? 'lat-lui' : ''}`}>
              {now.map && story.map && brief.map ? (
                <Sketch base={story.map} view={brief.map} draw />
              ) : (
                <div className="to-tranh aspect-video overflow-hidden md:aspect-[4/3]">
                  <img src={photoUrl(story.eventId, now.photo)} alt="" className="anh-troi size-full object-cover" />
                </div>
              )}
              <div className="flex flex-col justify-center gap-2 md:gap-3">
                <h3 className="text-xl font-bold text-chu">{now.label}</h3>
                <p className="font-serif text-xl leading-snug text-pretty md:text-[2rem] md:leading-snug">
                  <Marked text={now.text} words={words.map((w) => w.word)} />
                </p>
                {words.length > 0 && (
                  <dl aria-label="Từ cần biết" className="mt-2 space-y-2 border-t border-toc pt-3">
                    {words.map((w) => (
                      <div key={w.word}>
                        <dt className="inline font-bold text-chu">{w.word}: </dt>
                        <dd className="inline">{w.means}</dd>
                      </div>
                    ))}
                  </dl>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
      <div className="relative flex shrink-0 flex-wrap items-center justify-center gap-x-3 gap-y-2 p-3 md:p-4">
        {last && !again && <LookPicker />}
        {reader.can && (
          <Hud aria-pressed={reader.on} onClick={reader.toggle}>
            {reader.on ? 'Dừng đọc' : 'Đọc cho em nghe'}
          </Hud>
        )}
        {page > 0 && <Hud onClick={() => turn(page - 1)}>Trang trước</Hud>}
        {!last && <Hud onClick={onStart}>{start}</Hud>}
        <Hud key={last ? 'vao' : 'lat'} primary autoFocus onClick={() => (last ? onStart() : turn(page + 1))}>
          <span className="px-4 text-lg">{last ? start : 'Đọc tiếp'}</span>
        </Hud>
      </div>
    </section>
  )
}

/** Khép một hồi: tờ tranh vừa in xong, bộ tranh đã được mấy tờ, và câu hỏi dẫn sang hồi sau. */
export function Closing({ story, index, onNext, onAgain }: { story: Story; index: number; onNext: () => void; onAgain: () => void }) {
  const chapter = story.chapters[index]!
  const { closing } = chapter
  const end = index + 1 === story.chapters.length
  return (
    <section aria-label={`Hết hồi ${index + 1}`} data-testid="khep-hoi" className="absolute inset-0 flex flex-col overflow-y-auto bg-dem px-4 pt-20 pb-5">
      <div className="m-auto flex w-full max-w-5xl flex-col items-center gap-5">
        <div className="grid w-full items-center gap-5 md:grid-cols-[1.25fr_1fr] md:gap-10">
          <div className="to-tranh to-in aspect-video overflow-hidden">
            <img src={photoUrl(story.eventId, closing.photo ?? chapter.brief.photo)} alt="" className="anh-troi size-full object-cover" />
          </div>
          <div className="space-y-3 max-md:text-center">
            <h2 className="hien text-xl font-bold text-chu [animation-delay:.7s]">
              Hết hồi {index + 1}. {chapter.title}
            </h2>
            <p className="hien font-serif text-2xl leading-snug text-balance [animation-delay:.9s] md:text-[2rem]">{closing.done}</p>
            <p className="hien text-lg font-medium text-pretty [animation-delay:1.7s]">{closing.ask}</p>
          </div>
        </div>
        <ol aria-label={`Bộ tranh đã được ${index + 1} trên ${story.chapters.length} tờ`} className="grid w-full max-w-3xl grid-cols-6 gap-2 md:gap-3">
          {story.chapters.map((c, i) => (
            <li key={c.id} className={`to-nho relative aspect-[4/3] overflow-hidden ${i === index ? 'to-moi' : ''}`}>
              {i <= index ? <img src={photoUrl(story.eventId, c.brief.photo)} alt={c.title} className="size-full object-cover" /> : <span className="flex size-full items-center justify-center font-serif text-xl md:text-2xl">{i + 1}</span>}
            </li>
          ))}
        </ol>
        <div className="flex flex-wrap justify-center gap-2">
          <Hud onClick={onAgain}>Chơi lại hồi này</Hud>
          <Hud primary autoFocus onClick={onNext}>
            <span className="px-4 text-lg">{end ? 'Vào ôn bài' : `Sang hồi ${index + 2}`}</span>
          </Hud>
        </div>
      </div>
    </section>
  )
}
