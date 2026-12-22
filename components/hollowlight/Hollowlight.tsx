'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { CANDLES, COLS, Game, Move, ROWS, clockAt } from '@/lib/hollowlight/engine'
import type { Score } from '@/lib/hollowlight/scores'
import { Round } from './round'
import { Sky } from './sky'
import { Sound } from './sound'
import { Well } from './well'
import Wordmark from './Wordmark'
import styles from './hollowlight.module.css'

type Screen = 'title' | 'playing' | 'paused' | 'over'
interface Hud { placed: number; candles: number }
interface Result { score: number; until: string; dawn: boolean; flown: number; biggest: number; best: number; isBest: boolean; seed: number; moves: Move[] }

const START: Hud = { placed: 0, candles: CANDLES }
const num = (n: number) => n.toLocaleString('en-CA')

// Storage can be blocked; the game should not care.
const load = (k: string) => { try { return localStorage.getItem(`hollowlight.${k}`) } catch { return null } }
const save = (k: string, v: string) => { try { localStorage.setItem(`hollowlight.${k}`, v) } catch { /* private window */ } }

const ICONS = {
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  turn: 'M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5',
  drop: 'M12 3v12M6 10l6 6 6-6M5 21h14',
  pause: 'M8 5v14M16 5v14',
  sound: 'M4 10v4h4l5 4V6L8 10H4zM16.5 9a4 4 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11',
  mute: 'M4 10v4h4l5 4V6L8 10H4zM17 10l4 4M21 10l-4 4',
}
const Icon = ({ name }: { name: keyof typeof ICONS }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={ICONS[name]} />
  </svg>
)

export default function Hollowlight({ displayFont }: { displayFont: string }) {
  const root = useRef<HTMLDivElement>(null)
  const skyCanvas = useRef<HTMLCanvasElement>(null)
  const gameCanvas = useRef<HTMLCanvasElement>(null)
  const wellBox = useRef<HTMLDivElement>(null)
  const statsBox = useRef<HTMLDivElement>(null)
  const overAt = useRef(0)
  const queueBox = useRef<HTMLDivElement>(null)
  const scoreText = useRef<HTMLSpanElement>(null)
  const parts = useRef<{ sky: Sky; well: Well; sound: Sound } | null>(null)
  const round = useRef<Round | null>(null)
  const cell = useRef(30)
  const screenRef = useRef<Screen>('title')

  const [screen, setScreenState] = useState<Screen>('title')
  const [hud, setHud] = useState<Hud>(START)
  const [said, setSaid] = useState<{ text: string; id: number } | null>(null)
  const [muted, setMuted] = useState(false)
  const [calm, setCalm] = useState(false)
  const [result, setResult] = useState<Result | null>(null)
  const [top, setTop] = useState<Score[] | null>(null)
  const [topFailed, setTopFailed] = useState(false)
  const [best, setBest] = useState(0)

  const setScreen = useCallback((s: Screen) => {
    screenRef.current = s
    setScreenState(s)
  }, [])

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
      const r = await fetch('/api/hollowlight/scores')
      if (!r.ok) throw new Error(String(r.status))
      setTop((await r.json()).top)
      setTopFailed(false)
    } catch {
      setTopFailed(true)
    }
  }, [])

  useEffect(() => {
    const sound = new Sound()
    const sky = new Sky(skyCanvas.current!)
    const well = new Well(gameCanvas.current!, sky, sound)
    well.font = displayFont
    parts.current = { sky, well, sound }
    const media = window.matchMedia('(prefers-reduced-motion: reduce)')
    const stored = load('calm')
    setCalm(stored === null ? media.matches : stored === '1')
    setMuted(load('muted') === '1')
    setBest(Number(load('best')) || 0)
    void fetchTop()

    const layout = () => {
      const w = root.current!.clientWidth
      const h = root.current!.clientHeight
      const box = wellBox.current!.getBoundingClientRect()
      const q = queueBox.current!.getBoundingClientRect()
      const s = Math.max(12, Math.floor(Math.min(box.width / COLS, box.height / ROWS)))
      cell.current = s
      sky.resize(w, h)
      sky.avoid = [statsBox.current!, queueBox.current!].map((el) => {
        const r = el.getBoundingClientRect()
        return { x: r.x, y: r.y, w: r.width, h: r.height }
      })
      well.layout(w, h, {
        x: Math.round(box.x + (box.width - s * COLS) / 2),
        y: Math.round(box.y + (box.height - s * ROWS) / 2),
        w: s * COLS,
        h: s * ROWS,
      }, { x: q.x, y: q.y, w: q.width, h: q.height })
    }
    layout()
    const watch = new ResizeObserver(layout)
    watch.observe(root.current!)
    watch.observe(wellBox.current!)
    watch.observe(queueBox.current!)

    let frame = 0
    let last = performance.now() / 1000
    let shown = 0
    const loop = () => {
      frame = requestAnimationFrame(loop)
      const now = performance.now() / 1000
      const dt = Math.min(0.05, now - last)
      last = now
      const r = round.current
      const active = screenRef.current === 'playing'
      if (r && active) r.tick(now, dt)
      sky.draw(now)
      well.draw(r && screenRef.current !== 'title' ? r.game : null, now, screenRef.current === 'paused' ? 0 : dt, active)
      const target = r?.game.score ?? 0
      if (target < shown) shown = target
      shown += (target - shown) * Math.min(1, dt * 7)
      if (target - shown < 1) shown = target
      if (scoreText.current) scoreText.current.textContent = num(Math.round(shown))
    }
    loop()
    return () => {
      cancelAnimationFrame(frame)
      watch.disconnect()
      sound.stop()
      sound.suspend(true)
    }
  }, [displayFont, fetchTop])

  useEffect(() => { parts.current?.sound.setMuted(muted) }, [muted])
  useEffect(() => {
    if (!parts.current) return
    parts.current.sky.reduced = parts.current.well.reduced = calm
  }, [calm])

  useEffect(() => {
    if (!said) return
    const t = setTimeout(() => setSaid(null), 3600)
    return () => clearTimeout(t)
  }, [said])

  const begin = useCallback(() => {
    const p = parts.current
    // Someone still hammering Space as the tower fills should get to see how they did.
    if (!p || performance.now() - overAt.current < 900) return
    p.sound.wake()
    const seed = crypto.getRandomValues(new Uint32Array(1))[0]
    setResult(null)
    setSaid(null)
    round.current = new Round(seed, p.well, p.sky, p.sound, {
      change: (g: Game) => setHud({ placed: g.placed, candles: g.candles }),
      say: (text) => setSaid({ text, id: performance.now() }),
      over: (g, moves) => {
        const before = Number(load('best')) || 0
        if (g.score > before) save('best', String(g.score))
        setBest(Math.max(before, g.score))
        save('played', '1')
        setResult({
          score: g.score, until: clockAt(g.placed), dawn: g.ended === 'dawn', flown: g.flown, biggest: g.biggest,
          best: before, isBest: g.score > before, seed, moves,
        })
        overAt.current = performance.now()
        setScreen('over')
        void fetchTop()
      },
    }, load('played') !== '1')
    // Lets a test read the well while playing with real keys. Not in the shipped build.
    if (process.env.NODE_ENV !== 'production') (window as unknown as { hollowlight: Round }).hollowlight = round.current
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
    document.addEventListener('visibilitychange', away)
    window.addEventListener('blur', blur)
    const down = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || (e.target as HTMLElement)?.tagName === 'INPUT') return
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      if (k === 'm' && !e.repeat) return toggleMute()
      if ((k === 'p' || k === 'Escape') && !e.repeat) return pause(screenRef.current === 'playing')
      const r = round.current
      if (screenRef.current !== 'playing' || !r) return
      const on = !e.repeat
      switch (k) {
        case 'ArrowLeft': case 'a': if (on) r.hold(-1); break
        case 'ArrowRight': case 'd': if (on) r.hold(1); break
        case 'ArrowDown': case 's': if (on) r.sink(true); break
        case 'ArrowUp': case 'w': case 'x': if (on) r.turn(1); break
        case 'z': if (on) r.turn(-1); break
        case ' ': if (on) r.drop(); break
        default: return
      }
      e.preventDefault()
    }
    const held = new Set<string>()
    const track = (e: KeyboardEvent) => {
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key
      const side = k === 'ArrowLeft' || k === 'a' ? 'L' : k === 'ArrowRight' || k === 'd' ? 'R' : null
      if (e.type === 'keydown') {
        if (side) held.add(side)
        return
      }
      if (side) {
        held.delete(side)
        // Letting go of one side while the other is still down carries on that way.
        round.current?.hold(held.has('L') ? -1 : held.has('R') ? 1 : 0)
      }
      if (k === 'ArrowDown' || k === 's') round.current?.sink(false)
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keydown', track)
    window.addEventListener('keyup', track)
    return () => {
      document.removeEventListener('visibilitychange', away)
      window.removeEventListener('blur', blur)
      window.removeEventListener('keydown', down)
      window.removeEventListener('keydown', track)
      window.removeEventListener('keyup', track)
    }
  }, [pause, toggleMute])

  // Touch on the well: slide to steer, tap to turn, pull down to hurry, flick down to drop.
  const finger = useRef<{ id: number; x: number; y: number; stepX: number; t: number; moved: boolean; placed: number; lastY: number; lastT: number; vy: number } | null>(null)
  const touch = {
    onPointerDown: (e: React.PointerEvent) => {
      if (screenRef.current !== 'playing' || finger.current || !round.current) return
      e.currentTarget.setPointerCapture(e.pointerId)
      finger.current = { id: e.pointerId, x: e.clientX, y: e.clientY, stepX: e.clientX, t: e.timeStamp, moved: false, placed: round.current.game.placed, lastY: e.clientY, lastT: e.timeStamp, vy: 0 }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const f = finger.current
      const r = round.current
      if (!f || !r || f.id !== e.pointerId) return
      const gap = e.timeStamp - f.lastT
      if (gap > 0) f.vy = f.vy * 0.4 + ((e.clientY - f.lastY) / gap) * 0.6
      f.lastY = e.clientY
      f.lastT = e.timeStamp
      const step = Math.min(44, cell.current * 0.85)
      const dx = e.clientX - f.x
      const dy = e.clientY - f.y
      if (Math.hypot(dx, dy) > 12) f.moved = true
      if (Math.abs(dx) > Math.abs(dy) * 0.6) {
        while (Math.abs(e.clientX - f.stepX) >= step) {
          const dir = e.clientX > f.stepX ? 1 : -1
          r.steer(dir)
          f.stepX += dir * step
        }
      }
      r.sink(f.placed === r.game.placed && dy > cell.current && dy > Math.abs(dx) * 1.4 && f.vy > -0.1)
    },
    onPointerUp: (e: React.PointerEvent) => {
      const f = finger.current
      const r = round.current
      if (!f || f.id !== e.pointerId) return
      finger.current = null
      if (!r) return
      r.sink(false)
      const dy = e.clientY - f.y
      const quick = e.timeStamp - f.t < 260
      if (!f.moved && quick) r.turn(1)
      // Only if the piece the finger came down for is still in the air.
      else if (f.vy > 0.45 && dy > 36 && dy > Math.abs(e.clientX - f.x) && f.placed === r.game.placed) r.drop()
    },
    onPointerCancel: () => {
      finger.current = null
      round.current?.sink(false)
    },
  }
  const holdPad = (dir: -1 | 1) => ({
    onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); round.current?.hold(dir) },
    onPointerUp: () => round.current?.hold(0),
    onPointerCancel: () => round.current?.hold(0),
  })
  const tapPad = (fn: () => void) => ({ onPointerDown: (e: React.PointerEvent) => { e.preventDefault(); fn() } })

  const inRound = screen === 'playing' || screen === 'paused'
  const list = topFailed
    ? <p className={styles.quiet}>The score list is not answering. You can still play.</p>
    : top && top.length > 0 && (
      <ol className={styles.scores} aria-label="Longest nights">
        {top.map((s, i) => (
          <li key={s.date + s.score}><span>{i + 1}</span><b>{s.name}</b><span>{num(s.score)}</span><span>{s.dawn ? 'sunrise' : s.until}</span></li>
        ))}
      </ol>
    )

  return (
    <div ref={root} tabIndex={-1} className={styles.root} data-screen={screen}>
      <canvas ref={skyCanvas} className={styles.canvas} aria-hidden="true" />
      <canvas ref={gameCanvas} className={`${styles.canvas} ${styles.game}`} aria-hidden="true" />

      <div className={styles.table} aria-hidden={!inRound} inert={inRound ? undefined : ('' as unknown as boolean)}>
        <div ref={statsBox} className={styles.stats}>
          <p className={styles.score}><span className={styles.hidden}>Score </span><span ref={scoreText}>0</span></p>
          <p className={styles.clock}>{clockAt(hud.placed)}</p>
          <p className={styles.candles} aria-label={`${hud.candles} of ${CANDLES} candles left`}>
            {Array.from({ length: CANDLES }, (_, i) => <i key={i} data-out={i >= hud.candles || undefined} />)}
          </p>
          {best > 0 && <p className={styles.best}>Best {num(best)}</p>}
        </div>
        <div ref={wellBox} className={styles.well} {...touch}>
          <p className={styles.say} role="status" aria-live="polite" data-on={said ? true : undefined}>{said?.text}</p>
        </div>
        <div className={styles.side}>
          <div ref={queueBox} className={styles.queue} role="img" aria-label="Next pieces" />
          <div className={styles.tools}>
            <button type="button" onClick={() => pause(true)} aria-label="Pause"><Icon name="pause" /></button>
            <button type="button" onClick={toggleMute} aria-label={muted ? 'Turn sound on' : 'Turn sound off'}><Icon name={muted ? 'mute' : 'sound'} /></button>
          </div>
        </div>
        <div className={styles.pads}>
          <button type="button" aria-label="Move left" {...holdPad(-1)}><Icon name="left" /></button>
          <button type="button" aria-label="Move right" {...holdPad(1)}><Icon name="right" /></button>
          <button type="button" aria-label="Turn" {...tapPad(() => round.current?.turn(1))}><Icon name="turn" /></button>
          <button type="button" aria-label="Drop" {...tapPad(() => round.current?.drop())}><Icon name="drop" /></button>
        </div>
      </div>

      {screen === 'title' && (
        <div className={styles.title}>
          <Wordmark font={displayFont} />
          <p className={styles.lede}>It&rsquo;s the longest night of the year. Stack the snow, leave holes, and keep it lit until sunrise.</p>
          <button type="button" className={styles.go} onClick={begin} autoFocus>Play</button>
          <Controls />
          {best > 0 && <p className={styles.quiet}>Your best: {num(best)}</p>}
          {list}
          <a className={styles.home} href="/">wallykroeker.com</a>
        </div>
      )}

      {screen === 'paused' && (
        <Panel label="Paused">
          <h2>Paused</h2>
          <button type="button" className={styles.go} onClick={() => pause(false)} autoFocus>Keep going</button>
          <div className={styles.row}>
            <button type="button" onClick={begin}>Start over</button>
            <button type="button" aria-pressed={!muted} onClick={toggleMute}>Sound {muted ? 'off' : 'on'}</button>
            <button type="button" aria-pressed={calm} onClick={() => setCalm((c) => { save('calm', c ? '0' : '1'); return !c })}>Calm motion {calm ? 'on' : 'off'}</button>
          </div>
          <Controls />
          <p className={styles.quiet}>Sealed air lights up. Four pieces later, everything lit flies together and multiplies. The dots in a lantern count down.</p>
        </Panel>
      )}

      {screen === 'over' && result && (
        <Panel label="Round over" low>
          <h2>{result.dawn ? 'Sunrise. You kept it lit.' : `The tower filled at ${result.until}.`}</h2>
          <p className={styles.final}>{num(result.score)}</p>
          <p className={styles.quiet}>
            {result.isBest
              ? result.best ? `Your best yet, up from ${num(result.best)}.` : 'Your first night.'
              : `Your best is ${num(result.best)}.`}
            {' '}You sent up {result.flown} {result.flown === 1 ? 'lantern' : 'lanterns'}{result.biggest > 1 ? `, the biggest holding ${result.biggest} spaces of air` : ''}.
          </p>
          <button type="button" className={styles.go} onClick={begin} autoFocus>Play again</button>
          {result.score > 0 && top && (top.length < 10 || result.score > top[top.length - 1].score) && <Sign result={result} onSaved={setTop} />}
          {list}
        </Panel>
      )}
    </div>
  )
}

function Panel({ label, low, children }: { label: string; low?: boolean; children: React.ReactNode }) {
  return <div className={styles.panel} data-low={low || undefined} role="dialog" aria-label={label}><div>{children}</div></div>
}

function Controls() {
  return (
    <>
      <p className={`${styles.controls} ${styles.forKeys}`}>
        <span><kbd>&larr;</kbd><kbd>&rarr;</kbd> move</span> <span><kbd>&uarr;</kbd><kbd>Z</kbd> turn</span> <span><kbd>&darr;</kbd> hurry</span>{' '}
        <span><kbd>Space</kbd> drop</span> <span><kbd>P</kbd> pause</span> <span><kbd>M</kbd> sound</span>
      </p>
      <p className={`${styles.controls} ${styles.forTouch}`}>Slide to move, tap to turn, flick down to drop. Or use the buttons.</p>
    </>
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
      const r = await fetch('/api/hollowlight/scores', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ name, seed: result.seed, moves: result.moves }),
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
      <label htmlFor="hl-name">Initials for the list</label>
      <input id="hl-name" value={name} maxLength={3} autoComplete="off" autoCapitalize="characters" spellCheck={false}
        onChange={(e) => setName(e.target.value.toUpperCase().replace(/[^A-Z]/g, ''))} />
      <button type="submit" disabled={state === 'busy'}>{state === 'busy' ? 'Saving' : 'Save'}</button>
      {error && <p role="alert">{error}</p>}
    </form>
  )
}
