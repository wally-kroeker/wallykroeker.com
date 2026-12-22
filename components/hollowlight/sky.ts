// The night behind the well: sunset to sunrise over flat prairie, aurora in the small hours,
// and every hollow you have sent up, still in the shape you made it.
import { Cell } from '@/lib/hollowlight/engine'

type RGB = [number, number, number]
const hex = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const mix = (a: RGB, b: RGB, t: number): RGB => a.map((v, i) => v + (b[i] - v) * t) as RGB
const css = (c: RGB, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`

// time, zenith, middle, horizon, snow
const HOURS: [number, RGB, RGB, RGB, RGB][] = [
  [0.0, '#1d2756', '#6d4a78', '#f09a5c', '#8d7f9f'],
  [0.09, '#111b46', '#2f3c7c', '#8f6488', '#5a648f'],
  [0.22, '#070e28', '#0f1d47', '#25386e', '#35456f'],
  [0.5, '#040a1d', '#081636', '#12305a', '#283b63'],
  [0.78, '#071028', '#142350', '#2d4178', '#36476f'],
  [0.92, '#1a2857', '#5a5490', '#dc9490', '#7f7ea6'],
  [1.0, '#5b86c4', '#f0b48c', '#ffe3a8', '#dfd3dc'],
].map(([t, ...c]) => [t, ...(c as string[]).map(hex)] as [number, RGB, RGB, RGB, RGB])

function hour(t: number): RGB[] {
  let i = 0
  while (i < HOURS.length - 2 && t > HOURS[i + 1][0]) i++
  const [t0, ...a] = HOURS[i]
  const [t1, ...b] = HOURS[i + 1]
  const k = Math.max(0, Math.min(1, (t - t0) / (t1 - t0)))
  return a.map((c, j) => mix(c, b[j], k))
}

interface Floater {
  cells: Cell[]
  w: number
  h: number
  fromX: number
  fromY: number
  toX: number
  toY: number
  born: number
  size: number
  sway: number
}

const RISE = 7 // seconds for a lantern to find its place
const NEAR = 1.5 // seconds it stays in front of the well, fading as it joins the sky behind

export class Sky {
  private ctx: CanvasRenderingContext2D
  private w = 0
  private h = 0
  private stars: { x: number; y: number; r: number; p: number }[] = []
  private floaters: Floater[] = []
  private land: HTMLCanvasElement | null = null
  private shown = 0
  private last = -1
  /** 0 sunset, 1 sunrise. Eases toward this so the sky never jumps. */
  progress = 0
  reduced = false
  /** Screen areas with text in them, where no lantern should come to rest. */
  avoid: { x: number; y: number; w: number; h: number }[] = []
  private spot = 0

  constructor(private canvas: HTMLCanvasElement) {
    this.ctx = canvas.getContext('2d')!
  }

  resize(w: number, h: number) {
    const dpr = Math.min(1.5, window.devicePixelRatio || 1)
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    this.w = w
    this.h = h
    let s = 7
    const rand = () => ((s = (s * 48271) % 2147483647) / 2147483647)
    this.stars = Array.from({ length: Math.min(260, Math.round((w * h) / 3600)) }, () => ({
      x: rand() * w,
      y: Math.pow(rand(), 1.3) * h * 0.8,
      r: 0.4 + Math.pow(rand(), 4) * 1.3,
      p: rand() * 6.28,
    }))
    this.land = this.drawLand(rand)
    this.last = -1
  }

  clear() {
    this.floaters = []
    this.progress = 0
    this.spot = 0
  }

  /** Send a hollow up. x and y are the screen point it leaves from; cell is its size there. */
  release(cells: Cell[], x: number, y: number, cell: number, now: number) {
    const xs = cells.map((c) => c[0])
    const ys = cells.map((c) => c[1])
    const x0 = Math.min(...xs)
    const y0 = Math.min(...ys)
    const i = this.floaters.length
    const [toX, toY] = this.restingPlace()
    this.floaters.push({
      cells: cells.map(([cx, cy]) => [cx - x0, cy - y0] as Cell),
      w: Math.max(...xs) - x0 + 1,
      h: Math.max(...ys) - y0 + 1,
      fromX: x,
      fromY: y,
      toX,
      toY,
      born: now,
      size: cell,
      sway: i * 1.7,
    })
    if (this.floaters.length > 260) this.floaters.shift()
  }

  /** An even, low-discrepancy scatter, skipping the text. */
  private restingPlace(): [number, number] {
    let x = 0
    let y = 0
    for (let tries = 0; tries < 12; tries++) {
      const i = this.spot++
      x = (0.03 + ((0.13 + i * 0.7548777) % 1) * 0.94) * this.w
      y = (0.03 + ((0.37 + i * 0.5698403) % 1) * 0.6) * this.h
      if (!this.avoid.some((r) => x > r.x - 24 && x < r.x + r.w + 24 && y > r.y - 24 && y < r.y + r.h + 24)) break
    }
    return [x, y]
  }

  draw(now: number) {
    if (!this.w) return
    // The sky moves slowly, so it is drawn less often than the game. New lanterns get full rate.
    const busy = this.floaters.some((f) => now - f.born < RISE)
    if (this.last >= 0 && now - this.last < (busy ? 0.03 : 0.08)) return
    const dt = this.last < 0 ? 1 : now - this.last
    this.last = now
    this.shown += (this.progress - this.shown) * Math.min(1, dt * 0.8)
    const { ctx, w, h } = this
    const t = this.shown
    const [top, mid, low, snow] = hour(t)
    const ground = h * 0.86
    const g = ctx.createLinearGradient(0, 0, 0, ground)
    g.addColorStop(0, css(top))
    g.addColorStop(0.55, css(mid))
    g.addColorStop(1, css(low))
    ctx.globalCompositeOperation = 'source-over'
    ctx.fillStyle = g
    ctx.fillRect(0, 0, w, h)

    const dark = Math.max(0, Math.min(1, (t - 0.05) / 0.15)) * Math.max(0, Math.min(1, (0.97 - t) / 0.12))
    if (dark > 0) {
      ctx.fillStyle = '#eaf0ff'
      for (const s of this.stars) {
        const tw = this.reduced ? 0.75 : 0.65 + 0.35 * Math.sin(now * 0.9 + s.p * 5)
        ctx.globalAlpha = dark * tw
        ctx.fillRect(s.x, s.y, s.r * 1.4, s.r * 1.4)
      }
      ctx.globalAlpha = 1
      const aurora = Math.max(0, 1 - Math.abs(t - 0.52) / 0.24)
      if (aurora > 0) this.drawAurora(now, aurora)
    }
    if (t > 0.88) {
      const k = (t - 0.88) / 0.12
      const sy = ground + 40 - k * 90
      const sun = ctx.createRadialGradient(w * 0.72, sy, 0, w * 0.72, sy, h * 0.5)
      sun.addColorStop(0, `rgba(255,246,214,${k})`)
      sun.addColorStop(0.09, `rgba(255,226,160,${k * 0.8})`)
      sun.addColorStop(1, 'rgba(255,200,130,0)')
      ctx.fillStyle = sun
      ctx.fillRect(0, 0, w, h)
    }

    this.drawFloaters(ctx, now, false)

    // Snowfield, then the far silhouettes standing on it.
    const sg = ctx.createLinearGradient(0, ground, 0, h)
    sg.addColorStop(0, css(mix(snow, low, 0.35)))
    sg.addColorStop(1, css(mix(snow, top, 0.45)))
    ctx.fillStyle = sg
    ctx.fillRect(0, ground, w, h - ground)
    if (this.land) ctx.drawImage(this.land, 0, 0, w, h)
  }

  private drawAurora(now: number, strength: number) {
    const { ctx, w, h } = this
    const time = this.reduced ? 3 : now
    ctx.globalCompositeOperation = 'lighter'
    const step = Math.max(6, w / 90)
    for (let band = 0; band < 2; band++) {
      for (let x = 0; x < w; x += step) {
        const u = x / w
        const wave = Math.sin(u * 5 + time * 0.09 + band * 2) + 0.5 * Math.sin(u * 13 - time * 0.13 + band)
        const y = h * (0.34 + band * 0.1) + wave * h * 0.055
        const tall = h * (0.2 + 0.07 * Math.sin(u * 21 + time * 0.3 + band * 4))
        const a = strength * (0.09 + 0.06 * Math.sin(u * 34 + time * 0.5 + band)) * (band ? 0.7 : 1)
        const g = ctx.createLinearGradient(0, y - tall, 0, y)
        g.addColorStop(0, 'rgba(120,90,220,0)')
        g.addColorStop(0.55, `rgba(80,170,190,${a * 0.6})`)
        g.addColorStop(0.92, `rgba(110,240,180,${a * 1.7})`)
        g.addColorStop(1, 'rgba(110,240,180,0)')
        ctx.fillStyle = g
        ctx.fillRect(x, y - tall, step + 0.5, tall)
      }
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  /** The game canvas calls this with near = true, so lanterns leave in front of the snow. */
  drawFloaters(ctx: CanvasRenderingContext2D, now: number, near: boolean) {
    for (const f of this.floaters) {
      const age = now - f.born
      if (near && age > NEAR) continue
      // Both layers draw it at first; the one in front hands over to the one behind.
      ctx.globalAlpha = near ? Math.min(1, (NEAR - age) / 0.6) : 1
      const k = this.reduced ? 1 : Math.min(1, age / RISE)
      const e = 1 - Math.pow(1 - k, 3)
      const sway = this.reduced ? 0 : Math.sin(now * 0.5 + f.sway) * 5 * e
      const x = f.fromX + (f.toX - f.fromX) * e * e + sway
      const y = f.fromY + (f.toY - f.fromY) * e - (this.reduced ? 0 : Math.sin(now * 0.3 + f.sway) * 3 * e)
      // Far away it keeps its shape, at a few pixels a space.
      const far = Math.max(3, Math.min(5.5, f.size * 0.13))
      const s = f.size + (far - f.size) * Math.min(1, e * 1.5)
      const glow = Math.max(f.w, f.h) * s * 1.1 + 5
      const flick = this.reduced ? 1 : 0.88 + 0.12 * Math.sin(now * 3 + f.sway * 3)
      const g = ctx.createRadialGradient(x, y, 0, x, y, glow)
      g.addColorStop(0, `rgba(255,190,96,${0.42 * flick})`)
      g.addColorStop(1, 'rgba(255,160,70,0)')
      ctx.fillStyle = g
      ctx.fillRect(x - glow, y - glow, glow * 2, glow * 2)
      ctx.fillStyle = `rgba(255,${Math.round(212 + 18 * flick)},150,${0.95 * flick})`
      const ox = x - (f.w * s) / 2
      const oy = y - (f.h * s) / 2
      ctx.beginPath()
      for (const [cx, cy] of f.cells) ctx.rect(ox + cx * s, oy + cy * s, s + 0.3, s + 0.3)
      ctx.fill()
    }
    ctx.globalAlpha = 1
  }

  /** A grain elevator, a shelterbelt and a line of hydro poles. Flat is the point. */
  private drawLand(rand: () => number): HTMLCanvasElement {
    const { w, h } = this
    const c = document.createElement('canvas')
    c.width = w
    c.height = h
    const x = c.getContext('2d')!
    const y = h * 0.86
    const u = Math.min(1, h / 900)
    x.fillStyle = '#060a1a'
    for (let i = 0; i < w; i += 5) {
      const near = Math.sin(i * 0.012 + 1) + Math.sin(i * 0.031)
      const tall = near > 0.5 ? (6 + rand() * 13) * u * Math.min(1, (near - 0.5) * 3) : 1.5
      x.beginPath()
      x.moveTo(i - 4, y + 1)
      x.lineTo(i, y - tall)
      x.lineTo(i + 4, y + 1)
      x.fill()
    }
    const ex = w > 700 ? w * 0.13 : w * 0.06
    x.fillRect(ex, y - 62 * u, 26 * u, 63 * u)
    x.beginPath()
    x.moveTo(ex - 1, y - 62 * u)
    x.lineTo(ex + 5 * u, y - 74 * u)
    x.lineTo(ex + 8 * u, y - 74 * u)
    x.lineTo(ex + 8 * u, y - 86 * u)
    x.lineTo(ex + 18 * u, y - 86 * u)
    x.lineTo(ex + 18 * u, y - 74 * u)
    x.lineTo(ex + 21 * u, y - 74 * u)
    x.lineTo(ex + 27 * u, y - 62 * u)
    x.fill()
    x.fillRect(ex + 26 * u, y - 22 * u, 20 * u, 23 * u)
    x.strokeStyle = 'rgba(6,10,26,.8)'
    x.lineWidth = 1
    for (let i = w * 0.55; i < w + 60; i += 74) {
      const s = 1 + (i / w - 0.55) * 1.4
      x.fillRect(i, y - 26 * s * u, 1.5, 28 * s * u)
      x.fillRect(i - 4 * s, y - 24 * s * u, 8 * s + 1.5, 1.4)
    }
    return c
  }
}
