import { test } from 'node:test'
import assert from 'node:assert/strict'
import { HOME, Item, course } from '../../lib/fair-weather-cat/course'
import { Event, Game, STEP, lead, newGame, replay, step } from '../../lib/fair-weather-cat/engine'

/** A bare road with only what the test puts on it. */
function road(items: Item[]): Game {
  const g = newGame(1)
  g.items = items
  g.gone = new Uint8Array(items.length)
  g.rain = -1e6
  return g
}
const it = (kind: Item['kind'], x: number, y = 0, w = 1): Item => ({ kind, x, y, w })
/** Runs `n` steps with the button down during the given ranges; returns everything that happened. */
function ride(g: Game, n: number, downs: [number, number][] = []) {
  const seen: Event[] = []
  for (let i = 0; i < n && !g.ended; i++) {
    step(g, downs.some(([a, b]) => i >= a && i < b))
    g.rain = Math.min(g.rain, g.x - 20)
    seen.push(...g.events)
  }
  return seen
}
const types = (e: Event[]) => e.map((x) => x.type)

test('one tap jumps, a second in the air sends the cat off', () => {
  const g = road([])
  assert.deepEqual(types(ride(g, 8, [[2, 5]])), ['jump'])
  assert.equal(g.cat, 'ride')
  assert.deepEqual(types(ride(g, 6, [[1, 3]])), ['leap'])
  assert.equal(g.cat, 'fly')
})

test('left alone after a quick leap she comes back down on him', () => {
  const g = road([])
  const seen = ride(g, 150, [[2, 5], [10, 13]])
  assert.ok(types(seen).includes('land'))
  assert.equal(g.cat, 'ride')
})

test('holding keeps her up longer', () => {
  const time = (hold: number) => {
    const g = road([])
    let n = 0
    ride(g, 12, [[2, 5]])
    while (n < 600) { step(g, n < hold); g.rain = g.x - 20; n++; if (n > 5 && g.cat !== 'fly') break }
    return n * STEP
  }
  assert.ok(time(60) > time(3) + 0.3)
})

test('together they clear a fence; without a jump he refuses, then climbs over', () => {
  const clear = road([it('fence', 12, 0, 0.95)])
  assert.ok(types(ride(clear, 120, [[52, 55]])).includes('clear'))
  const no = road([it('fence', 12, 0, 0.95)])
  const seen = types(ride(no, 200))
  assert.ok(seen.includes('balk') && seen.includes('scramble'))
  assert.ok(no.x > 13)
})

test('he will not jump a fence without her', () => {
  const g = road([it('fence', 16, 0, 0.95)])
  const seen = types(ride(g, 200, [[2, 5], [10, 100]]))
  assert.ok(seen.includes('leap') && seen.includes('balk'))
})

test('a press just before she lands is a jump for him', () => {
  const g = road([])
  ride(g, 12, [[2, 5], [9, 11]])
  while (!(g.cat === 'fly' && g.cvy < 0 && g.cy < 2.6)) { step(g, false); g.rain = g.x - 20 }
  const seen = types(ride(g, 16, [[1, 3]]))
  assert.deepEqual(seen.filter((t) => t === 'land' || t === 'jump'), ['land', 'jump'])
})

test('a flight pays her birds times one more than his treats, and only on landing', () => {
  const g = road([])
  g.cat = 'fly'; g.cx = g.x; g.cy = 2.2; g.cvy = -1; g.cvx = g.v
  g.caught = 3; g.treats = 2
  assert.equal(g.score, 0)
  ride(g, 30)
  assert.equal(g.score, 90)
  const lost = road([])
  lost.cat = 'fly'; lost.cx = lost.x - 6; lost.cy = 2.2; lost.cvy = -1; lost.caught = 3; lost.treats = 2
  assert.ok(types(ride(lost, 60)).includes('splat'))
  assert.equal(lost.score, 0)
})

test('he only eats when she is off him', () => {
  const kept = road([it('clover', 5, 0, 0.8)])
  assert.ok(!types(ride(kept, 90)).includes('treat'))
  const free = road([it('clover', 9, 0, 0.8)])
  assert.ok(types(ride(free, 110, [[2, 5], [8, 60]])).includes('treat'))
})

test('a puddle soaks her when she is aboard and pleases him when she is not', () => {
  const wet = road([it('puddle', 6, 0, 1.6)])
  assert.ok(types(ride(wet, 60)).includes('yowl'))
  assert.ok(wet.soak > 0.1)
  const fun = road([it('puddle', 10, 0, 1.6)])
  const treat = ride(fun, 110, [[2, 5], [8, 60]]).find((e) => e.type === 'treat')
  assert.ok(treat && treat.type === 'treat' && treat.puddle && treat.treats === 2)
  assert.equal(fun.soak, 0)
})

test('on the ground she catches him up and gets back on', () => {
  const g = road([])
  g.cat = 'fly'; g.cx = g.x - 5; g.cy = 1; g.cvy = -1
  const seen = types(ride(g, 400))
  assert.ok(seen.includes('splat') && seen.includes('land'))
  assert.equal(g.cat, 'ride')
})

test('the rain ends the ride, and doing nothing never gets home', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const g = newGame(seed)
    while (!g.ended) step(g, false)
    assert.equal(g.ended, 'soaked')
    assert.ok(g.t < 60 * 90)
  }
})

test('reaching the barn ends the ride and pays for being early and dry', () => {
  const g = road([])
  g.x = HOME - 1
  g.rain = g.x - 20
  while (!g.ended) step(g, false)
  assert.equal(g.ended, 'home')
  assert.ok(g.score >= 650 && g.score <= 720, String(g.score))
  assert.ok(lead(g) > 15)
})

test('the same seed is the same road, and every road is fit to ride', () => {
  assert.deepEqual(course(77), course(77))
  assert.notDeepEqual(course(77), course(78))
  for (let s = 0; s < 400; s++) {
    const items = course(s * 9973)
    assert.equal(items[0].kind, 'fence')
    const fences = items.filter((i) => i.kind === 'fence')
    fences.forEach((f, i) => { if (i) assert.ok(f.x - fences[i - 1].x >= 11, `fences too close on road ${s}`) })
    // Nothing he must jump is hidden inside a puddle he would land in.
    for (const p of items.filter((i) => i.kind === 'puddle')) for (const f of fences) assert.ok(Math.abs(p.x - f.x) > 3.5, `puddle at a fence on road ${s}: ${p.x} ${f.x}`)
    assert.ok(items.every((i) => i.x < HOME && i.y < 12))
  }
})

test('playing back the button changes gives the same ride', () => {
  for (const seed of [5, 6, 7, 8]) {
    const g = newGame(seed)
    let r = seed * 7919
    const rand = () => ((r = (r * 48271) % 2147483647) / 2147483647)
    const changes: number[] = []
    let held = false, last = 0, wait = 20
    while (!g.ended) {
      if (wait-- <= 0) { held = !held; changes.push(g.t - last); last = g.t; wait = 3 + rand() * 40 }
      step(g, held)
    }
    const again = replay(seed, changes)!
    assert.deepEqual([again.score, again.x, again.t, again.soak], [g.score, g.x, g.t, g.soak])
    assert.equal(replay(seed, [...changes, 9999]), null)
  }
})
