// The prairie: five fields on the way home, a big sky, and the weather coming up behind.
import { STRETCH, STRETCHES, HOME } from '@/lib/fair-weather-cat/course'
import { Ctx, INK, clamp, ease, mix } from './rig'

type RGB = [number, number, number]
const rgb = (h: string): RGB => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB
const css = (c: RGB, a = 1) => `rgba(${c.map(Math.round).join(',')},${a})`
const blend = (a: string, b: string, t: number) => css(rgb(a).map((v, i) => mix(v, rgb(b)[i], t)) as RGB)

interface Place { top: string; low: string; field: string; deep: string; light: string; stem: string; road: string; edge: string; far: string; kind: 'bloom' | 'reeds' | 'wheat' | 'meadow' }
const PLACES: Place[] = [
  { top: '#3f9fd0', low: '#fff0c4', field: '#f0c51f', deep: '#c99a1a', light: '#ffe75e', stem: '#7f9a2b', road: '#d39a64', edge: '#93a83a', far: '#7fa8a0', kind: 'bloom' },
  { top: '#4d92d6', low: '#ffe9d6', field: '#7f9be6', deep: '#5672c4', light: '#c3d4ff', stem: '#5f9a74', road: '#cf9a70', edge: '#6fa36d', far: '#86a5bd', kind: 'bloom' },
  { top: '#4fa3b4', low: '#ffe2a6', field: '#63a9a4', deep: '#3f7f86', light: '#9ad4c4', stem: '#54803f', road: '#b98a62', edge: '#5f8f45', far: '#7a9f9a', kind: 'reeds' },
  { top: '#6e84c6', low: '#ffc889', field: '#dc9f3c', deep: '#b27628', light: '#ffd27a', stem: '#c48a34', road: '#c08a68', edge: '#b58f3a', far: '#9b8fae', kind: 'wheat' },
  { top: '#5b5ea8', low: '#ff9c74', field: '#6f9e62', deep: '#4c7a55', light: '#a9cc7c', stem: '#4c7a45', road: '#b17f70', edge: '#5b8a50', far: '#8a6f9c', kind: 'meadow' },
]

const TILE = 720
const ROWS = 7
/** Same numbers every time, so a tile always looks the same. */
const seeded = (s: number) => () => { s = (s * 16807) % 2147483647; return s / 2147483647 }

function canvas(w: number, h: number, scale: number): [HTMLCanvasElement, Ctx] {
  const cv = document.createElement('canvas')
  cv.width = Math.ceil(w * scale)
  cv.height = Math.ceil(h * scale)
  const c = cv.getContext('2d')!
  c.scale(scale, scale)
  return [cv, c]
}

export interface View { w: number; h: number; ppm: number; ground: number; camX: number; dpr: number }

export class Scenery {
  private rows: HTMLCanvasElement[][] = []
  private far: HTMLCanvasElement[] = []
  private key = ''
  private front = 0.1
  private flash = 0
  private nextFlash = 5
  calm = false
  onThunder: (near: number) => void = () => {}

  private build(v: View) {
    const key = `${Math.round(v.ppm)}|${v.dpr}`
    if (key === this.key) return
    this.key = key
    this.rows = PLACES.map((p, i) => Array.from({ length: ROWS + 3 }, (_, r) => this.row(p, r, v, i)))
    this.far = PLACES.map((p, i) => this.skyline(p, i, v))
  }

  /** One band of crop. Higher r is nearer: taller plants, fewer of them. */
  private row(p: Place, r: number, v: View, seed: number) {
    const near = r / (ROWS - 1)
    const size = v.ppm * mix(0.07, 0.34, near)
    const tall = size * 3.4
    const [cv, c] = canvas(TILE, tall, v.dpr)
    const rnd = seeded(97 + seed * 31 + r * 7)
    const g = c.createLinearGradient(0, 0, 0, tall)
    g.addColorStop(0.25, r % 2 ? p.field : blend(p.field, p.light, 0.22))
    g.addColorStop(1, blend(p.field, p.deep, 0.75))
    c.fillStyle = g
    // Uneven top edge, wrapping at the ends of the tile.
    c.beginPath()
    c.moveTo(0, tall)
    const bumps = Math.round(TILE / (size * 1.5))
    for (let i = 0; i <= bumps; i++) {
      const x = (i / bumps) * TILE
      c.lineTo(x, size * 1.2 + Math.sin((i / bumps) * Math.PI * 2 * 5) * size * 0.18)
    }
    c.lineTo(TILE, tall)
    c.fill()
    const n = Math.round(TILE / size * 1.7)
    c.lineCap = 'round'
    for (let i = 0; i < n; i++) {
      const x = (i / n) * TILE + rnd() * size * 0.5
      const y = size * (1.0 + rnd() * 1.0)
      const s = size * (0.7 + rnd() * 0.5)
      for (const ox of [-TILE, 0, TILE]) {
        const X = x + ox
        if (X < -size * 2 || X > TILE + size * 2) continue
        c.strokeStyle = p.stem
        c.lineWidth = Math.max(0.6, size * 0.1)
        const line = (dx: number, dy: number, w = 1) => { c.lineWidth = Math.max(0.6, size * 0.1 * w); c.beginPath(); c.moveTo(X, y + s); c.quadraticCurveTo(X, y, X + dx, y - dy); c.stroke() }
        if (p.kind === 'bloom') {
          line(s * 0.1, 0)
          c.fillStyle = i % 3 ? p.light : blend(p.light, '#ffffff', 0.5)
          for (let k = 0; k < 4; k++) { c.beginPath(); c.arc(X + Math.cos(k * 1.7 + i) * s * 0.24, y + Math.sin(k * 1.7 + i) * s * 0.2, s * 0.17, 0, 7); c.fill() }
        } else if (p.kind === 'reeds') {
          if (i % 4 > 1) { c.strokeStyle = p.light; c.lineWidth = size * 0.07; c.beginPath(); c.moveTo(X - s, y + s * 1.2); c.lineTo(X + s * 0.6, y + s * 1.2); c.stroke() } else {
            line(s * 0.35 * (i % 2 ? 1 : -1), s * 0.7, 1.3); line(s * 0.05, s * 0.8)
            if (i % 8 === 0) { c.fillStyle = '#7a4a2c'; c.beginPath(); c.roundRect(X - s * 0.06, y - s * 1.0, s * 0.18, s * 0.6, s * 0.09); c.fill() }
          }
        } else if (p.kind === 'wheat') {
          c.strokeStyle = i % 2 ? p.light : p.stem
          line(s * 0.3, s * 0.3)
          c.fillStyle = p.light
          c.beginPath(); c.ellipse(X + s * 0.34, y - s * 0.38, s * 0.1, s * 0.28, 0.5, 0, 7); c.fill()
        } else {
          line(s * 0.2 * (i % 2 ? 1 : -1), 0)
          if (i % 5 === 0) { c.fillStyle = '#fff6e2'; c.beginPath(); c.arc(X, y - s * 0.1, s * 0.2, 0, 7); c.fill(); c.fillStyle = '#ffc23d'; c.beginPath(); c.arc(X, y - s * 0.1, s * 0.09, 0, 7); c.fill() }
        }
      }
    }
    return cv
  }

  /** What stands on the horizon: shelterbelts, elevators, poles, a farm. */
  private skyline(p: Place, i: number, v: View) {
    const u = v.ppm * 0.62
    const [cv, c] = canvas(TILE * 2, u * 3.4, v.dpr)
    const base = u * 3.4
    const rnd = seeded(11 + i * 57)
    const tone = (t: number) => blend(p.far, p.low, t)
    c.fillStyle = tone(0.45)
    for (let x = 0; x < TILE * 2; x += u * 0.5) { const r = u * (0.25 + rnd() * 0.3) * (Math.sin(x / 190 + i) > -0.2 ? 1 : 0.35); c.beginPath(); c.arc(x, base, r, 0, 7); c.fill() }
    c.fillStyle = tone(0.12)
    for (let k = 0; k < 4; k++) {
      const x = (k + 0.2 + rnd() * 0.5) * (TILE / 2)
      if (k % 2 === 0) {
        // A grain elevator: the tallest thing for an hour in any direction.
        c.fillStyle = i === 3 ? '#b5544a' : tone(0.05)
        const w = u * 1.25, h = u * 1.75
        c.fillRect(x, base - h, w, h)
        c.beginPath(); c.moveTo(x - w * 0.06, base - h); c.lineTo(x + w * 0.24, base - h - u * 0.35); c.lineTo(x + w * 0.24, base - h - u * 0.8); c.lineTo(x + w * 0.5, base - h - u * 1.0); c.lineTo(x + w * 0.76, base - h - u * 0.8); c.lineTo(x + w * 0.76, base - h - u * 0.35); c.lineTo(x + w * 1.06, base - h); c.fill()
        c.fillRect(x + w, base - u * 0.7, u * 0.7, u * 0.7)
        c.fillStyle = 'rgba(255,255,255,0.35)'
        c.fillRect(x + w * 0.62, base - h * 0.86, w * 0.2, h * 0.1)
      } else {
        c.fillStyle = tone(0.1)
        for (let q = 0; q < 7; q++) { c.beginPath(); c.ellipse(x + q * u * 0.42, base - u * 0.5, u * 0.3, u * (0.65 + rnd() * 0.45), 0, 0, 7); c.fill() }
      }
    }
    return cv
  }

  private tiled(c: Ctx, cv: HTMLCanvasElement, v: View, shift: number, y: number, wide: number) {
    const w = cv.width / v.dpr
    const h = cv.height / v.dpr
    let x = -(((shift % w) + w) % w)
    for (; x < wide; x += w - 0.5) c.drawImage(cv, x, y, w, h)
  }

  /** Runs `fn` for the field we are in, and again faded in for the next one near the boundary. */
  private places(x: number, c: Ctx, fn: (i: number) => void) {
    const f = clamp((x + 12) / STRETCH, 0, STRETCHES.length - 1 + 0.999)
    const i = Math.floor(f)
    const t = clamp(((f - i) * STRETCH - (STRETCH - 26)) / 26)
    fn(i)
    if (t > 0 && i < STRETCHES.length - 1) { c.save(); c.globalAlpha *= ease(t); fn(i + 1); c.restore() }
  }

  back(c: Ctx, v: View, x: number, lead: number, now: number, dt: number) {
    this.build(v)
    const horizon = v.ground - v.ppm * 2.0
    const close = 1 - clamp(lead / 42)
    this.front += (close - this.front) * Math.min(1, dt * 1.6)

    this.places(x, c, (i) => {
      const p = PLACES[i]
      const g = c.createLinearGradient(0, 0, 0, horizon)
      g.addColorStop(0, p.top)
      g.addColorStop(1, p.low)
      c.fillStyle = g
      c.fillRect(0, -v.h * 0.4, v.w, horizon + 2 + v.h * 0.4)
      const sx = v.w * 0.86
      const sy = horizon * mix(0.24, 0.84, i / 4)
      const sun = c.createRadialGradient(sx, sy, 0, sx, sy, v.ppm * 8)
      sun.addColorStop(0, 'rgba(255,250,214,0.95)')
      sun.addColorStop(0.13, 'rgba(255,246,200,0.9)')
      sun.addColorStop(0.15, 'rgba(255,240,190,0.35)')
      sun.addColorStop(1, 'rgba(255,240,190,0)')
      c.fillStyle = sun
      c.fillRect(0, -v.h * 0.4, v.w, horizon + v.h * 0.4)
    })
    // Fair-weather clouds, minding their own business.
    for (let i = 0; i < 6; i++) {
      const s = v.ppm * (0.8 + (i % 3) * 0.45)
      const span = v.w + s * 9
      const X = ((((i * 0.37 + 0.1) * span - v.camX * v.ppm * (0.02 + (i % 3) * 0.012) - now * 2) % span) + span) % span - s * 4
      const Y = horizon * (0.12 + ((i * 0.29) % 0.62))
      c.fillStyle = 'rgba(255,255,255,0.78)'
      c.beginPath()
      c.ellipse(X, Y, s * 2.2, s * 0.42, 0, 0, 7)
      c.ellipse(X - s * 0.6, Y - s * 0.35, s * 0.9, s * 0.62, 0, 0, 7)
      c.ellipse(X + s * 0.55, Y - s * 0.28, s * 0.75, s * 0.5, 0, 0, 7)
      c.fill()
    }
    this.storm(c, v, horizon, now, dt)
    this.places(x, c, (i) => {
      this.tiled(c, this.far[i], v, v.camX * v.ppm * 0.06 + i * 300, horizon - this.far[i].height / v.dpr + 2, v.w)
      if (i === 3) this.train(c, v, horizon, x)
      const p = PLACES[i]
      c.fillStyle = p.field
      c.fillRect(0, horizon, v.w, v.ground - horizon + v.ppm)
      for (let r = 0; r < ROWS; r++) {
        const t = r / (ROWS - 1)
        const y = mix(horizon, v.ground - v.ppm * 0.5, Math.pow(t, 1.25))
        const cv = this.rows[i][r]
        this.tiled(c, cv, v, v.camX * v.ppm * mix(0.12, 0.94, Math.pow(t, 1.2)) + r * 173, y - (cv.height / v.dpr) * 0.4, v.w)
      }
      this.road(c, v, p)
    })
  }

  private road(c: Ctx, v: View, p: Place) {
    const top = v.ground - v.ppm * 0.42
    const deep = v.ppm * 0.98
    c.fillStyle = p.edge
    c.fillRect(0, top - v.ppm * 0.12, v.w, deep + v.ppm * 0.24)
    c.fillStyle = p.road
    c.fillRect(0, top, v.w, deep)
    c.fillStyle = 'rgba(70,30,40,0.16)'
    c.fillRect(0, top + deep * 0.3, v.w, deep * 0.1)
    c.fillRect(0, top + deep * 0.72, v.w, deep * 0.12)
    // Stones and tufts, so the ground really does go by.
    const from = Math.floor(v.camX / 1.3) - 1
    for (let k = from; k < from + v.w / v.ppm / 1.3 + 3; k++) {
      const h = Math.abs(Math.sin(k * 127.1) * 43758.5) % 1
      const X = (k * 1.3 + h - v.camX) * v.ppm
      c.fillStyle = h > 0.5 ? 'rgba(255,240,210,0.5)' : 'rgba(80,40,50,0.3)'
      c.beginPath(); c.ellipse(X, top + deep * (0.12 + ((h * 7) % 1) * 0.76), v.ppm * 0.07, v.ppm * 0.03, 0, 0, 7); c.fill()
      c.strokeStyle = p.stem
      c.lineWidth = v.ppm * 0.045
      c.lineCap = 'round'
      c.beginPath()
      for (const [dx, dy] of [[-0.12, 0.16], [0.02, 0.24], [0.14, 0.15]]) { c.moveTo(X + v.ppm * 0.4, top); c.lineTo(X + v.ppm * (0.4 + dx), top - v.ppm * dy) }
      c.stroke()
    }
  }

  private train(c: Ctx, v: View, horizon: number, x: number) {
    // A long freight, going the other way, in no hurry.
    const u = v.ppm * 0.34
    const start = v.w * 1.5 - (x - STRETCH * 3 + 26) * v.ppm * 0.16
    for (let k = 0; k < 26; k++) {
      const X = start + k * u * 3.1
      if (X > v.w || X < -u * 3) continue
      c.fillStyle = k === 0 ? '#b0392f' : ['#8b6f93', '#a77d68', '#6f7f9c'][k % 3]
      c.fillRect(X, horizon - u * 1.25, u * 2.8, u * 1.1)
      if (k === 0) c.fillRect(X + u * 1.5, horizon - u * 1.7, u * 1.0, u * 0.6)
      c.fillStyle = 'rgba(42,24,54,0.5)'
      c.fillRect(X + u * 0.2, horizon - u * 0.18, u * 2.4, u * 0.18)
    }
  }

  private storm(c: Ctx, v: View, horizon: number, now: number, dt: number) {
    if ((this.nextFlash -= dt) < 0) {
      this.nextFlash = mix(9, 2.4, this.front) * (0.6 + Math.random() * 0.8)
      this.flash = 1
      this.onThunder(this.front)
    }
    this.flash = Math.max(0, this.flash - dt * 3.2)
    const f = this.front
    const top = v.w * mix(0.3, 1.02, f)
    const low = v.w * mix(0.02, 0.6, f)
    const glow = this.calm ? 0 : this.flash * this.flash
    // Rain under it, falling in curtains.
    const g = c.createLinearGradient(0, horizon * 0.5, 0, horizon)
    g.addColorStop(0, '#483c7c')
    g.addColorStop(1, 'rgba(110,100,165,0.7)')
    c.fillStyle = g
    c.beginPath()
    c.moveTo(-9, horizon * 0.6); c.lineTo(low * 1.02, horizon * 0.6); c.lineTo(low * 0.8 - v.w * 0.03, horizon + 2); c.lineTo(-9, horizon + 2)
    c.fill()
    const layers: [number, string][] = [[1, '#8b7dba'], [0.86, '#65589b'], [0.7, '#483c7c'], [0.5, '#33295f']]
    layers.forEach(([k, col], n) => {
      c.fillStyle = n && glow ? blend(col, '#efe6ff', glow * 0.55) : col
      c.beginPath()
      c.moveTo(-9, -v.h * 0.4)
      c.lineTo(top * k, -v.h * 0.4)
      c.lineTo(top * k, -9)
      const lumps = 7
      let px = top * k, py = -9
      for (let i = 1; i <= lumps; i++) {
        const t = i / lumps
        const roll = Math.sin(now * 0.35 + i * 1.9 + n) * v.ppm * 0.12
        const X = mix(top, low, Math.pow(t, 0.75)) * k + Math.sin(i * 2.4 + n * 1.3) * v.w * 0.025 + roll
        const Y = horizon * 0.86 * t
        const r = Math.hypot(X - px, Y - py) * 0.56
        const a = Math.atan2(Y - py, X - px)
        c.arc((X + px) / 2, (Y + py) / 2, r, a + Math.PI, a, false)
        px = X; py = Y
      }
      for (let i = 1; i <= 6; i++) { const X = mix(px, -9, i / 6); c.arc((X + mix(px, -9, (i - 1) / 6)) / 2, py, Math.max(0, px + 9) / 12, 0, Math.PI, false) }
      c.fill()
    })
    if (glow > 0.3) {
      c.strokeStyle = `rgba(255,248,214,${glow})`
      c.lineWidth = v.ppm * 0.07
      c.lineJoin = 'miter'
      c.beginPath()
      const X = low * 0.5
      c.moveTo(X, horizon * 0.6); c.lineTo(X - v.ppm * 0.5, horizon * 0.76); c.lineTo(X + v.ppm * 0.1, horizon * 0.78); c.lineTo(X - v.ppm * 0.35, horizon)
      c.stroke()
    }
  }

  /** Crops between us and the road, down where thumbs go. */
  fore(c: Ctx, v: View, x: number) {
    const from = v.ground + v.ppm * 0.62
    this.places(x, c, (i) => {
      const p = PLACES[i]
      c.fillStyle = p.field
      c.fillRect(0, from + v.ppm * 0.4, v.w, v.h * 1.5 - from)
      let y = from
      for (let r = 0; y < v.h * 1.5; r++) {
        const cv = this.rows[i][ROWS + Math.min(2, r)]
        this.tiled(c, cv, v, v.camX * v.ppm * (1.1 + r * 0.16) + r * 211, y - (cv.height / v.dpr) * 0.3, v.w)
        y += (cv.height / v.dpr) * 0.42
      }
    })
  }

  /** Real rain, where it has caught up. `edge` is in pixels. */
  rain(c: Ctx, v: View, edge: number, now: number) {
    const gloom = this.front
    if (gloom > 0.15) {
      const g = c.createLinearGradient(0, 0, v.w, 0)
      g.addColorStop(0, `rgba(40,28,84,${0.32 * gloom})`)
      g.addColorStop(1, 'rgba(40,28,84,0)')
      c.fillStyle = g
      c.fillRect(0, 0, v.w, v.h)
    }
    if (edge < -v.ppm * 2) return
    const lean = v.ppm * 2.2
    c.save()
    c.beginPath()
    c.moveTo(-9, -9); c.lineTo(edge + lean, -9); c.lineTo(edge - lean * 0.3, v.h + 9); c.lineTo(-9, v.h + 9)
    c.clip()
    c.fillStyle = 'rgba(48,38,100,0.26)'
    c.fillRect(-9, -9, edge + lean + 18, v.h + 18)
    c.strokeStyle = 'rgba(214,222,255,0.62)'
    c.lineWidth = Math.max(1.2, v.ppm * 0.045)
    c.beginPath()
    const n = Math.round((v.w * v.h) / 5200)
    const speed = this.calm ? 0.5 : 1.9
    for (let i = 0; i < n; i++) {
      const a = (i * 0.7548776) % 1
      const b = (i * 0.5698403 + now * speed * (0.8 + a * 0.4)) % 1
      const len = v.ppm * (0.5 + a * 0.5)
      const X = a * (v.w + 80) - b * v.ppm * 3
      const Y = b * (v.h + 80) - 40
      c.moveTo(X, Y); c.lineTo(X - len * 0.28, Y + len)
    }
    c.stroke()
    c.restore()
  }

  barn(c: Ctx, v: View) {
    const X = (HOME + 6.4 - v.camX) * v.ppm
    const u = v.ppm
    if (X > v.w + u * 6 || X < -u * 9) return
    const y = v.ground - u * 0.42
    c.lineJoin = 'round'
    c.strokeStyle = INK
    c.lineWidth = u * 0.11
    const shape = (pts: number[][], fill: string, stroke = true) => { c.beginPath(); pts.forEach(([a, b], i) => (i ? c.lineTo(X + a * u, y - b * u) : c.moveTo(X + a * u, y - b * u))); c.closePath(); if (stroke) c.stroke(); c.fillStyle = fill; c.fill() }
    shape([[-4.1, 0], [-4.1, 4.2], [-2.9, 6.4], [0, 7.6], [2.9, 6.4], [4.1, 4.2], [4.1, 0]], '#c23b34')
    shape([[-4.5, 4], [-3.1, 6.65], [0, 7.95], [3.1, 6.65], [4.5, 4], [4.0, 3.85], [2.75, 6.1], [0, 7.25], [-2.75, 6.1], [-4.0, 3.85]], '#f7ead2')
    shape([[-3.1, 0], [-3.1, 4.1], [3.1, 4.1], [3.1, 0]], '#ffcf6b')
    const g = c.createRadialGradient(X, y - u * 3.2, 0, X, y - u * 2, u * 4)
    g.addColorStop(0, 'rgba(255,250,210,0.95)')
    g.addColorStop(1, 'rgba(196,96,50,0.75)')
    c.fillStyle = g
    c.fillRect(X - u * 3.1, y - u * 4.1, u * 6.2, u * 4.1)
    shape([[-3.1, 0], [-3.1, 1.1], [-2.2, 1.5], [-1.2, 0.9], [-0.9, 0]], '#e9b13c')
    shape([[3.1, 0], [3.1, 1.5], [2.3, 1.7], [1.5, 1.0], [1.4, 0]], '#e9b13c')
    shape([[-0.7, 4.9], [-0.7, 6.1], [0.7, 6.1], [0.7, 4.9]], '#5a2340')
  }
}
