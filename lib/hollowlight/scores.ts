// The Hollowlight score list. A round arrives as its seed and moves, never as a number:
// the server plays it again with the same rules and keeps the score it gets.
import { promises as fs } from 'fs'
import path from 'path'
import { Move, NIGHT, ROWS, COLS, clockAt, replay } from './engine'

export interface Score {
  name: string
  score: number
  flown: number
  biggest: number
  until: string
  dawn: boolean
  date: string
}
type Stored = Score & { seed: number }

const KEEP = 100
export const SHOWN = 10

export class BadRound extends Error {}

const isInt = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi

export function check(body: unknown): { name: string; seed: number; moves: Move[] } {
  const b = body as { name?: unknown; seed?: unknown; moves?: unknown } | null
  if (!b || typeof b !== 'object') throw new BadRound('Nothing to save.')
  if (typeof b.name !== 'string' || !/^[A-Z]{1,3}$/.test(b.name)) throw new BadRound('Use one to three letters.')
  if (!isInt(b.seed, 0, 0xffffffff)) throw new BadRound('That round has no valid seed.')
  if (!Array.isArray(b.moves) || b.moves.length === 0 || b.moves.length > NIGHT) throw new BadRound('That round is not a full round.')
  for (const m of b.moves) {
    if (!Array.isArray(m) || m.length !== 3 || !isInt(m[0], 0, 3) || !isInt(m[1], -3, COLS) || !isInt(m[2], -3, ROWS)) {
      throw new BadRound('That round has a move that makes no sense.')
    }
  }
  return { name: b.name, seed: b.seed, moves: b.moves as Move[] }
}

export class ScoreBook {
  private queue: Promise<unknown> = Promise.resolve()
  constructor(private file: string) {}

  private async read(): Promise<Stored[]> {
    try {
      return JSON.parse(await fs.readFile(this.file, 'utf8'))
    } catch (e) {
      // No file yet is an empty list. Anything else must not be mistaken for one and overwritten.
      if ((e as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw e
    }
  }

  async top(): Promise<Score[]> {
    return (await this.read()).slice(0, SHOWN).map(({ seed: _seed, ...s }) => s)
  }

  /** Saves run one at a time, and the file is swapped in whole. */
  add(body: unknown): Promise<{ score: number; rank: number | null; top: Score[] }> {
    const { name, seed, moves } = check(body)
    const g = replay(seed, moves)
    if (!g) throw new BadRound('That round could not have happened.')
    const run = async () => {
      const all = await this.read()
      if (!all.some((s) => s.seed === g.seed)) {
        all.push({
          name, seed: g.seed, score: g.score, flown: g.flown, biggest: g.biggest,
          until: clockAt(g.placed), dawn: g.ended === 'dawn', date: new Date().toISOString(),
        })
        all.sort((a, b) => b.score - a.score)
        all.length = Math.min(all.length, KEEP)
        await fs.mkdir(path.dirname(this.file), { recursive: true })
        await fs.writeFile(`${this.file}.tmp`, JSON.stringify(all, null, 1))
        await fs.rename(`${this.file}.tmp`, this.file)
      }
      const at = all.findIndex((s) => s.seed === g.seed)
      return { score: g.score, rank: at < 0 ? null : at + 1, top: await this.top() }
    }
    const done = this.queue.then(run, run)
    this.queue = done.catch(() => undefined)
    return done
  }
}
