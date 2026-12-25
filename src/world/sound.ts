import type { WorldSpec } from './types'

export type Cue = 'mo' | 'trong' | 'go' | 'nuoc' | 'dung' | 'sai' | 'ech' | 'tuva'

/** Âm thanh tổng hợp tại chỗ: gió hoặc sóng nền, tiếng trống ở cao trào. Không dùng tệp ngoài. */
export class Ambience {
  private ctx: AudioContext | null = null
  private out: GainNode | null = null
  private timer = 0

  start(spec: Pick<WorldSpec, 'terrain' | 'weather'>) {
    if (this.ctx) return
    const ctx = new AudioContext()
    this.ctx = ctx
    this.out = ctx.createGain()
    this.out.gain.value = 0
    this.out.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 2)
    this.out.connect(ctx.destination)

    const noise = ctx.createBuffer(1, ctx.sampleRate * 4, ctx.sampleRate)
    const d = noise.getChannelData(0)
    let v = 0
    for (let i = 0; i < d.length; i++) {
      v = (v + 0.02 * (Math.random() * 2 - 1)) / 1.02
      d[i] = v * 3
    }
    const src = ctx.createBufferSource()
    src.buffer = noise
    src.loop = true
    const water = !!spec.terrain?.rivers || spec.terrain?.seaBeyondZ !== undefined || !!spec.terrain?.water
    const lp = ctx.createBiquadFilter()
    lp.type = 'lowpass'
    lp.frequency.value = spec.weather === 'rain' ? 2600 : water ? 900 : 420
    const swell = ctx.createOscillator()
    const depth = ctx.createGain()
    swell.frequency.value = water ? 0.16 : 0.07
    depth.gain.value = 0.1
    const g = ctx.createGain()
    g.gain.value = 0.2
    swell.connect(depth).connect(g.gain)
    src.connect(lp).connect(g).connect(this.out)
    src.start()
    swell.start()
  }

  private hit(strength: number) {
    const { ctx, out } = this
    if (!ctx || !out) return
    const o = ctx.createOscillator()
    const g = ctx.createGain()
    o.frequency.setValueAtTime(110, ctx.currentTime)
    o.frequency.exponentialRampToValueAtTime(46, ctx.currentTime + 0.25)
    g.gain.setValueAtTime(strength, ctx.currentTime)
    g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.7)
    o.connect(g).connect(out)
    o.start()
    o.stop(ctx.currentTime + 0.75)
  }

  /** Tiếng ngắn cho việc của em: mõ, trống, gỗ, nước, đúng, sai. */
  play(name: Cue) {
    const { ctx, out } = this
    if (!ctx || !out) return
    if (name === 'trong') return this.hit(0.9)
    const tone = (f: number, at: number, len: number, type: OscillatorType, vol: number, to = f) => {
      const o = ctx.createOscillator()
      const g = ctx.createGain()
      const t = ctx.currentTime + at
      o.type = type
      o.frequency.setValueAtTime(f, t)
      o.frequency.exponentialRampToValueAtTime(to, t + len)
      g.gain.setValueAtTime(vol, t)
      g.gain.exponentialRampToValueAtTime(0.001, t + len)
      o.connect(g).connect(out)
      o.start(t)
      o.stop(t + len + 0.02)
    }
    if (name === 'mo') for (const i of [0, 0.28, 0.5, 0.68, 0.82, 0.94]) tone(620, i, 0.09, 'triangle', 0.5, 480)
    else if (name === 'go') tone(150, 0, 0.16, 'triangle', 0.7, 70)
    else if (name === 'dung') [523, 659, 784].forEach((f, i) => tone(f, i * 0.09, 0.35, 'sine', 0.22))
    else if (name === 'ech') for (const i of [0, 0.13, 0.42]) tone(i > 0.3 ? 240 : 310, i, 0.1, 'sawtooth', 0.07, 210)
    else if (name === 'tuva') [0, 1.3].forEach((at, i) => tone(i ? 196 : 147, at, 1.5, 'sawtooth', 0.16, i ? 185 : 156))
    else if (name === 'sai') tone(220, 0, 0.3, 'sine', 0.3, 160)
    else if (name === 'nuoc') {
      const src = ctx.createBufferSource()
      const b = ctx.createBuffer(1, ctx.sampleRate * 0.5, ctx.sampleRate)
      const d = b.getChannelData(0)
      for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2
      src.buffer = b
      const f = ctx.createBiquadFilter()
      f.type = 'bandpass'
      f.frequency.value = 900
      const g = ctx.createGain()
      g.gain.value = 0.35
      src.connect(f).connect(g).connect(out)
      src.start()
    }
  }

  drums(seconds: number) {
    clearInterval(this.timer)
    let n = 0
    const total = Math.floor(seconds / 0.42)
    this.timer = window.setInterval(() => {
      if (n >= total) return clearInterval(this.timer)
      if ([0, 3, 4, 6].includes(n % 8)) this.hit(0.35 + 0.5 * (n / total))
      n++
    }, 420)
  }

  stop() {
    clearInterval(this.timer)
    void this.ctx?.close()
    this.ctx = null
  }
}
