// The road home, made from a seed: what is on the ground for the horse and in the air for the cat.
// Birds are laid along flights the cat can really make, so every line of them can be ridden.
// Only + - * / and sqrt here and in the engine: those give the same answer in every browser,
// which is what lets the server play a round again and get the same score.
import { CAT, HORSE } from './tuning'

export type Kind = 'fence' | 'clover' | 'puddle' | 'swallow' | 'goose'
export interface Item { kind: Kind; x: number; y: number; /** half width on the ground, or rail height for a fence */ w: number }

export const STRETCH = 300
export const STRETCHES = ['Canola', 'Flax', 'The slough', 'The rail line', 'Nearly home']
export const HOME = STRETCH * STRETCHES.length
export const stretchAt = (x: number) => Math.max(0, Math.min(STRETCHES.length - 1, Math.floor(x / STRETCH)))

export function random(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

interface Flight { points: [number, number][]; lands: number }

/** The path of a cat who leaps `wait` seconds into the jump, opens out at the top and lets go at `drop` metres. */
function flight(speed: number, wait: number, drop: number): Flight {
  const dt = 1 / 60
  const hv = HORSE.jump - HORSE.gravity * wait
  let y = HORSE.back + HORSE.jump * wait - 0.5 * HORSE.gravity * wait * wait
  let x = speed * wait
  let vy = CAT.leap + CAT.carry * Math.max(0, hv)
  let vx = speed + CAT.push
  const points: [number, number][] = [[x, y]]
  for (let i = 0; i < 400; i++) {
    const hold = vy < CAT.open && (vy > 0 || y > drop)
    if (hold) {
      vy = Math.max(vy - CAT.gravity * CAT.float * dt, Math.min(vy, -CAT.sink))
      vx += (speed * CAT.drag - vx) * CAT.dragRate * dt
    } else {
      vy -= CAT.gravity * dt
      vx += (speed * CAT.tuck - vx) * CAT.tuckRate * dt
    }
    x += vx * dt
    y += vy * dt
    points.push([x, y])
    if (vy < 0 && y < HORSE.back) break
  }
  return { points, lands: x }
}

export function course(seed: number): Item[] {
  const rnd = random(seed)
  const pick = <T,>(a: T[]) => a[Math.floor(rnd() * a.length)]
  const between = (a: number, b: number) => a + (b - a) * rnd()
  const items: Item[] = []
  let x = 0
  const add = (kind: Kind, at: number, y = 0, w = 0) => items.push({ kind, x: at, y, w })
  const speed = [9.8, 10.4, 11, 11.4, 11.8]

  const fence = (h = 0.95) => { add('fence', x, 0, h); x += 6 }
  const clover = (from: number, n: number) => { for (let i = 0; i < n; i++) add('clover', from + i * 1.5, 0, 0.8) }

  /** Birds overhead; something for the horse underneath; returns where it all lands. */
  const birds = (n: number, under: 'clover' | 'puddle' | 'none', geese = 0, treats = 2) => {
    const s = speed[stretchAt(x)]
    const f = flight(s, pick([0.08, 0.16, 0.26]), between(2.6, 4.6))
    const start = Math.floor(f.points.length * 0.3)
    const end = Math.floor(f.points.length * 0.86)
    for (let i = 0; i < n; i++) {
      const at = f.points[Math.round(start + ((end - start) * (n === 1 ? 0.4 : i / (n - 1))))]
      const goose = i >= n - geese
      // Each bird is also a step up, so later ones sit a little higher than a plain glide.
      add(goose ? 'goose' : 'swallow', x + at[0] + i * 1.1, at[1] + i * 0.55 + (goose ? 0.4 : 0))
    }
    const mid = x + f.lands * 0.42
    if (under === 'clover') clover(mid, treats)
    if (under === 'puddle') add('puddle', mid + 2, 0, 1.7)
    x += f.lands + n * 1.6 + geese * 2.5
  }
  const vee = () => {
    // Geese in a line, climbing: a staircase for anyone who dares.
    const n = 4 + Math.floor(rnd() * 3)
    for (let i = 0; i < n; i++) add('goose', x + 8 + i * 5.4, 4.6 + i * 0.75)
    clover(x + 12, 3)
    add('puddle', x + 24, 0, 1.8)
    x += 14 + n * 5.4
  }

  type Phrase = () => void
  const gap = (a: number, b: number) => { x += between(a, b) }
  const easyFence = () => { fence(); gap(5, 9) }
  const flock = (n: number) => () => { birds(n, 'clover'); gap(7, 11) }
  const tightFlock = (n: number, treats = 2) => () => { birds(n, 'clover', 0, treats); gap(3, 6); fence(); gap(5, 8) }
  const splash = () => { birds(2, 'puddle'); gap(6, 9) }
  const barePuddle = () => { add('puddle', x + 1, 0, 1.6); x += 10; gap(2, 5) }
  const double = () => { fence(); x += 6.5; fence(); gap(5, 8) }
  const triple = () => { fence(0.85); x += 6; fence(0.85); x += 6; fence(1.05); gap(6, 8) }
  const goosed = (n: number) => () => { birds(n, pick(['clover', 'puddle']), 1, 3); gap(6, 10) }
  const flyway = () => { vee(); gap(15, 20) }

  // A first road anyone can read: jump a fence, then find out what a second tap does.
  x = 26
  fence(0.8)
  x += 12
  birds(1, 'clover'); x += 10
  birds(2, 'clover'); x += 10
  fence(0.8); x += 8

  const books: Phrase[][] = [
    [easyFence, flock(2), flock(3), flock(2)],
    [easyFence, splash, barePuddle, flock(3), tightFlock(2), splash],
    [goosed(2), flyway, splash, goosed(3), easyFence, barePuddle, flyway],
    [double, tightFlock(3), triple, tightFlock(2, 3), goosed(3), double],
    [tightFlock(3, 3), flyway, double, goosed(4), splash, tightFlock(4, 3), triple],
  ]
  for (let s = 0; s < books.length; s++) {
    const end = (s + 1) * STRETCH - (s === books.length - 1 ? 45 : 12)
    let bag: Phrase[] = []
    while (x < end) {
      // Dealt like cards, so no stretch is all one thing.
      if (!bag.length) bag = [...books[s]]
      bag.splice(Math.floor(rnd() * bag.length), 1)[0]()
    }
  }
  return items.filter((i) => i.x < HOME - 25).sort((a, b) => a.x - b.x)
}
