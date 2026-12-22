import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'
import Hollowlight from '@/components/hollowlight/Hollowlight'

const display = localFont({ src: './fonts/dela-gothic-one-latin-400-normal.woff2', display: 'swap', variable: '--hl-display' })
const text = localFont({
  src: [
    { path: './fonts/zen-maru-gothic-latin-500-normal.woff2', weight: '500' },
    { path: './fonts/zen-maru-gothic-latin-700-normal.woff2', weight: '700' },
  ],
  display: 'swap',
  variable: '--hl-text',
})

export const metadata: Metadata = {
  title: 'Hollowlight',
  description: 'A falling-block game where the holes are the point. Trap air in the snow, light it, and keep the longest night of the year lit until sunrise.',
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0b1230',
}

export default function Page() {
  return (
    <div className={`${display.variable} ${text.variable}`}>
      <Hollowlight displayFont={display.style.fontFamily} />
    </div>
  )
}
