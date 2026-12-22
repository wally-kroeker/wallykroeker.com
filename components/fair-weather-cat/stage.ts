// The camera, the cast and the slapstick. Reads the game, never changes it.
import { Event, Game } from '@/lib/fair-weather-cat/engine'
import { HORSE } from '@/lib/fair-weather-cat/tuning'
import { Cat, PoseName } from './cat'
import { Horse, HorseLook } from './horse'
import { Ctx, INK, P, Spring, clamp, dot, ease, group, mix } from './rig'
import { Scenery, View } from './scenery'
import { clover, fence, goose, puddle, swallow } from './things'

interface Bit { kind: 'dust' | 'drop' | 'feather' | 'leaf' | 'spark'; x: number; y: number; vx: number; vy: number; r: number; age: number; life: number; col: string; a: number }
interface Pop { text: string; x: number; y: number; age: number; size: number; col: string; life: number }
interface Hit { at: number; vx: number; vy: number; x: number; y: number }

/** Two steps of the game, and how far between them we are. */
export interface Shot { x: number; y: number; cx: number; cy: number }

export class Stage {
  readonly scenery = new Scenery()
  readonly horse = new Horse()
  readonly cat = new Cat()
  font = 'sans-serif'
  calm = false
  /** Room taken by a panel at the bottom, in pixels, so the ending plays above it. */
  panel = 0
  /** True when the panel sits at the side instead, on wide screens. */
  aside = false
  /** Most pixels per point; lowered on machines that cannot keep up. */
  sharpness = 2
  private c: Ctx
  private v: View = { w: 1, h: 1, ppm: 40, ground: 1, camX: -3, dpr: 1 }
  private bits: Bit[] = []
  private pops: Pop[] = []
  private hits = new Map<number, Hit>()
  private now = 0
  private speed = 0
  private lookY = new Spring(0, 40, 13)
  private shake = 0
  private catY = new Spring(HORSE.back, 420, 26)
  private catOff: P = [0, 0]
  private yowl = 0
  private happy = 0
  private wet = 0
  private endX = 0
  private endV = 0
  private endT = 0
  private lastRail = new Map<number, number>()
  private tally = 0
  private spotlight = new Spring(0, 30, 11)

  constructor(private canvas: HTMLCanvasElement) { this.c = canvas.getContext('2d')! }

  resize(w: number, h: number) {
    const dpr = Math.min(this.sharpness, window.devicePixelRatio || 1)
    this.canvas.width = Math.round(w * dpr)
    this.canvas.height = Math.round(h * dpr)
    const metres = clamp(9 + (w / h) * 7.4, 12.4, 23)
    Object.assign(this.v, { w, h, dpr, ppm: w / metres, ground: h * (w < h ? 0.72 : 0.8) })
  }

  reset() {
    this.bits = []
    this.pops = []
    this.hits.clear()
    this.lastRail.clear()
    this.endT = this.endV = this.endX = this.yowl = this.happy = this.wet = 0
    this.catOff = [0, 0]
    this.catY.set(HORSE.back)
    this.speed = 0
  }

  private bit(kind: Bit['kind'], x: number, y: number, vx: number, vy: number, r: number, life: number, col: string) {
    if (this.bits.length < 260) this.bits.push({ kind, x, y, vx, vy, r, life, age: 0, col, a: Math.random() * 6 })
  }
  private burst(kind: Bit['kind'], n: number, x: number, y: number, power: number, r: number, col: string | string[], drift = 0) {
    for (let i = 0; i < (this.calm ? Math.ceil(n / 3) : n); i++) {
      const a = Math.random() * Math.PI
      const p = power * (0.4 + Math.random() * 0.8)
      this.bit(kind, x + (Math.random() - 0.5) * 0.5, y, Math.cos(a) * p + drift, Math.sin(a) * p, r * (0.6 + Math.random() * 0.8), 0.5 + Math.random() * 0.6, Array.isArray(col) ? col[i % col.length] : col)
    }
  }
  pop(text: string, x: number, y: number, size = 0.7, col = '#fff6e0', life = 1) { this.pops.push({ text, x, y, size, col, life, age: 0 }) }

  react(g: Game, e: Event) {
    const drift = g.v * 0.7
    switch (e.type) {
      case 'jump': this.burst('dust', 9, g.x - 0.8, 0.1, 2.4, 0.24, '#ecc9a0', drift * 0.4); break
      case 'thud': this.horse.thud(2.6); this.shake = Math.max(this.shake, 0.09); this.burst('dust', 12, g.x + 0.3, 0.1, 3, 0.26, '#ecc9a0', drift * 0.5); break
      case 'leap': this.horse.thud(1.7); this.cat.thump(-5); this.burst('dust', 4, g.cx, g.cy, 2, 0.14, '#fff6e0', drift); break
      case 'hop': this.cat.thump(-4); break
      case 'splat': this.cat.thump(9); this.burst('dust', 12, g.cx, 0.1, 3, 0.2, '#ecc9a0', drift * 0.5); if (this.tally && !this.pops.length) this.pop('oh.', g.cx, 1.9, 0.6); break
      case 'balk': this.shake = 0.2; this.burst('dust', 16, g.x + 0.9, 0.1, 3.4, 0.3, '#ecc9a0', 5); this.pop(g.cat === 'ride' ? 'no.' : 'not without her.', g.x + 1.3, 3.2, 0.62, '#fff6e0', 1.3); this.catOff = g.cat === 'ride' ? [1.05, 0.2] : this.catOff; break
      case 'scramble': this.burst('dust', 8, g.x, 0.1, 3, 0.2, '#ecc9a0'); break
      case 'yowl': this.yowl = 0.75; this.cat.thump(-6); this.splash(g.x + 0.6, drift, 24); break
      case 'land': {
        this.cat.thump(5)
        this.horse.thud(1.6)
        this.catOff = e.grab ? (e.grab > 0 ? [1.0, 0.12] : [-1.25, -0.5]) : [g.cx - g.x, 0]
        this.catY.set(g.cy)
        if (e.points) {
          this.pop(`+${e.points}`, g.x + 0.2, 3.4, clamp(0.7 + e.points / 700, 0.7, 1.5), '#ffe15a', 1.3)
          this.burst('spark', Math.min(26, 6 + e.points / 30), g.x, 2.2, 5, 0.12, ['#ffe15a', '#fff6e0', '#f07fae'], drift)
        }
        if (e.neat && (e.points || !e.grab) && e.caught) this.pop('purr-fect', g.x + 0.2, 4.3, 0.42, '#fff6e0', 1)
        break
      }
      case 'catch': {
        const it = g.items[e.item]
        this.hits.set(e.item, { at: this.now, x: it.x, y: it.y, vx: g.v * 0.9 + 3, vy: e.goose ? -2 : 3 })
        this.burst('feather', e.goose ? 12 : 6, it.x, it.y, 3.4, e.goose ? 0.17 : 0.12, e.goose ? ['#a78263', '#f4e6d2', '#6d5140'] : ['#2f55b8', '#fff3dc'], drift * 0.6)
        this.cat.thump(-3.5)
        if (e.goose) this.shake = Math.max(this.shake, 0.08)
        break
      }
      case 'treat': {
        const it = g.items[e.item]
        this.hits.set(e.item, { at: this.now, x: it.x, y: 0, vx: 0, vy: 0 })
        if (e.puddle) { this.happy = 1; this.splash(it.x, drift, 22) } else this.burst('leaf', 9, it.x, 0.4, 3.4, 0.11, ['#63b054', '#f07fae', '#ffc4da'], drift * 0.6)
        break
      }
      case 'knock': this.lastRail.set(e.item, this.now); this.shake = 0.08; break
      case 'soaked': case 'shelter': this.endX = 0; this.endV = g.v; this.endT = 0.0001; break
    }
  }

  private splash(x: number, drift: number, n: number) {
    this.burst('drop', n, x, 0.15, 7, 0.13, ['#5aa9e6', '#bfe4ff', '#8cc8f5'], drift * 0.5)
  }

  draw(g: Game, s: Shot, idle: boolean, dt: number, now: number) {
    const c = this.c
    const v = this.v
    this.now = now
    const over = g.ended
    if (over) {
      this.endT += dt
      this.endV = Math.max(0, this.endV - dt * (over === 'home' ? 11 : 9))
      this.endX += this.endV * dt
    }
    const hx = s.x + this.endX
    // A ride can end in the middle of a jump; he still has to come down.
    const hy = over ? Math.max(0, s.y - 9 * this.endT * this.endT) : s.y
    const still = idle || (!!over && this.endV <= 0)
    this.happy = Math.max(over === 'soaked' && still ? 1 : 0, this.happy - dt * 1.4)
    this.yowl = Math.max(0, this.yowl - dt)
    const raining = s.cx < g.rain
    this.wet = clamp(this.wet + ((raining && !idle) || over === 'soaked' ? dt * 0.9 : -dt * 0.12))

    // Camera: he sits a third of the way in and surges forward when he runs hard.
    this.speed += ((still ? 0 : g.v) - this.speed) * Math.min(1, dt * 2.5)
    this.spotlight.to(over || idle ? 1 : 0, dt)
    const wideView = v.w > v.h
    const at = mix(wideView ? 0.25 : 0.235, wideView ? (this.aside ? 0.3 : 0.44) : 0.46, clamp(this.spotlight.x))
    const metres = v.w / v.ppm
    v.camX = hx - metres * at - (still ? 0 : (this.speed - 11) * 0.09)
    // Look up when she goes higher than the screen, down when a panel covers the road.
    const high = over ? 0 : Math.max(0, s.cy + 1.7 - (v.ground - 72) / v.ppm)
    this.lookY.to(over ? this.panel * 0.62 : -Math.min(high * v.ppm, v.h * 0.32), dt)
    const lift = Math.min(this.lookY.x, v.ground * 0.45)

    this.shake *= Math.pow(0.0008, dt)
    const sh = this.calm ? 0 : this.shake * v.ppm
    c.setTransform(v.dpr, 0, 0, v.dpr, 0, 0)
    c.fillStyle = '#3f9fd0'
    c.fillRect(0, 0, v.w, v.h)
    c.save()
    c.translate((Math.random() - 0.5) * sh, (Math.random() - 0.5) * sh - lift)
    this.scenery.back(c, v, hx, idle ? 38 : Math.max(0, hx - g.rain), now, dt)
    this.scenery.barn(c, v)

    // World space from here: metres, y up.
    c.save()
    c.translate(0, v.ground)
    c.scale(v.ppm, -v.ppm)
    c.translate(-v.camX, 0)
    const left = v.camX - 2
    const right = v.camX + metres + 2
    const fences: number[] = []
    for (let i = 0; i < g.items.length; i++) {
      const it = g.items[i]
      if (it.x < left - 6 || it.x > right) continue
      const hit = this.hits.get(i)
      if (it.kind === 'clover') clover(c, it.x, !!hit, now)
      else if (it.kind === 'puddle') puddle(c, it.x, it.w, now, hit ? now - hit.at : 9)
      else if (it.kind === 'fence') { fences.push(i); fence(c, it.x, it.w, this.railDown(i, g)) }
      else if (!hit) {
        if (it.kind === 'goose') goose(c, it.x, it.y, now, 0)
        else swallow(c, it.x, it.y, now)
      }
    }

    // Shadows. Hers is the one to watch when she is up there.
    c.fillStyle = 'rgba(42,24,54,0.3)'
    const hs = 1 - clamp(hy / 6)
    c.fill(dot(hx, -0.02, 1.35 * hs, 0.17 * hs))
    const aloft = g.cat === 'fly' && !over
    if (aloft) {
      const near = 1 - clamp(s.cy / 14)
      const lined = Math.abs(s.cx - s.x) < 1.45
      c.fillStyle = 'rgba(42,24,54,0.42)'
      c.fill(dot(s.cx, -0.05, 0.62 * near + 0.1, 0.13))
      // A dotted plumb line from her to the road: solid ends when he is underneath.
      c.fillStyle = lined ? 'rgba(255,246,224,0.95)' : 'rgba(42,24,54,0.5)'
      const foot = lined ? s.y + 2.0 : 0.25
      for (let y = s.cy - 0.35; y > foot; y -= 0.42) c.fill(dot(s.cx, y, lined ? 0.055 : 0.04))
    }

    const L: HorseLook = {
      x: hx, y: hy, vy: over ? -4 : g.vy, v: over ? this.endV : g.v, air: over ? hy > 0 : g.air, balk: !over && g.balk > 0, stand: still && hy === 0,
      eating: (!over && g.eating > 0) || (idle && Math.sin(now * 0.5) > 0.1), happy: this.happy, wet: this.wet, ridden: g.cat === 'ride',
    }
    this.horse.advance(L, dt)
    const [look, pos] = this.cast(g, s, hx, still, idle, dt)
    const catLook = {
      x: pos[0], y: pos[1], vx: still ? 0 : g.cat === 'ride' ? g.v : g.cvx, vy: g.cat === 'ride' ? g.vy * 0.4 : g.cvy,
      pose: look, soak: over === 'soaked' ? 1 : g.soak, hunting: this.hunting(g, s), still, tilt: g.cat === 'ride' || over ? this.horse.tilt : 0,
    }
    const behind = g.cat === 'foot'
    if (behind && !over) this.cat.draw(c, catLook, dt, now)
    this.horse.draw(c, L, dt)
    if (!behind || over) this.cat.draw(c, catLook, dt, now)
    // Near posts stand in front of the pair.
    for (const i of fences) if (g.items[i].x < hx + 1) this.nearPost(c, g.items[i].x, g.items[i].w)

    for (const [i, h] of this.hits) {
      const it = g.items[i]
      const t = now - h.at
      if (it.kind !== 'swallow' && it.kind !== 'goose') continue
      if (t > 2.4) { continue }
      // Offended, but fine.
      const x = h.x + h.vx * t + (t > 0.5 ? (t - 0.5) * 4 : 0)
      const y = h.y + h.vy * t + (t > 0.4 ? (t - 0.4) ** 2 * 7 : 0)
      const spin = t < 0.6 ? t * -9 : 0
      if (it.kind === 'goose') goose(c, x, y, now * 1.6, t < 0.9 ? 1 : 0, spin * 0.5)
      else swallow(c, x, y, now * 1.5, spin)
    }
    this.particles(c, dt, still ? 0 : g.v, raining || over === 'soaked', pos)
    c.restore()

    this.scenery.fore(c, v, hx)
    this.words(c, g, s, aloft, dt)
    c.restore()
    const rainX = over === 'soaked' ? v.w * 1.4 : (g.rain - v.camX) * v.ppm
    this.scenery.rain(c, v, idle ? -9999 : over === 'home' ? Math.min(rainX, v.w * 0.16) : over === 'soaked' ? mix((s.cx - v.camX) * v.ppm, rainX, ease(this.endT / 1.4)) : rainX, now)
    if (over === 'soaked') {
      // Let the last joke be seen: the two of them again, over the gloom.
      c.save()
      c.globalAlpha = ease((this.endT - 0.5) / 0.8)
      c.translate(0, v.ground - lift)
      c.scale(v.ppm, -v.ppm)
      c.translate(-v.camX, 0)
      if (c.globalAlpha > 0.02) { this.horse.draw(c, L, 0); this.cat.draw(c, catLook, 0, now); this.drips(c, now) }
      c.restore()
    }
  }

  /** Water running off her chin and ears. */
  private drips(c: Ctx, now: number) {
    const [x, y] = this.cat.headAt
    for (let i = 0; i < 5; i++) {
      const t = (now * 0.8 + i * 0.37) % 1
      const d = dot(x - 0.4 + i * 0.2, y - 0.2 - t * t * 1.3, 0.045, 0.07)
      c.strokeStyle = INK
      c.lineWidth = 0.04
      c.stroke(d)
      c.fillStyle = '#bfe4ff'
      c.fill(d)
    }
  }

  private hunting(g: Game, s: Shot) {
    let best = 9
    for (let i = g.first; i < g.items.length; i++) {
      const it = g.items[i]
      if (it.x > s.cx + 9) break
      if ((it.kind === 'swallow' || it.kind === 'goose') && !g.gone[i] && it.x > s.cx) best = Math.min(best, it.x - s.cx)
    }
    return clamp((9 - best) / 5)
  }

  private cast(g: Game, s: Shot, hx: number, still: boolean, idle: boolean, dt: number): [PoseName, P] {
    const seat = this.horse.seat
    if (g.ended) {
      this.catY.to(seat[1], dt)
      return [g.ended === 'soaked' ? (still ? 'soaked' : 'yowl') : still ? 'asleep' : 'ride', [seat[0], seat[1]]]
    }
    if (g.cat === 'ride') {
      const stuck = g.cling > 0 || g.balk > 0
      const k = Math.pow(stuck ? 0.02 : 0.00002, dt)
      this.catOff = [this.catOff[0] * k, this.catOff[1] * k]
      // She rides a beat behind him, so his gallop throws her about a little.
      const y = this.catY.to(seat[1], dt)
      const p: P = [seat[0] + this.catOff[0], Math.max(seat[1] - 0.04, Math.min(seat[1] + 0.3, y)) + this.catOff[1]]
      if (idle) return [Math.sin(this.now * 0.45) > -0.2 ? 'wash' : 'sit', p]
      if (stuck && Math.abs(this.catOff[0]) > 0.25) return ['hang', p]
      if (this.yowl > 0) return ['yowl', p]
      return [g.air ? 'brace' : 'ride', p]
    }
    this.catY.set(s.cy)
    if (g.cat === 'fly') return [g.open ? 'open' : g.cvy > 1.5 ? 'leap' : 'drop', [s.cx, s.cy]]
    return [g.cvx > 0 ? 'run' : 'wash', [s.cx, s.cy]]
  }

  private railDown(i: number, g: Game) {
    if (g.gone[i] !== 2) return 0
    return ease(clamp((this.now - (this.lastRail.get(i) ?? 0)) / 0.28))
  }

  private nearPost(c: Ctx, x: number, h: number) {
    const p = x - 0.3
    const shape = new Path2D()
    shape.roundRect(p - 0.1, -0.5, 0.2, h + 0.18, 0.07)
    group(c, [[shape, '#fff6e4']])
    c.fillStyle = '#e2372f'
    c.fillRect(p - 0.09, -0.5 + h * 0.62, 0.18, 0.16)
  }

  private hoof = 0
  private particles(c: Ctx, dt: number, speed: number, raining: boolean, cat: P) {
    if (speed > 4 && (this.hoof += dt * speed) > 2.1) {
      this.hoof = 0
      this.bit('dust', this.horse.seat[0] - 1.1, 0.12, speed * 0.25, 0.8, 0.2, 0.55, '#ecc9a0')
    }
    if (this.wet > 0.3 && Math.random() < dt * 9) this.bit('drop', cat[0] + (Math.random() - 0.5) * 0.7, cat[1] + 0.3, speed * 0.6, 0, 0.07, 0.6, '#bfe4ff')
    if (raining && !this.calm) for (let i = 0; i < 2; i++) this.bit('drop', this.v.camX + Math.random() * (cat[0] + 2 - this.v.camX), 0.05, 0, 1.8, 0.06, 0.25, '#dfeaff')
    c.lineJoin = 'round'
    this.bits = this.bits.filter((b) => (b.age += dt) < b.life)
    for (const b of this.bits) {
      const t = b.age / b.life
      const light = b.kind === 'feather' || b.kind === 'leaf'
      b.vy -= (b.kind === 'dust' ? -0.6 : light ? 5 : 16) * dt
      const drag = Math.pow(light || b.kind === 'dust' ? 0.06 : 0.6, dt)
      b.vx *= drag
      if (light) b.vy = Math.max(b.vy, -1.3)
      b.x += b.vx * dt
      b.y = Math.max(0.02, b.y + b.vy * dt)
      c.globalAlpha = b.kind === 'dust' ? (1 - t) * 0.75 : clamp((1 - t) * 3)
      const r = b.r * (b.kind === 'dust' ? 0.6 + t * 1.2 : 1)
      const shape = light ? dot(b.x, b.y, r * 1.5, r * 0.55, b.a + b.age * 5) : b.kind === 'spark' ? star(b.x, b.y, r * 1.5, b.a) : dot(b.x, b.y, r)
      if (b.kind !== 'dust') { c.strokeStyle = INK; c.lineWidth = 0.05; c.stroke(shape) }
      c.fillStyle = b.col
      c.fill(shape)
    }
    c.globalAlpha = 1
  }

  private text(c: Ctx, t: string, x: number, y: number, size: number, col: string, align: CanvasTextAlign = 'center') {
    c.font = `${size}px ${this.font}`
    c.textAlign = align
    c.textBaseline = 'middle'
    c.lineJoin = 'round'
    c.strokeStyle = INK
    c.lineWidth = Math.max(4, size * 0.24)
    c.strokeText(t, x, y)
    c.fillStyle = col
    c.fillText(t, x, y)
  }

  private words(c: Ctx, g: Game, s: Shot, aloft: boolean, dt: number) {
    const v = this.v
    const unit = Math.max(v.ppm, 34)
    const px = (x: number, y: number): P => [(x - v.camX) * v.ppm, v.ground - y * v.ppm]
    // What this flight is worth: her birds times his treats. The picture beside each number says whose it is.
    this.tally = aloft ? g.caught + g.treats : 0
    if (aloft && this.tally) {
      const size = unit * 0.66
      // Above her, or beside her when she is up against the top of the screen.
      const [cx, above] = px(s.cx, s.cy + 2.05)
      const y = Math.max(above, (v.w < v.h ? 150 : 72) + size * 0.6 + this.lookY.x)
      const x = y > above + 4 ? cx + unit * 3.1 : cx
      this.text(c, `${g.caught}`, x - size * 0.7, y, size, '#fff6e0')
      this.text(c, '×', x, y, size * 0.75, '#ffe15a')
      this.text(c, `${1 + g.treats}`, x + size * 0.7, y, size, '#ffc4da')
      c.save(); c.translate(x - size * 1.55, y); c.scale(unit * 0.62, -unit * 0.62); swallow(c, 0, 0, 0); c.restore()
      c.save(); c.translate(x + size * 1.6, y + size * 0.42); c.scale(unit * 0.62, -unit * 0.62); clover(c, 0, false, 0); c.restore()
    }
    this.pops = this.pops.filter((p) => (p.age += dt) < p.life)
    for (const p of this.pops) {
      const t = p.age / p.life
      const grow = p.age < 0.12 ? 0.5 + p.age / 0.12 * 0.65 : 1.15 - Math.min(0.15, (p.age - 0.12) * 1.5)
      const [, y] = px(0, p.y + (this.calm ? 0 : t * 0.9))
      c.globalAlpha = clamp((1 - t) * 4)
      // Words ride along with the horse, or they would be gone before anyone read them.
      c.font = `${unit * p.size}px ${this.font}`
      const half = c.measureText(p.text).width * 0.58 + 8
      this.text(c, p.text, clamp((s.x + 0.6 + (p.x - s.x) * 0.2 - v.camX) * v.ppm, half, v.w - half), y, unit * p.size * grow, p.col)
      c.globalAlpha = 1
    }
  }

}

const star = (x: number, y: number, r: number, a: number) => {
  const p = new Path2D()
  for (let i = 0; i < 10; i++) {
    const q = a + (i * Math.PI) / 5
    const R = i % 2 ? r * 0.5 : r
    p.lineTo(x + Math.cos(q) * R, y + Math.sin(q) * R)
  }
  p.closePath()
  return p
}
