import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { Move, dropped, newGame, place } from '../../lib/hollowlight/engine'
import { BadRound, ScoreBook } from '../../lib/hollowlight/scores'

function round(seed: number) {
  const g = newGame(seed)
  const moves: Move[] = []
  while (!g.ended) {
    g.piece = dropped(g, g.piece!)
    moves.push([g.piece.rot, g.piece.x, g.piece.y])
    place(g)
  }
  return { seed, moves, score: g.score }
}
const file = () => path.join(mkdtempSync(path.join(tmpdir(), 'hollow-')), 'scores.json')

test('the server keeps the score it worked out, not one it was told', async () => {
  const book = new ScoreBook(file())
  const r = round(11)
  const saved = await book.add({ name: 'WK', seed: r.seed, moves: r.moves, score: 99999999 })
  assert.equal(saved.score, r.score)
  assert.equal(saved.rank, 1)
  assert.ok(!('seed' in saved.top[0]))
})

test('made-up, malformed and oversized rounds are refused', () => {
  const book = new ScoreBook(file())
  const r = round(12)
  const bad = [null, 7, {}, { ...r, name: 'toolong' }, { ...r, name: 'ab' }, { ...r, name: 'AB', seed: -1 }, { ...r, name: 'AB', seed: 13 },
    { ...r, name: 'AB', moves: [] }, { ...r, name: 'AB', moves: [[0, 0]] }, { ...r, name: 'AB', moves: [[0.5, 1, 1]] },
    { ...r, name: 'AB', moves: r.moves.slice(1) }, { ...r, name: 'AB', moves: Array(500).fill([0, 0, 0]) }]
  for (const b of bad) assert.throws(() => book.add(b), BadRound)
})

test('sending the same round twice, or many at once, loses and repeats nothing', async () => {
  const f = file()
  const book = new ScoreBook(f)
  await Promise.all([1, 2, 3, 4, 5, 5, 5].map((s) => { const r = round(s); return book.add({ name: 'AB', seed: r.seed, moves: r.moves }) }))
  const all = JSON.parse(readFileSync(f, 'utf8'))
  assert.equal(all.length, 5)
  assert.deepEqual(all.map((s: { score: number }) => s.score), all.map((s: { score: number }) => s.score).sort((a: number, b: number) => b - a))
})

test('a damaged file is reported, not wiped', async () => {
  const f = file()
  writeFileSync(f, '{oops')
  const r = round(3)
  await assert.rejects(new ScoreBook(f).add({ name: 'AB', seed: 3, moves: r.moves }))
  assert.equal(readFileSync(f, 'utf8'), '{oops')
})
