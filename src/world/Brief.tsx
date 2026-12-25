import { useId, useState } from 'react'
import { Hud } from '../components/Hud'
import { getQuality, setQuality, wasSlow, type Quality } from './quality'
import type { BriefMap, LonLat, StoryMap } from './story/types'

interface Props {
  image: string
  when: string
  title: string
  rows: { label: string; text: string }[]
  words?: { word: string; means: string }[]
  map?: { base: StoryMap; view: BriefMap }
  /** Chữ trên nút: "Vào chơi" lúc đầu, "Chơi tiếp" khi mở lại. */
  action: string
  onStart: () => void
  /** Chỉ đổi được mức hình khi chưa vào cảnh. */
  choose?: boolean
}

const LOOKS: { value: Quality; label: string }[] = [
  { value: 'nhe', label: 'Nhẹ' },
  { value: 'dep', label: 'Đẹp' },
]

/** Chọn mức hình trước khi vào cảnh. */
export function LookPicker() {
  const [look, setLook] = useState(getQuality)
  const [slow] = useState(wasSlow)
  return (
    <>
      <fieldset className="flex items-center gap-2">
        <legend className="sr-only">Hình ảnh</legend>
        <span aria-hidden="true" className="dai-chu font-medium">Hình ảnh</span>
        {LOOKS.map((l) => (
          <label key={l.value} className="nut flex min-h-11 min-w-16 cursor-pointer items-center justify-center rounded-lg border border-white/25 bg-dem/80 px-4 font-medium transition-colors has-checked:border-white has-checked:bg-white has-checked:text-dem has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-white">
            <input
              type="radio"
              name="hinh"
              className="sr-only"
              checked={look === l.value}
              onChange={() => {
                setQuality(l.value)
                setLook(l.value)
              }}
            />
            {l.label}
          </label>
        ))}
      </fieldset>
      {slow && look === 'dep' && <p className="dai-chu font-medium">Lần trước máy chạy hơi chậm, nên chọn Nhẹ.</p>}
    </>
  )
}

/** Màn tóm tắt trước khi chơi: ở đâu, vì sao, chuyện gì, em làm gì. */
export function Brief({ image, when, title, rows, words = [], map, action, onStart, choose = true }: Props) {
  return (
    <section aria-label={`Tóm tắt: ${title}`} data-testid="tom-tat" className="absolute inset-0 flex flex-col bg-dem">
      <img src={image} alt="" className="absolute inset-0 size-full object-cover" />
      <div aria-hidden="true" className="man-mo absolute inset-0 bg-dem/55" />
      <div className="relative min-h-0 grow overflow-y-auto px-3 pt-20 pb-2 md:px-10">
        <div className="mx-auto flex min-h-full max-w-6xl flex-col justify-center">
          <div className={`khung space-y-5 rounded-lg bg-giay p-5 text-muc md:p-8 ${map ? '' : 'mx-auto w-full max-w-3xl'}`}>
          <header className="hien">
            <p className="text-lg font-medium text-muc-nhat">{when}</p>
            <h2 className="font-serif text-4xl font-semibold text-balance md:text-5xl">{title}</h2>
          </header>
          <div className={`grid gap-6 ${map ? 'lg:grid-cols-[1.05fr_1fr] lg:gap-10' : ''}`}>
            {map && <Sketch {...map} />}
            <dl className={`space-y-4 ${map ? '' : 'max-w-[56ch]'}`}>
              {rows.map((r, i) => (
                <div key={r.label} className="hien" style={{ animationDelay: `${0.15 + i * 0.15}s` }}>
                  <dt className="text-lg font-bold text-chu">{r.label}</dt>
                  <dd className="text-lg leading-normal font-medium text-pretty md:text-xl md:leading-normal">{r.text}</dd>
                </div>
              ))}
            </dl>
          </div>
          {words.length > 0 && (
            <dl aria-label="Từ cần biết" className="grid gap-x-8 gap-y-3 border-t border-toc pt-4 sm:grid-cols-2 lg:grid-cols-4">
              {words.map((w) => (
                <div key={w.word}>
                  <dt className="font-bold text-chu">{w.word}</dt>
                  <dd>{w.means}</dd>
                </div>
              ))}
            </dl>
          )}
          </div>
        </div>
      </div>
      <div className="relative flex shrink-0 flex-wrap items-center justify-center gap-x-6 gap-y-3 p-4">
        {choose && (
          <LookPicker />
        )}
        <Hud primary autoFocus onClick={onStart}>
          <span className="px-6 text-lg">{action}</span>
        </Hud>
      </div>
    </section>
  )
}

const W = 440
/** Lược đồ vẽ từ kinh độ, vĩ độ. Chỉ vẽ một vùng, không vẽ biên giới. */
export function Sketch({ base, view, draw = false }: { base: StoryMap; view: BriefMap; /** Đường đi vẽ dần ra. */ draw?: boolean }) {
  const id = useId()
  const k = W / (base.lon[1] - base.lon[0])
  const ky = k / Math.cos(((base.lat[0] + base.lat[1]) / 2) * (Math.PI / 180))
  const H = Math.round((base.lat[1] - base.lat[0]) * ky)
  const at = ([lon, lat]: LonLat) => [(lon - base.lon[0]) * k, (base.lat[1] - lat) * ky] as const
  const line = (pts: LonLat[]) => pts.map((p) => at(p).map((n) => n.toFixed(1)).join(',')).join(' ')
  return (
    <figure className={draw ? 'self-center' : 'hien max-lg:order-last'}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Lược đồ: ${view.caption}`} className="w-full rounded-lg border border-toc">
        <defs>
          <marker id={id} viewBox="0 0 10 10" refX="7" refY="5" markerWidth="4.5" markerHeight="4.5" orient="auto">
            <path d="M0 0 10 5 0 10z" fill="#8f2d22" />
          </marker>
          {draw && view.routes?.map((p, i) => (
            <mask key={i} id={`${id}-${i}`} maskUnits="userSpaceOnUse" x="0" y="0" width={W} height={H}>
              <polyline points={line(p)} pathLength={1} className="ve-duong" fill="none" stroke="#fff" strokeWidth="26" strokeLinecap="round" />
            </mask>
          ))}
        </defs>
        <rect width={W} height={H} fill="#a9c3c4" />
        {[base.land, ...base.islands].map((p, i) => (
          <polygon key={i} points={line(p)} fill="#efe3c6" stroke="#8d7f62" strokeWidth="1" strokeLinejoin="round" />
        ))}
        {base.rivers.map((p, i) => (
          <polyline key={i} points={line(p)} fill="none" stroke="#7ba3a8" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" />
        ))}
        {view.routes?.map((p, i) => (
          <polyline key={i} points={line(p)} fill="none" stroke="#8f2d22" strokeWidth="4" strokeDasharray="9 5" strokeLinejoin="round" markerEnd={`url(#${id})`} mask={draw ? `url(#${id}-${i})` : undefined} />
        ))}
        {Object.entries(base.places).map(([key, p]) => {
          const [x, y] = at(p.at)
          const here = key === view.here
          return (
            <g key={key}>
              {here && <circle cx={x} cy={y} r="13" fill="none" stroke="#1c1b18" strokeWidth="2.5" />}
              <circle cx={x} cy={y} r={here ? 7 : 4.5} fill={here ? '#e0a526' : '#1c1b18'} stroke="#1c1b18" strokeWidth="1.5" />
              <text x={x + (p.dx ?? 0)} y={y + (p.above ? -18 : 31)} textAnchor="middle" fontSize="17" fontWeight={here ? 700 : 500} fill="#1c1b18" stroke="#efe3c6" strokeWidth="4" strokeOpacity=".85" paintOrder="stroke">
                {p.label}
              </text>
            </g>
          )
        })}
      </svg>
      <figcaption className="mt-2 flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-muc-nhat">
        <span className="flex items-center gap-2">
          <span aria-hidden="true" className="size-3.5 rounded-full border-2 border-muc bg-[#e0a526]" />
          Em đang ở đây
        </span>
        {view.routes && (
          <span className="flex items-center gap-2">
            <span aria-hidden="true" className="w-7 border-t-4 border-dashed border-[#8f2d22]" />
            {view.caption}
          </span>
        )}
        <span>Hình vẽ đơn giản, bờ biển theo ngày nay.</span>
      </figcaption>
    </figure>
  )
}
