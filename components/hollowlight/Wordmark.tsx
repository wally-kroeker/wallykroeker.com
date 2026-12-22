'use client'

// The name, drawn by the game's own rule: air a letter closes off lights up.
import { useEffect, useRef } from 'react'
import styles from './hollowlight.module.css'

const NAME = 'Hollowlight'

function paint(canvas: HTMLCanvasElement, font: string) {
  const cssW = canvas.clientWidth
  if (!cssW) return
  const dpr = Math.min(2, window.devicePixelRatio || 1)
  const x = canvas.getContext('2d', { willReadFrequently: true })!
  x.font = `100px ${font}`
  const size = (cssW * 0.93 * 100) / x.measureText(NAME).width
  const w = (canvas.width = Math.round(cssW * dpr))
  const h = (canvas.height = Math.round(size * 1.5 * dpr))
  canvas.style.height = `${h / dpr}px`
  const letters = document.createElement('canvas')
  letters.width = w
  letters.height = h
  const l = letters.getContext('2d', { willReadFrequently: true })!
  l.font = `${size * dpr}px ${font}`
  l.textAlign = 'center'
  l.textBaseline = 'alphabetic'
  const face = l.createLinearGradient(0, h * 0.15, 0, h * 0.9)
  face.addColorStop(0, '#f6f9ff')
  face.addColorStop(1, '#a9bce8')
  l.fillStyle = face
  l.fillText(NAME, w / 2, h * 0.72)

  // Flood the outside air; whatever empty space is left over is sealed.
  const px = l.getImageData(0, 0, w, h).data
  const open = new Uint8Array(w * h)
  const stack: number[] = [0]
  open[0] = 1
  while (stack.length) {
    const i = stack.pop()!
    const cx = i % w
    for (const n of [cx > 0 ? i - 1 : -1, cx < w - 1 ? i + 1 : -1, i - w, i + w]) {
      if (n >= 0 && n < w * h && !open[n] && px[n * 4 + 3] < 128) {
        open[n] = 1
        stack.push(n)
      }
    }
  }
  const hollow = document.createElement('canvas')
  hollow.width = w
  hollow.height = h
  const hx = hollow.getContext('2d')!
  const out = hx.createImageData(w, h)
  for (let i = 0; i < w * h; i++) {
    if (open[i] || px[i * 4 + 3] >= 250) continue
    out.data.set([255, 214, 128, px[i * 4 + 3] < 128 ? 255 : 0], i * 4)
  }
  hx.putImageData(out, 0, 0)

  x.setTransform(1, 0, 0, 1, 0, 0)
  x.clearRect(0, 0, w, h)
  x.shadowColor = '#ff9d3c'
  for (const blur of [size * 0.55, size * 0.25, 0]) {
    x.shadowBlur = blur * dpr
    x.drawImage(hollow, 0, 0)
  }
  x.shadowBlur = 0
  const d = dpr
  for (const [ox, oy] of [[d, 0], [-d, 0], [0, d], [0, -d]]) x.drawImage(hollow, ox, oy)
  x.drawImage(letters, 0, 0)
  // Light spilling onto the letters from inside.
  x.globalCompositeOperation = 'source-atop'
  x.shadowColor = 'rgba(255,160,60,.9)'
  x.shadowBlur = size * 0.22 * dpr
  x.drawImage(hollow, 0, 0)
  x.globalCompositeOperation = 'source-over'
  x.shadowBlur = 0
}

export default function Wordmark({ font }: { font: string }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    let live = true
    const go = () => live && ref.current && paint(ref.current, font)
    document.fonts.load(`40px ${font}`, NAME).then(go, go)
    window.addEventListener('resize', go)
    return () => {
      live = false
      window.removeEventListener('resize', go)
    }
  }, [font])
  return (
    <h1 className={styles.wordmark}>
      <span className={styles.hidden}>{NAME}</span>
      <canvas ref={ref} aria-hidden="true" />
    </h1>
  )
}
