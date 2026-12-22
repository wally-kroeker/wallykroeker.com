// Small tools for drawing jointed animals. Everything is in metres with y going up; the stage flips the canvas.
export type P = [number, number]
export type Ctx = CanvasRenderingContext2D
export const INK = '#2a1836'

export const clamp = (v: number, lo = 0, hi = 1) => (v < lo ? lo : v > hi ? hi : v)
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const mixP = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
export const ease = (t: number) => { t = clamp(t); return t * t * (3 - 2 * t) }
export const wave = (t: number) => Math.sin(t * Math.PI * 2)

/** A closed soft shape through the given points. */
export function blob(pts: P[], tension = 0.5): Path2D {
  const p = new Path2D()
  const n = pts.length
  p.moveTo(...pts[0])
  for (let i = 0; i < n; i++) {
    const [a, b, c, d] = [pts[(i + n - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n]]
    const k = tension / 3 * 1.0
    p.bezierCurveTo(b[0] + (c[0] - a[0]) * k, b[1] + (c[1] - a[1]) * k, c[0] - (d[0] - b[0]) * k, c[1] - (d[1] - b[1]) * k, c[0], c[1])
  }
  p.closePath()
  return p
}

/** Two circles and the skin between them: a limb. */
export function limb(a: P, ra: number, b: P, rb: number): Path2D {
  const p = new Path2D()
  const ang = Math.atan2(b[1] - a[1], b[0] - a[0])
  const d = Math.hypot(b[0] - a[0], b[1] - a[1])
  const off = Math.acos(clamp(d < 1e-6 ? 0 : (ra - rb) / d, -1, 1))
  p.arc(a[0], a[1], ra, ang + off, ang - off + Math.PI * 2)
  p.arc(b[0], b[1], rb, ang - off, ang + off)
  p.closePath()
  return p
}

/** A tapering ribbon along a chain of points: tails, manes. */
export function ribbon(pts: P[], width: (t: number) => number): Path2D {
  const l: P[] = []
  const r: P[] = []
  pts.forEach((q, i) => {
    const a = pts[Math.max(0, i - 1)]
    const b = pts[Math.min(pts.length - 1, i + 1)]
    const d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1
    const w = width(i / (pts.length - 1))
    l.push([q[0] - ((b[1] - a[1]) / d) * w, q[1] + ((b[0] - a[0]) / d) * w])
    r.unshift([q[0] + ((b[1] - a[1]) / d) * w, q[1] - ((b[0] - a[0]) / d) * w])
  })
  return blob([...l, ...r], 0.5)
}

export const dot = (x: number, y: number, rx: number, ry = rx, rot = 0): Path2D => {
  const p = new Path2D()
  p.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), rot, 0, Math.PI * 2)
  return p
}

/** Shapes that share one outline: ink goes down behind all of them first, so joints do not show. */
export function group(c: Ctx, parts: [Path2D, string][], line = 0.055) {
  c.lineJoin = c.lineCap = 'round'
  c.strokeStyle = INK
  c.lineWidth = line * 2
  for (const [p] of parts) c.stroke(p)
  for (const [p, fill] of parts) {
    c.fillStyle = fill
    c.fill(p)
  }
}

/** Where the knee goes. `bend` is +1 for a joint pointing forward, -1 for backward. */
export function knee(hip: P, foot: P, upper: number, lower: number, bend: number): { knee: P; foot: P } {
  let dx = foot[0] - hip[0]
  let dy = foot[1] - hip[1]
  let d = Math.hypot(dx, dy) || 1e-6
  const most = (upper + lower) * 0.995
  if (d > most) { dx *= most / d; dy *= most / d; d = most }
  const a = (upper * upper - lower * lower + d * d) / (2 * d)
  const h = Math.sqrt(Math.max(0, upper * upper - a * a))
  const ux = dx / d
  const uy = dy / d
  return { knee: [hip[0] + ux * a - uy * h * bend, hip[1] + uy * a + ux * h * bend], foot: [hip[0] + dx, hip[1] + dy] }
}

/** A number on a spring, for overshoot and settle. */
export class Spring {
  v = 0
  constructor(public x: number, private k = 160, private c = 16) {}
  to(target: number, dt: number) {
    const n = Math.max(1, Math.ceil(dt / 0.012))
    for (let i = 0; i < n; i++) {
      this.v += ((target - this.x) * this.k - this.v * this.c) * (dt / n)
      this.x += this.v * (dt / n)
    }
    return this.x
  }
  set(x: number) { this.x = x; this.v = 0 }
}

/** Hair that trails: a chain pinned at one end, dragged by wind and gravity. */
export class Chain {
  pts: P[]
  private old: P[]
  constructor(private n: number, private seg: number) {
    this.pts = Array.from({ length: n }, (_, i) => [-i * seg, 0] as P)
    this.old = this.pts.map((p) => [...p] as P)
  }
  reset(at: P, dir: P) {
    this.pts = this.pts.map((_, i) => [at[0] + dir[0] * i * this.seg, at[1] + dir[1] * i * this.seg])
    this.old = this.pts.map((p) => [...p] as P)
  }
  /** `lead` is where the first joint wants to point, so tails have a carriage and do not just hang. */
  step(at: P, lead: P, wind: number, gravity: number, dt: number, damp = 0.9) {
    if (dt <= 0) return
    if (Math.hypot(this.pts[0][0] - at[0], this.pts[0][1] - at[1]) > 3) this.reset(at, lead)
    const k = Math.pow(damp, dt * 60)
    for (let i = 1; i < this.n; i++) {
      const p = this.pts[i]
      const o = this.old[i]
      const vx = (p[0] - o[0]) * k
      const vy = (p[1] - o[1]) * k
      this.old[i] = [p[0], p[1]]
      const w = 1 - i / this.n
      p[0] += vx + (wind + lead[0] * 60 * w) * dt * dt
      p[1] += vy + (-gravity + lead[1] * 60 * w) * dt * dt
    }
    this.pts[0] = [at[0], at[1]]
    for (let it = 0; it < 4; it++) {
      for (let i = 1; i < this.n; i++) {
        const a = this.pts[i - 1]
        const b = this.pts[i]
        const dx = b[0] - a[0]
        const dy = b[1] - a[1]
        const d = Math.hypot(dx, dy) || 1e-6
        const f = (d - this.seg) / d
        if (i === 1) { b[0] -= dx * f; b[1] -= dy * f } else {
          a[0] += dx * f * 0.4; a[1] += dy * f * 0.4
          b[0] -= dx * f * 0.6; b[1] -= dy * f * 0.6
        }
      }
      this.pts[0] = [at[0], at[1]]
    }
  }
}
