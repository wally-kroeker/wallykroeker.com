// All sound is made here, no samples. The band keeps time with his hooves: faster gallop, faster tune.
// When she leaves his back the bass and drums drop out and a slide whistle follows her up and down.
import { Event, Game } from '@/lib/fair-weather-cat/engine'
import { stretchAt } from '@/lib/fair-weather-cat/course'
import { strides } from './horse'

const hz = (semi: number) => 98 * Math.pow(2, semi / 12) // from a low G
const PENTA = [0, 2, 4, 7, 9]
const penta = (i: number) => PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)

// One chord per stride, eight to a line, and a picking pattern of chord steps, six to a stride.
const SONGS = [
  { roots: [0, 0, 5, 5, 0, 0, 7, 7], minor: [0, 0, 0, 0, 0, 0, 0, 0], pick: [0, 2, 1, 3, 2, 1] },
  { roots: [0, 5, 0, 7, 9, 5, 7, 7], minor: [0, 0, 0, 0, 1, 0, 0, 0], pick: [0, 1, 2, 3, 2, 1] },
  { roots: [9, 9, 5, 5, 0, 0, 7, 7], minor: [1, 1, 0, 0, 0, 0, 0, 0], pick: [0, -1, 2, 1, 3, -1] },
  { roots: [2, 2, 9, 9, 5, 5, 7, 7], minor: [1, 1, 1, 1, 0, 0, 0, 0], pick: [0, 2, 3, 2, 1, 2] },
  { roots: [5, 7, 0, 9, 5, 7, 0, 0], minor: [0, 0, 0, 1, 0, 0, 0, 0], pick: [0, 2, 1, 3, 4, 3] },
]
// The tune over the top, two lines of eight strides; null is a breath.
const TUNE: (number | null)[][] = [
  [4, null, 5, 4, null, 2], [0, null, null, 2, null, null], [5, null, 6, 7, null, 5], [4, null, null, null, null, null],
  [4, null, 5, 7, null, 5], [4, null, 2, 0, null, null], [2, null, 4, 2, null, 1], [2, null, null, null, null, null],
]

export class Sound {
  private ac: AudioContext | null = null
  private out!: GainNode
  private noise!: AudioBuffer
  private rain!: GainNode
  private slide!: { o: OscillatorNode; g: GainNode }
  private beat = -1
  private last = 0
  private quiet = 0
  muted = false

  /** Browsers only allow sound after a tap or key press, so this is called from one. */
  wake() {
    if (!this.ac) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      const ac = (this.ac = new Ctor())
      const squash = ac.createDynamicsCompressor()
      squash.threshold.value = -15
      squash.ratio.value = 5
      squash.connect(ac.destination)
      this.out = ac.createGain()
      this.out.gain.value = this.muted ? 0 : 0.8
      this.out.connect(squash)
      this.noise = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate)
      const n = this.noise.getChannelData(0)
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
      const drizzle = ac.createBufferSource()
      drizzle.buffer = this.noise
      drizzle.loop = true
      const f = ac.createBiquadFilter()
      f.type = 'lowpass'
      f.frequency.value = 2600
      this.rain = ac.createGain()
      this.rain.gain.value = 0
      drizzle.connect(f); f.connect(this.rain); this.rain.connect(this.out)
      drizzle.start()
      const o = ac.createOscillator()
      const g = ac.createGain()
      o.type = 'sine'
      g.gain.value = 0
      o.connect(g); g.connect(this.out)
      o.start()
      this.slide = { o, g }
    }
    void this.ac.resume()
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ac.currentTime, 0.03)
  }
  suspend(paused: boolean) { if (this.ac) void (paused ? this.ac.suspend() : this.ac.resume()) }
  reset() { this.beat = -1; this.last = 0; this.quiet = 0 }

  private tone(f: number, at: number, dur: number, gain: number, type: OscillatorType = 'sine', bend = 1, through?: AudioNode) {
    const ac = this.ac!
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, at)
    if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, at + dur)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(gain, at + 0.005)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g); g.connect(through ?? this.out)
    o.start(at); o.stop(at + dur + 0.05)
    return o
  }
  private hiss(at: number, dur: number, gain: number, freq: number, q = 1, to = freq, type: BiquadFilterType = 'bandpass') {
    const ac = this.ac!
    const n = ac.createBufferSource()
    const f = ac.createBiquadFilter()
    const g = ac.createGain()
    n.buffer = this.noise
    f.type = type
    f.Q.value = q
    f.frequency.setValueAtTime(freq, at)
    f.frequency.exponentialRampToValueAtTime(to, at + dur)
    g.gain.setValueAtTime(gain, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    n.connect(f); f.connect(g); g.connect(this.out)
    n.start(at, Math.random(), dur + 0.05)
  }
  /** A plucked string, bright at first and gone quickly. */
  private pluck(semi: number, at: number, gain: number) {
    const f = hz(semi)
    this.tone(f, at, 0.34, gain, 'triangle')
    this.tone(f * 2.005, at, 0.12, gain * 0.5, 'sawtooth')
    this.hiss(at, 0.012, gain * 0.5, 3000, 1)
  }
  /** Any animal: a buzzy throat through two moving mouths. `path` is pitch over time. */
  private voice(at: number, dur: number, gain: number, path: [number, number][], from: [number, number], to: [number, number], shake = 0) {
    const ac = this.ac!
    const o = ac.createOscillator()
    o.type = 'sawtooth'
    path.forEach(([t, f], i) => (i ? o.frequency.exponentialRampToValueAtTime(f, at + t * dur) : o.frequency.setValueAtTime(f, at)))
    if (shake) {
      const l = ac.createOscillator()
      const d = ac.createGain()
      l.frequency.value = 11
      d.gain.value = shake
      l.connect(d); d.connect(o.frequency)
      l.start(at); l.stop(at + dur)
    }
    const g = ac.createGain()
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(gain, at + dur * 0.18)
    g.gain.setValueAtTime(gain, at + dur * 0.55)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    for (const i of [0, 1]) {
      const f = ac.createBiquadFilter()
      f.type = 'bandpass'
      f.Q.value = 6
      f.frequency.setValueAtTime(from[i], at)
      f.frequency.linearRampToValueAtTime(to[i], at + dur * 0.6)
      o.connect(f); f.connect(g)
    }
    g.connect(this.out)
    o.start(at); o.stop(at + dur + 0.05)
  }
  private meow(at: number, pitch: number, dur: number, gain = 0.5) { this.voice(at, dur, gain, [[0, pitch * 0.8], [0.3, pitch * 1.25], [1, pitch * 0.72]], [500, 2300], [1050, 1500]) }

  react(g: Game, e: Event) {
    if (!this.ac) return
    const t = this.ac.currentTime
    switch (e.type) {
      case 'jump': this.hiss(t, 0.18, 0.18, 500, 1, 1500); this.hiss(t, 0.09, 0.2, 240, 1, 130, 'lowpass'); break
      case 'thud': this.tone(92, t, 0.2, 0.6, 'sine', 0.42); this.hiss(t, 0.1, 0.3, 420, 0.8, 200); break
      case 'leap': this.meow(t, 620, 0.16, 0.3); break
      case 'hop': this.meow(t, 700, 0.12, 0.2); break
      case 'catch':
        // Each bird in a row is the next note up, so a long flight plays its own tune.
        if (e.goose) this.voice(t, 0.26, 0.85, [[0, 230 + e.chain * 14], [0.35, 400 + e.chain * 22], [1, 260 + e.chain * 14]], [900, 1500], [700, 1300])
        else this.voice(t, 0.1, 0.12, [[0, 1900], [0.5, 3100], [1, 2200]], [2200, 3200], [2600, 3600])
        this.tone(hz(24 + penta(e.chain)), t, 0.3, 0.2, 'triangle')
        this.tone(hz(36 + penta(e.chain)), t, 0.18, 0.08)
        break
      case 'treat':
        if (e.puddle) { this.hiss(t, 0.5, 0.5, 900, 0.6, 2600); this.voice(t + 0.08, 0.5, 0.28, [[0, 420], [0.3, 640], [1, 300]], [700, 1500], [500, 1100], 30) }
        else for (let i = 0; i < 2; i++) this.hiss(t + i * 0.09, 0.05, 0.35, 1300 - i * 300, 3)
        break
      case 'land':
        this.tone(130, t, 0.12, 0.4, 'sine', 0.6)
        if (e.grab) { this.meow(t, 880, 0.3, 0.55); break }
        if (e.points) {
          const n = Math.min(7, 2 + e.caught)
          for (let i = 0; i < n; i++) this.pluck(12 + penta(i + 2), t + i * 0.035, 0.17)
        }
        if (e.neat && e.caught) this.voice(t + 0.08, 0.5, 0.35, [[0, 58], [1, 52]], [300, 700], [340, 620], 14)
        break
      case 'splat': this.tone(300, t, 0.22, 0.3, 'triangle', 0.35); this.hiss(t, 0.12, 0.3, 700, 1, 300); this.meow(t + 0.16, 430, 0.3, 0.3); break
      case 'balk': this.voice(t, 0.8, 0.5, [[0, 520], [0.2, 900], [1, 260]], [900, 2100], [600, 1400], 60); this.hiss(t, 0.35, 0.4, 900, 1, 300); this.quiet = t + 0.8; break
      case 'yowl': this.hiss(t, 0.4, 0.5, 900, 0.6, 2400); this.voice(t, 0.55, 0.75, [[0, 700], [0.25, 1250], [1, 620]], [800, 2400], [1300, 1900], 50); break
      case 'clear': this.pluck(24, t, 0.13); this.pluck(28, t + 0.05, 0.13); break
      case 'knock': this.tone(420, t, 0.09, 0.35, 'triangle', 0.7); this.tone(330, t + 0.11, 0.1, 0.3, 'triangle', 0.7); break
      case 'soaked':
        this.voice(t, 1.4, 0.75, [[0, 520], [0.2, 760], [1, 210]], [700, 1900], [420, 900], 16)
        ;[7, 6, 5, 4].forEach((n, i) => this.voice(t + 1.5 + i * 0.34, i === 3 ? 1.1 : 0.3, 0.25, [[0, hz(n + 12)], [1, hz(n + (i === 3 ? 11 : 12))]], [500, 900], [650, 1000], i === 3 ? 6 : 0))
        break
      case 'shelter': [0, 4, 7, 12, 16, 19, 24].forEach((n, i) => { this.pluck(12 + n, t + i * 0.09, 0.22); this.tone(hz(n), t + 0.7, 1.6, 0.09, 'triangle') }); this.voice(t + 1.6, 1.4, 0.4, [[0, 56], [1, 50]], [300, 700], [340, 620], 14); break
    }
  }

  thunder(near: number) {
    if (!this.ac || this.ac.state !== 'running') return
    const t = this.ac.currentTime + (1 - near) * 0.9
    this.hiss(t, 1.4 + near, 0.2 + near * 0.55, 320, 0.4, 50, 'lowpass')
    if (near > 0.5) this.hiss(t, 0.16, 0.3 * near, 1800, 0.7, 500)
  }

  /** Called every frame. One bar of six picks to each of his strides, at the pace the drawing uses. */
  tick(g: Game, dt: number, playing: boolean, near: number) {
    if (!this.ac) return
    const t = this.ac.currentTime
    const fly = playing && g.cat === 'fly'
    this.rain.gain.setTargetAtTime(playing || g.ended === 'soaked' ? Math.pow(near, 2.2) * 0.26 : 0, t, 0.3)
    this.slide.g.gain.setTargetAtTime(fly && g.t > 30 ? 0.045 : 0, t, fly ? 0.04 : 0.015)
    if (fly) this.slide.o.frequency.setTargetAtTime(480 + g.cy * 105 + (g.open ? Math.sin(t * 38) * 14 : 0), t, 0.02)
    if (!playing || t < this.quiet) return
    // In a jump his legs slow down but the band does not.
    this.last += dt * strides(Math.max(g.v, 8)) * 6
    const beat = Math.floor(this.last)
    if (beat === this.beat) return
    this.beat = beat
    const six = beat % 6
    const bar = Math.floor(beat / 6)
    const song = SONGS[stretchAt(g.x)]
    const root = song.roots[bar % 8]
    const minor = song.minor[bar % 8]
    const chord = [0, minor ? 3 : 4, 7, 12, minor ? 15 : 16]
    const push = 0.6 + g.stride * 0.4
    const p = song.pick[six]
    if (p >= 0) this.pluck(12 + root + chord[p], t, 0.1 * push * (fly ? 0.55 : 1))
    if (!fly) {
      if (six === 0) { this.tone(hz(root - (root > 6 ? 12 : 0)), t, 0.24, 0.34, 'triangle'); this.tone(hz(root - (root > 6 ? 12 : 0)) / 2, t, 0.2, 0.2) }
      if (six === 3) this.tone(hz(root + 7 - 12), t, 0.2, 0.22, 'triangle')
      // Da-da-dum: hooves, not drums, unless he is off the ground.
      if (!g.air && (six === 0 || six === 1 || six === 3)) { this.tone(six === 3 ? 92 : 118, t, 0.075, six === 3 ? 0.42 : 0.26, 'sine', 0.55); this.hiss(t, 0.03, 0.1, 900, 2) }
    }
    // The fiddle only joins once they are really moving.
    const line = Math.floor(bar / 8) % 2 === 1 && g.stride > 0.32 && !fly
    const n = line ? TUNE[bar % 8][six] : null
    if (n !== null && n !== undefined) this.voice(t, 0.24, 0.13 * push, [[0, hz(24 + penta(n) - 0.4)], [0.2, hz(24 + penta(n))], [1, hz(24 + penta(n))]], [1200, 2600], [1300, 2700], 7)
  }

  click() { if (this.ac) this.pluck(19, this.ac.currentTime, 0.15) }
}
