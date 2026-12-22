// Tuning tool, not shipped: three simulated players of different habits play many nights.
// Usage: bun scripts/hollowlight-sim.ts [rounds] [slip 0..1]
import { COLS, ROWS, NIGHT, Game, Piece, newGame, place, fits, dropped, wouldSeal, cellsOf } from '../lib/hollowlight/engine'

type Player = 'random' | 'packer' | 'small' | 'big' | 'greedy'
const rounds = Number(process.argv[2] ?? 60)
/** Share of pieces dropped somewhere silly, to stand in for a hurried human. */
const slip = Number(process.argv[3] ?? 0)

function options(g: Game): Piece[] {
  const out: Piece[] = []
  for (let rot = 0; rot < 4; rot++)
    for (let x = -2; x < COLS; x++) {
      const p = { ...g.piece!, rot, x, y: g.piece!.y }
      if (fits(g, p)) out.push(dropped(g, p))
    }
  return out.length ? out : [dropped(g, g.piece!)]
}

function top(g: Game) {
  const i = g.grid.findIndex((c) => c > 0)
  return i < 0 ? ROWS : Math.floor(i / COLS)
}

function choose(g: Game, who: Player, rand: () => number): Piece {
  const opts = options(g)
  if (who === 'random' || rand() < slip) return opts[Math.floor(rand() * opts.length)]
  const height = ROWS - top(g)
  let best = opts[0]
  let bestV = -1e9
  for (const p of opts) {
    const cells = cellsOf(p)
    const seal = wouldSeal(g, p).map((c) => c.length)
    const sq = seal.reduce((s, n) => s + n * n, 0)
    let v = cells.reduce((s, [, y]) => s + y, 0) / cells.length + rand() * 0.6
    const danger = height > 8
    if (who === 'packer') v -= seal.length * 6
    if (who === 'small') v += seal.length * 6
    if (who === 'greedy') v += seal.length * (height > 9 ? -4 : 7) + sq * 0.2
    if (who === 'big') {
      if (danger) v += seal.length * 5 + sq * 0.3
      else v += seal.length ? (sq >= 9 ? 4 + sq * 0.5 : g.lanterns.length ? 3 : -3) : 0
    }
    if (v > bestV) {
      bestV = v
      best = p
    }
  }
  return best
}

for (const who of ['random', 'packer', 'small', 'big', 'greedy'] as Player[]) {
  const res: Game[] = []
  let clears = 0, maxCount = 0, echoes = 0, scat = 0, flights = 0
  for (let s = 1; s <= rounds; s++) {
    let r = s * 7919
    const rand = () => ((r = (r * 48271) % 2147483647) / 2147483647)
    const g = newGame(s * 104729)
    while (!g.ended) {
      g.piece = choose(g, who, rand)
      const out = place(g)
      for (const f of out.flights) {
        flights++; clears += f.walls.length; maxCount = Math.max(maxCount, f.count)
        if (f.echo) echoes++
        if (f.scattered) scat++
      }
    }
    res.push(g)
  }
  const med = (f: (g: Game) => number) => res.map(f).sort((a, b) => a - b)[Math.floor(rounds / 2)]
  console.log(who.padEnd(7), 'pieces', med((g) => g.placed), 'score', med((g) => g.score), 'max', Math.max(...res.map((g) => g.score)),
    'flown', med((g) => g.flown), 'biggest', med((g) => g.biggest), 'bestFlight', med((g) => g.bestFlight),
    'dawn%', Math.round((100 * res.filter((g) => g.ended === 'dawn').length) / rounds),
    'maxMult', maxCount, 'echo/flight', (echoes / flights).toFixed(2), 'scatter/round', (scat / rounds).toFixed(1), NIGHT)
}
