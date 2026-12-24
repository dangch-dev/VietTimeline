/** Bộ lọc làm mép khung răng cưa nhẹ như nét dao khắc gỗ. */
export function RoughEdge() {
  return (
    <svg aria-hidden="true" className="absolute size-0">
      <filter id="net-khac" x="-5%" y="-5%" width="110%" height="110%">
        <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="2" seed="4" />
        <feDisplacementMap in="SourceGraphic" scale="4.5" />
      </filter>
    </svg>
  )
}
