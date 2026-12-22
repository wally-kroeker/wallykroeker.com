import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { newGame, step } from '../../lib/fair-weather-cat/engine'
import { BadRound, ScoreBook } from '../../lib/fair-weather-cat/scores'

function ride(seed: number) {
  const g = newGame(seed)
  const changes: number[] = []
  let last = 0
  while (!g.ended) {
    const next = g.t % 40 < 5
    if (next !== g.held) { changes.push(g.t - last); last = g.t }
    step(g, next)
  }
  return { seed, changes, score: g.score }
}
const file = () => path.join(mkdtempSync(path.join(tmpdir(), 'fwc-')), 'scores.json')

test('the server keeps the score it worked out, not one it was told', async () => {
  const book = new ScoreBook(file())
  const r = ride(11)
  const saved = await book.add({ name: 'WK', seed: r.seed, changes: r.changes, score: 99999999 })
  assert.equal(saved.score, r.score)
  assert.equal(saved.rank, 1)
  assert.ok(!('seed' in saved.top[0]))
})

test('made-up, malformed and oversized rides are refused', () => {
  const book = new ScoreBook(file())
  const r = ride(12)
  const ok = { name: 'AB', seed: r.seed, changes: r.changes }
  const bad = [null, 7, {}, { ...ok, name: 'toolong' }, { ...ok, name: 'ab' }, { ...ok, seed: -1 }, { ...ok, seed: 1.5 }, { ...ok, changes: 'x' },
    { ...ok, changes: [0.5] }, { ...ok, changes: [3, 0] }, { ...ok, changes: [-1] }, { ...ok, changes: [...r.changes, 9999] }, { ...ok, changes: Array(7000).fill(1) }]
  for (const b of bad) assert.throws(() => book.add(b), BadRound)
})

test('sending the same ride twice, or many at once, loses and repeats nothing', async () => {
  const f = file()
  const book = new ScoreBook(f)
  await Promise.all([1, 2, 3, 4, 5, 5, 5].map((s) => { const r = ride(s); return book.add({ name: 'AB', seed: r.seed, changes: r.changes }) }))
  const all: { score: number }[] = JSON.parse(readFileSync(f, 'utf8'))
  assert.equal(all.length, 5)
  assert.ok(all.every((s, i) => !i || s.score <= all[i - 1].score))
})

test('a damaged file is reported, not wiped', async () => {
  const f = file()
  writeFileSync(f, '{oops')
  const r = ride(3)
  await assert.rejects(new ScoreBook(f).add({ name: 'AB', seed: 3, changes: r.changes }))
  assert.equal(readFileSync(f, 'utf8'), '{oops')
})
