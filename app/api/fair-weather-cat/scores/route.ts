import path from 'path'
import { NextRequest, NextResponse } from 'next/server'
import { BadRound, ScoreBook } from '@/lib/fair-weather-cat/scores'

export const dynamic = 'force-dynamic'

const book = new ScoreBook(path.join(process.cwd(), 'data', 'fair-weather-cat-scores.json'))
const MAX_BODY = 30_000 // a long ride with a busy thumb is under 10 KB
const PER_MINUTE = 60
let recent: number[] = []

export async function GET() {
  try {
    return NextResponse.json({ top: await book.top() })
  } catch (error) {
    console.error('fair-weather-cat: could not read scores', error)
    return NextResponse.json({ error: 'The score list is not answering.' }, { status: 500 })
  }
}

export async function POST(request: NextRequest) {
  const now = Date.now()
  recent = recent.filter((t) => now - t < 60_000)
  if (recent.length >= PER_MINUTE) return NextResponse.json({ error: 'Busy. Try again in a minute.' }, { status: 429 })
  recent.push(now)
  try {
    if (Number(request.headers.get('content-length') ?? 0) > MAX_BODY) throw new BadRound('That ride is too long.')
    const text = await request.text()
    if (text.length > MAX_BODY) throw new BadRound('That ride is too long.')
    let body: unknown
    try {
      body = JSON.parse(text)
    } catch {
      throw new BadRound('Nothing to save.')
    }
    return NextResponse.json(await book.add(body))
  } catch (error) {
    if (error instanceof BadRound) return NextResponse.json({ error: error.message }, { status: 400 })
    console.error('fair-weather-cat: could not save a score', error)
    return NextResponse.json({ error: 'The score did not save. Try again.' }, { status: 500 })
  }
}
