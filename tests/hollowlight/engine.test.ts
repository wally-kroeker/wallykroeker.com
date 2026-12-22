import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  CANDLES, COLS, DAWN_BONUS, FUSE, Game, Move, NIGHT, ROWS, SHAPES, TURNS,
  cellsOf, clockAt, dropped, fallInterval, fits, flightPoints, hollowWorth, minHollow, moved, newGame, place,
  reachable, replay, sealedPockets, turned, wouldSeal,
} from '../../lib/hollowlight/engine'

const shape = (id: string) => SHAPES.findIndex((s) => s.id === id)

/** Paint the bottom rows: '#' stone, '.' air. */
function paint(g: Game, rows: string[]) {
  rows.forEach((row, i) => [...row].forEach((c, x) => {
    if (c === '#') g.grid[(ROWS - rows.length + i) * COLS + x] = 2
  }))
}
function drop(g: Game, id: string, x: number, rot = 0) {
  g.piece = dropped(g, { shape: shape(id), rot, x, y: 0 })
  return place(g)
}
function playRandom(seed: number): { game: Game; moves: Move[] } {
  const g = newGame(seed)
  const moves: Move[] = []
  let r = seed + 1
  const rand = () => ((r = (r * 48271) % 2147483647) / 2147483647)
  while (!g.ended) {
    let p = g.piece!
    for (let i = 0; i < Math.floor(rand() * 4); i++) p = turned(g, p, 1) ?? p
    const dx = rand() < 0.5 ? -1 : 1
    for (let i = 0; i < Math.floor(rand() * 5); i++) p = moved(g, p, dx, 0) ?? p
    p = dropped(g, p)
    g.piece = p
    moves.push([p.rot, p.x, p.y])
    place(g)
  }
  return { game: g, moves }
}

test('no piece is one of the seven four-cell classics', () => {
  for (const s of SHAPES) assert.notEqual(s.cells.length, 4, s.id)
  for (const turns of TURNS) for (const t of turns) assert.equal(new Set(t.map(String)).size, turns[0].length)
})

test('the first piece is an arch, and setting it down lights a lantern', () => {
  const g = newGame(1)
  assert.equal(SHAPES[g.piece!.shape].id, 'arch')
  g.piece = dropped(g, g.piece!)
  const r = place(g)
  assert.equal(r.sealed.length, 1)
  assert.equal(r.sealed[0].cells.length, 1)
  assert.equal(g.fuse, FUSE)
  assert.equal(r.flights.length, 0)
})

test('air open to the sky is not a hollow; corner-joined stones do seal', () => {
  const g = newGame(1)
  paint(g, ['#.#......'])
  assert.equal(sealedPockets(g.grid).length, 0)
  const h = newGame(1)
  paint(h, ['#........', '.#.......']) // the corner by the wall, closed by a diagonal
  assert.deepEqual(sealedPockets(h.grid), [[[0, ROWS - 1]]])
})

test('everything lit inside the window flies together, FUSE pieces after the first', () => {
  const g = newGame(1)
  drop(g, 'arch', 0)
  drop(g, 'arch', 3) // second lantern does not restart the window
  assert.equal(g.lanterns.length, 2)
  assert.equal(g.fuse, FUSE - 1)
  let last = drop(g, 'pin', 7)
  for (let i = 0; i < FUSE - 2; i++) {
    assert.equal(last.flights.length, 0)
    last = drop(g, 'pin', 7)
  }
  assert.equal(last.flights.length, 1)
  assert.equal(last.flights[0].count, 2)
  assert.equal(last.flights[0].points, flightPoints([1, 1], 2))
  assert.equal(g.score, 40)
  assert.equal(g.lanterns.length, 0)
})

test('a flight takes only the stones touching the air, and the rest falls', () => {
  const g = newGame(1)
  drop(g, 'arch', 0)
  for (let i = 0; i < FUSE - 1; i++) drop(g, 'pin', 7)
  const { flights } = drop(g, 'pin', 7)
  assert.deepEqual(flights[0].walls.map((w) => [w.x, w.y]).sort(), [[0, ROWS - 1], [1, ROWS - 2], [2, ROWS - 1]].sort())
  // The two top corners of the arch drop one row to the floor.
  assert.ok(g.grid[(ROWS - 1) * COLS + 0] && g.grid[(ROWS - 1) * COLS + 2])
  assert.equal(g.grid[(ROWS - 1) * COLS + 1], 0)
})

test('rubble that seals more air on the way down flies as an echo, on a growing multiplier', () => {
  let found = false
  for (let s = 1; s < 200 && !found; s++) {
    const g = newGame(s)
    let r = s
    const rand = () => ((r = (r * 48271) % 2147483647) / 2147483647)
    while (!g.ended && !found) {
      g.piece = dropped(g, { ...g.piece! })
      for (let i = 0; i < 3; i++) g.piece = moved(g, g.piece!, rand() < 0.5 ? 1 : -1, 0) ?? g.piece
      g.piece = dropped(g, g.piece!)
      const { flights } = place(g)
      if (flights.length > 1 && !flights[1].scattered && flights[1].echo === 1) {
        assert.equal(flights[1].count, flights[0].count + flights[1].lanterns.length)
        found = true
      }
    }
  }
  assert.ok(found)
})

test('stones and air are conserved: only walls leave the well', () => {
  for (let s = 1; s <= 30; s++) {
    const g = newGame(s)
    while (!g.ended) {
      const before = g.grid.filter(Boolean).length
      g.piece = dropped(g, g.piece!)
      const r = place(g)
      const gone = r.flights.reduce((n, f) => n + f.walls.length, 0)
      assert.equal(g.grid.filter(Boolean).length, before + r.cells.length - gone)
    }
  }
})

test('hollow worth: squared to 9, then steady, and always rising', () => {
  assert.equal(hollowWorth(1), 10)
  assert.equal(hollowWorth(9), 810)
  assert.equal(hollowWorth(10), 900)
  for (let n = 1; n < 60; n++) assert.ok(hollowWorth(n + 1) > hollowWorth(n))
})

test('a colder night needs bigger hollows, and falls faster', () => {
  assert.equal(minHollow(0), 1)
  assert.equal(minHollow(NIGHT), 4)
  assert.ok(fallInterval(NIGHT) < fallInterval(0) / 4)
  const g = newGame(1)
  g.placed = NIGHT - 10
  assert.equal(drop(g, 'arch', 0).sealed.length, 0)
})

test('the preview agrees with what landing really seals', () => {
  for (let s = 1; s <= 20; s++) {
    const g = newGame(s)
    while (!g.ended) {
      const p = (g.piece = dropped(g, turned(g, g.piece!, s % 2 ? 1 : -1) ?? g.piece!))
      const expect = wouldSeal(g, p).map((c) => c.length).sort()
      assert.deepEqual(place(g).sealed.map((l) => l.cells.length).sort(), expect)
    }
  }
})

test('a full tower spends a candle and pays no multiplier; none left ends the round', () => {
  const full = () => {
    const g = newGame(1)
    paint(g, Array(ROWS - 2).fill('####.####'))
    for (let y = 2; y < ROWS; y++) g.grid[y * COLS + 4] = 0
    g.piece = { shape: shape('beam'), rot: 0, x: 3, y: 0 } // rests on row 1, roofing the shaft
    return g
  }
  const g = full()
  const r = place(g)
  assert.equal(g.candles, CANDLES - 1)
  assert.ok(r.flights[0].scattered)
  assert.equal(r.flights[0].count, 1)
  assert.equal(r.ended, null)
  const h = full()
  h.candles = 0
  assert.equal(place(h).ended, 'full')
})

test('a candle saves you even with nothing lit, and always clears room', () => {
  const g = newGame(4)
  let saves = 0
  while (!g.ended) {
    g.piece = dropped(g, g.piece!) // straight down the middle, every time
    const r = place(g)
    const f = r.flights.find((x) => x.scattered)
    if (!f) continue
    saves++
    assert.ok(f.walls.length > 0)
    assert.equal(r.ended, null)
  }
  assert.equal(saves, CANDLES)
  assert.equal(g.ended, 'full')
})

test('lasting the night ends at dawn with the bonus and flies what is lit', () => {
  const g = newGame(1)
  g.placed = NIGHT - 1
  const before = g.score
  const r = drop(g, 'pin', 0)
  assert.equal(r.ended, 'dawn')
  assert.equal(g.score, before + DAWN_BONUS)
})

test('same seed, same round; the replay reaches the same score', () => {
  for (const s of [3, 77, 4294967295]) {
    const { game, moves } = playRandom(s)
    const again = replay(s, moves)
    assert.ok(again)
    assert.equal(again.score, game.score)
    assert.equal(again.flown, game.flown)
  }
})

test('replay refuses unfinished, padded, floating and impossible rounds', () => {
  const { moves } = playRandom(5)
  assert.equal(replay(5, moves.slice(0, -1)), null)
  assert.equal(replay(5, [...moves, [0, 0, 0]]), null)
  assert.equal(replay(5, [[0, 3, 0], ...moves.slice(1)]), null)
  assert.equal(replay(5, [[9, 3, 0], ...moves.slice(1)]), null)
  assert.equal(replay(6, moves), null)
  const g = newGame(1)
  paint(g, ['#########', '#########', '..#######', '..#######'])
  g.piece = { shape: shape('pin'), rot: 0, x: 4, y: 0 }
  assert.equal(reachable(g, [0, 0, ROWS - 1]), false) // under a solid roof
})

test('pieces stay inside the well whatever you press', () => {
  const g = newGame(9)
  for (let i = 0; i < 40; i++) {
    g.piece = turned(g, g.piece!, 1) ?? g.piece
    g.piece = moved(g, g.piece!, i % 3 ? -1 : 1, 0) ?? g.piece
    assert.ok(fits(g, g.piece!))
    for (const [x, y] of cellsOf(g.piece!)) assert.ok(x >= 0 && x < COLS && y >= 0 && y < ROWS)
  }
})

test('the clock runs from Winnipeg sunset to sunrise', () => {
  assert.equal(clockAt(0), '4:30 pm')
  assert.equal(clockAt(NIGHT), '8:25 am')
})
