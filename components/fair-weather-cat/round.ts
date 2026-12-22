// One ride in the browser: real time and one button around the fixed-step rules.
import { HOME } from '@/lib/fair-weather-cat/course'
import { Event, Game, STEP, newGame, step } from '@/lib/fair-weather-cat/engine'
import { Shot, Stage } from './stage'
import { Sound } from './sound'

export interface RoundEvents {
  say(text: string | null): void
  over(g: Game, changes: number[]): void
}

export class Round {
  game: Game
  changes: number[] = []
  paused = false
  shot: Shot
  private was: Shot
  private saved = 0
  private lastChange = 0
  private queue: boolean[] = []
  private down = false
  private slow = 0
  private endIn = -1
  private lesson = 0

  constructor(public seed: number, private stage: Stage, private sound: Sound, private events: RoundEvents, private teach: boolean, private touch: boolean) {
    this.game = newGame(seed)
    this.shot = this.was = this.snap()
    stage.reset()
    sound.reset()
  }

  private snap(): Shot { return { x: this.game.x, y: this.game.y, cx: this.game.cx, cy: this.game.cy } }

  press(on: boolean) {
    if (this.paused || on === this.down) return
    this.down = on
    // One change a step, in order, so the quickest tap is never lost.
    if (this.queue.length < 6) this.queue.push(on)
    else this.queue[this.queue.length - 1] = on
  }

  pause(on: boolean) {
    if (on) this.press(false)
    this.paused = on
    this.sound.suspend(on)
  }

  tick(dt: number) {
    const g = this.game
    if (this.endIn >= 0) {
      this.endIn -= dt
      if (this.endIn < 0) this.events.over(g, this.changes)
      return
    }
    if (this.paused || g.ended) return
    // A blink of slow motion when something lands well.
    if (this.slow > 0) { this.slow -= dt; dt *= 0.3 }
    this.saved += dt
    while (this.saved >= STEP && !g.ended) {
      this.saved -= STEP
      if (this.queue.length) {
        const next = this.queue.shift()!
        if (next !== g.held) {
          this.changes.push(g.t - this.lastChange)
          this.lastChange = g.t
          this.one(next)
          continue
        }
      }
      this.one(g.held)
    }
    const k = g.ended ? 1 : this.saved / STEP
    const now = this.snap()
    const jumped = Math.abs(now.cx - this.was.cx) > 1.2 // sprang back into the saddle: no smear
    const mix = (a: number, b: number) => a + (b - a) * k
    this.shot = { x: mix(this.was.x, now.x), y: mix(this.was.y, now.y), cx: jumped ? now.cx : mix(this.was.cx, now.cx), cy: jumped ? now.cy : mix(this.was.cy, now.cy) }
    if (this.teach) this.lessons()
  }

  private one(held: boolean) {
    const g = this.game
    this.was = this.snap()
    step(g, held)
    for (const e of g.events) this.happen(e)
  }

  private happen(e: Event) {
    const g = this.game
    this.stage.react(g, e)
    this.sound.react(g, e)
    if (e.type === 'catch' && e.goose && !this.stage.calm) this.slow = 0.07
    if (e.type === 'land' && e.points >= 200 && !this.stage.calm) this.slow = 0.13
    if (!this.sound.muted && typeof navigator !== 'undefined' && navigator.vibrate) {
      if (e.type === 'catch') navigator.vibrate(e.goose ? 22 : 10)
      if (e.type === 'land' && e.points) navigator.vibrate([10, 30, 16])
      if (e.type === 'balk' || e.type === 'yowl') navigator.vibrate(45)
    }
    if (e.type === 'soaked') this.endIn = 3
    if (e.type === 'shelter') this.endIn = 2.9
    if (this.teach) {
      if (e.type === 'jump' && this.lesson === 0) { this.lesson = 1; this.events.say(null) }
      if (e.type === 'leap' && this.lesson <= 1) { this.lesson = 2; this.events.say(this.touch ? 'Keep holding to float. Let go to drop back on.' : 'Hold to float. Let go to drop back on.') }
      if (e.type === 'land' && this.lesson === 2) { this.lesson = 3; this.events.say(e.points ? 'Her birds times his clover. Now a fence: he needs her for those.' : 'He only jumps fences with her aboard.') }
      if (e.type === 'balk' && g.cat !== 'ride') this.events.say('He won’t jump without her.')
    }
  }

  private lessons() {
    const g = this.game
    const next = g.items.find((i, k) => !g.gone[k] && i.x > g.x + 1)
    if (this.lesson === 0 && g.x > 9) this.events.say(this.touch ? 'Tap to jump' : 'Space or click to jump')
    else if (this.lesson === 1 && !g.air && next && (next.kind === 'swallow' || next.kind === 'clover') && next.x - g.x < 13) this.events.say('Now twice, quickly. She’ll leave without him.')
  }

  progress() { return Math.min(1, this.game.x / HOME) }
}
