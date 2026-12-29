import { launchTables } from '../src/launch-config.js'
import { neon } from '@neondatabase/serverless'
import { count } from '../server/launch.js'

const db = process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null
const signals = new Set([
  'ready',
  'race',
  'finish',
  'friends',
  'public',
  'ranked',
  'daily',
  'disconnect',
  'game_error',
  'graphics_lost',
  'boot_error',
])
let minute = 0,
  hits = 0
// A single fixed-vocabulary event per browser tab and action. No arbitrary
// metadata or identity fields, even on a malformed request.
export async function POST(req) {
  const url = new URL(req.url)
  if (
    !launchTables ||
    !process.env.VERCEL ||
    !db ||
    url.protocol !== 'https:' ||
    req.headers.get('origin') !== url.origin ||
    req.headers.get('x-race-health') !== '1'
  )
    return new Response(null, { status: 403 })
  const tick = Math.floor(Date.now() / 60000)
  if (minute !== tick) {
    hits = 0
    minute = tick
  }
  if (++hits > 1800) return new Response(null, { status: 429 })
  if (+req.headers.get('content-length') > 32) return new Response(null, { status: 413 })
  const key = await req.text()
  if (key.length > 32 || !signals.has(key)) return new Response(null, { status: 400 })
  await count(db, key)
  return new Response(null, { status: 204 })
}
