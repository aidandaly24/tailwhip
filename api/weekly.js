import { neon } from '@neondatabase/serverless'
import { createHash } from 'node:crypto'
import { event, validKey, weekAt } from '../src/weekly.js'

const db = process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null
const hash = (s) => createHash('sha256').update(s).digest('hex')
const budgets = new Map()
const local = new Map()

async function score(week, entrant, points) {
  if (!db) {
    if (!local.has(week)) local.set(week, new Map())
    const rows = local.get(week)
    if (points) rows.set(entrant, Math.max(rows.get(entrant) || 0, points))
    let total = 0
    for (const n of rows.values()) total += n
    return { week, total, mine: rows.get(entrant) || 0 }
  }

  const queries = []
  if (points) {
    queries.push(db`INSERT INTO public.tailwhip_weekly (week, entrant, points)
      VALUES (${week}, ${entrant}, ${points})
      ON CONFLICT (week, entrant) DO UPDATE SET points = EXCLUDED.points
      WHERE tailwhip_weekly.points < EXCLUDED.points`)
  }
  // A second statement sees our own write, even on a conflict. Only the
  // count and caller's contribution leave the server. No public identities.
  queries.push(db`SELECT COALESCE(sum(points), 0) AS total,
          COALESCE(max(points) FILTER (WHERE entrant = ${entrant}), 0) AS mine
       FROM public.tailwhip_weekly WHERE week = ${week}`)
  const [{ total, mine }] = (await db.transaction(queries)).at(-1)
  return { week, total: Number(total), mine: Number(mine) }
}

export default async function weekly(req, res) {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'private, no-store')
  const send = (status, result = {}) => {
    res.statusCode = status
    res.end(JSON.stringify(result))
  }
  const dev = !process.env.VERCEL && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)
  if (
    req.method !== 'POST' ||
    req.headers.origin !== (dev ? 'http://' : 'https://') + req.headers.host ||
    req.headers['x-race-sync'] !== '1' ||
    !/^application\/json\b/i.test(req.headers['content-type'])
  ) return send(403)
  if (!db && !dev) return send(503)
  if (Number(req.headers['content-length']) > 256) return send(413)

  let body
  try {
    if (req.body) body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    else {
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 256) return send(413)
      }
      body = JSON.parse(raw)
    }
  } catch {
    return send(400)
  }
  const { week, key, points } = body || {}
  const writing = points !== undefined
  if (
    !Number.isSafeInteger(week) || week < 1 ||
    ((writing || key !== undefined) && !validKey(key)) ||
    (writing && (!Number.isSafeInteger(points) || points < 1 || points > event(week).cap))
  ) return send(400)
  const now = Date.now()
  const current = weekAt(now)
  // Past weeks are read-only so a late reconnect can't change final totals.
  if (week > current || (writing && week !== current)) return send(409, { week: current })

  // A minute of per-instance traffic shaping, separate from scoring. A
  // network address is never written to the rally table or retained here.
  const source = req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress
  const bucket = hash(Math.floor(now / 60000) + ':' + source + ':' + writing)
  const attempts = (budgets.get(bucket) || 0) + 1
  if (budgets.size > 4096) budgets.clear()
  budgets.set(bucket, attempts)
  if (attempts > (writing ? 20 : 75)) return send(429)
  try {
    const entrant = key ? hash('tailwhip:' + week + ':' + key) : ''
    return send(200, await score(week, entrant, points))
  } catch {
    return send(503)
  }
}
