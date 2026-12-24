import erasJson from './eras.json'
import { themes } from './themes'
import type { Era, HistoryEvent } from './types'

const files = import.meta.glob<HistoryEvent[]>('./events/*.json', { eager: true, import: 'default' })

export const eras = erasJson as Era[]
const order = new Map(eras.map((e, i) => [e.id, i]))

export const events = Object.values(files)
  .flat()
  .filter((e) => order.has(e.eraId))
  .toSorted((a, b) => order.get(a.eraId)! - order.get(b.eraId)! || a.yearStart - b.yearStart)

export const eventById = new Map(events.map((e) => [e.id, e]))
export const eraById = new Map(eras.map((e) => [e.id, e]))
export const themeOf = (eraId: string) => themes[eraId]!
export const eventsOf = (eraId: string) => events.filter((e) => e.eraId === eraId)
