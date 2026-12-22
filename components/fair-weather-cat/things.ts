// Everything on the road and over it: rails, clover, puddles, swallows and geese.
import { Ctx, INK, P, blob, dot, group, limb } from './rig'

export function fence(c: Ctx, x: number, h: number, down: number) {
  // Seen slightly from the front, so there is a near post and a far post with the road between.
  const near: P = [x - 0.3, -0.5]
  const far: P = [x + 0.26, 0.36]
  const post = (p: P): [Path2D, string] => [blob([[p[0] - 0.1, p[1]], [p[0] + 0.1, p[1]], [p[0] + 0.1, p[1] + h + 0.1], [p[0], p[1] + h + 0.24], [p[0] - 0.1, p[1] + h + 0.1]], 0.12), '#fff6e4']
  const rail = (y: number, drop: number): [Path2D, string][] => {
    const a: P = [near[0], near[1] + Math.max(0.08, y - drop * (y + 0.6))]
    const b: P = [far[0], far[1] + y]
    return [[limb(a, 0.09, b, 0.075), '#fff6e4']]
  }
  group(c, [post(far)])
  group(c, [...rail(h * 0.45, 0), ...rail(h * 0.92, down)])
  group(c, [post(near)])
  // Red bands, for anyone who cannot tell white rails from a white road.
  for (const p of [near, far]) { c.fillStyle = '#e2372f'; c.fillRect(p[0] - 0.09, p[1] + h * 0.62, 0.18, 0.16) }
}

export function clover(c: Ctx, x: number, eaten: boolean, now: number) {
  const sway = Math.sin(now * 2.4 + x) * 0.05
  c.lineCap = 'round'
  if (eaten) {
    c.strokeStyle = INK
    for (const [w, col] of [[0.12, INK], [0.05, '#4f9a45']] as const) {
      c.lineWidth = w; c.strokeStyle = col
      for (const d of [-0.4, -0.12, 0.16, 0.42]) { c.beginPath(); c.moveTo(x + d, 0); c.lineTo(x + d * 1.1, 0.12); c.stroke() }
    }
    return
  }
  const parts: [Path2D, string][] = []
  const leaf = (px: number, py: number, r: number, col: string) => { for (let k = 0; k < 3; k++) { const a = Math.PI / 2 + (k - 1) * 1.9; parts.push([dot(px + Math.cos(a) * r * 0.85, py + Math.sin(a) * r * 0.75, r * 0.72, r * 0.62, a), col]) } }
  leaf(x - 0.5, 0.2, 0.2, '#4f9a45'); leaf(x + 0.5, 0.22, 0.2, '#4f9a45'); leaf(x + 0.05, 0.26, 0.24, '#63b054')
  const heads: P[] = [[x - 0.32 + sway, 0.62], [x + 0.12 + sway * 1.3, 0.8], [x + 0.46 + sway, 0.58]]
  for (const [w, col] of [[0.13, INK], [0.05, '#4f9a45']] as const) {
    c.lineWidth = w; c.strokeStyle = col
    for (const h of heads) { c.beginPath(); c.moveTo(h[0] - sway, 0.1); c.lineTo(...h); c.stroke() }
  }
  for (const h of heads) parts.push([dot(h[0], h[1], 0.17, 0.16), '#f07fae'])
  group(c, parts, 0.045)
  c.fillStyle = '#ffc4da'
  for (const h of heads) for (const [a, b] of [[-0.06, 0.05], [0.05, 0.07], [0, -0.02]]) c.fill(dot(h[0] + a, h[1] + b, 0.03))
}

export function puddle(c: Ctx, x: number, w: number, now: number, splashed: number) {
  const water = blob([[x - w, 0.02], [x - w * 0.5, 0.2], [x + w * 0.2, 0.16], [x + w * 0.75, 0.22], [x + w, 0], [x + w * 0.5, -0.24], [x - w * 0.3, -0.2]], 0.6)
  group(c, [[water, '#5aa9e6']], 0.05)
  c.save()
  c.clip(water)
  c.fillStyle = '#bfe4ff'
  c.fill(dot(x - w * 0.3, 0.07, w * 0.34, 0.045))
  c.fill(dot(x + w * 0.4, -0.06, w * 0.24, 0.035))
  c.strokeStyle = '#e9f7ff'
  c.lineWidth = 0.035
  for (let i = 0; i < 2; i++) {
    const t = splashed < 1.4 ? splashed / 1.4 : (now * 0.5 + i * 0.5) % 1
    c.globalAlpha = 1 - t
    c.stroke(dot(x + (i ? 0.5 : -0.4), 0, 0.15 + t * w * 0.8, (0.15 + t * w * 0.8) * 0.16))
  }
  c.restore()
}

export function swallow(c: Ctx, x: number, y: number, now: number, spin = 0) {
  c.save()
  c.translate(x, y + Math.sin(now * 4 + x) * 0.06)
  c.rotate(spin)
  const f = Math.sin(now * 17 + x * 3)
  const wing = (s: number): [Path2D, string] => [blob([[-0.12, 0.05], [0.16, 0.06], [0.42, 0.1 + f * 0.5 * s], [0.6, 0.02 + f * 0.72 * s], [0.2, -0.05]], 0.4), s > 0 ? '#2f55b8' : '#24408f']
  group(c, [wing(-0.7)], 0.045)
  group(c, [
    [blob([[0.26, 0.03], [0.75, 0.16], [0.5, 0.02], [0.78, -0.1], [0.26, -0.06]], 0.2), '#24408f'],
    [dot(0, 0, 0.33, 0.18), '#fff3dc'],
    [blob([[-0.36, 0.02], [-0.2, 0.17], [0.15, 0.17], [0.34, 0.04], [0.1, 0.03], [-0.15, 0.0]], 0.5), '#2f55b8'],
    [blob([[-0.34, 0.06], [-0.52, -0.01], [-0.33, -0.05]], 0.1), '#f2b33a'],
  ], 0.045)
  c.fillStyle = '#e8653a'
  c.fill(dot(-0.24, -0.05, 0.09, 0.07))
  c.fillStyle = '#fff'
  c.fill(dot(-0.21, 0.07, 0.045))
  c.fillStyle = INK
  c.fill(dot(-0.22, 0.07, 0.025))
  group(c, [wing(1)], 0.045)
  c.restore()
}

export function goose(c: Ctx, x: number, y: number, now: number, honk: number, spin = 0) {
  c.save()
  c.translate(x, y + Math.sin(now * 2.2 + x) * 0.08)
  c.rotate(spin)
  const f = Math.sin(now * 8 + x * 2)
  const wing = (s: number, col: string): [Path2D, string] => [blob([[-0.25, 0.12], [0.3, 0.14], [0.62, 0.2 + f * 0.75 * s], [0.45, 0.3 + f * 1.05 * s], [-0.02, 0.24 + f * 0.95 * s]], 0.45), col]
  const reach = honk > 0 ? 0.16 : 0
  const head: P = [-1.02 - reach, 0.26 + f * 0.03]
  group(c, [wing(-0.7, '#6d5140')], 0.055)
  group(c, [
    [blob([[0.45, 0.12], [0.86, 0.12], [0.8, -0.06], [0.45, -0.1]], 0.3), INK],
    [blob([[-0.62, 0.08], [-0.2, 0.26], [0.35, 0.2], [0.66, 0.04], [0.25, -0.25], [-0.3, -0.26]], 0.6), '#a78263'],
    [limb([-0.45, 0.02], 0.17, [head[0] + 0.1, head[1]], 0.1), INK],
    [dot(head[0], head[1], 0.17, 0.15), INK],
    [blob([[head[0] - 0.1, head[1] + 0.05], [head[0] - 0.38, head[1] + (honk > 0 ? 0.08 : -0.01)], [head[0] - 0.12, head[1] - 0.03]], 0.12), '#4a3347'],
    [blob([[head[0] - 0.1, head[1] - 0.02], [head[0] - 0.36, head[1] - (honk > 0 ? 0.14 : 0.04)], [head[0] - 0.08, head[1] - 0.1]], 0.12), '#4a3347'],
  ], 0.055)
  c.fillStyle = '#f4e6d2'
  c.fill(dot(0.4, -0.1, 0.28, 0.12, 0.3))
  c.fill(dot(head[0] + 0.06, head[1] - 0.05, 0.065, 0.1, -0.4))
  c.fill(dot(head[0] - 0.05, head[1] + 0.05, 0.035))
  c.strokeStyle = '#7d5d47'
  c.lineWidth = 0.035
  for (const d of [-0.25, 0.02]) { c.beginPath(); c.moveTo(d, -0.05); c.quadraticCurveTo(d + 0.12, -0.12, d + 0.24, -0.05); c.stroke() }
  group(c, [wing(1, '#8a6750')], 0.055)
  if (honk > 0) {
    c.strokeStyle = INK
    c.lineWidth = 0.06
    c.lineCap = 'round'
    for (const a of [-0.5, 0, 0.5]) { const q = Math.PI + a; c.beginPath(); c.moveTo(head[0] - 0.36 + Math.cos(q) * 0.14, head[1] - Math.sin(q) * 0.14); c.lineTo(head[0] - 0.36 + Math.cos(q) * 0.34, head[1] - Math.sin(q) * 0.34); c.stroke() }
  }
  c.restore()
}
