import type { Source } from '../content/types'

export function SourceList({ sources }: { sources: Source[] }) {
  return (
    <section className="mt-6">
      <h4 className="font-semibold">Nguồn tham khảo</h4>
      <ul className="mt-1 space-y-1 text-sm">
        {sources.map((s) => (
          <li key={s.url}>
            <a href={s.url} target="_blank" rel="noreferrer" className="text-song underline underline-offset-2 hover:text-son">
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </section>
  )
}
