interface Option<T> {
  value: T
  label: string
  /** Nhãn đầy đủ cho trình đọc màn hình, khi nhãn hiển thị quá ngắn. */
  fullLabel?: string
}

interface Props<T> {
  legend: string
  name: string
  options: Option<T>[]
  value: T
  onChange: (value: T) => void
  /** Trên màn hẹp: chiếm trọn hàng và chia đều các ô. */
  fill?: boolean
}

/** Nhóm chọn một, dùng radio thật để có sẵn điều khiển bằng bàn phím. */
export function Segmented<T extends string | number | null>({ legend, name, options, value, onChange, fill = false }: Props<T>) {
  return (
    <fieldset className={`flex min-w-0 items-center gap-2 ${fill ? 'max-lg:order-last max-lg:w-full' : ''}`}>
      <legend className="sr-only">{legend}</legend>
      <span aria-hidden="true" className="hidden shrink-0 text-sm text-muc-nhat xl:inline">
        {legend}
      </span>
      <div className="flex min-w-0 grow rounded-sm border border-toc bg-giay">
        {options.map((o) => (
          <label
            key={String(o.value)}
            className={`relative flex h-10 cursor-pointer items-center justify-center border-toc text-sm font-medium whitespace-nowrap tabular-nums transition-colors duration-300 not-first:border-l hover:text-chu has-checked:bg-nhan has-checked:text-white has-focus-visible:outline-2 has-focus-visible:outline-offset-2 ${
              fill ? 'max-lg:grow max-md:px-1 max-md:text-[0.8125rem] md:px-2 lg:min-w-9' : 'min-w-10 px-2 md:px-2.5'
            }`}
          >
            <input type="radio" name={name} className="absolute inset-0 cursor-pointer opacity-0" checked={o.value === value} onChange={() => onChange(o.value)} aria-label={o.fullLabel} />
            <span aria-hidden={o.fullLabel ? true : undefined}>{o.label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  )
}
