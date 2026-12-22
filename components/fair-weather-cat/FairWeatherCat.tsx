'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { HOME, STRETCHES, stretchAt } from '@/lib/fair-weather-cat/course'
import { Game, lead, newGame, shelter } from '@/lib/fair-weather-cat/engine'
import type { Score } from '@/lib/fair-weather-cat/scores'
import { Round } from './round'
import { Sound } from './sound'
import { Stage } from './stage'
import styles from './fair-weather-cat.module.css'

type Screen = 'title' | 'playing' | 'paused' | 'over'
interface Result { score: number; home: boolean; metres: number; birds: number; flight: number; dry: number; before: number; seed: number; changes: number[] }

const num = (n: number) => n.toLocaleString('en-CA')
const clamp01 = (n: number) => Math.max(0, Math.min(1, n))
// Storage can be blocked; the game should not care.
const load = (k: string) => { try { return localStorage.getItem(`fair-weather-cat.${k}`) } catch { return null } }
const save = (k: string, v: string) => { try { localStorage.setItem(`fair-weather-cat.${k}`, v) } catch { /* private window */ } }

const ICONS = {
  pause: 'M8 5v14M16 5v14',
  sound: 'M4 10v4h4l5 4V6L8 10H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  mute: 'M4 10v4h4l5 4V6L8 10H4zM17 10l4 4M21 10l-4 4',
}
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d={ICONS[name]} /></svg>
)

export default function FairWeatherCat({ displayFont }: { displayFont: string }) {
  const root = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const scoreText = useRef<HTMLSpanElement>(null)
  const pair = useRef<HTMLElement>(null)
  const cloud = useRef<HTMLElement>(null)
  const soak = useRef<HTMLSpanElement>(null)
  const drop = useRef<HTMLElement>(null)
  const parts = useRef<{ stage: Stage; sound: Sound } | null>(null)
  const round = useRef<Round | null>(null)
  const screenRef = useRef<Screen>('title')
  const touchRef = useRef(false)
  const overAt = useRef(0)

  const [screen, setScreenState] = useState<Screen>('title')
  const [said, setSaid] = useState<string | null>(null)
  const [place, setPlace] = useState<string | null>(null)
  const [muted, setMuted] = useState(false)
  const [calm, setCalm] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [top, setTop] = useState<Score[] | null>(null)
  const [topFailed, setTopFailed] = useState(false)
  const [best, setBest] = useState(0)

  const setScreen = useCallback((s: Screen) => { screenRef.current = s; setScreenState(s) }, [])

  // The game takes the whole window, so the site's own header and footer step aside.
  useEffect(() => {
    const others = [...document.querySelectorAll<HTMLElement>('body > header, body > footer')]
    others.forEach((el) => (el.inert = true))
    const { overflow, overscrollBehavior } = document.documentElement.style
    Object.assign(document.documentElement.style, { overflow: 'hidden', overscrollBehavior: 'none' })
    return () => {
      others.forEach((el) => (el.inert = false))
      Object.assign(document.documentElement.style, { overflow, overscrollBehavior })
    }
  }, [])

  const fetchTop = useCallback(async () => {
    try {
      const r = await fetch('/api/fair-weather-cat/scores')
      if (!r.ok) throw new Error(String(r.status))
      setTop((await r.json()).top)
      setTopFailed(false)
    } catch {
      setTopFailed(true)
    }
  }, [])

  useEffect(() => {
    const sound = new Sound()
    const stage = new Stage(canvas.current!)
    stage.font = displayFont
    stage.scenery.onThunder = (near) => { if (screenRef.current === 'playing') sound.thunder(near) }
    parts.current = { stage, sound }
    const stored = load('calm')
    setCalm(stored === null ? window.matchMedia('(prefers-reduced-motion: reduce)').matches : stored === '1')
    setMuted(load('muted') === '1')
    setBest(Number(load('best')) || 0)
    void fetchTop()
    document.fonts?.load(`40px ${displayFont}`).catch(() => undefined)

    const layout = () => stage.resize(root.current!.clientWidth, root.current!.clientHeight)
    layout()
    const watch = new ResizeObserver(layout)
    watch.observe(root.current!)

    const waiting = newGame(1)
    let frame = 0
    let last = performance.now() / 1000
    let clock = 0
    let shown = 0
    let where = 0
    let slow = 0
    const loop = () => {
      frame = requestAnimationFrame(loop)
      const now = performance.now() / 1000
      const dt = Math.min(0.05, now - last)
      last = now
      if (screenRef.current === 'paused') return
      // If frames keep coming late, draw fewer pixels rather than a slower horse.
      slow = Math.max(0, slow + (dt > 0.024 ? 1 : -0.7))
      if (slow > 45 && stage.sharpness > 0.8) { slow = 0; stage.sharpness = Math.max(0.75, Math.min(stage.sharpness, window.devicePixelRatio || 1) - 0.5); layout() }
      clock += dt
      const r = screenRef.current === 'title' ? null : round.current
      if (r && screenRef.current === 'playing') r.tick(dt)
      const g = r?.game ?? waiting
      const box = panel.current?.getBoundingClientRect()
      const portrait = root.current!.clientWidth < root.current!.clientHeight
      stage.panel = box && portrait ? box.height : 0
      stage.aside = !!box && !portrait
      stage.draw(g, r?.shot ?? { x: 0, y: 0, cx: 0, cy: 0 }, !r, dt, clock)
      if (!r) return
      sound.tick(g, dt, screenRef.current === 'playing' && !g.ended, clamp01(1 - lead(g) / 42))
      if (g.score < shown) shown = g.score
      shown += (g.score - shown) * Math.min(1, dt * 9)
      if (g.score - shown < 1) shown = g.score
      scoreText.current!.textContent = num(Math.round(shown))
      pair.current!.style.left = `${clamp01(g.x / HOME) * 100}%`
      cloud.current!.style.width = `${clamp01((g.rain + 8) / HOME) * 100}%`
      soak.current!.textContent = g.soak >= 1 ? 'soaked' : g.soak > 0.6 ? 'sopping' : g.soak > 0.3 ? 'wet' : g.soak > 0.04 ? 'damp' : 'dry'
      drop.current!.style.setProperty('--fill', String(g.soak))
      const s = stretchAt(g.x)
      if (g.t > 1 && s !== where) { where = s; if (s) setPlace(STRETCHES[s]) }
      if (g.t < 2) where = 0
    }
    loop()
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      sound.suspend(true)
    }
  }, [displayFont, fetchTop])

  useEffect(() => { parts.current?.sound.setMuted(muted) }, [muted])
  useEffect(() => { if (parts.current) parts.current.stage.calm = parts.current.stage.scenery.calm = calm }, [calm])
  useEffect(() => { if (!said) return; const t = setTimeout(() => setSaid(null), 4200); return () => clearTimeout(t) }, [said])
  useEffect(() => { if (!place) return; const t = setTimeout(() => setPlace(null), 1900); return () => clearTimeout(t) }, [place])

  const begin = useCallback(() => {
    const p = parts.current
    // Someone still tapping as the rain lands should get to see how they did.
    if (!p || performance.now() - overAt.current < 700) return
    p.sound.wake()
    p.sound.suspend(false)
    setResult(null)
    setSaid(null)
    setPlace(null)
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]
    round.current = new Round(seed, p.stage, p.sound, {
      say: setSaid,
      over: (g: Game, changes) => {
        const before = Number(load('best')) || 0
        if (g.score > before) save('best', String(g.score))
        setBest(Math.max(before, g.score))
        save('rides', String((Number(load('rides')) || 0) + 1))
        setResult({ score: g.score, home: g.ended === 'home', metres: Math.floor(g.x), birds: g.birds, flight: g.bestFlight, dry: shelter(g), before, seed, changes })
        overAt.current = performance.now()
        setScreen('over')
        void fetchTop()
      },
    }, (Number(load('rides')) || 0) < 2, touchRef.current)
    // Lets a test see the road while playing with real taps. Not in the shipped build.
    if (process.env.NODE_ENV !== 'production') (window as unknown as { ride: Round }).ride = round.current
    setScreen('playing')
    root.current?.focus({ preventScroll: true })
  }, [fetchTop, setScreen])

  const pause = useCallback((on: boolean) => {
    if (!round.current || round.current.game.ended) return
    if (screenRef.current !== (on ? 'playing' : 'paused')) return
    round.current.pause(on)
    setScreen(on ? 'paused' : 'playing')
    if (!on) root.current?.focus({ preventScroll: true })
  }, [setScreen])

  const toggleMute = useCallback(() => setMuted((m) => { save('muted', m ? '0' : '1'); return !m }), [])

  useEffect(() => {
    const away = () => { if (document.hidden) pause(true) }
    const blur = () => pause(true)
    const go = (k: string) => k === ' ' || k === 'ArrowUp' || k === 'w' || k === 'W'
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return
      if ((e.key === 'm' || e.key === 'M') && !e.repeat) return toggleMute()
      if ((e.key === 'p' || e.key === 'P' || e.key === 'Escape') && !e.repeat) return pause(screenRef.current === 'playing')
      if (!go(e.key) || screenRef.current !== 'playing') return
      // Space on a focused button would also press it.
      e.preventDefault()
      if (!e.repeat) round.current?.press(true)
    }
    const up = (e: KeyboardEvent) => { if (go(e.key)) round.current?.press(false) }
    document.addEventListener('visibilitychange', away)
    window.addEventListener('blur', blur)
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    return () => {
      document.removeEventListener('visibilitychange', away)
      window.removeEventListener('blur', blur)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
    }
  }, [pause, toggleMute])

  // The whole screen is the button. The newest finger wins, so swapping thumbs works.
  const finger = useRef<number | null>(null)
  const field = {
    onPointerDown: (e: React.PointerEvent) => {
      if (screenRef.current !== 'playing' || (e.pointerType === 'mouse' && e.button !== 0)) return
      e.currentTarget.setPointerCapture(e.pointerId)
      if (finger.current !== null) round.current?.press(false)
      finger.current = e.pointerId
      round.current?.press(true)
    },
    onPointerUp: (e: React.PointerEvent) => { if (finger.current === e.pointerId) { finger.current = null; round.current?.press(false) } },
    onPointerCancel: (e: React.PointerEvent) => { if (finger.current === e.pointerId) { finger.current = null; round.current?.press(false) } },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }

  const inRound = screen === 'playing' || screen === 'paused'
  const list = topFailed
    ? <p className={styles.quiet}>The score list is not answering. You can still ride.</p>
    : top && top.length > 0 && (
      <details className={styles.list} open={screen === 'over' || undefined}>
        <summary>Best rides</summary>
        <ol>
          {top.map((s, i) => <li key={s.date + s.score}><span>{i + 1}</span><b>{s.name}</b><span>{num(s.score)}</span><span>{s.home ? 'home' : `${num(s.metres)} m`}</span></li>)}
        </ol>
      </details>
    )
  const toggles = (
    <div className={styles.row}>
      <button type="button" aria-pressed={!muted} onClick={toggleMute}>Sound {muted ? 'off' : 'on'}</button>
      <button type="button" aria-pressed={calm} onClick={() => setCalm((c) => { save('calm', c ? '0' : '1'); return !c })}>Calm motion {calm ? 'on' : 'off'}</button>
    </div>
  )

  return (
    <div ref={root} tabIndex={-1} className={styles.root} data-screen={screen} onPointerDownCapture={(e) => { touchRef.current = e.pointerType !== 'mouse' }}>
      <canvas ref={canvas} className={styles.canvas} role="img" aria-label="A white and black cat riding a big brown horse along a prairie road, with a storm behind them" {...field} />

      <div className={styles.hud} hidden={!inRound}>
        <p className={styles.score}><span className={styles.hidden}>Score </span><span ref={scoreText}>0</span></p>
        <div className={styles.road} aria-hidden="true">
          <i ref={cloud} className={styles.cloud} />
          <i ref={pair} className={styles.pair} />
          <svg className={styles.barn} viewBox="0 0 24 22"><path d="M2 21V10l4-5 6-3 6 3 4 5v11z" /><path d="M8 21v-8h8v8" /></svg>
        </div>
        <p className={styles.soak}><i ref={drop} aria-hidden="true" /><span className={styles.hidden}>Soup is </span><span ref={soak}>dry</span></p>
        <div className={styles.tools}>
          <button type="button" onClick={toggleMute} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}><Icon name={muted ? 'mute' : 'sound'} /></button>
          <button type="button" onClick={() => pause(true)} aria-label="Pause"><Icon name="pause" /></button>
        </div>
      </div>
      {place && screen === 'playing' && <p className={styles.place}>{place}</p>}
      <p className={styles.say} role="status" aria-live="polite" data-on={(said && screen === 'playing') || undefined}>{said}</p>

      {screen === 'title' && (
        <div className={styles.title}>
          <h1 aria-label="Fair-Weather Cat"><span>Fair-</span><span>Weather</span> <span>Cat</span></h1>
          <p className={styles.lede}>Soup hates getting wet. Dumpling loves it. Get them both home ahead of the storm.</p>
          <div className={styles.start}>
            <button type="button" className={styles.go} onClick={begin} autoFocus>Giddy up</button>
            <p className={styles.keys}><span className={styles.forTouch}>One thumb, anywhere.</span><span className={styles.forKeys}><kbd>Space</kbd> or click. That&rsquo;s all of it.</span></p>
            {best > 0 && <p className={styles.quiet}>Your best: {num(best)}</p>}
            {list}
            <a href="/">wallykroeker.com</a>
          </div>
        </div>
      )}

      {screen === 'paused' && (
        <div className={styles.shade} role="dialog" aria-label="Paused">
          <div className={styles.card}>
            <h2>Whoa.</h2>
            <button type="button" className={styles.go} onClick={() => pause(false)} autoFocus>Keep going</button>
            <button type="button" className={styles.plain} onClick={begin}>Start over</button>
            {toggles}
            <ul className={styles.rules}>
              <li>Tap to jump. Tap again and Soup leaps off after the birds.</li>
              <li>Hold and she floats. Let go and she drops.</li>
              <li>On his own, Dumpling eats clover and stomps in puddles. Her birds times his treats is your score, once she&rsquo;s back on him.</li>
              <li>He won&rsquo;t jump a fence without her. She can&rsquo;t stand a puddle with him.</li>
            </ul>
          </div>
        </div>
      )}

      {screen === 'over' && result && (
        <div className={styles.end}>
          <div ref={panel} className={styles.card} role="dialog" aria-label="Ride over">
            <h2>{result.home ? 'Home, and dry enough.' : result.metres > HOME * 0.8 ? 'So close. So wet.' : 'Soup is soaked.'}</h2>
            <p className={styles.final}>{num(result.score)}</p>
            <p className={styles.quiet}>
              {result.score > result.before ? (result.before ? `Your best yet, up from ${num(result.before)}. ` : 'Your first score. ') : `Your best is ${num(result.before)}. `}
              {result.home ? `${num(result.dry)} of that was for getting in ahead of the rain.` : `The barn was ${num(Math.ceil(HOME - result.metres))} metres away.`}
              {result.flight > 0 && ` Best flight ${num(result.flight)}.`}
            </p>
            <button type="button" className={styles.go} onClick={begin} autoFocus>Ride again</button>
            {result.score > 0 && top && (top.length < 10 || result.score > top[top.length - 1].score) && <Sign result={result} onSaved={setTop} />}
            {list}
          </div>
        </div>
      )}
    </div>
  )
}

function Sign({ result, onSaved }: { result: Result; onSaved: (top: Score[]) => void }) {
  const [name, setName] = useState(() => load('name') ?? '')
  const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle')
  const [error, setError] = useState('')
  const [rank, setRank] = useState<number | null>(null)
  const send = async (e: React.FormEvent) => {
    e.preventDefault()
    if (state !== 'idle') return
    if (!name) return setError('Type one to three letters first.')
    setState('busy')
    setError('')
    try {
      const r = await fetch('/api/fair-weather-cat/scores', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, seed: result.seed, changes: result.changes }),
      })
      const body = await r.json()
      if (!r.ok) throw new Error(body.error)
      save('name', name)
      setRank(body.rank)
      setState('done')
      onSaved(body.top)
    } catch (err) {
      setState('idle')
      setError((err as Error).message || 'The score did not save. Try again.')
    }
  }
  if (state === 'done') return <p className={styles.quiet} role="status">Saved{rank ? `, number ${rank} on the list` : ''}.</p>
  return (
    <form className={styles.sign} onSubmit={send}>
      <label htmlFor="fwc-name">Initials</label>
      <input id="fwc-name" value={name} maxLength={3} autoComplete="off" autoCapitalize="characters" spellCheck={false}
        onChange={(e) => setName(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
      <button type="submit" disabled={state === 'busy'}>{state === 'busy' ? 'Saving' : 'Save'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
