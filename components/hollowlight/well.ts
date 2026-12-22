// Draws the well and everything that moves in it. Holds no rules: it plays back what the engine did.
import {
  COLS, ROWS, SHAPES, TURNS, Cell, Flight, Game, Lantern, PlaceResult, Piece,
  dropped, hollowWorth, minHollow, sealedPockets, wouldSeal,
} from '@/lib/hollowlight/engine'
import { Beat, Board, applyFalls, emptyBoard, land, removeWalls, script } from './stage'
import { candleCell, drawBoard, drawLanding, drawLight, drawPiece } from './snow'
import { Sky } from './sky'

export interface Rect { x: number; y: number; w: number; h: number }
interface Flake { x: number; y: number; vx: number; vy: number; life: number; max: number; r: number; warm: boolean }
interface Pop { x: number; y: number; text: string; size: number; born: number; life: number }

export interface WellSounds {
  light(l: Lantern, index: number, echo: number): void
  lift(f: Flight): void
  rubble(f: Flight): void
}

const SOFT = 8 // pixels a space in the light's soft edge

/** Keep a line of text inside the well: x and size in spaces. */
const clampX = (v: number, text: string, size: number) => {
  const half = Math.min(COLS / 2, text.length * size * 0.4)
  return Math.max(half, Math.min(COLS - half, v))
}

export class Well {
  private ctx: CanvasRenderingContext2D
  private snow = document.createElement('canvas')
  private warm = document.createElement('canvas')
  private reach = document.createElement('canvas')
  private board: Board = emptyBoard()
  private dark: Cell[] = []
  private stale = true
  private s = 30
  private dpr = 1
  private area: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private queueArea: Rect = { x: 0, y: 0, w: 1, h: 1 }
  private w = 0
  private h = 0
  private flakes: Flake[] = []
  private pops: Pop[] = []
  private beats: (Beat & { due: number })[] = []
  private falling: { offset: Float32Array; from: number; time: number } | null = null
  private swell = 0
  private dip = 0
  private dipV = 0
  private px = 0
  private py = 0
  private turnPop = 0
  private seen: Piece | null = null
  private streak: { cells: Cell[]; from: number; born: number } | null = null
  private preview: { key: string; at: Piece; seals: Cell[][]; small: Cell[][] } | null = null
  busyUntil = 0
  reduced = false
  font = 'sans-serif'

  constructor(private canvas: HTMLCanvasElement, private sky: Sky, private sounds: WellSounds) {
    this.ctx = canvas.getContext('2d')!
  }

  layout(w: number, h: number, area: Rect, queueArea: Rect) {
    this.dpr = Math.min(2, window.devicePixelRatio || 1)
    this.w = w
    this.h = h
    this.canvas.width = Math.round(w * this.dpr)
    this.canvas.height = Math.round(h * this.dpr)
    this.s = Math.min(area.w / COLS, area.h / ROWS)
    this.area = area
    this.queueArea = queueArea
    for (const c of [this.snow, this.warm]) {
      c.width = Math.ceil(area.w * this.dpr)
      c.height = Math.ceil((area.h + this.s) * this.dpr) // one spare space above the rim
    }
    this.reach.width = COLS * SOFT
    this.reach.height = (ROWS + 1) * SOFT
    this.stale = true
  }

  reset() {
    this.board = emptyBoard()
    this.dark = []
    this.beats = []
    this.falling = null
    this.flakes = []
    this.pops = []
    this.seen = null
    this.streak = null
    this.busyUntil = 0
    this.stale = true
  }

  /** Play back a landing. Returns the seconds until the next piece may move. */
  play(g: Game, r: PlaceResult, shape: number, dropDistance: number, now: number): number {
    this.finish(now)
    land(this.board, r.cells, shape, g.placed)
    const { beats, length } = script(r, this.reduced)
    this.beats = beats.map((b) => ({ ...b, due: now + b.at }))
    this.busyUntil = now + length
    this.refreshDark(g.placed)
    this.stale = true
    this.seen = null
    if (!this.reduced) {
      this.dipV += Math.min(6, 1 + dropDistance * 0.45) * (14 + r.cells.length * 4)
      if (dropDistance > 2) this.streak = { cells: r.cells, from: dropDistance, born: now }
      const under = r.cells.filter(([x, y]) => !r.cells.some(([a, b]) => a === x && b === y + 1))
      for (const [x, y] of under) this.puff(x + 0.5, y + 1, 2 + Math.min(4, dropDistance / 2), false)
    }
    return length
  }

  /** Jump any unfinished playback to its end, so the picture never drifts from the rules. */
  private finish(now: number) {
    for (const b of this.beats) this.run(b, now)
    this.beats = []
    this.falling = null
  }

  private refreshDark(placed: number) {
    const min = minHollow(placed)
    const litAt = new Uint8Array(COLS * ROWS)
    for (const l of this.board.lit) for (const [x, y] of l.cells) litAt[y * COLS + x] = 1
    this.dark = sealedPockets(this.board.grid, litAt).filter((c) => c.length < min).flat()
  }

  private run(b: Beat, now: number) {
    if (b.kind === 'light') {
      this.board.lit.push(...b.lanterns)
      b.lanterns.forEach((l, i) => {
        this.sounds.light(l, this.board.lit.length - b.lanterns.length + i, b.echo)
        if (!this.reduced) for (const [x, y] of l.cells.slice(0, 12)) this.puff(x + 0.5, y + 0.6, 2, true)
      })
      this.dark = this.dark.filter(([x, y]) => !b.lanterns.some((l) => l.cells.some((c) => c[0] === x && c[1] === y)))
    } else if (b.kind === 'lift') {
      const f = b.flight
      this.sounds.lift(f)
      for (const l of f.lanterns) {
        const mx = (Math.min(...l.cells.map((c) => c[0])) + Math.max(...l.cells.map((c) => c[0])) + 1) / 2
        const my = (Math.min(...l.cells.map((c) => c[1])) + Math.max(...l.cells.map((c) => c[1])) + 1) / 2
        this.sky.release(l.cells, this.area.x + mx * this.s, this.area.y + my * this.s, this.s, now)
      }
      removeWalls(this.board, f)
      if (!this.reduced) {
        for (const w of f.walls) this.puff(w.x + 0.5, w.y + 0.5, 5, true)
        this.dipV -= Math.min(6, 1.5 + f.lanterns.length) * 24
      }
      this.stale = true
      if (!f.points) return
      const at = f.lanterns.flatMap((l) => l.cells)
      const ax = at.reduce((t, c) => t + c[0], 0) / at.length + 0.5
      const ay = at.reduce((t, c) => t + c[1], 0) / at.length + 0.5
      const size = Math.min(1.25, 0.6 + Math.log10(f.points + 1) * 0.15)
      const text = `+${f.points.toLocaleString('en-CA')}`
      const x = clampX(ax, text, size)
      this.pops.push({ x, y: Math.max(1.6, ay), text, size, born: now, life: 1.5 })
      if (f.count > 1) this.pops.push({ x, y: Math.max(1.6, ay) + 0.85, text: `×${f.count}`, size: size * 0.62, born: now + 0.05, life: 1.5 })
    } else if (b.kind === 'fall') {
      const offset = new Float32Array(COLS * ROWS)
      for (const c of b.flight.falls) for (const [x, y] of c.cells) offset[(y + c.dy) * COLS + x] = c.dy
      applyFalls(this.board, b.flight)
      this.falling = { offset, from: now, time: b.time }
    } else {
      if (b.flight.falls.length) {
        this.sounds.rubble(b.flight)
        if (!this.reduced) this.dipV += Math.min(4, 1 + b.flight.falls.length * 0.5) * 24
      }
      this.falling = null
    }
    this.stale = true
  }

  private puff(x: number, y: number, n: number, warm: boolean) {
    for (let i = 0; i < n && this.flakes.length < 420; i++) {
      const a = Math.random() * 6.28
      const v = 1 + Math.random() * 3.6
      const max = 0.45 + Math.random() * 0.6
      this.flakes.push({ x: x + (Math.random() - 0.5) * 0.7, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (warm ? 3 : 1.4), life: max, max, r: 0.035 + Math.random() * 0.06, warm })
    }
  }

  popTurn() {
    this.turnPop = 1
  }

  draw(g: Game | null, now: number, dt: number, active: boolean) {
    const { ctx, s, area } = this
    while (this.beats.length && this.beats[0].due <= now) {
      this.run(this.beats.shift()!, now)
      if (g) this.refreshDark(g.placed)
    }
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0)
    ctx.clearRect(0, 0, this.w, this.h)
    if (!g) return

    // The well gives under a hard landing and rises when lanterns leave.
    // Small steps keep the spring steady when a frame runs long.
    for (let t = dt; t > 0; t -= 0.004) {
      const h = Math.min(t, 0.004)
      this.dipV += (-this.dip * 900 - this.dipV * 34) * h
      this.dip += this.dipV * h
    }
    this.dip = Math.max(-5, Math.min(6, this.dip))
    ctx.save()
    ctx.translate(area.x, area.y + (this.reduced ? 0 : this.dip))
    this.drawFrame(g, now)

    // Air first, so snow overlaps its edges.
    const flicker = this.reduced ? 0.5 : 0.5 + 0.3 * Math.sin(now * 7) + 0.2 * Math.sin(now * 17.3)
    const swellTo = this.beats.some((b) => b.kind === 'lift') ? 1 : 0
    this.swell += (swellTo - this.swell) * Math.min(1, dt * 14)
    for (const l of this.board.lit) drawLight(ctx, l, s, flicker, 0.9 + 0.1 * flicker)
    this.drawDark()

    if (this.falling) {
      const k = Math.min(1, (now - this.falling.from) / this.falling.time)
      const off = this.falling.offset.map((d) => (d ? d * (1 - k * k) : 0))
      drawBoard(ctx, this.board, s, off)
    } else {
      this.paintLayers()
      ctx.drawImage(this.snow, 0, -s, this.snow.width / this.dpr, this.snow.height / this.dpr)
      if (this.board.lit.length) {
        ctx.globalAlpha = Math.min(1, 0.72 + 0.16 * flicker + this.swell * 0.3)
        ctx.drawImage(this.warm, 0, -s, this.warm.width / this.dpr, this.warm.height / this.dpr)
        ctx.globalAlpha = 1
      }
    }
    this.drawHalos(flicker)
    if (this.board.lit.length) this.drawFuse(g, now)
    this.drawStreak(now)
    if (active && g.piece && now >= this.busyUntil) this.drawActive(g, dt, now)
    this.drawFlakes(dt)
    this.drawPops(now)
    ctx.restore()
    this.sky.drawFloaters(ctx, now, true)
    this.drawQueue(g)
  }

  private drawFrame(g: Game, now: number) {
    const { ctx, s } = this
    const W = COLS * s
    const H = ROWS * s
    const bg = ctx.createLinearGradient(0, 0, 0, H)
    bg.addColorStop(0, 'rgba(8,13,36,.95)')
    bg.addColorStop(1, 'rgba(5,8,24,.97)')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, W, H)
    ctx.fillStyle = 'rgba(170,190,240,.13)'
    for (let y = 1; y < ROWS; y++) for (let x = 1; x < COLS; x++) ctx.fillRect(x * s - 1, y * s - 1, 2, 2)
    // The rim warms up as the tower nears it.
    const top = this.board.grid.findIndex((c) => c > 0)
    const near = top < 0 ? 0 : Math.max(0, 1 - Math.floor(top / COLS) / 4)
    const pulse = this.reduced ? 1 : 0.7 + 0.3 * Math.sin(now * 6)
    ctx.strokeStyle = 'rgba(200,214,250,.5)'
    ctx.lineWidth = 2
    ctx.beginPath()
    ctx.moveTo(-1, 0)
    ctx.lineTo(-1, H + 1)
    ctx.lineTo(W + 1, H + 1)
    ctx.lineTo(W + 1, 0)
    ctx.stroke()
    if (near > 0) {
      ctx.strokeStyle = `rgba(255,150,130,${near * pulse})`
      ctx.setLineDash([s * 0.3, s * 0.2])
      ctx.beginPath()
      ctx.moveTo(0, 0)
      ctx.lineTo(W, 0)
      ctx.stroke()
      ctx.setLineDash([])
    }
  }

  private paintLayers() {
    if (!this.stale) return
    this.stale = false
    const { s, dpr } = this
    const paint = (c: HTMLCanvasElement) => {
      const x = c.getContext('2d')!
      x.setTransform(1, 0, 0, 1, 0, 0)
      x.globalCompositeOperation = 'source-over'
      x.clearRect(0, 0, c.width, c.height)
      x.setTransform(dpr, 0, 0, dpr, 0, s * dpr)
      return x
    }
    drawBoard(paint(this.snow), this.board, s)
    if (!this.board.lit.length) return
    // Warm copy of the snow, kept only within reach of a light. The reach is soft, so it is worked
    // out at a few pixels a space and stretched: much cheaper on a phone.
    const m = this.reach.getContext('2d')!
    m.setTransform(1, 0, 0, 1, 0, 0)
    m.clearRect(0, 0, this.reach.width, this.reach.height)
    m.setTransform(SOFT, 0, 0, SOFT, 0, SOFT)
    for (const l of this.board.lit) {
      const far = 1.9 + Math.min(1.6, l.cells.length * 0.12)
      for (const [cx, cy] of l.cells) {
        const g = m.createRadialGradient(cx + 0.5, cy + 0.5, 0.4, cx + 0.5, cy + 0.5, far)
        g.addColorStop(0, 'rgba(255,255,255,1)')
        g.addColorStop(0.45, 'rgba(255,255,255,.55)')
        g.addColorStop(1, 'rgba(255,255,255,0)')
        m.fillStyle = g
        m.fillRect(cx + 0.5 - far, cy + 0.5 - far, far * 2, far * 2)
      }
    }
    const w = paint(this.warm)
    w.setTransform(1, 0, 0, 1, 0, 0)
    w.drawImage(this.snow, 0, 0)
    w.globalCompositeOperation = 'source-atop'
    w.fillStyle = 'rgba(255,170,84,.62)'
    w.fillRect(0, 0, this.warm.width, this.warm.height)
    w.globalCompositeOperation = 'destination-in'
    w.drawImage(this.reach, 0, 0, this.warm.width, this.warm.height)
  }

  /** Air that is sealed but too small to light tonight: cold, and marked as such. */
  private drawDark() {
    const { ctx, s } = this
    ctx.strokeStyle = 'rgba(140,165,225,.55)'
    ctx.lineWidth = Math.max(1, s * 0.05)
    for (const [x, y] of this.dark) {
      ctx.fillStyle = 'rgba(20,32,74,.9)'
      ctx.fillRect(x * s, y * s, s, s)
      const cx = (x + 0.5) * s
      const cy = (y + 0.5) * s
      ctx.beginPath()
      for (let a = 0; a < 3; a++) {
        const dx = Math.cos((a * Math.PI) / 3) * s * 0.2
        const dy = Math.sin((a * Math.PI) / 3) * s * 0.2
        ctx.moveTo(cx - dx, cy - dy)
        ctx.lineTo(cx + dx, cy + dy)
      }
      ctx.stroke()
    }
  }

  private drawHalos(flicker: number) {
    const { ctx, s } = this
    ctx.globalCompositeOperation = 'lighter'
    for (const l of this.board.lit) {
      const n = l.cells.length
      const x = (l.cells.reduce((t, c) => t + c[0], 0) / n + 0.5) * s
      const y = (l.cells.reduce((t, c) => t + c[1], 0) / n + 0.5) * s
      const r = s * (2 + Math.sqrt(n)) * (1 + this.swell * 0.5)
      const g = ctx.createRadialGradient(x, y, 0, x, y, r)
      g.addColorStop(0, `rgba(255,170,80,${0.26 + 0.07 * flicker + this.swell * 0.35})`)
      g.addColorStop(1, 'rgba(255,140,60,0)')
      ctx.fillStyle = g
      ctx.fillRect(x - r, y - r, r * 2, r * 2)
    }
    ctx.globalCompositeOperation = 'source-over'
  }

  /** Each lantern shows how many pieces are left before they all fly. */
  private drawFuse(g: Game, now: number) {
    if (now < this.busyUntil) return
    const { ctx, s } = this
    for (const l of this.board.lit) {
      const [x, y] = candleCell(l)
      ctx.fillStyle = '#7a3a10'
      const n = g.fuse
      for (let i = 0; i < n; i++) {
        const a = n === 1 ? 0 : (i / n) * Math.PI * 2 - Math.PI / 2
        const r = n === 1 ? 0 : s * 0.19
        ctx.beginPath()
        ctx.arc((x + 0.5) * s + Math.cos(a) * r, (y + 0.5) * s + Math.sin(a) * r, s * 0.085, 0, 7)
        ctx.fill()
      }
    }
  }

  private drawStreak(now: number) {
    if (!this.streak) return
    const k = (now - this.streak.born) / 0.2
    if (k >= 1) {
      this.streak = null
      return
    }
    const { ctx, s } = this
    for (const [x, y] of this.streak.cells) {
      const top = Math.max(0, y - this.streak.from)
      const g = ctx.createLinearGradient(0, top * s, 0, y * s)
      g.addColorStop(0, 'rgba(220,232,255,0)')
      g.addColorStop(1, `rgba(220,232,255,${0.22 * (1 - k)})`)
      ctx.fillStyle = g
      ctx.fillRect(x * s, top * s, s, (y - top) * s)
    }
  }

  private drawActive(g: Game, dt: number, now: number) {
    const { ctx, s } = this
    const p = g.piece!
    const at = dropped(g, p)
    const key = `${g.placed}:${p.shape}:${at.rot}:${at.x}:${at.y}`
    if (this.preview?.key !== key) {
      const all = this.sealsAt(g, at)
      this.preview = { key, at, ...all }
    }
    const { seals, small } = this.preview!
    const pulse = this.reduced ? 0.65 : 0.62 + 0.2 * Math.sin(now * 5)
    for (const pocket of seals) {
      ctx.fillStyle = `rgba(255,196,96,${pulse})`
      for (const [x, y] of pocket) ctx.fillRect(x * s, y * s, s, s)
    }
    ctx.fillStyle = 'rgba(70,95,170,.4)'
    for (const pocket of small) for (const [x, y] of pocket) ctx.fillRect(x * s, y * s, s, s)
    drawLanding(ctx, at, s, seals.length > 0)
    for (const pocket of seals) {
      const n = pocket.length
      const mean = [0, 1].map((k) => pocket.reduce((t, c) => t + c[k], 0) / n)
      const off = (c: Cell) => Math.hypot(c[0] - mean[0], c[1] - mean[1])
      const mid = pocket.reduce((a, b) => (off(b) < off(a) ? b : a))
      this.label(String(hollowWorth(n)), (mid[0] + 0.5) * s, (mid[1] + 0.5) * s, s * (n > 9 ? 0.42 : 0.34), '#fff6dc')
    }
    if (!this.seen || this.seen.shape !== p.shape || this.reduced) {
      this.px = p.x
      this.py = p.y
    }
    this.seen = p
    const k = 1 - Math.exp(-dt * 38)
    this.px += (p.x - this.px) * k
    this.py += (p.y - this.py) * k
    this.turnPop *= Math.exp(-dt * 16)
    const z = 1 + (this.reduced ? 0 : this.turnPop * 0.07)
    const size = [1, 3, 2, 3, 3, 3, 3, 3, 3][p.shape]
    const mx = (this.px + size / 2) * s
    const my = (this.py + size / 2) * s
    ctx.save()
    ctx.translate(mx, my)
    ctx.scale(z, z)
    ctx.shadowColor = 'rgba(160,190,255,.55)'
    ctx.shadowBlur = s * 0.35
    drawPiece(ctx, p.shape, p.rot, this.px * s - mx, this.py * s - my, s)
    ctx.restore()
  }

  private sealsAt(g: Game, at: Piece) {
    const seals = wouldSeal(g, at)
    const grid = g.grid.slice()
    for (const l of g.lanterns) for (const [x, y] of l.cells) grid[y * COLS + x] = 1
    const already = new Set(this.dark.map(([x, y]) => y * COLS + x))
    const ghost: Board = { grid, pids: new Uint16Array(COLS * ROWS), lit: [] }
    land(ghost, cellsAt(at), at.shape, 1)
    const min = minHollow(g.placed + 1)
    const small = sealedPockets(ghost.grid).filter((c) => c.length < min && !already.has(c[0][1] * COLS + c[0][0]))
    return { seals, small }
  }

  private label(text: string, x: number, y: number, size: number, fill: string) {
    const { ctx } = this
    ctx.font = `${size}px ${this.font}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.lineJoin = 'round'
    ctx.lineWidth = Math.max(3, size * 0.24)
    ctx.strokeStyle = 'rgba(38,16,4,.85)'
    ctx.strokeText(text, x, y)
    ctx.fillStyle = fill
    ctx.fillText(text, x, y)
  }

  private drawFlakes(dt: number) {
    const { ctx, s } = this
    this.flakes = this.flakes.filter((f) => (f.life -= dt) > 0)
    for (const f of this.flakes) {
      f.vy += 9 * dt
      f.vx *= 1 - 1.5 * dt
      f.x += f.vx * dt
      f.y += f.vy * dt
      const k = f.life / f.max
      ctx.fillStyle = f.warm ? `rgba(255,${Math.round(190 + 60 * k)},${Math.round(120 + 110 * k)},${k})` : `rgba(240,246,255,${k * 0.9})`
      const r = f.r * s * (0.6 + k)
      ctx.fillRect(f.x * s - r, f.y * s - r, r * 2, r * 2)
    }
  }

  private drawPops(now: number) {
    const { s, ctx } = this
    this.pops = this.pops.filter((p) => now - p.born < p.life)
    for (const p of this.pops) {
      const k = Math.max(0, (now - p.born) / p.life)
      const grow = this.reduced ? 1 : Math.min(1, k * 9) * (1 + 0.25 * Math.max(0, 1 - k * 7))
      ctx.globalAlpha = k > 0.7 ? (1 - k) / 0.3 : 1
      this.label(p.text, p.x * s, (p.y - (this.reduced ? 0 : k * 1.3)) * s, Math.max(1, p.size * s * grow), '#fff3cf')
      ctx.globalAlpha = 1
    }
  }

  private drawQueue(g: Game) {
    const { ctx, queueArea: q } = this
    const across = q.w > q.h
    const slot = across ? q.w / 3 : q.h / 3
    const box = Math.min(slot, across ? q.h : q.w)
    g.queue.slice(0, 3).forEach((shape, i) => {
      const s = (box / 3.4) * (i ? 0.78 : 1)
      const cells = SHAPE_BOX[shape]
      const cx = q.x + (across ? slot * (i + 0.5) : q.w / 2)
      const cy = q.y + (across ? q.h / 2 : slot * (i + 0.5))
      ctx.globalAlpha = i ? 0.72 : 1
      drawPiece(ctx, shape, 0, cx - cells.mx * s, cy - cells.my * s, s)
      ctx.globalAlpha = 1
    })
  }
}

const cellsAt = (p: Piece): Cell[] => TURNS[p.shape][p.rot].map(([x, y]) => [x + p.x, y + p.y] as Cell)
const SHAPE_BOX = SHAPES.map(({ cells }) => {
  const xs = cells.map((c) => c[0])
  const ys = cells.map((c) => c[1])
  return { mx: (Math.min(...xs) + Math.max(...xs) + 1) / 2, my: (Math.min(...ys) + Math.max(...ys) + 1) / 2 }
})
