// Hollowlight rules. Pure and deterministic: no clock, no DOM, no Math.random.
// The browser plays with it and the server replays a finished round with it, so a
// score is only ever what these rules say it is.

export const COLS = 9
export const ROWS = 13
/** Pieces in one night. Survive them all and the sun comes up. */
export const NIGHT = 200
/** The first lantern opens a window of this many more pieces. All that is lit by then flies together. */
export const FUSE = 4
export const DAWN_BONUS = 5000
/** Times a full tower may be saved. */
export const CANDLES = 3
/** Rows a spent candle melts off the top. */
export const MELT = 6

export type Cell = readonly [x: number, y: number]
export type ShapeId = 'pin' | 'beam' | 'elbow' | 'arch' | 'steps' | 'hook' | 'stair' | 'cross' | 'brick'

/** Order matters: grid cells store index + 1, and the replay depends on it. */
export const SHAPES: { id: ShapeId; size: number; cells: Cell[] }[] = [
  { id: 'pin', size: 2, cells: [[0, 0], [1, 0]] },
  { id: 'beam', size: 3, cells: [[0, 1], [1, 1], [2, 1]] },
  { id: 'elbow', size: 2, cells: [[0, 0], [1, 0], [0, 1]] },
  { id: 'arch', size: 3, cells: [[0, 0], [1, 0], [2, 0], [0, 1], [2, 1]] },
  { id: 'steps', size: 3, cells: [[0, 2], [1, 1], [2, 0]] }, // joined at the corners, which seals air
  { id: 'hook', size: 3, cells: [[0, 0], [1, 0], [2, 0], [0, 1], [0, 2]] },
  { id: 'stair', size: 3, cells: [[0, 0], [0, 1], [1, 1], [1, 2], [2, 2]] },
  { id: 'cross', size: 3, cells: [[1, 0], [0, 1], [1, 1], [2, 1], [1, 2]] },
  { id: 'brick', size: 3, cells: [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]] },
]

const ARCH = 3

/** Four turns of every shape, precomputed. */
export const TURNS: Cell[][][] = SHAPES.map(({ size, cells }) => {
  const turns: Cell[][] = [cells]
  for (let r = 1; r < 4; r++) {
    turns.push(turns[r - 1].map(([x, y]) => [size - 1 - y, x] as Cell))
  }
  return turns
})

export interface Piece {
  shape: number
  rot: number
  x: number
  y: number
}

export interface Lantern {
  id: number
  cells: Cell[]
}

export interface FallingClump {
  cells: Cell[]
  dy: number
}

/** One lift-off, with everything the renderer needs to animate it. */
export interface Flight {
  lanterns: Lantern[]
  walls: { x: number; y: number; shape: number; pid: number }[]
  falls: FallingClump[]
  points: number
  count: number
  /** 0 = the fuse ran out, 1+ = rubble sealed more air on the way down. */
  echo: number
  /** The tower was full, so they scattered with no multiplier. */
  scattered: boolean
}

export interface PlaceResult {
  cells: Cell[]
  sealed: Lantern[]
  flights: Flight[]
  ended: 'dawn' | 'full' | null
}

export interface Game {
  seed: number
  rng: number
  grid: Uint8Array // 0 = air, else shape index + 1
  pids: Uint16Array // which piece a stone came from, for drawing joined shapes
  lit: Uint16Array // lantern id covering this air cell, or 0
  lanterns: Lantern[]
  fuse: number
  candles: number
  bag: number[]
  queue: number[]
  piece: Piece | null
  placed: number
  score: number
  flown: number
  bestFlight: number
  biggest: number
  nextLantern: number
  ended: 'dawn' | 'full' | null
}

export type Move = [rot: number, x: number, y: number]

const at = (x: number, y: number) => y * COLS + x

// mulberry32, with its state kept in the game
function random(g: Game): number {
  g.rng = (g.rng + 0x6d2b79f5) >>> 0
  let t = g.rng
  t = Math.imul(t ^ (t >>> 15), t | 1)
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296
}

/** 0 at sunset, 1 at sunrise. */
export const nightProgress = (placed: number) => Math.min(1, placed / NIGHT)

/** Milliseconds per row. Gentle at dusk, brisk before dawn. */
export function fallInterval(placed: number): number {
  const t = nightProgress(placed)
  return Math.round(820 * Math.pow(0.16, t))
}

/** The night gets colder: small flames stop catching. Returns the smallest hollow that will light. */
export function minHollow(placed: number): number {
  const t = nightProgress(placed)
  return t < 0.3 ? 1 : t < 0.6 ? 2 : t < 0.85 ? 3 : 4
}

// Shapes by index: pin beam elbow arch steps hook stair cross brick.
// The heavy ones arrive as the night goes on.
function bagFor(placed: number): number[] {
  const t = nightProgress(placed)
  const bag = [0, 1, 2, 3, 4, 5, 6]
  if (t >= 0.12) bag.push(5)
  if (t >= 0.2) bag.push(7)
  if (t >= 0.3) bag.push(8)
  if (t >= 0.5) bag.push(8)
  if (t >= 0.7) bag.push(8, 7)
  return bag
}

function draw(g: Game): number {
  if (g.bag.length === 0) {
    g.bag = bagFor(g.placed)
    for (let i = g.bag.length - 1; i > 0; i--) {
      const j = Math.floor(random(g) * (i + 1))
      ;[g.bag[i], g.bag[j]] = [g.bag[j], g.bag[i]]
    }
  }
  return g.bag.pop()!
}

export function newGame(seed: number): Game {
  const g: Game = {
    seed: seed >>> 0,
    rng: seed >>> 0,
    grid: new Uint8Array(COLS * ROWS),
    pids: new Uint16Array(COLS * ROWS),
    lit: new Uint16Array(COLS * ROWS),
    lanterns: [],
    fuse: 0,
    candles: CANDLES,
    bag: [],
    queue: [],
    piece: null,
    placed: 0,
    score: 0,
    flown: 0,
    bestFlight: 0,
    biggest: 0,
    nextLantern: 1,
    ended: null,
  }
  // An arch set down anywhere makes a lantern, so the first piece teaches the game.
  g.queue.push(ARCH)
  while (g.queue.length < 4) g.queue.push(draw(g))
  g.piece = spawn(g)
  return g
}

export function cellsOf(p: Piece): Cell[] {
  return TURNS[p.shape][p.rot].map(([x, y]) => [x + p.x, y + p.y] as Cell)
}

export function fits(g: Game, p: Piece): boolean {
  for (const [cx, cy] of TURNS[p.shape][p.rot]) {
    const x = cx + p.x
    const y = cy + p.y
    if (x < 0 || x >= COLS || y >= ROWS || y < 0) return false
    if (g.grid[at(x, y)] || g.lit[at(x, y)]) return false
  }
  return true
}

function spawnPiece(shape: number): Piece {
  const top = Math.min(...TURNS[shape][0].map(([, y]) => y))
  return { shape, rot: 0, x: Math.floor((COLS - SHAPES[shape].size) / 2), y: -top }
}

/** Next piece from the queue, or null if there is no room for it. */
function spawn(g: Game): Piece | null {
  const p = spawnPiece(g.queue[0])
  if (!fits(g, p)) return null
  g.queue.shift()
  g.queue.push(draw(g))
  return p
}

export function moved(g: Game, p: Piece, dx: number, dy: number): Piece | null {
  const n = { ...p, x: p.x + dx, y: p.y + dy }
  return fits(g, n) ? n : null
}

const NUDGES: Cell[] = [[0, 0], [1, 0], [-1, 0], [0, 1], [1, 1], [-1, 1], [0, -1], [1, -1], [-1, -1], [2, 0], [-2, 0]]

/** Turn, nudging off walls and stones when the plain turn does not fit. */
export function turned(g: Game, p: Piece, dir: 1 | -1): Piece | null {
  const rot = (p.rot + dir + 4) % 4
  for (const [dx, dy] of NUDGES) {
    const n = { ...p, rot, x: p.x + dx, y: p.y + dy }
    if (fits(g, n)) return n
  }
  return null
}

export function dropped(g: Game, p: Piece): Piece {
  let n = p
  for (let d = moved(g, n, 0, 1); d; d = moved(g, n, 0, 1)) n = d
  return n
}

/** Pockets of air with no path to the open sky, ignoring ones already lit. */
export function sealedPockets(grid: ArrayLike<number>, lit?: ArrayLike<number>): Cell[][] {
  const seen = new Uint8Array(COLS * ROWS)
  const pockets: Cell[][] = []
  for (let start = 0; start < COLS * ROWS; start++) {
    if (grid[start] || seen[start] || (lit && lit[start])) continue
    const stack = [start]
    const cells: Cell[] = []
    let open = false
    seen[start] = 1
    while (stack.length) {
      const i = stack.pop()!
      const x = i % COLS
      const y = (i - x) / COLS
      cells.push([x, y])
      if (y === 0) open = true
      const near = [x > 0 ? i - 1 : -1, x < COLS - 1 ? i + 1 : -1, y > 0 ? i - COLS : -1, y < ROWS - 1 ? i + COLS : -1]
      for (const n of near) {
        if (n >= 0 && !grid[n] && !seen[n] && !(lit && lit[n])) {
          seen[n] = 1
          stack.push(n)
        }
      }
    }
    if (!open) pockets.push(cells)
  }
  return pockets
}

/** What a piece would seal if it landed here. Drives the preview glow. */
export function wouldSeal(g: Game, p: Piece): Cell[][] {
  const grid = g.grid.slice()
  for (const [x, y] of cellsOf(p)) grid[at(x, y)] = p.shape + 1
  return sealedPockets(grid, g.lit).filter((c) => c.length >= minHollow(g.placed + 1))
}

/** A hollow is worth its size squared up to 9 spaces, then 9 a space, so planning beats one lucky cavern. */
export const hollowWorth = (n: number) => 10 * n * Math.min(n, 9)

/** Everything that flies together multiplies together. */
export function flightPoints(sizes: number[], multiplier: number): number {
  return sizes.reduce((sum, n) => sum + hollowWorth(n), 0) * multiplier
}

function light(g: Game): Lantern[] {
  const fresh = sealedPockets(g.grid, g.lit)
    .filter((cells) => cells.length >= minHollow(g.placed))
    .map((cells) => ({ id: g.nextLantern++, cells }))
  for (const l of fresh) {
    for (const [x, y] of l.cells) g.lit[at(x, y)] = l.id
    g.biggest = Math.max(g.biggest, l.cells.length)
  }
  g.lanterns.push(...fresh)
  return fresh
}

/** Stones that lost their footing fall as joined clumps. */
function settle(g: Game): FallingClump[] {
  const label = new Int16Array(COLS * ROWS).fill(-1)
  const clumps: Cell[][] = []
  for (let s = 0; s < COLS * ROWS; s++) {
    if (!g.grid[s] || label[s] >= 0) continue
    const id = clumps.length
    const cells: Cell[] = []
    const stack = [s]
    label[s] = id
    while (stack.length) {
      const i = stack.pop()!
      const x = i % COLS
      const y = (i - x) / COLS
      cells.push([x, y])
      for (const n of [x > 0 ? i - 1 : -1, x < COLS - 1 ? i + 1 : -1, i - COLS, y < ROWS - 1 ? i + COLS : -1]) {
        if (n >= 0 && g.grid[n] && label[n] < 0) {
          label[n] = id
          stack.push(n)
        }
      }
    }
    clumps.push(cells)
  }
  // Relax: a clump can fall as far as the floor, or as far as the clump under it falls plus the gap.
  const fall = clumps.map(() => ROWS)
  for (let changed = true; changed; ) {
    changed = false
    clumps.forEach((cells, id) => {
      let d = fall[id]
      for (const [x, y] of cells) {
        let below = y + 1
        while (below < ROWS && label[at(x, below)] < 0) below++
        const gap = below - y - 1
        if (below >= ROWS) d = Math.min(d, gap)
        else if (label[at(x, below)] !== id) d = Math.min(d, gap + fall[label[at(x, below)]])
      }
      if (d < fall[id]) {
        fall[id] = d
        changed = true
      }
    })
  }
  const grid = new Uint8Array(COLS * ROWS)
  const pids = new Uint16Array(COLS * ROWS)
  const falls: FallingClump[] = []
  clumps.forEach((cells, id) => {
    for (const [x, y] of cells) {
      grid[at(x, y + fall[id])] = g.grid[at(x, y)]
      pids[at(x, y + fall[id])] = g.pids[at(x, y)]
    }
    if (fall[id] > 0) falls.push({ cells, dy: fall[id] })
  })
  g.grid = grid
  g.pids = pids
  return falls
}

/** Every lit lantern leaves and takes the stones touching its sides. A candle also melts the top of the tower. */
function fly(g: Game, scattered: boolean): Flight[] {
  const flights: Flight[] = []
  let multiplier = 0
  for (let echo = 0; g.lanterns.length || (scattered && echo === 0); echo++) {
    const lanterns = g.lanterns
    multiplier += lanterns.length
    const walls: Flight['walls'] = []
    const take = (x: number, y: number) => {
      const i = at(x, y)
      if (!g.grid[i]) return
      walls.push({ x, y, shape: g.grid[i] - 1, pid: g.pids[i] })
      g.grid[i] = 0
      g.pids[i] = 0
    }
    if (scattered && echo === 0) for (let y = 0; y < MELT; y++) for (let x = 0; x < COLS; x++) take(x, y)
    for (const l of lanterns) {
      for (const [x, y] of l.cells) {
        if (x > 0) take(x - 1, y)
        if (x < COLS - 1) take(x + 1, y)
        if (y > 0) take(x, y - 1)
        if (y < ROWS - 1) take(x, y + 1)
      }
    }
    const points = flightPoints(lanterns.map((l) => l.cells.length), scattered ? 1 : multiplier)
    g.score += points
    g.flown += lanterns.length
    g.lanterns = []
    g.lit.fill(0)
    const falls = settle(g)
    flights.push({ lanterns, walls, falls, points, count: scattered ? 1 : multiplier, echo, scattered })
    light(g) // rubble may have closed in on more air: that flies too, on the same multiplier
  }
  g.fuse = 0
  g.bestFlight = Math.max(g.bestFlight, flights.reduce((s, f) => s + f.points, 0))
  return flights
}

/** Set the falling piece down where it is and run everything that follows. */
export function place(g: Game): PlaceResult {
  const p = g.piece
  if (!p || g.ended) throw new Error('no piece to place')
  const cells = cellsOf(p)
  g.placed++
  for (const [x, y] of cells) {
    g.grid[at(x, y)] = p.shape + 1
    g.pids[at(x, y)] = g.placed
  }
  g.piece = null

  const waiting = g.lanterns.length > 0
  const sealed = light(g)
  if (waiting) g.fuse--
  else if (sealed.length) g.fuse = FUSE

  const flights: Flight[] = []
  if (g.lanterns.length && (g.fuse <= 0 || g.placed >= NIGHT)) flights.push(...fly(g, false))

  if (g.placed >= NIGHT) {
    g.score += DAWN_BONUS
    g.ended = 'dawn'
    return { cells, sealed, flights, ended: g.ended }
  }

  g.piece = spawn(g)
  if (!g.piece && g.candles > 0) {
    // A full tower spends a candle. The top melts and anything lit goes early, with no multiplier.
    g.candles--
    flights.push(...fly(g, true))
    g.piece = spawn(g)
  }
  if (!g.piece) g.ended = 'full'
  return { cells, sealed, flights, ended: g.ended }
}

/** Can the current piece really get to this resting place by moving, turning and falling? */
export function reachable(g: Game, [rot, x, y]: Move): boolean {
  if (!g.piece) return false
  const goal = { shape: g.piece.shape, rot, x, y }
  if (!TURNS[goal.shape][rot] || !fits(g, goal) || moved(g, goal, 0, 1)) return false
  const key = (p: Piece) => p.rot * 10000 + (p.y + 3) * 100 + p.x + 3
  const seen = new Set([key(g.piece)])
  const stack = [g.piece]
  const want = key(goal)
  while (stack.length) {
    const p = stack.pop()!
    if (key(p) === want) return true
    for (const n of [turned(g, p, 1), turned(g, p, -1), moved(g, p, -1, 0), moved(g, p, 1, 0), moved(g, p, 0, 1)]) {
      if (n && !seen.has(key(n))) {
        seen.add(key(n))
        stack.push(n)
      }
    }
  }
  return false
}

/** Replay a finished round. Null means it could not have happened. */
export function replay(seed: number, moves: Move[]): Game | null {
  const g = newGame(seed)
  for (const m of moves) {
    if (g.ended || !g.piece || !reachable(g, m)) return null
    g.piece = { shape: g.piece.shape, rot: m[0], x: m[1], y: m[2] }
    place(g)
  }
  return g.ended ? g : null
}

/** The clock on the longest night in Winnipeg: about 4:30 pm to 8:25 am. */
export function clockAt(placed: number): string {
  const minutes = 16 * 60 + 30 + Math.round(nightProgress(placed) * (15 * 60 + 55))
  const h = Math.floor(minutes / 60) % 24
  const m = minutes % 60
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}
