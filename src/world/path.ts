import type { XZ } from './types'

const CELL = 0.8

/** Tìm đường trên lưới ô vuông (A*), rồi bỏ bớt điểm thừa để đi thành đoạn thẳng. */
export class PathFinder {
  private n: number
  private grid: Uint8Array | null = null

  constructor(
    private bound: number,
    private open: (x: number, z: number) => boolean,
  ) {
    this.n = Math.ceil((bound * 2) / CELL) + 1
  }

  private at(i: number) {
    return i * CELL - this.bound
  }
  private cell(v: number) {
    return Math.min(this.n - 1, Math.max(0, Math.round((v + this.bound) / CELL)))
  }

  /** Đường tới cách đích trong vòng `reach`; không tới được thì tới chỗ gần nhất. */
  find(from: XZ, to: XZ, reach: number): XZ[] {
    const { n } = this
    if (!this.grid) {
      this.grid = new Uint8Array(n * n)
      for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) this.grid[j * n + i] = this.open(this.at(i), this.at(j)) ? 1 : 0
    }
    const grid = this.grid
    const start = this.cell(from[1]) * n + this.cell(from[0])
    const cost = new Float32Array(n * n).fill(Infinity)
    const prev = new Int32Array(n * n).fill(-1)
    const far = (c: number) => Math.hypot(this.at(c % n) - to[0], this.at(Math.floor(c / n)) - to[1])
    // Đống nhị phân, phần tử là [điểm ưu tiên, ô].
    const heap: [number, number][] = [[far(start), start]]
    const push = (e: [number, number]) => {
      let i = heap.push(e) - 1
      while (i > 0) {
        const up = (i - 1) >> 1
        if (heap[up]![0] <= e[0]) break
        heap[i] = heap[up]!
        i = up
      }
      heap[i] = e
    }
    const pop = () => {
      const top = heap[0]!
      const last = heap.pop()!
      if (heap.length) {
        let i = 0
        while (true) {
          let k = i * 2 + 1
          if (k >= heap.length) break
          if (k + 1 < heap.length && heap[k + 1]![0] < heap[k]![0]) k++
          if (heap[k]![0] >= last[0]) break
          heap[i] = heap[k]!
          i = k
        }
        heap[i] = last
      }
      return top
    }
    cost[start] = 0
    const shut = new Uint8Array(n * n)
    let best = start
    let bestD = far(start)
    while (heap.length) {
      const c = pop()[1]
      if (shut[c]) continue
      shut[c] = 1
      const d = far(c)
      if (d < bestD) {
        bestD = d
        best = c
      }
      if (d < Math.max(reach, CELL)) break
      const ci = c % n
      const cj = Math.floor(c / n)
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          const i = ci + di
          const j = cj + dj
          if ((!di && !dj) || i < 0 || j < 0 || i >= n || j >= n) continue
          const m = j * n + i
          if (!grid[m] || shut[m]) continue
          // Không cắt góc giữa hai vật cản.
          if (di && dj && (!grid[cj * n + i] || !grid[j * n + ci])) continue
          const g = cost[c]! + (di && dj ? 1.414 : 1) * CELL
          if (g >= cost[m]!) continue
          cost[m] = g
          prev[m] = c
          push([g + far(m), m])
        }
    }
    const cells: XZ[] = []
    for (let c = best; c !== start && c >= 0; c = prev[c]!) cells.push([this.at(c % n), this.at(Math.floor(c / n))])
    cells.reverse()

    // Nhìn thẳng thấy điểm nào xa nhất thì đi tới điểm đó.
    const out: XZ[] = []
    let a = from
    for (let i = 0; i < cells.length; ) {
      let k = cells.length - 1
      while (k > i && !this.clear(a, cells[k]!)) k--
      a = cells[k]!
      out.push(a)
      i = k + 1
    }
    return out
  }

  private clear(a: XZ, b: XZ) {
    const d = Math.hypot(b[0] - a[0], b[1] - a[1])
    for (let s = 0.4; s < d; s += 0.4) if (!this.open(a[0] + ((b[0] - a[0]) * s) / d, a[1] + ((b[1] - a[1]) * s) / d)) return false
    return true
  }
}
