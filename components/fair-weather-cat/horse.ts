// Dumpling. A heavy horse with white socks, one expression, and no concerns.
import { Chain, Ctx, INK, P, Spring, blob, clamp, dot, ease, group, knee, limb, mix, mixP, ribbon, wave } from './rig'

export interface HorseLook {
  x: number; y: number; vy: number; v: number
  air: boolean
  balk: boolean
  eating: boolean
  stand: boolean
  happy: number // splashing about
  wet: number
  ridden: boolean
}

const COAT = '#b4502c'
const FAR = '#863822'
const SHEEN = '#cf6a3c'
const CREAM = '#fbe9c8'
const FARCREAM = '#d8bf9d'
const HOOF = '#4a3347'

// Where in the stride each hoof lands. Hind pair, then fore pair, then a moment with none on the ground.
const BEAT = { hindFar: 0, hindNear: 0.11, foreFar: 0.36, foreNear: 0.5 }
export const HOOFBEATS = Object.values(BEAT)

/** Strides a second. They lengthen as he speeds up, more than they quicken. */
export const strides = (v: number) => v / (2.2 + v * 0.2)

export class Horse {
  phase = 0
  /** Set each frame: where the cat sits, and how the saddle is tipped. */
  seat: P = [0, 1.75]
  tilt = 0
  mouth: P = [2, 2]
  private neck = new Spring(0.75, 120, 13)
  private head = new Spring(-0.6, 130, 12)
  private pitch = new Spring(0, 190, 17)
  private squat = new Spring(0, 260, 15)
  private tall = new Spring(0, 60, 14)
  private airy = new Spring(0, 260, 26)
  private ear = new Spring(0, 200, 14)
  private tail = new Chain(7, 0.2)
  private mane = Array.from({ length: 6 }, () => new Chain(4, 0.125))
  private chew = 0
  private t = 0
  private blink = 2

  thud(hard: number) { this.squat.v -= hard }

  advance(s: HorseLook, dt: number) {
    this.t += dt
    if ((this.blink -= dt) < -0.14) this.blink = 1.5 + Math.random() * 4
    if (!s.stand && !s.balk) this.phase = (this.phase + dt * strides(s.v) * (s.air ? 0.35 : 1)) % 1
    this.airy.to(s.air ? 1 : 0, dt)
    this.squat.to(0, dt)
    const run = s.stand || s.balk ? 0 : 1
    this.pitch.to(s.balk ? -0.2 : s.air ? clamp(s.vy * 0.03, -0.24, 0.3) : wave(this.phase + 0.03) * 0.075 * run, dt)
    const nod = wave(this.phase + 0.3) * 0.09 * run
    if (s.eating || this.chew > 0) this.chew = s.eating ? 0.9 : this.chew - dt
    this.neck.to(s.eating ? -0.5 : s.balk ? 1.25 : s.stand ? 0.85 + s.happy * 0.2 : s.air ? 0.72 : 0.62 + nod, dt)
    this.head.to(s.eating ? -0.75 : s.balk ? -0.1 : s.stand ? -0.72 : -0.5 - nod * 1.5 + s.happy * 0.55, dt)
    this.ear.to(s.balk ? -0.9 : s.happy > 0.1 ? 0.35 : s.ridden ? 0 : 0.2, dt)
  }

  draw(c: Ctx, s: HorseLook, dt: number) {
    const bob = s.stand ? Math.sin(this.t * 1.8) * 0.012 : s.balk || s.air ? 0 : wave(this.phase + 0.62) * 0.075
    const cy = 1.22 + bob + this.squat.x + this.tall.to(s.stand ? 0.13 : 0, dt)
    const pitch = this.pitch.x
    const co = Math.cos(pitch)
    const si = Math.sin(pitch)
    const at = (x: number, y: number): P => [s.x + x * co - y * si, s.y + cy + x * si + y * co]
    this.tilt = pitch
    this.seat = at(-0.02, 0.5)

    const air = clamp(this.airy.x)
    const rise = ease((s.vy + 5) / 10)
    const foot = (beat: number, hipX: number, fore: boolean): P => {
      if (s.stand) return [s.x + hipX + (fore ? 0.02 : -0.08) + (beat === BEAT.foreFar || beat === BEAT.hindFar ? 0.16 : 0), s.y]
      const u = (this.phase - beat + 1) % 1
      const stance = 0.26
      const far = 0.5 + s.v * 0.022
      let q: P
      if (u < stance) q = [mix(far, -far, u / stance) + hipX, 0]
      else {
        const w = (u - stance) / (1 - stance)
        q = [mix(-far, far * 1.05, ease(w)) + hipX, Math.sin(Math.PI * Math.pow(w, 0.8)) * (fore ? 0.62 : 0.5)]
      }
      if (s.balk) q = [hipX + (fore ? 0.62 : 0.55) + (beat === BEAT.foreNear || beat === BEAT.hindNear ? 0.1 : -0.06), 0]
      const lag = beat === BEAT.foreNear || beat === BEAT.hindNear ? 0 : 0.14
      const up: P = fore ? [hipX + 0.42 + lag, 0.62 - lag] : [hipX - 0.62 - lag, 0.18 + lag * 0.3]
      const down: P = fore ? [hipX + 0.62 - lag, 0.1 + lag] : [hipX + 0.2 - lag, 0.42]
      q = mixP(q, mixP(down, up, rise), air)
      return [s.x + q[0], s.y + q[1]]
    }

    const leg = (beat: number, fore: boolean, far: boolean) => {
      const hip = fore ? at(0.68, -0.2) : at(-0.7, -0.12)
      const target = foot(beat, fore ? 0.68 : -0.7, fore)
      const j = knee(hip, [target[0], target[1] + 0.17], 0.52, 0.56, fore ? 1 : -1)
      const a = Math.atan2(j.foot[1] - j.knee[1], j.foot[0] - j.knee[0])
      const coat = far ? FAR : COAT
      const sock = far ? FARCREAM : CREAM
      const along = (d: number, side: number): P => [j.foot[0] + Math.cos(a) * d - Math.sin(a) * side, j.foot[1] + Math.sin(a) * d + Math.cos(a) * side]
      const parts: [Path2D, string][] = [
        [blob([along(0.0, -0.13), along(0.0, 0.13), along(0.16, 0.17), along(0.17, -0.17)], 0.25), HOOF],
        [limb(hip, fore ? 0.26 : 0.36, j.knee, 0.14), coat],
        [limb(j.knee, 0.135, j.foot, 0.1), coat],
        // The feathers: a bell of long hair that swings over each hoof.
        [blob([along(-0.27, -0.1), along(-0.27, 0.1), along(-0.02, 0.2), along(0.1, 0.1), along(0.11, 0), along(0.1, -0.1), along(-0.02, -0.2)], 0.6), sock],
      ]
      return parts
    }

    const nA = this.neck.x + pitch
    const base = at(0.7, 0.18)
    const poll: P = [base[0] + Math.cos(nA) * 1.0, base[1] + Math.sin(nA) * 1.0]
    const crest = (t: number, up: number): P => {
      const arch = Math.sin(t * Math.PI) * 0.1
      return [mix(base[0], poll[0], t) - Math.sin(nA) * (up + arch), mix(base[1], poll[1], t) + Math.cos(nA) * (up + arch)]
    }
    const hA = this.head.x + pitch * 0.6
    const h = (x: number, y: number): P => [poll[0] + Math.cos(hA) * x - Math.sin(hA) * y, poll[1] + Math.sin(hA) * x + Math.cos(hA) * y]
    const munch = this.chew > 0 ? Math.sin(this.t * 22) * 0.035 : 0
    this.mouth = h(0.8, -0.2)

    const wind = s.stand ? Math.sin(this.t * 1.3) * 2.5 : -s.v * 2.2
    const damp = s.wet > 0.5 ? 0.8 : 0.9
    this.tail.step(at(-0.98, 0.32), s.stand ? [-0.25, -0.1] : [-0.75, 0.45 + s.happy * 0.5], wind, 14 + s.wet * 16, dt, damp)
    this.mane.forEach((m, i) => m.step(crest(0.16 + i * 0.165, 0.2), [-0.35, 0.28], wind, 13 + s.wet * 14, dt, damp))

    group(c, [...leg(BEAT.hindFar, false, true), ...leg(BEAT.foreFar, true, true)])
    group(c, [[ribbon(this.tail.pts, (t) => 0.07 + Math.sin(Math.min(1, t * 1.15) * Math.PI) * 0.15 * (1 - s.wet * 0.45)), CREAM]])
    // Far ear first, so the head covers its root.
    const ear = (x: number, fill: string, turn: number): [Path2D, string] => {
      const e = this.ear.x + turn
      const root = h(x, 0.1)
      const dir = hA + Math.PI / 2 + 0.25 - e
      const n: P = [Math.cos(dir), Math.sin(dir)]
      const q = (l: number, w: number): P => [root[0] + n[0] * l - n[1] * w, root[1] + n[1] * l + n[0] * w]
      return [blob([q(0, 0.09), q(0.2, 0.1), q(0.36, 0), q(0.2, -0.08), q(0, -0.09)], 0.7), fill]
    }
    group(c, [ear(0.12, FAR, -0.12)])

    const body = blob([at(0.6, 0.55), at(0.1, 0.45), at(-0.45, 0.53), at(-0.85, 0.45), at(-1.06, 0.1), at(-0.92, -0.28), at(-0.5, -0.4), at(0, -0.57), at(0.5, -0.5), at(0.92, -0.28), at(1.06, 0.1), at(0.9, 0.45)], 0.5)
    const neck = blob([crest(-0.2, 0.36), crest(0.3, 0.27), crest(0.75, 0.2), crest(1.04, 0.13), crest(1.05, -0.1), crest(0.7, -0.24), crest(0.25, -0.42), crest(-0.15, -0.5)], 0.5)
    const skull = blob([h(-0.1, 0.06), h(0.1, 0.2), h(0.34, 0.17), h(0.62, 0.1), h(0.84, 0.1), h(0.98, -0.02), h(0.95, -0.17), h(0.8, -0.2), h(0.55, -0.17), h(0.34, -0.25), h(0.1, -0.29), h(-0.08, -0.14)], 0.5)
    const jaw = blob([h(0.5, -0.12), h(0.86, -0.14), h(0.86, -0.27 + munch), h(0.7, -0.31 + munch), h(0.48, -0.24)], 0.5)
    const near = [...leg(BEAT.hindNear, false, false), ...leg(BEAT.foreNear, true, false)]
    const front: [Path2D, string][] = [[neck, COAT], [jaw, '#e9b9a4'], [skull, COAT], ear(0.0, COAT, 0)]
    group(c, [[body, COAT], ...near, ...front])
    // Light from ahead, where the weather is still good; legs and neck go back on top of the shading.
    c.save()
    c.clip(body)
    c.fillStyle = SHEEN
    c.fill(blob([at(0.62, 0.62), at(0.1, 0.52), at(-0.45, 0.62), at(-0.9, 0.5), at(-0.6, 0.3), at(0.1, 0.24), at(0.7, 0.36)], 0.5))
    c.fillStyle = 'rgba(60,16,40,0.2)'
    c.fill(blob([at(-0.5, -0.24), at(0, -0.36), at(0.5, -0.3), at(0.55, -0.8), at(-0.6, -0.8)], 0.5))
    c.restore()
    for (const [p, fill] of [...near, ...front]) { c.fillStyle = fill; c.fill(p) }

    // Blaze and muzzle.
    c.save()
    c.clip(skull)
    c.fillStyle = CREAM
    c.fill(blob([h(0.2, 0.3), h(0.4, 0.125), h(0.6, 0.03), h(0.74, 0.0), h(1.1, 0.12), h(0.7, 0.3)], 0.5))
    c.fillStyle = '#e9b9a4'
    c.fill(blob([h(0.76, 0.2), h(0.72, -0.04), h(0.8, -0.3), h(1.1, -0.2), h(1.1, 0.1)], 0.6))
    c.restore()
    c.fillStyle = INK
    c.fill(dot(...h(0.87, 0.0), 0.045, 0.03, hA + 0.5))
    c.strokeStyle = INK
    c.lineWidth = 0.035
    c.beginPath()
    c.moveTo(...h(0.94, -0.15))
    c.quadraticCurveTo(...h(0.8, -0.2 + munch * 0.4), ...h(0.66, -0.13 + (s.happy > 0.1 ? 0.09 : 0)))
    c.stroke()

    // The eye: mostly eyelid. Wide only when a fence turns up without warning.
    const e = h(0.4, 0.01)
    const wide = s.balk
    c.fillStyle = wide ? '#fff8ea' : INK
    c.fill(dot(e[0], e[1], wide ? 0.12 : 0.078, wide ? 0.13 : 0.092, hA))
    if (wide) { c.fillStyle = INK; c.fill(dot(e[0] + 0.02, e[1], 0.045)) }
    c.fillStyle = '#fff'
    c.fill(dot(e[0] + 0.025, e[1] + 0.03, 0.02))
    if (!wide) {
      const shut = this.blink < 0 || s.happy > 0.4 ? 1 : 0.42
      c.save()
      c.translate(e[0], e[1])
      c.rotate(hA + 0.12)
      c.fillStyle = FAR
      c.fillRect(-0.1, 0.09 - 0.19 * shut, 0.2, 0.19 * shut)
      c.restore()
      c.lineWidth = 0.03
      c.beginPath()
      const lid = 0.09 - 0.19 * shut
      c.moveTo(e[0] - 0.1, e[1] + lid - 0.005)
      c.lineTo(e[0] + 0.1, e[1] + lid + 0.01)
      c.stroke()
    }

    const hair = 1 - s.wet * 0.35
    group(c, [
      ...this.mane.map((m, i): [Path2D, string] => [ribbon(m.pts, (t) => (0.125 - i * 0.006) * hair * (1 - t * t * 0.85)), CREAM]),
      [blob([h(-0.08, 0.2), h(0.08, 0.28), h(0.25, 0.23), h(0.33, 0.13), h(0.19, 0.11), h(0.15, -0.02), h(0.04, 0.05)], 0.6), CREAM],
    ], 0.045)

    if (this.chew > 0) {
      const m = h(0.9, -0.2)
      c.strokeStyle = '#4f8a3a'
      c.lineWidth = 0.04
      for (let i = -1; i < 2; i++) {
        c.beginPath()
        c.moveTo(m[0], m[1])
        c.quadraticCurveTo(m[0] + 0.12, m[1] + i * 0.05, m[0] + 0.2, m[1] - 0.1 + i * 0.1 + munch * 2)
        c.stroke()
        c.fillStyle = '#e98bb0'
        c.fill(dot(m[0] + 0.21, m[1] - 0.1 + i * 0.1 + munch * 2, 0.05))
      }
    }
    // A blanket for the passenger.
    c.save()
    c.clip(body)
    const rug = blob([at(-0.42, 0.6), at(0.38, 0.6), at(0.42, 0.12), at(-0.4, 0.1)], 0.12)
    c.fillStyle = '#3a4c9c'
    c.fill(rug)
    c.fillStyle = '#ffd34f'
    c.fill(blob([at(-0.5, 0.24), at(0.5, 0.26), at(0.5, 0.2), at(-0.5, 0.18)], 0.1))
    c.strokeStyle = INK
    c.lineWidth = 0.05
    c.stroke(rug)
    c.restore()
    c.lineWidth = 0.055
    c.strokeStyle = INK
    c.beginPath()
    c.moveTo(...at(-0.42, 0.53))
    c.quadraticCurveTo(...at(0, 0.44), ...at(0.4, 0.51))
    c.stroke()
  }
}
