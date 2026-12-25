import { useEffect, useRef, useState } from 'react'

const R = 44

/** Cần tròn để đi trên màn cảm ứng. Máy có chuột thì ẩn. */
export function Stick({ onTilt }: { onTilt: (x: number, y: number) => void }) {
  const base = useRef<HTMLDivElement>(null)
  const [at, setAt] = useState({ x: 0, y: 0 })
  const tilt = useRef(onTilt)
  tilt.current = onTilt
  // Cần biến mất lúc tay còn giữ thì người chơi phải đứng lại.
  useEffect(() => () => tilt.current(0, 0), [])
  const move = (e: React.PointerEvent) => {
    const b = base.current!.getBoundingClientRect()
    let x = e.clientX - b.left - b.width / 2
    let y = e.clientY - b.top - b.height / 2
    const d = Math.hypot(x, y)
    if (d > R) {
      x *= R / d
      y *= R / d
    }
    setAt({ x, y })
    onTilt(x / R, -y / R)
  }
  const stop = () => {
    setAt({ x: 0, y: 0 })
    onTilt(0, 0)
  }
  return (
    <div
      ref={base}
      aria-hidden="true"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId)
        move(e)
      }}
      onPointerMove={(e) => e.currentTarget.hasPointerCapture(e.pointerId) && move(e)}
      onPointerUp={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      className="pointer-events-auto absolute bottom-32 left-4 hidden size-28 touch-none items-center justify-center rounded-full border-2 border-white/60 bg-dem/45 select-none pointer-coarse:flex"
    >
      <span className="size-12 rounded-full bg-white/85" style={{ transform: `translate(${at.x}px, ${at.y}px)` }} />
    </div>
  )
}
