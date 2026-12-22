import { test } from 'node:test'
import assert from 'node:assert/strict'
import { dropped, moved, newGame, place } from '../../lib/hollowlight/engine'
import { applyFalls, emptyBoard, land, removeWalls, script } from '../../components/hollowlight/stage'

test('what is drawn after the playback is exactly what the rules hold', () => {
  for (let s = 1; s <= 40; s++) {
    const g = newGame(s)
    const b = emptyBoard()
    let n = s
    while (!g.ended) {
      for (let i = 0; i < 4; i++) {
        n = (n * 48271) % 2147483647
        g.piece = moved(g, g.piece!, n % 2 ? 1 : -1, 0) ?? g.piece
      }
      g.piece = dropped(g, g.piece!)
      const shape = g.piece.shape
      const r = place(g)
      land(b, r.cells, shape, g.placed)
      for (const beat of script(r, s % 2 === 0).beats) {
        if (beat.kind === 'lift') removeWalls(b, beat.flight)
        if (beat.kind === 'fall') applyFalls(b, beat.flight)
      }
      assert.deepEqual([...b.grid], [...g.grid])
      assert.deepEqual([...b.pids], [...g.pids])
    }
  }
})
