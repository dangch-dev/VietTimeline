import type { HistoryEvent } from '../content/types'
import type { WorldSpec } from './types'

const files = import.meta.glob<{ scenes: WorldSpec[] }>('./scenes/*.ts')

/** Mỗi thời kỳ là một gói riêng, chỉ tải khi cần. */
export async function loadScene(event: HistoryEvent): Promise<WorldSpec | undefined> {
  const mod = await files[`./scenes/${event.eraId}.ts`]?.()
  return mod?.scenes.find((s) => s.eventId === event.id)
}
