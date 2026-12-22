// All sound is made here, no samples. The tune is the tower: each column's height is a note,
// read left to right, so building and clearing rewrites the melody as you play.
import { COLS, ROWS, Flight, Game, Lantern, nightProgress } from '@/lib/hollowlight/engine'
import { WellSounds } from './well'

// D dorian without its harsh steps: anything sounds fine against anything.
const SCALE = [0, 2, 3, 5, 7, 9, 10]
const PENTA = [0, 3, 5, 7, 10]
const BASS = [0, 0, 5, 3, 0, 7, 5, 3]
const hz = (semi: number) => 146.83 * Math.pow(2, semi / 12)
const penta = (i: number) => PENTA[((i % 5) + 5) % 5] + 12 * Math.floor(i / 5)

export class Sound implements WellSounds {
  private ac: AudioContext | null = null
  private out!: GainNode
  private wet!: GainNode
  private noise!: AudioBuffer
  private drones: { stop: (rise: number) => void }[] = []
  private next = 0
  private step = 0
  private playing = false
  muted = false

  /** Browsers only allow sound after a tap or key press, so this is called from one. */
  wake() {
    if (!this.ac) {
      const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
      if (!Ctor) return
      const ac = (this.ac = new Ctor())
      const squash = ac.createDynamicsCompressor()
      squash.threshold.value = -16
      squash.ratio.value = 5
      squash.connect(ac.destination)
      this.out = ac.createGain()
      this.out.gain.value = this.muted ? 0 : 0.8
      this.out.connect(squash)
      // A long cold room, from decaying noise.
      const hall = ac.createConvolver()
      const len = ac.sampleRate * 2.4
      const ir = ac.createBuffer(2, len, ac.sampleRate)
      for (let ch = 0; ch < 2; ch++) {
        const d = ir.getChannelData(ch)
        for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3.2)
      }
      hall.buffer = ir
      this.wet = ac.createGain()
      this.wet.gain.value = 0.32
      this.wet.connect(hall)
      hall.connect(this.out)
      this.noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate)
      const n = this.noise.getChannelData(0)
      for (let i = 0; i < n.length; i++) n[i] = Math.random() * 2 - 1
    }
    void this.ac.resume()
  }

  setMuted(m: boolean) {
    this.muted = m
    if (this.ac) this.out.gain.setTargetAtTime(m ? 0 : 0.8, this.ac.currentTime, 0.03)
  }

  start() {
    this.dropDrones(0)
    this.playing = true
    this.step = 0
    this.next = 0
  }

  stop() {
    this.playing = false
    this.dropDrones(0)
  }

  suspend(paused: boolean) {
    if (!this.ac) return
    void (paused ? this.ac.suspend() : this.ac.resume())
  }

  private tone(f: number, at: number, dur: number, gain: number, type: OscillatorType = 'sine', bend = 1, wet = 0.5) {
    const ac = this.ac!
    const o = ac.createOscillator()
    const g = ac.createGain()
    o.type = type
    o.frequency.setValueAtTime(f, at)
    if (bend !== 1) o.frequency.exponentialRampToValueAtTime(f * bend, at + dur)
    g.gain.setValueAtTime(0.0001, at)
    g.gain.exponentialRampToValueAtTime(gain, at + 0.006)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    o.connect(g)
    g.connect(this.out)
    if (wet) {
      const w = ac.createGain()
      w.gain.value = wet
      g.connect(w)
      w.connect(this.wet)
    }
    o.start(at)
    o.stop(at + dur + 0.05)
  }

  private hiss(at: number, dur: number, gain: number, freq: number, q = 1, to = freq) {
    const ac = this.ac!
    const n = ac.createBufferSource()
    const f = ac.createBiquadFilter()
    const g = ac.createGain()
    n.buffer = this.noise
    f.type = 'bandpass'
    f.Q.value = q
    f.frequency.setValueAtTime(freq, at)
    f.frequency.exponentialRampToValueAtTime(to, at + dur)
    g.gain.setValueAtTime(gain, at)
    g.gain.exponentialRampToValueAtTime(0.0001, at + dur)
    n.connect(f)
    f.connect(g)
    g.connect(this.out)
    n.start(at, Math.random() * 0.5, dur + 0.05)
  }

  /** Thumb-piano pluck: a sine and a quick glassy overtone. */
  private pluck(semi: number, at: number, gain: number, dur = 0.9) {
    this.tone(hz(semi), at, dur, gain, 'sine', 1, 0.6)
    this.tone(hz(semi) * 5.4, at, 0.07, gain * 0.25, 'sine', 1, 0.2)
  }

  shift() {
    if (this.ac) this.hiss(this.ac.currentTime, 0.025, 0.05, 3200, 2)
  }

  turn() {
    if (!this.ac) return
    this.hiss(this.ac.currentTime, 0.05, 0.07, 1700, 1.5, 2900)
    this.tone(hz(24), this.ac.currentTime, 0.05, 0.025, 'triangle')
  }

  /** Packed snow: a dull body with a crunch on top. Heavier pieces land lower. */
  land(blocks: number, distance: number) {
    if (!this.ac) return
    const t = this.ac.currentTime
    const hit = Math.min(1, 0.45 + distance / 14)
    this.tone(118 - blocks * 8, t, 0.17, 0.5 * hit, 'sine', 0.45, 0.15)
    for (let i = 0; i < 3; i++) this.hiss(t + i * 0.014, 0.05 + i * 0.02, 0.17 * hit, 900 + Math.random() * 1300, 1.2, 500)
  }

  light(l: Lantern, index: number, echo: number) {
    if (!this.ac) return
    const t = this.ac.currentTime
    // Big hollows ring low, small ones high; each one lit alongside climbs.
    const semi = penta(12 - Math.min(9, Math.round(Math.sqrt(l.cells.length) * 2)) + index + echo * 2)
    this.pluck(semi, t, 0.3, 1.6)
    this.pluck(semi + 7, t + 0.07, 0.16, 1.3)
    if (!echo) this.drone(semi - 12)
  }

  private drone(semi: number) {
    if (this.drones.length > 5) return
    const ac = this.ac!
    const g = ac.createGain()
    const f = ac.createBiquadFilter()
    f.type = 'lowpass'
    f.frequency.value = 700
    g.gain.setValueAtTime(0.0001, ac.currentTime)
    g.gain.exponentialRampToValueAtTime(0.045, ac.currentTime + 0.6)
    const oscs = [-5, 5].map((cents) => {
      const o = ac.createOscillator()
      o.type = 'triangle'
      o.frequency.value = hz(semi)
      o.detune.value = cents
      o.connect(f)
      o.start()
      return o
    })
    f.connect(g)
    g.connect(this.out)
    g.connect(this.wet)
    this.drones.push({
      stop: (rise) => {
        const t = ac.currentTime
        for (const o of oscs) {
          if (rise) o.frequency.exponentialRampToValueAtTime(hz(semi + rise), t + 0.8)
          o.stop(t + 1.1)
        }
        g.gain.cancelScheduledValues(t)
        g.gain.setTargetAtTime(0.0001, t + (rise ? 0.25 : 0), 0.2)
      },
    })
  }

  private dropDrones(rise: number) {
    for (const d of this.drones) d.stop(rise)
    this.drones = []
  }

  lift(f: Flight) {
    if (!this.ac) return
    const t = this.ac.currentTime
    this.dropDrones(12)
    this.hiss(t, 0.7, 0.13, 400, 0.8, 4200)
    if (f.scattered) {
      this.tone(hz(-12), t, 1.4, 0.5, 'sine', 0.8, 0.8)
      this.tone(hz(-6), t, 1.1, 0.18, 'triangle', 0.9, 0.8)
      return
    }
    const notes = Math.min(14, 3 + f.count + Math.round(Math.sqrt(f.lanterns.reduce((n, l) => n + l.cells.length, 0))))
    for (let i = 0; i < notes; i++) this.pluck(penta(5 + f.echo * 2 + i), t + i * 0.052, 0.2 * (1 - i / (notes * 1.7)), 1.2)
  }

  rubble(f: Flight) {
    if (!this.ac) return
    const n = f.falls.reduce((t, c) => t + c.cells.length, 0)
    this.land(Math.min(8, n), 4)
  }

  colder() {
    if (!this.ac) return
    const t = this.ac.currentTime
    this.hiss(t, 1.8, 0.1, 500, 3, 1500)
    ;[24, 19, 15].forEach((s, i) => this.pluck(s, t + i * 0.16, 0.13, 1.6))
  }

  over(dawn: boolean) {
    this.playing = false
    this.dropDrones(dawn ? 12 : 0)
    if (!this.ac) return
    const t = this.ac.currentTime + 0.2
    const chord = dawn ? [0, 7, 12, 16, 19, 24, 28, 31] : [12, 10, 7, 3, 0]
    chord.forEach((s, i) => this.pluck(s, t + i * (dawn ? 0.13 : 0.24), dawn ? 0.28 : 0.2, 3))
  }

  /** Called every frame; schedules a little ahead of the clock. */
  tick(g: Game) {
    if (!this.ac || !this.playing || this.ac.state !== 'running') return
    const now = this.ac.currentTime
    if (this.next < now) this.next = now + 0.05
    const beat = 0.34 - 0.13 * nightProgress(g.placed)
    while (this.next < now + 0.12) {
      this.playStep(g, this.step, this.next, beat)
      this.step++
      this.next += beat
    }
  }

  private playStep(g: Game, step: number, at: number, beat: number) {
    const col = step % COLS
    const bar = Math.floor(step / COLS)
    let height = 0
    for (let y = 0; y < ROWS; y++) if (g.grid[y * COLS + col]) { height = ROWS - y; break }
    if (col === 0) {
      const root = BASS[Math.floor(bar / 2) % BASS.length]
      this.tone(hz(root - 12), at, beat * 8, 0.13, 'triangle', 1, 0.5)
      this.tone(hz(root - 24), at, beat * 6, 0.16, 'sine', 1, 0)
    }
    if (!height) return
    const semi = SCALE[(height - 1) % 7] + 12 * Math.floor((height - 1) / 7) + 12
    const accent = col % 3 === 0 ? 1 : 0.62
    this.pluck(semi, at, 0.085 * accent)
    if (g.lanterns.length && col % 3 === 0) this.pluck(semi + 12, at + beat / 2, 0.05)
  }
}
