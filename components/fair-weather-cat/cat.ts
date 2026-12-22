// Soup. White with black patches, very large pupils, and a firm position on water.
import { Chain, Ctx, INK, P, Spring, blob, clamp, dot, group, knee, limb, mix, ribbon, wave } from './rig'

const POSE = {
  // hips, chest, head, head tilt, two front paws, two back paws, tail lead, ears back, eyes open, pupils, mouth open, belly sail
  ride: [-0.2, 0.3, 0.1, 0.56, 0.24, 1.0, 0, 0.36, 0.1, 0.28, 0.04, 0.0, 0.03, -0.12, 0.0, -0.6, 0.7, 0, 1, 0.5, 0, 0],
  brace: [-0.26, 0.24, 0.12, 0.36, 0.36, 0.68, 0.1, 0.4, 0.06, 0.32, 0.0, -0.12, 0.0, -0.3, 0.0, -1, 0.15, 0.8, 1.2, 0.85, 0, 0],
  leap: [-0.36, 0.2, 0.18, 0.5, 0.45, 0.82, 0.45, 0.82, 0.98, 0.7, 0.84, -0.86, -0.16, -0.74, -0.26, -0.8, -0.5, 0.25, 1.15, 0.9, 0, 0],
  open: [-0.3, 0.42, 0.24, 0.5, 0.56, 0.74, 0.05, 0.8, 1.2, 0.84, -0.1, -0.74, 1.08, -0.86, -0.08, -1, 0.35, 0.35, 1.2, 0.8, 0.5, 1],
  drop: [-0.24, 0.5, 0.14, 0.42, 0.38, 0.6, -0.3, 0.42, -0.06, 0.24, -0.12, -0.1, 0.02, -0.26, -0.02, -0.3, 1.1, 0.5, 1.1, 0.95, 0, 0],
  run: [-0.36, 0.42, 0.22, 0.44, 0.52, 0.72, -0.05, 0.4, 0, 0.3, 0, -0.4, 0, -0.5, 0, -1, 0.35, 0.8, 1.15, 0.6, 0.3, 0],
  wash: [-0.16, 0.26, 0.06, 0.5, 0.2, 0.86, -0.35, 0.36, 0.72, 0.14, 0.0, 0.1, 0.03, -0.02, 0.0, -0.9, -0.1, 0.1, 0.18, 0.3, 0, 0],
  sit: [-0.16, 0.28, 0.08, 0.58, 0.18, 1.04, 0, 0.2, 0.0, 0.1, 0.0, 0.06, 0.02, -0.06, 0.0, -0.8, 0.0, 0, 1, 0.4, 0, 0],
  hang: [-0.1, -0.28, 0.02, 0.12, 0.12, 0.56, 0.35, 0.3, 0.5, 0.1, 0.52, -0.2, -0.75, 0.06, -0.8, -0.4, -0.8, 0.9, 1.35, 0.35, 0.8, 0],
  yowl: [-0.22, 0.34, 0.04, 0.66, 0.1, 1.12, 0.35, 0.44, 0.7, 0.2, 0.66, 0.06, 0.02, -0.26, 0.02, -0.3, 1.2, 1, 1.4, 0.25, 1, 0],
  soaked: [-0.18, 0.24, 0.05, 0.46, 0.16, 0.84, -0.12, 0.18, 0.0, 0.08, 0.0, 0.04, 0.02, -0.08, 0.0, -0.9, -0.5, 0.75, 0.62, 0.35, 0, 0],
  asleep: [-0.2, 0.22, 0.12, 0.22, 0.3, 0.36, -0.3, 0.42, 0.06, 0.32, 0.04, 0.0, 0.03, -0.12, 0.02, -0.7, -0.3, 0.15, 0, 0.3, 0, 0],
} satisfies Record<string, number[]>
export type PoseName = keyof typeof POSE

const FUR = '#fffaf0'
const SHADE = '#d5cbdc'
const PATCH = '#33263f'
const PINK = '#f49aa8'
const EYE = '#c9e04a'

export interface CatLook {
  x: number; y: number; vx: number; vy: number
  pose: PoseName
  soak: number
  hunting: number // how interesting the nearest bird is
  still: boolean
  tilt: number
}

export class Cat {
  private s = POSE.ride.map((v) => new Spring(v, 330, 24))
  private tail = new Chain(7, 0.135)
  private scarf = new Chain(4, 0.11)
  private roll = new Spring(0, 160, 14)
  private squash = new Spring(0, 380, 17)
  private t = 0
  private stride = 0
  private blink = 1.6
  private twitch = 0
  /** Set each frame for effects to use. */
  headAt: P = [0, 2.7]

  thump(hard: number) { this.squash.v -= hard }
  snap(pose: PoseName) { POSE[pose].forEach((v, i) => this.s[i].set(v)); this.roll.set(0) }

  draw(c: Ctx, k: CatLook, dt: number, time: number) {
    this.t += dt
    if ((this.blink -= dt) < -0.13) { this.blink = 1.2 + Math.random() * 3.5; this.twitch = 0.3 }
    this.twitch = Math.max(0, this.twitch - dt)
    const target = POSE[k.pose]
    const v = this.s.map((sp, i) => sp.to(target[i], dt))
    this.squash.to(0, dt)
    const flying = k.pose === 'leap' || k.pose === 'open' || k.pose === 'drop'
    this.roll.to(k.tilt + (k.pose === 'open' ? 0.05 + Math.sin(time * 5) * 0.05 : k.pose === 'leap' ? clamp(k.vy * 0.035, -0.3, 0.42) : k.pose === 'drop' ? -0.14 : 0), dt)

    if (k.pose === 'run') {
      this.stride = (this.stride + dt * 4.6) % 1
      const f = (o: number): P => [Math.cos((this.stride + o) * 6.283) * 0.36, Math.max(0, Math.sin((this.stride + o) * 6.283)) * 0.3]
      ;[[7, 0.3, 0], [9, 0.28, 0.12], [11, -0.36, 0.5], [13, -0.34, 0.62]].forEach(([i, bx, o]) => {
        const q = f(o)
        v[i] = bx + q[0]
        v[i + 1] = q[1]
      })
      v[1] += wave(this.stride) * 0.06
      v[3] += wave(this.stride + 0.4) * 0.07
    }
    if (k.pose === 'wash') { const lick = Math.sin(time * 9); v[7] += lick * 0.05; v[8] += lick * 0.08; v[5] += lick * 0.02 }
    if (k.pose === 'hang' || k.pose === 'yowl') { v[11] += Math.sin(time * 34) * 0.12; v[13] -= Math.sin(time * 34) * 0.12 }
    if (k.pose === 'asleep') { const br = Math.sin(time * 1.9) * 0.015; v[1] += br; v[3] += br; v[5] += br * 0.5 }

    const [hx, hy, cx, cy, nx, ny, tilt, f1x, f1y, f2x, f2y, b1x, b1y, b2x, b2y, tx, ty, ears, eyes, pupils, mouth, sail] = v
    const wet = clamp(k.soak * 1.15)
    const fat = 1 - wet * 0.42
    const sq = 1 + this.squash.x
    const wide = 1 / Math.sqrt(clamp(sq, 0.5, 1.6))
    const ro = this.roll.x
    const co = Math.cos(ro)
    const si = Math.sin(ro)
    // Rolls about her middle when she is in the air, about her seat when she is not.
    const mid = flying ? 0.4 : 0
    const at = (x: number, y: number): P => {
      const X = x * wide
      const Y = y * sq - mid
      return [k.x + X * co - Y * si, k.y + mid + X * si + Y * co]
    }

    const hip = at(hx, hy)
    const chest = at(cx, cy)
    const rHip = 0.265 * fat
    const rChest = 0.22 * fat
    const back = at((hx + cx) / 2 - 0.04, (hy + cy) / 2 + 0.05 + (k.pose === 'brace' || k.pose === 'drop' ? 0.09 : 0))

    const wind = k.still ? Math.sin(time * 1.7) * 3 : -k.vx * 1.9 + Math.sin(time * 13) * 5
    const lift = flying ? -k.vy * 1.6 : 0
    const puff = k.pose === 'yowl' || k.pose === 'hang' ? 1.9 : 1
    this.tail.step(at(hx - 0.2, hy + 0.02), [tx + Math.sin(time * 2.6) * 0.2, ty + Math.cos(time * 2.1) * 0.12], wind * 0.5, 9 + wet * 22 - lift, dt, 0.88)

    const leg = (from: P, px: number, py: number, back: boolean): [Path2D, string][] => {
      const j = knee(from, at(px, py + 0.05), 0.3 + sail * 0.1, 0.3 + sail * 0.1, back ? -1 : 1)
      const w = 0.4 + 0.6 * fat
      return [[limb(from, (back ? 0.17 : 0.11) * w, j.knee, 0.09 * w), FUR], [limb(j.knee, 0.088 * w, j.foot, 0.075 * w), FUR], [dot(j.foot[0] + 0.025, j.foot[1], 0.1 * w, 0.08 * w), FUR]]
    }
    const shade = (parts: [Path2D, string][]): [Path2D, string][] => parts.map(([p]) => [p, SHADE])
    const shoulder = at(cx + 0.02, cy - 0.06)
    const rump = at(hx - 0.02, hy - 0.05)

    const line = 0.05
    group(c, [[ribbon(this.tail.pts, (t) => (0.075 + (puff - 1) * 0.07 * Math.sin(t * 3)) * (1 - wet * 0.45) * (t > 0.9 ? 0.8 : 1)), PATCH]], line)
    group(c, [...shade(leg(rump, b2x, b2y, true)), ...shade(leg(shoulder, f2x, f2y, false))], line)

    if (sail > 0.05) {
      // The great white underside, spread between all four paws like a tea towel on a line.
      const flap = Math.sin(time * 26) * 0.03 * sail
      const m = (a: P, b: P, t: number): P => [mix(a[0], b[0], t), mix(a[1], b[1], t)]
      const heart = at((hx + cx) / 2, (hy + cy) / 2)
      const paws = [at(f1x, f1y), at(f2x, f2y), at(b2x, b2y), at(b1x, b1y)].map((p) => m(heart, p, 0.3 + 0.66 * clamp(sail)))
      const edge: P[] = []
      paws.forEach((p, i) => {
        const q = paws[(i + 1) % 4]
        const between = m(p, q, 0.5)
        edge.push(p, m(between, heart, 0.16 + flap * (i % 2 ? 4 : -4)))
      })
      group(c, [[blob(edge, 0.5), FUR]], line)
      c.fillStyle = '#ffe3d6'
      c.fill(dot(heart[0] - 0.02, heart[1] - 0.1, 0.24 * sail, 0.17 * sail, ro))
    }

    const nape = at(mix(cx, nx, 0.6), mix(cy, ny, 0.6))
    const torso = blob([
      [hip[0] - rHip, hip[1]], [hip[0] - rHip * 0.55, hip[1] + rHip * 0.85], [back[0], back[1] + rHip * 0.92],
      [chest[0] - 0.02, chest[1] + rChest], [chest[0] + rChest, chest[1]], [chest[0] + rChest * 0.5, chest[1] - rChest * 0.9],
      [back[0] + 0.1, back[1] - rHip * 0.95], [hip[0], hip[1] - rHip * 0.95], [hip[0] - rHip * 0.8, hip[1] - rHip * 0.6],
    ], 0.55)
    group(c, [...leg(rump, b1x, b1y, true), [torso, FUR], [limb(chest, rChest * 0.9, nape, 0.17 * fat), FUR], ...leg(shoulder, f1x, f1y, false)], line * (1 - clamp(sail)) + 0.002)
    c.save()
    c.clip(torso)
    c.fillStyle = PATCH
    c.fill(dot(back[0] - 0.12, back[1] + 0.17, 0.24 * fat, 0.18 * fat, ro + 0.3))
    c.restore()
    if (wet > 0.35) this.strands(c, [hip[0] - rHip * 0.6, hip[1] - rHip], [chest[0] + 0.1, chest[1] - rChest], wet)

    // The scarf goes behind the head and out into the wind.
    const collar = at(mix(cx, nx, 0.42), mix(cy, ny, 0.42))
    this.scarf.step([collar[0] - 0.12, collar[1] + 0.02], [-1, 0.2], wind * 0.9, 10 + wet * 25 - lift, dt, 0.85)
    group(c, [[ribbon(this.scarf.pts, (t) => 0.045 + t * 0.06), '#e2372f'], [limb([collar[0] - 0.15, collar[1] + 0.03], 0.07, [collar[0] + 0.16, collar[1] - 0.03], 0.07), '#e2372f']], 0.04)

    this.drawHead(c, at(nx, ny), tilt + ro * 0.6, { ears, eyes: this.blink < 0 && k.pose !== 'yowl' ? 0.05 : eyes, pupils: mix(pupils, 1, k.hunting), mouth, wet, pose: k.pose, look: k.hunting })
  }

  // Fur in wet points.
  private strands(c: Ctx, a: P, b: P, wet: number) {
    c.strokeStyle = INK
    c.lineWidth = 0.035
    for (let i = 0; i < 3; i++) {
      const x = mix(a[0], b[0], i / 2)
      const y = mix(a[1], b[1], i / 2) + 0.16
      c.beginPath()
      c.moveTo(x - 0.03, y)
      c.lineTo(x, y - 0.1 * wet)
      c.lineTo(x + 0.03, y)
      c.stroke()
    }
  }

  private drawHead(c: Ctx, o: P, a: number, f: { ears: number; eyes: number; pupils: number; mouth: number; wet: number; pose: PoseName; look: number }) {
    this.headAt = o
    const co = Math.cos(a)
    const si = Math.sin(a)
    const h = (x: number, y: number): P => [o[0] + x * co - y * si, o[1] + x * si + y * co]
    const cheek = 1 - f.wet * 0.2
    const ear = (side: number): [Path2D, string][] => {
      // Up when pleased, sideways when not, and an occasional flick.
      const flick = side > 0 ? Math.sin(this.twitch * 40) * this.twitch * 0.6 : 0
      const lean = side * 0.32 + f.ears * (side > 0 ? 0.75 : 0.95) * (side > 0 ? 1 : -1) + flick
      const root = h(side * 0.2 + 0.01, 0.17 - f.ears * 0.04)
      const d = a + Math.PI / 2 - lean
      const q = (l: number, w: number): P => [root[0] + Math.cos(d) * l - Math.sin(d) * w, root[1] + Math.sin(d) * l + Math.cos(d) * w]
      return [[blob([q(-0.06, 0.13), q(0.12, 0.1), q(0.3, 0.0), q(0.12, -0.1), q(-0.06, -0.13)], 0.28), side < 0 ? PATCH : FUR], [blob([q(0.0, 0.06), q(0.1, 0.05), q(0.2, 0), q(0.1, -0.05), q(0, -0.06)], 0.28), PINK]]
    }
    const skull = blob([h(0, 0.27), h(0.22, 0.21), h(0.35 * cheek, 0.02), h(0.3 * cheek, -0.16), h(0.12, -0.25), h(-0.1, -0.25), h(-0.3 * cheek, -0.16), h(-0.36 * cheek, 0.02), h(-0.22, 0.21)], 0.55)
    const tuft: [Path2D, string][] = f.wet > 0.4 ? [] : [
      [blob([h(-0.28, 0.0), h(-0.45, -0.1), h(-0.33, -0.1), h(-0.38, -0.21), h(-0.2, -0.19)], 0.2), FUR],
      [blob([h(0.28, 0.0), h(0.43, -0.1), h(0.32, -0.1), h(0.36, -0.2), h(0.2, -0.19)], 0.2), FUR]]
    group(c, [...ear(-1), ...ear(1), ...tuft, [skull, FUR]], 0.05)
    c.save()
    c.clip(skull)
    c.fillStyle = PATCH
    c.fill(blob([h(-0.4, 0.3), h(-0.02, 0.32), h(-0.04, 0.08), h(-0.12, -0.05), h(-0.4, -0.06)], 0.5))
    c.restore()

    // Face sits a little forward: she is looking where they are going, and slightly at you.
    const open = clamp(f.eyes, 0, 1.4)
    for (const s of [-1, 1]) {
      const e = h(0.055 + s * 0.135, 0.015)
      const rx = s > 0 ? 0.088 : 0.094
      if (open < 0.22) {
        c.strokeStyle = s < 0 ? FUR : INK
        c.lineWidth = 0.034
        c.beginPath()
        c.moveTo(...h(0.055 + s * 0.135 - 0.075, 0.02))
        c.quadraticCurveTo(...h(0.055 + s * 0.135, -0.05), ...h(0.055 + s * 0.135 + 0.075, 0.02))
        c.stroke()
        continue
      }
      const ry = 0.105 * Math.min(1.25, open)
      const white = dot(e[0], e[1], rx * (open > 1.25 ? 1.15 : 1), ry, a)
      c.fillStyle = EYE
      c.fill(white)
      c.strokeStyle = INK
      c.lineWidth = 0.03
      c.stroke(white)
      c.save()
      c.clip(white)
      c.fillStyle = INK
      const p = clamp(f.pupils, 0.2, 1)
      c.fill(dot(e[0] + 0.012 + f.look * 0.01, e[1] + f.look * 0.015, 0.018 + 0.052 * p, 0.05 + 0.034 * p, a))
      if (f.pose === 'soaked') { c.fillStyle = s < 0 ? PATCH : FUR; const q = h(0.055 + s * 0.15, 0.135); c.fill(dot(q[0], q[1], 0.16, 0.115, a - s * 0.22)) }
      c.fillStyle = '#fff'
      c.fill(dot(e[0] + 0.03, e[1] + 0.035, 0.022))
      c.restore()
    }
    const n = h(0.07, -0.085)
    c.fillStyle = PINK
    c.fill(blob([h(0.03, -0.065), h(0.11, -0.065), h(0.07, -0.11)], 0.4))
    c.strokeStyle = INK
    c.lineWidth = 0.026
    if (f.mouth > 0.25) {
      const m = blob([h(0.0, -0.13), h(0.14, -0.13), h(0.12, -0.14 - 0.12 * f.mouth), h(0.03, -0.14 - 0.12 * f.mouth)], 0.6)
      c.fillStyle = '#8c2440'
      c.fill(m)
      c.stroke(m)
      c.fillStyle = PINK
      c.fill(dot(...h(0.075, -0.13 - 0.1 * f.mouth), 0.04, 0.025 * f.mouth, a))
    } else {
      const sad = f.pose === 'soaked' ? -1 : 1
      c.beginPath()
      c.moveTo(...h(0.0, -0.145 + (sad < 0 ? -0.035 : 0)))
      c.quadraticCurveTo(...h(0.035, -0.17 + (sad < 0 ? 0.04 : 0)), n[0], n[1] - 0.045)
      c.quadraticCurveTo(...h(0.105, -0.17 + (sad < 0 ? 0.04 : 0)), ...h(0.14, -0.145 + (sad < 0 ? -0.035 : 0)))
      c.stroke()
      if (f.pose === 'wash') { c.fillStyle = PINK; c.fill(dot(...h(0.12, -0.17), 0.045, 0.06, a + 0.4)) }
    }
    c.strokeStyle = 'rgba(42,24,54,0.75)'
    c.lineWidth = 0.014
    const droop = f.wet * 0.13
    for (const s of [-1, 1]) for (const i of [-1, 0.4]) {
      c.beginPath()
      c.moveTo(...h(0.05 + s * 0.17, -0.1))
      c.quadraticCurveTo(...h(0.05 + s * 0.32, -0.09 + i * 0.03), ...h(0.04 + s * 0.48, -0.1 + i * 0.07 - droop))
      c.stroke()
    }
  }
}
