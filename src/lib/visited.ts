import { useSyncExternalStore } from 'react'

const KEY = 'viettimeline.da-ghe'
const listeners = new Set<() => void>()
let cache: ReadonlySet<string> = read()

function read(): ReadonlySet<string> {
  try {
    return new Set(JSON.parse(localStorage.getItem(KEY) ?? '[]') as string[])
  } catch {
    return new Set()
  }
}

/** Ghi nhận đã khám phá xong một mốc. Chỉ lưu trên máy người dùng. */
export function markVisited(id: string) {
  if (cache.has(id)) return
  cache = new Set([...cache, id])
  try {
    localStorage.setItem(KEY, JSON.stringify([...cache]))
  } catch {
    // Trình duyệt chặn lưu trữ thì chỉ nhớ trong phiên này.
  }
  listeners.forEach((l) => l())
}

export const useVisited = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => cache,
  )
