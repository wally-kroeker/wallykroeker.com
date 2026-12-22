// The Fair-Weather Cat score list. A round arrives as its seed and button changes, never as a number:
// the server rides it again with the same rules and keeps the score it gets.
import { promises as fs } from 'fs'
import path from 'path'
import { LONGEST, replay } from './engine'

export interface Score {
  name: string
  score: number
  birds: number
  flight: number
  metres: number
  home: boolean
  date: string
}
type Stored = Score & { seed: number }

const KEEP = 100
export const SHOWN = 10
/** Faster than any thumb for eight minutes. */
export const MOST_CHANGES = 6000

export class BadRound extends Error {}

const isInt = (v: unknown, lo: number, hi: number): v is number => Number.isInteger(v) && (v as number) >= lo && (v as number) <= hi

export function check(body: unknown): { name: string; seed: number; changes: number[] } {
  const b = body as { name?: unknown; seed?: unknown; changes?: unknown } | null
  if (!b || typeof b !== 'object') throw new BadRound('Nothing to save.')
  if (typeof b.name !== 'string' || !/^[A-Z]{1,3}$/.test(b.name)) throw new BadRound('Use one to three letters.')
  if (!isInt(b.seed, 0, 0xffffffff)) throw new BadRound('That ride has no valid seed.')
  if (!Array.isArray(b.changes) || b.changes.length > MOST_CHANGES) throw new BadRound('That ride is not a whole ride.')
  if (!b.changes.every((n, i) => isInt(n, i ? 1 : 0, LONGEST))) throw new BadRound('That ride has a tap that makes no sense.')
  return { name: b.name, seed: b.seed, changes: b.changes as number[] }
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
    const { name, seed, changes } = check(body)
    const g = replay(seed, changes)
    if (!g) throw new BadRound('That ride could not have happened.')
    const run = async () => {
      const all = await this.read()
      if (!all.some((s) => s.seed === g.seed)) {
        all.push({
          name, seed: g.seed, score: g.score, birds: g.birds, flight: g.bestFlight,
          metres: Math.floor(g.x), home: g.ended === 'home', date: new Date().toISOString(),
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
