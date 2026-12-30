import { launchTables } from '../src/launch-config.js'
import { neon } from '@neondatabase/serverless'
import { parseReport, recordBatch, notifyError } from '../server/diagnostics.js'

const db = process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null
let minute = 0,
  hits = 0

export async function POST(req) {
  const url = new URL(req.url)
  if (
    !launchTables ||
    process.env.VERCEL_ENV !== 'production' ||
    !db ||
    url.protocol !== 'https:' ||
    req.headers.get('origin') !== url.origin ||
    req.headers.get('x-race-health') !== '1' ||
    req.headers.get('sec-gpc') === '1' ||
    req.headers.get('dnt') === '1'
  )
    return new Response(null, { status: 403 })
  const tick = Math.floor(Date.now() / 60000)
  if (minute !== tick) {
    minute = tick
    hits = 0
  }
  if (++hits > 1800) return new Response(null, { status: 429 })
  if (+req.headers.get('content-length') > 768) return new Response(null, { status: 413 })
  const reader = req.body?.getReader()
  const decoder = new TextDecoder()
  let raw = '',
    bytes = 0
  if (reader) {
    try {
      for (;;) {
        const { value, done } = await reader.read()
        if (done) break
        bytes += value.byteLength
        if (bytes > 768) {
          reader.cancel().catch(() => {})
          return new Response(null, { status: 413 })
        }
        raw += decoder.decode(value, { stream: true })
      }
      raw += decoder.decode()
    } catch {
      return new Response(null, { status: 400 })
    }
  }
  const report = parseReport(raw, process.env.VERCEL_GIT_COMMIT_SHA)
  if (!report) return new Response(null, { status: 400 })
  const rows = await recordBatch(db, report.keys)
  if (report.error) {
    const hit = Number(rows.find((r) => r.event === report.error.kind)?.hits)
    if (hit) await notifyError(report.error, hit)
  }
  return new Response(null, { status: rows.length ? 204 : 503 })
}
