// What is on screen, as opposed to what the rules already know. The engine resolves a landing in
// one step; the stage plays it back: glow, lift-off, rubble falling, echo.
import { COLS, ROWS, Cell, Flight, Lantern, PlaceResult } from '@/lib/hollowlight/engine'

export interface Board {
  grid: Uint8Array
  pids: Uint16Array
  lit: Lantern[]
}

export const emptyBoard = (): Board => ({
  grid: new Uint8Array(COLS * ROWS),
  pids: new Uint16Array(COLS * ROWS),
  lit: [],
})

export function land(b: Board, cells: Cell[], shape: number, pid: number) {
  for (const [x, y] of cells) {
    b.grid[y * COLS + x] = shape + 1
    b.pids[y * COLS + x] = pid
  }
}

export function removeWalls(b: Board, f: Flight) {
  for (const w of f.walls) {
    b.grid[w.y * COLS + w.x] = 0
    b.pids[w.y * COLS + w.x] = 0
  }
  b.lit = []
}

export function applyFalls(b: Board, f: Flight) {
  const grid = b.grid.slice()
  const pids = b.pids.slice()
  for (const c of f.falls) for (const [x, y] of c.cells) grid[y * COLS + x] = pids[y * COLS + x] = 0
  for (const c of f.falls) {
    for (const [x, y] of c.cells) {
      grid[(y + c.dy) * COLS + x] = b.grid[y * COLS + x]
      pids[(y + c.dy) * COLS + x] = b.pids[y * COLS + x]
    }
  }
  b.grid = grid
  b.pids = pids
}

/** Seconds each part of a lift-off takes. Echoes come quicker than the first flight. */
export function beats(f: Flight, reduced: boolean) {
  const drop = Math.max(0, ...f.falls.map((c) => c.dy))
  return {
    swell: reduced ? 0.12 : f.echo ? 0.2 : 0.3,
    lift: reduced ? 0.12 : f.echo ? 0.12 : 0.18,
    fall: drop ? Math.sqrt(drop) * 0.13 : 0,
  }
}

export type Beat =
  | { at: number; kind: 'light'; lanterns: Lantern[]; echo: number }
  | { at: number; kind: 'lift'; flight: Flight }
  | { at: number; kind: 'fall'; flight: Flight; time: number }
  | { at: number; kind: 'rest'; flight: Flight }

/** The playback script for one landing, and how long it holds up the next piece. */
export function script(r: PlaceResult, reduced: boolean): { beats: Beat[]; length: number } {
  const out: Beat[] = []
  let t = 0
  if (r.sealed.length) out.push({ at: 0, kind: 'light', lanterns: r.sealed, echo: 0 })
  r.flights.forEach((f) => {
    const b = beats(f, reduced)
    if (f.echo) out.push({ at: t, kind: 'light', lanterns: f.lanterns, echo: f.echo })
    t += b.swell
    out.push({ at: t, kind: 'lift', flight: f })
    t += b.lift
    if (b.fall) out.push({ at: t, kind: 'fall', flight: f, time: b.fall })
    t += b.fall
    out.push({ at: t, kind: 'rest', flight: f })
  })
  return { beats: out, length: t }
}
