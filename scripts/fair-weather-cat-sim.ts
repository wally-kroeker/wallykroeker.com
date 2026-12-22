// Tuning tool, not shipped: simulated players of different habits ride many rounds.
// Usage: bun scripts/fair-weather-cat-sim.ts [rounds]
import { HOME, stretchAt } from '../lib/fair-weather-cat/course'
import { Game, copy, lead, newGame, step, worth } from '../lib/fair-weather-cat/engine'

type Player = (g: Game, rand: () => number) => boolean
const rounds = Number(process.argv[2] ?? 30)

const nextFence = (g: Game) => {
  for (let i = g.first; i < g.items.length; i++) if ((g.items[i].kind === 'fence' || g.items[i].kind === 'puddle') && !g.gone[i] && g.items[i].x > g.x + 1) return g.items[i].x - g.x
  return 99
}

/** Tries a few button plans in its head and keeps the best. `sloppy` is its reaction error in steps. */
function planner(sloppy: number, greed: number, look = 170, thought = 26, fear = 260): () => Player {
  return () => {
    let plan: number[] = [] // steps at which to flip the button
    let since = 0
    let held = false
    return (g, rand) => {
      since++
      if (since > 14 || !plan.length) {
        const tries: number[][] = [[999]]
        for (let k = 0; k < thought; k++) {
          const a = Math.floor(rand() * (k % 2 ? 26 : 100)), b = a + 3 + Math.floor(rand() * 8), c = b + 2 + Math.floor(rand() * 18), d = c + 4 + Math.floor(rand() * 90)
          tries.push(held ? [a] : [a, b], held ? [a, a + 4, a + 4 + Math.floor(rand() * 60)] : [a, b, c, d])
        }
        if (plan.length) tries.push(plan.map((p) => p - since).filter((p) => p >= 0))
        let best = -1e9
        for (const p of tries) {
          const s = copy(g)
          const from = s.score
          let h = held, soak = 0, bad = 0
          for (let i = 0; i < look && !s.ended; i++) {
            if (p.includes(i)) h = !h
            step(s, h)
            soak = s.soak
            for (const e of s.events) if (e.type === 'balk') bad += fear
            else if (e.type === 'splat') bad += 160
            else if (e.type === 'yowl') bad += 60
          }
          const v = (s.score - from) * greed + (s.x - g.x) * 6 - soak * 500 - bad - (s.cat === 'foot' ? 150 : 0) + (s.cat === 'fly' ? Math.min(60, worth(s) * 0.2) : 0)
          if (v > best) { best = v; plan = p }
        }
        plan = plan.map((p) => Math.max(0, p + Math.round((rand() - 0.5) * 2 * sloppy)))
        since = 0
      }
      if (plan.includes(since)) held = !held
      return held
    }
  }
}

const players: Record<string, () => Player> = {
  idle: () => () => false,
  masher: () => { let n = 0, h = false; return (_, r) => { if (n-- <= 0) { h = !h; n = 5 + r() * 40 } return h } },
  steady: () => (g) => !g.air && nextFence(g) < 3.4, // jumps fences and puddles, never lets go of the cat
  casual: planner(9, 0.5, 110),
  good: planner(3, 1),
  sharp: planner(0, 1.6, 210),
  expert: planner(0, 0.8, 190, 90, 600),
  careful: planner(2, 0.35, 170),
}
const only = process.argv[3]
for (const [name, make] of Object.entries(players)) {
  if (only && !only.split(',').includes(name)) continue
  const res: Game[] = []
  let splats = 0, balks = 0, leaps = 0, grabs = 0, leadSum = 0, n = 0
  for (let s = 1; s <= (['good', 'sharp', 'casual', 'careful', 'expert'].includes(name) ? Math.ceil(rounds / 3) : rounds); s++) {
    let r = s * 7919
    const rand = () => ((r = (r * 48271) % 2147483647) / 2147483647)
    const g = newGame(s * 104729)
    const play = make()
    while (!g.ended) {
      step(g, play(g, rand))
      for (const e of g.events) {
        if (e.type === 'splat') splats++
        if (e.type === 'balk') { balks++; if (process.env.WHY) console.log(name, Math.round(g.x), g.cat, 'dx', (g.cx - g.x).toFixed(1), 'cy', g.cy.toFixed(1), 'caught', g.caught, 'treats', g.treats, 'air', g.air) }
        if (e.type === 'leap') leaps++
        if (e.type === 'land' && e.grab) grabs++
      }
      if (g.t % 60 === 0) { leadSum += lead(g); n++ }
    }
    res.push(g)
  }
  const mid = (f: (g: Game) => number) => res.map(f).sort((a, b) => a - b)[Math.floor(res.length / 2)]
  const per = (k: number) => (k / res.length).toFixed(1)
  console.log(name.padEnd(7), 'secs', Math.round(mid((g) => g.t / 60)), 'road%', Math.round((mid((g) => g.x) / HOME) * 100), 'stretch', mid((g) => stretchAt(g.x)) + 1,
    'score', mid((g) => g.score), 'max', Math.max(...res.map((g) => g.score)), 'home%', Math.round((100 * res.filter((g) => g.ended === 'home').length) / res.length),
    'flight', mid((g) => g.bestFlight), 'birds', mid((g) => g.birds), 'leaps', per(leaps), 'splats', per(splats), 'balks', per(balks), 'grabs', per(grabs), 'lead', Math.round(leadSum / n))
}
