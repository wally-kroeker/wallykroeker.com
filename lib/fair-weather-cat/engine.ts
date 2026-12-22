// Fair-Weather Cat: the rules, with no drawing and no clock. Sixty steps a second, one button.
// A round is its seed plus the steps at which the button changed, and always plays out the same.
import { HOME, Item, course, stretchAt } from './course'
import { BOUNCE, CAT, HORSE, STORM, WORTH } from './tuning'

export const STEP = 1 / 60
export const LONGEST = 60 * 60 * 8 // no round can outlast this many steps

export type Event =
  | { type: 'jump' | 'thud' | 'leap' | 'balk' | 'scramble' | 'hop' | 'splat' | 'yowl' | 'shelter' | 'soaked' }
  | { type: 'land'; neat: boolean; grab: number; caught: number; treats: number; points: number }
  | { type: 'catch'; item: number; goose: boolean; chain: number; aboard: boolean }
  | { type: 'treat'; item: number; puddle: boolean; treats: number }
  | { type: 'clear' | 'knock'; item: number }

export interface Game {
  seed: number
  items: Item[]
  t: number
  // Dumpling
  x: number; y: number; vy: number; v: number
  air: boolean
  stride: number
  balk: number // seconds left of refusing a fence
  scramble: boolean
  eating: number
  // Soup
  cat: 'ride' | 'fly' | 'foot'
  cx: number; cy: number; cvx: number; cvy: number
  open: boolean // spread out and gliding
  cling: number // seconds left of climbing back up
  sat: number
  // The weather
  rain: number
  soak: number
  // What this flight is worth so far
  caught: number
  treats: number
  score: number
  bestFlight: number
  birds: number
  fences: number
  // Button
  held: boolean
  buffer: number
  /** 1 once an item has been used; 2 for a rail knocked down */
  gone: Uint8Array
  first: number
  ended: null | 'home' | 'soaked'
  events: Event[]
}

export function newGame(seed: number): Game {
  const items = course(seed)
  return {
    seed, items, t: 0,
    x: 0, y: 0, vy: 0, v: HORSE.slow, air: false, stride: 0.25, balk: 0, scramble: false, eating: 0,
    cat: 'ride', cx: 0, cy: HORSE.back, cvx: 0, cvy: 0, open: false, cling: 0, sat: 0,
    rain: -STORM.start, soak: 0,
    caught: 0, treats: 0, score: 0, bestFlight: 0, birds: 0, fences: 0,
    held: false, buffer: 0, gone: new Uint8Array(items.length), first: 0, ended: null, events: [],
  }
}

export const copy = (g: Game): Game => ({ ...g, gone: g.gone.slice(), events: [] })
export const cruise = (g: Game) => HORSE.slow + (HORSE.fast - HORSE.slow) * g.stride
export const lead = (g: Game) => g.x - g.rain
export const worth = (g: Game) => g.caught * (1 + g.treats) * 10
const clamp = (v: number, lo: number, hi: number) => (v < lo ? lo : v > hi ? hi : v)
const spur = (g: Game, by: number) => { g.stride = clamp(g.stride + by, 0, 1) }

function leap(g: Game) {
  g.cat = 'fly'
  g.cvy = CAT.leap + CAT.carry * Math.max(0, g.vy)
  g.cvx = g.v + CAT.push
  g.caught = g.treats = 0
  g.events.push({ type: 'leap' })
}

function press(g: Game) {
  if (g.cat === 'ride') {
    if (g.cling > 0 || g.balk > 0 || g.scramble) g.buffer = 0.16
    else if (!g.air) {
      g.air = true
      g.vy = HORSE.jump
      g.events.push({ type: 'jump' })
    } else if (g.vy < 0 && g.y < 1) g.buffer = 0.16 // meant for the next jump, not for the cat
    else leap(g)
  } else if (g.cat === 'fly') g.buffer = 0.16 // a press just before she lands is meant for him
  else if (Math.abs(g.x - g.cx) < 3.4) {
    g.cat = 'fly'
    g.cvy = 11
    g.cvx = g.v + (g.x - g.cx) * 1.6
    g.caught = g.treats = 0
    g.events.push({ type: 'hop' })
  }
}

function board(g: Game, off: number) {
  const neat = Math.abs(off) < CAT.neat
  const grab = Math.abs(off) > CAT.seat ? off : 0
  const points = worth(g)
  g.score += points
  g.bestFlight = Math.max(g.bestFlight, points)
  spur(g, Math.min(6, g.caught) * 0.045 + (neat ? 0.05 : 0) - (grab ? 0.08 : 0))
  g.cat = 'ride'
  g.open = false
  g.cling = grab ? 0.42 : 0
  g.events.push({ type: 'land', neat, grab, caught: g.caught, treats: g.treats, points })
  g.caught = g.treats = 0
}

/** Riderless, he sees a fence coming and hangs back a little, hoping she will turn up. */
export function fenceWithin(g: Game, metres: number) {
  for (let i = g.first; i < g.items.length && g.items[i].x < g.x + metres; i++) {
    if (g.items[i].kind === 'fence' && g.items[i].x > g.x + HORSE.front) return true
  }
  return false
}

function horse(g: Game) {
  const riderless = g.cat !== 'ride'
  g.eating = Math.max(0, g.eating - STEP)
  // Left alone he settles to a comfortable lope; stride is something you earn and slowly lose.
  g.stride += g.stride < 0.3 ? 0.06 * STEP : -0.012 * STEP

  let want = cruise(g)
  if (g.cat === 'fly') want += clamp((g.cx - g.x) * 0.7, -HORSE.look, HORSE.look)
  if (g.cat === 'fly' && fenceWithin(g, HORSE.sees)) want *= HORSE.unsure
  if (g.cat === 'foot') want *= g.cx < g.x ? HORSE.waiting : 0.9
  if (g.eating > 0) want *= HORSE.eating

  if (g.balk > 0) {
    g.balk -= STEP
    g.v = 0
    if (g.balk <= 0) {
      g.scramble = true
      g.air = true
      g.vy = 8.2
      g.v = 5.5
      g.events.push({ type: 'scramble' })
    }
  } else if (!g.scramble) g.v += (want - g.v) * (g.v < want ? 3.2 : 5) * STEP

  const before = g.x
  g.x += g.v * STEP
  if (g.air) {
    g.vy -= HORSE.gravity * STEP
    g.y += g.vy * STEP
    if (g.y <= 0) {
      g.y = g.vy = 0
      g.air = g.scramble = false
      g.events.push({ type: 'thud' })
    }
  }

  for (let i = g.first; i < g.items.length; i++) {
    const it = g.items[i]
    if (it.x > g.x + 6) break
    if (it.x < g.x - 40) { g.first = i + 1; continue }
    if (it.kind === 'fence') {
      const meets = before + HORSE.front < it.x && g.x + HORSE.front >= it.x
      const leaves = before - HORSE.hind < it.x && g.x - HORSE.hind >= it.x
      if (meets && !g.scramble && g.y < it.w * 0.55) {
        // Too low, or nobody up there to say go.
        g.x = it.x - HORSE.front - 0.02
        g.y = g.vy = g.v = 0
        g.air = false
        g.balk = 0.7
        g.stride = 0
        g.events.push({ type: 'balk' })
        return
      }
      if (leaves && !g.gone[i]) {
        const clear = !g.scramble && g.y >= it.w * 0.5
        g.gone[i] = clear ? 1 : 2
        if (clear) {
          g.fences++
          g.score += 20
          spur(g, 0.05)
        } else if (!g.scramble) spur(g, -0.15)
        g.events.push({ type: clear ? 'clear' : 'knock', item: i })
      }
    } else if ((it.kind === 'clover' || it.kind === 'puddle') && !g.gone[i] && g.y < 0.35 && Math.abs(g.x + 0.5 - it.x) < it.w) {
      if (it.kind === 'puddle') {
        g.gone[i] = 1
        if (riderless) {
          g.treats += 2
          g.events.push({ type: 'treat', item: i, puddle: true, treats: g.treats })
        } else {
          g.soak = Math.min(1, g.soak + STORM.puddle)
          spur(g, -0.12)
          g.events.push({ type: 'yowl' })
        }
      } else if (riderless) {
        g.gone[i] = 1
        g.treats++
        g.eating = 0.3
        g.events.push({ type: 'treat', item: i, puddle: false, treats: g.treats })
      }
    }
  }
}

function cat(g: Game) {
  if (g.cat === 'ride') {
    g.cling = Math.max(0, g.cling - STEP)
    g.cx = g.x
    g.cy = g.y + HORSE.back
  } else if (g.cat === 'fly') {
    const was = g.cy
    g.open = g.held && g.cvy < CAT.open
    const base = cruise(g)
    if (g.open) {
      g.cvy = Math.max(g.cvy - CAT.gravity * CAT.float * STEP, Math.min(g.cvy, -CAT.sink))
      // Opening out of a dive catches the air, it does not stop dead.
      if (g.cvy < -CAT.sink) g.cvy += (-CAT.sink - g.cvy) * 9 * STEP
      g.cvx += (base * CAT.drag - g.cvx) * CAT.dragRate * STEP
    } else {
      g.cvy -= CAT.gravity * STEP
      g.cvx += (base * CAT.tuck - g.cvx) * CAT.tuckRate * STEP
    }
    g.cx += g.cvx * STEP
    g.cy += g.cvy * STEP
    const seat = g.y + HORSE.back
    if (g.cvy < 0 && was >= seat - 0.3 && g.cy <= seat && Math.abs(g.cx - g.x) < CAT.grab) board(g, g.cx - g.x)
    else if (g.cy <= 0) {
      g.cy = g.cvy = 0
      g.cat = 'foot'
      g.open = false
      g.sat = 0.22
      g.caught = g.treats = 0
      g.stride = Math.max(0, g.stride - 0.3)
      g.events.push({ type: 'splat' })
    }
  } else {
    // On foot. If he is ahead she runs; if he is behind she sits down and washes until he turns up.
    g.sat = Math.max(0, g.sat - STEP)
    const gap = g.x - g.cx
    g.cvx = gap > 0 && g.sat <= 0 ? g.v + CAT.run : 0
    g.cx += g.cvx * STEP
    if (g.sat <= 0 && Math.abs(gap) < 0.9 && g.balk <= 0) {
      g.cat = 'fly'
      g.cvy = 10.6
      g.cvx = g.v
      g.events.push({ type: 'hop' })
    }
  }
  if (g.cat === 'foot') return
  for (let i = g.first; i < g.items.length; i++) {
    const it = g.items[i]
    if (it.x > g.cx + 3) break
    if ((it.kind !== 'swallow' && it.kind !== 'goose') || g.gone[i]) continue
    const dx = it.x - g.cx
    const dy = it.y - (g.cy + 0.35)
    if (dx * dx + dy * dy > CAT.reach * CAT.reach) continue
    g.gone[i] = 1
    g.birds++
    const goose = it.kind === 'goose'
    const aboard = g.cat === 'ride'
    if (aboard) g.score += WORTH[it.kind] * 10
    else {
      g.caught += WORTH[it.kind]
      g.cvy = Math.max(g.cvy, BOUNCE[it.kind])
    }
    g.events.push({ type: 'catch', item: i, goose, chain: g.caught, aboard })
  }
}

export function step(g: Game, held: boolean) {
  if (g.ended) return
  g.events.length = 0
  if (held && !g.held) press(g)
  g.held = held
  if (g.buffer > 0) {
    g.buffer -= STEP
    if (g.cat === 'ride' && !g.air && g.cling <= 0 && g.balk <= 0) {
      g.buffer = 0
      press(g)
    }
  }
  horse(g)
  cat(g)
  g.t++

  g.rain = Math.max(g.rain + STORM.speeds[stretchAt(g.x)] * STEP, g.x - STORM.most)
  if (g.cx < g.rain) g.soak += STORM.soak * STEP
  else g.soak = Math.max(0, g.soak - STORM.dry * STEP)
  if (g.soak >= 1) {
    g.soak = 1
    g.ended = 'soaked'
    g.events.push({ type: 'soaked' })
  } else if (g.x >= HOME) {
    g.ended = 'home'
    g.score += shelter(g)
    g.events.push({ type: 'shelter' })
  }
}

/** Getting home dry is worth something; getting home early is worth a bit more. */
export const shelter = (g: Game) => Math.round((1 - g.soak) * 50) * 10 + Math.max(0, Math.floor(lead(g))) * 10

/** Plays a round again from its button changes (each the number of steps since the last). Null if it is not a whole round. */
export function replay(seed: number, changes: number[]): Game | null {
  const g = newGame(seed)
  let held = false
  let i = 0
  let next = changes.length ? changes[0] : Infinity
  while (!g.ended && g.t < LONGEST) {
    while (g.t === next) {
      held = !held
      i++
      next = i < changes.length ? next + changes[i] : Infinity
    }
    step(g, held)
  }
  return g.ended && i === changes.length ? g : null
}
