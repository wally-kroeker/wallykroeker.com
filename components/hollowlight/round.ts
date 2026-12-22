// One round in the browser: time, input and playback around the pure rules.
import {
  Game, Move, Piece, dropped, fallInterval, minHollow, moved, newGame, nightProgress, place, turned,
} from '@/lib/hollowlight/engine'
import { Sky } from './sky'
import { Sound } from './sound'
import { Well } from './well'

const HOLD_DELAY = 0.15 // before a held key repeats
const HOLD_RATE = 0.038
const SOFT_RATE = 0.04
const LOCK_DELAY = 0.45
const LOCK_RESETS = 12

export interface RoundEvents {
  change(g: Game): void
  say(text: string): void
  over(g: Game, moves: Move[]): void
}

export class Round {
  game: Game
  moves: Move[] = []
  paused = false
  private fall = 0
  private lock = 0
  private resets = 0
  private dir = 0
  private held = 0
  private repeat = 0
  private soft = false
  private queued: (() => void)[] = []
  private endAt = 0
  private said = new Set<string>()

  constructor(
    seed: number,
    private well: Well,
    private sky: Sky,
    private sound: Sound,
    private events: RoundEvents,
    private teach: boolean,
  ) {
    this.game = newGame(seed)
    well.reset()
    sky.clear()
    sound.start()
    events.change(this.game)
  }

  private ready(now: number) {
    return !this.paused && !this.game.ended && now >= this.well.busyUntil
  }

  private now() {
    return performance.now() / 1000
  }

  /** Presses made while lanterns are leaving are kept, not lost. */
  private act(fn: () => void) {
    if (this.paused || this.game.ended) return
    if (this.ready(this.now())) fn()
    else if (this.queued.length < 4) this.queued.push(fn)
  }

  private set(p: Piece | null): boolean {
    if (!p) return false
    this.game.piece = p
    if (this.lock > 0 && this.resets < LOCK_RESETS) {
      this.lock = 0
      this.resets++
    }
    return true
  }

  steer(dir: -1 | 1) {
    this.act(() => {
      if (this.set(moved(this.game, this.game.piece!, dir, 0))) this.sound.shift()
    })
  }

  hold(dir: -1 | 0 | 1) {
    if (dir && dir !== this.dir) this.steer(dir)
    this.dir = dir
    this.held = 0
    this.repeat = 0
  }

  turn(dir: 1 | -1) {
    this.act(() => {
      if (this.set(turned(this.game, this.game.piece!, dir))) {
        this.well.popTurn()
        this.sound.turn()
      }
    })
  }

  sink(on: boolean) {
    // Time saved up at the slow pace must not be spent all at once at the fast one.
    if (on && !this.soft) this.fall = 0
    this.soft = on
  }

  /** Never queued: a drop you cannot see coming is always the wrong drop. */
  drop() {
    if (!this.ready(this.now())) return
    const from = this.game.piece!.y
    this.game.piece = dropped(this.game, this.game.piece!)
    this.settle(this.game.piece.y - from)
  }

  pause(on: boolean) {
    if (this.game.ended) return
    this.paused = on
    this.dir = 0
    this.soft = false
    this.sound.suspend(on)
  }

  private settle(distance: number) {
    const g = this.game
    const p = g.piece!
    const cold = minHollow(g.placed)
    this.moves.push([p.rot, p.x, p.y])
    const r = place(g)
    this.sound.land(r.cells.length, distance)
    const now = this.now()
    const length = this.well.play(g, r, p.shape, distance, now)
    this.fall = this.lock = this.resets = 0
    this.soft = false // the next piece starts at its own pace
    this.sky.progress = nightProgress(g.placed)
    if (typeof navigator !== 'undefined' && navigator.vibrate && !this.sound.muted) navigator.vibrate(r.flights.length ? [12, 40, 24] : 8)

    if (r.flights.some((f) => f.scattered)) this.events.say(g.candles ? `Tower full. A candle melted the top. ${g.candles} left.` : 'Tower full. That was your last candle.')
    else if (minHollow(g.placed) !== cold) {
      this.events.say(`Colder now. A hollow needs ${minHollow(g.placed)} spaces to light.`)
      this.sound.colder()
    } else if (this.teach) {
      if (r.sealed.length) this.once('light', 'Trapped air lights up. Trap more before it flies.')
      if (r.flights.length) this.once('fly', 'Bigger hollows are worth far more.')
    }
    this.events.change(g)
    if (r.ended) {
      this.endAt = now + length + (r.ended === 'dawn' ? 2.2 : 0.9)
      this.sound.over(r.ended === 'dawn')
    }
  }

  private once(key: string, text: string) {
    if (this.said.has(key)) return
    this.said.add(key)
    this.events.say(text)
  }

  tick(now: number, dt: number) {
    this.sound.tick(this.game)
    if (this.endAt && now >= this.endAt) {
      this.endAt = 0
      this.events.over(this.game, this.moves)
      return
    }
    if (!this.ready(now)) return
    while (this.queued.length && this.ready(now)) this.queued.shift()!()
    if (!this.ready(now)) return

    if (this.dir) {
      this.held += dt
      if (this.held > HOLD_DELAY) {
        this.repeat += dt
        while (this.repeat > HOLD_RATE) {
          this.repeat -= HOLD_RATE
          if (this.set(moved(this.game, this.game.piece!, this.dir, 0))) this.sound.shift()
        }
      }
    }

    const under = moved(this.game, this.game.piece!, 0, 1)
    if (!under) {
      this.lock += dt * (this.soft ? 2.5 : 1)
      this.fall = 0
      if (this.lock >= LOCK_DELAY) this.settle(1)
      return
    }
    const natural = fallInterval(this.game.placed) / 1000
    const rate = this.soft ? Math.min(SOFT_RATE, natural) : natural
    this.fall += dt
    while (this.fall >= rate) {
      this.fall -= rate
      const next = moved(this.game, this.game.piece!, 0, 1)
      if (!next) break
      this.game.piece = next
      this.lock = 0
    }
  }
}
