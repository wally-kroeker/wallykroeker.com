// Packed-snow blocks. Every shape has its own tone and its own carved mark, though nothing in
// the rules depends on telling them apart.
import { COLS, ROWS, TURNS, Lantern, Piece } from '@/lib/hollowlight/engine'
import { Board } from './stage'

type Ctx = CanvasRenderingContext2D

// face, shaded foot, carved mark
const TONES: [string, string, string][] = [
  ['#c9d6f2', '#8ea1cf', '#7f93c4'], // pin
  ['#a9bfe8', '#7089c0', '#6480ba'], // beam
  ['#bccbe0', '#8297b8', '#768cb0'], // elbow
  ['#c4c4ee', '#8f8ecb', '#8280c0'], // arch
  ['#a7cbe0', '#6d99b8', '#6090b0'], // steps
  ['#b3b8e4', '#7d83c0', '#7077b6'], // hook
  ['#c3d3da', '#89a1ad', '#7c96a3'], // stair
  ['#b9c6f0', '#7e8fcb', '#7082c2'], // cross
  ['#8f9fca', '#5c6da0', '#526497'], // brick
]

function mark(c: Ctx, shape: number, x: number, y: number, s: number) {
  c.strokeStyle = c.fillStyle = TONES[shape][2]
  c.lineWidth = Math.max(1, s * 0.05)
  c.lineCap = 'round'
  const line = (...p: number[]) => {
    c.beginPath()
    c.moveTo(x + p[0] * s, y + p[1] * s)
    for (let i = 2; i < p.length; i += 2) c.lineTo(x + p[i] * s, y + p[i + 1] * s)
    c.stroke()
  }
  const dot = (dx: number, dy: number, r: number) => {
    c.beginPath()
    c.arc(x + dx * s, y + dy * s, r * s, 0, 7)
    c.fill()
  }
  switch (shape) {
    case 0: dot(0.5, 0.54, 0.09); break
    case 1: line(0.28, 0.46, 0.72, 0.46); line(0.28, 0.64, 0.72, 0.64); break
    case 2: line(0.34, 0.7, 0.34, 0.4, 0.68, 0.4); break
    case 3: c.beginPath(); c.arc(x + s * 0.5, y + s * 0.66, s * 0.18, Math.PI, 0); c.stroke(); break
    case 4: line(0.32, 0.7, 0.68, 0.38); break
    case 5: dot(0.36, 0.42, 0.06); dot(0.64, 0.42, 0.06); dot(0.36, 0.68, 0.06); dot(0.64, 0.68, 0.06); break
    case 6: line(0.3, 0.7, 0.3, 0.55, 0.5, 0.55, 0.5, 0.4, 0.7, 0.4); break
    case 7: line(0.5, 0.36, 0.5, 0.74); line(0.31, 0.55, 0.69, 0.55); break
    case 8: line(0.3, 0.4, 0.7, 0.4); line(0.3, 0.55, 0.7, 0.55); line(0.3, 0.7, 0.7, 0.7); break
  }
}

/** One block. `join` says which neighbours belong to the same piece: up, right, down, left. */
function block(c: Ctx, shape: number, x: number, y: number, s: number, join: boolean[], cap: boolean) {
  const [face, foot] = TONES[shape]
  const [u, r, d, l] = join
  const gap = Math.max(0.6, s * 0.025)
  const x0 = x + (l ? 0 : gap)
  const y0 = y + (u ? 0 : gap)
  const w = x + s - (r ? 0 : gap) - x0
  const h = y + s - (d ? 0 : gap) - y0
  const R = s * 0.2
  const radii = [u || l ? 0 : R, u || r ? 0 : R, d || r ? 0 : R, d || l ? 0 : R]
  c.fillStyle = face
  c.beginPath()
  c.roundRect(x0, y0, w, h, radii)
  c.fill()
  if (!d) {
    c.fillStyle = foot
    c.beginPath()
    c.roundRect(x0, y0 + h - s * 0.14, w, s * 0.14, [0, 0, radii[2], radii[3]])
    c.fill()
  }
  mark(c, shape, x, y, s)
  if (cap) {
    // Fresh snow on anything open to the sky.
    c.fillStyle = '#f5f8ff'
    c.beginPath()
    c.roundRect(x0, y0 - s * 0.05, w, s * 0.2, [R, R, s * 0.09, s * 0.09])
    c.fill()
  }
}

export function drawBoard(c: Ctx, b: Board, s: number, offset?: Float32Array) {
  const litAt = new Set<number>()
  for (const l of b.lit) for (const [x, y] of l.cells) litAt.add(y * COLS + x)
  const same = (i: number, j: number) => b.grid[j] > 0 && b.pids[i] === b.pids[j] && (!offset || offset[i] === offset[j])
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const i = y * COLS + x
      if (!b.grid[i]) continue
      const join = [y > 0 && same(i, i - COLS), x < COLS - 1 && same(i, i + 1), y < ROWS - 1 && same(i, i + COLS), x > 0 && same(i, i - 1)]
      const above = i - COLS
      const cap = y === 0 || (!b.grid[above] && !litAt.has(above))
      const py = (y - (offset ? offset[i] : 0)) * s
      block(c, b.grid[i] - 1, x * s, py, s, join, cap)
      // Corner-joined blocks get a little bridge, so it is plain that they seal.
      for (const dx of [-1, 1]) {
        const nx = x + dx
        const j = i + COLS + dx
        if (y < ROWS - 1 && nx >= 0 && nx < COLS && same(i, j) && !b.grid[i + dx] && !b.grid[i + COLS]) {
          bridge(c, b.grid[i] - 1, (x + (dx + 1) / 2) * s, py + s, s)
        }
      }
    }
  }
}

function bridge(c: Ctx, shape: number, x: number, y: number, s: number) {
  c.fillStyle = TONES[shape][0]
  c.beginPath()
  c.arc(x, y, s * 0.13, 0, 7)
  c.fill()
}

/** A loose piece at any position, for the falling one and the queue. */
export function drawPiece(c: Ctx, shape: number, rot: number, x: number, y: number, s: number) {
  const cells = TURNS[shape][rot]
  const has = (cx: number, cy: number) => cells.some(([a, b]) => a === cx && b === cy)
  for (const [cx, cy] of cells) {
    block(c, shape, x + cx * s, y + cy * s, s, [has(cx, cy - 1), has(cx + 1, cy), has(cx, cy + 1), has(cx - 1, cy)], !has(cx, cy - 1))
    for (const dx of [-1, 1]) {
      if (has(cx + dx, cy + 1) && !has(cx + dx, cy) && !has(cx, cy + 1)) bridge(c, shape, x + (cx + (dx + 1) / 2) * s, y + (cy + 1) * s, s)
    }
  }
}

/** Where the piece will land. Dashed, so it does not rely on colour. */
export function drawLanding(c: Ctx, p: Piece, s: number, bright: boolean) {
  const cells = TURNS[p.shape][p.rot]
  const has = (cx: number, cy: number) => cells.some(([a, b]) => a === cx && b === cy)
  c.fillStyle = bright ? 'rgba(255,214,140,.13)' : 'rgba(190,208,255,.1)'
  c.strokeStyle = bright ? 'rgba(255,222,160,.95)' : 'rgba(200,215,255,.6)'
  c.lineWidth = Math.max(1.5, s * 0.045)
  c.setLineDash([s * 0.14, s * 0.12])
  c.beginPath()
  for (const [cx, cy] of cells) {
    const x = (cx + p.x) * s
    const y = (cy + p.y) * s
    c.fillRect(x, y, s, s)
    if (!has(cx, cy - 1)) { c.moveTo(x, y); c.lineTo(x + s, y) }
    if (!has(cx, cy + 1)) { c.moveTo(x, y + s); c.lineTo(x + s, y + s) }
    if (!has(cx - 1, cy)) { c.moveTo(x, y); c.lineTo(x, y + s) }
    if (!has(cx + 1, cy)) { c.moveTo(x + s, y); c.lineTo(x + s, y + s) }
  }
  c.stroke()
  c.setLineDash([])
}

/** The air itself, lit. */
export function drawLight(c: Ctx, l: Lantern, s: number, flicker: number, strength: number) {
  const n = l.cells.length
  const cx = (l.cells.reduce((t, p) => t + p[0], 0) / n + 0.5) * s
  const cy = (l.cells.reduce((t, p) => t + p[1], 0) / n + 0.5) * s
  const reach = s * (1.2 + Math.sqrt(n) * 0.75)
  const g = c.createRadialGradient(cx, cy, 0, cx, cy, reach)
  g.addColorStop(0, `rgba(255,250,226,${strength})`)
  g.addColorStop(0.45, `rgba(255,217,132,${strength})`)
  g.addColorStop(1, `rgba(${Math.round(236 + 14 * flicker)},142,58,${strength})`)
  c.fillStyle = g
  for (const [x, y] of l.cells) c.fillRect(x * s - 0.5, y * s - 0.5, s + 1, s + 1)
}

/** The lowest, most central space of a hollow, where its candle stands. */
export function candleCell(l: Lantern): readonly [number, number] {
  const low = Math.max(...l.cells.map((c) => c[1]))
  const row = l.cells.filter((c) => c[1] === low).sort((a, b) => a[0] - b[0])
  return row[Math.floor(row.length / 2)]
}
