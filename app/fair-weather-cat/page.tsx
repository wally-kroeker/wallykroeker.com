import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import FairWeatherCat from '@/components/fair-weather-cat/FairWeatherCat'

const display = localFont({ src: './fonts/shrikhand-latin-400-normal.woff2', display: 'swap', variable: '--fwc-display' })
const text = localFont({
  src: [
    { path: './fonts/hanken-grotesk-latin-600-normal.woff2', weight: '600' },
    { path: './fonts/hanken-grotesk-latin-800-normal.woff2', weight: '800' },
  ],
  display: 'swap',
  variable: '--fwc-text',
})

export const metadata: Metadata = {
  title: 'Fair-Weather Cat',
  description: 'A one-button game about a cat who hates getting wet, a horse who loves it, and the storm right behind them.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#3f9fd0',
}

export default function Page() {
  return (
    <div className={`${display.variable} ${text.variable}`}>
      <FairWeatherCat displayFont={display.style.fontFamily} />
    </div>
  )
}
