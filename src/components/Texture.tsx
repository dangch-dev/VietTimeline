import { eras, themeOf } from '../content'

/** Họa tiết nền theo thời kỳ, rất nhạt, mờ dần sang nhau khi đổi thời kỳ. */
export function Texture({ eraId }: { eraId: string }) {
  return (
    <div aria-hidden="true" className="pointer-events-none fixed inset-0 z-0 overflow-hidden">
      {eras.map((e) => {
        const t = themeOf(e.id)
        return (
          <svg key={e.id} className="absolute inset-0 size-full transition-opacity duration-700 ease-out" style={{ opacity: e.id === eraId ? (e.id === 'hien-dai' ? 0.05 : 0.075) : 0 }}>
            <defs>
              <Motif id={e.id} color={t.nhan} />
            </defs>
            <rect width="100%" height="100%" fill={`url(#nen-${e.id})`} />
          </svg>
        )
      })}
      <div className="hat-nhieu absolute inset-0" />
    </div>
  )
}

function Motif({ id, color }: { id: string; color: string }) {
  const p = { id: `nen-${id}`, patternUnits: 'userSpaceOnUse' as const }
  const s = { fill: 'none', stroke: color, strokeWidth: 1.6 }
  switch (id) {
    case 'co-dai': // Vòng trống đồng và chim Lạc
      return (
        <pattern {...p} width="360" height="360">
          <g {...s}>
            {[24, 52, 60, 98, 106, 150, 158].map((r) => (
              <circle key={r} cx="180" cy="180" r={r} />
            ))}
            {Array.from({ length: 14 }, (_, i) => (
              <path key={i} d="M180 180l-5-22 5-20 5 20z" transform={`rotate(${(i * 360) / 14} 180 180)`} />
            ))}
            {Array.from({ length: 8 }, (_, i) => (
              <path key={i} d="M150 54q18-14 40-6l28-8-18 14q-6 12-24 10l-22 8 8-12zM196 46l14-14" transform={`rotate(${i * 45} 180 180)`} />
            ))}
          </g>
        </pattern>
      )
    case 'bac-thuoc': // Đá ong xếp lũy
      return (
        <pattern {...p} width="120" height="80">
          <g {...s}>
            <path d="M0 1H120M0 41H120M30 1V41M90 41V80M0 41V80" />
            <circle cx="52" cy="16" r="4" />
            <circle cx="74" cy="27" r="6" />
            <circle cx="104" cy="14" r="5" />
            <circle cx="24" cy="60" r="6" />
            <circle cx="58" cy="66" r="4" />
          </g>
        </pattern>
      )
    case 'tu-chu': // Lá đề và mây xoắn Lý – Trần
      return (
        <pattern {...p} width="220" height="220">
          <g {...s}>
            <path d="M60 104C20 84 24 44 60 14 96 44 100 84 60 104zM60 92C36 78 40 52 60 34 80 52 84 78 60 92zM60 104v14" />
            <path d="M130 180c-22 0-22-30 0-30 4-24 40-24 42 0 24-6 34 30 8 30zM142 166a9 9 0 1 1 9 9M176 170a7 7 0 1 0-7-7" />
          </g>
        </pattern>
      )
    case 'phan-tranh': // Kinh tuyến bản đồ cổ và sóng nước
      return (
        <pattern {...p} width="240" height="240">
          <g {...s}>
            <path d="M0 0L240 240M240 0L0 240M120 0V240M0 120H240" strokeDasharray="2 6" />
            <circle cx="120" cy="120" r="34" />
            <path d="M120 74l8 38 38 8-38 8-8 38-8-38-38-8 38-8z" />
            <path d="M0 220q15-16 30 0t30 0 30 0 30 0 30 0 30 0 30 0 30 0" />
          </g>
        </pattern>
      )
    case 'can-dai': // Ô cửa kỷ hà Huế
      return (
        <pattern {...p} width="96" height="96">
          <g {...s}>
            <path d="M4 4H92V92H4zM20 20H44V34H34V62H44V76H20zM76 20H52V34H62V62H52V76H76zM44 48H52M4 48H20M76 48H92M48 4V20M48 76V92" />
          </g>
        </pattern>
      )
    default: // Lưới hiện đại
      return (
        <pattern {...p} width="64" height="64">
          <path d="M64 0H0V64" {...s} strokeWidth="1" />
        </pattern>
      )
  }
}
