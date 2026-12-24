/** Nút trên nền cảnh 3D. */
export function Hud({ primary = false, ...p }: { primary?: boolean } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button
      type="button"
      {...p}
      className={`nut min-h-11 shrink-0 rounded-lg border px-3 py-2 sm:px-4 text-[0.9375rem] font-medium transition-colors duration-300 focus-visible:outline-white ${
        primary ? 'border-white/25 bg-nhan text-white hover:bg-white hover:text-dem' : 'border-white/20 bg-dem/75 text-white hover:border-white/60 hover:bg-dem'
      }`}
    />
  )
}
