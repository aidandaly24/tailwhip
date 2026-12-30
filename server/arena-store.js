import { waitUntil } from '@vercel/functions'
import { recordBatch } from './diagnostics.js'
import { Pool, neonConfig, neon } from '@neondatabase/serverless'
import WebSocket from 'ws'

neonConfig.webSocketConstructor = WebSocket
const pool = process.env.RACING_DATABASE_URL
  ? new Pool({
      connectionString: process.env.RACING_DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 8000,
      connectionTimeoutMillis: 6000,
    })
  : null
pool?.on('error', () => {})
export function memoryStore() {
  const rooms = new Map(),
    drivers = new Map(),
    reports = new Map()
  return {
    rooms,
    drivers,
    reports,
    async lock() {},
    async room(id) {
      return rooms.get(id)
    },
    async save(r) {
      rooms.set(r.id, r)
    },
    async list(since, kind) {
      return [...rooms.values()]
        .filter((r) => r.touched >= since && (!kind || (r.kind === kind && !r.epoch)))
        .map(summary)
    },
    async profile(id) {
      return drivers.get(id)
    },
    async write(p) {
      drivers.set(p.id, p)
    },
    async top(key, value) {
      if (key === 'opening')
        return [...drivers.values()]
          .filter((p) => p.openingScore > 0)
          .sort(
            (a, b) =>
              b.openingScore - a.openingScore || a.openingAt - b.openingAt || a.id.localeCompare(b.id),
          )
          .slice(0, 100)
      return [...drivers.values()]
        .filter((p) => String(p[key]) === String(value) && (key === 'season' ? p.races >= 5 : p.best))
        .sort(key === 'season' ? (a, b) => b.rating - a.rating : (a, b) => a.best - b.best)
        .slice(0, 100)
    },
    async report(r) {
      reports.set([r.race, r.reporter, r.subject].join('/'), r)
    },
    async sweep(cut) {
      for (const [k, v] of rooms) if (v.touched < cut) rooms.delete(k)
    },
  }
}
export function summary(r) {
  return {
    id: r.id,
    kind: r.kind,
    epoch: r.epoch,
    course: r.course,
    start: r.start,
    created: r.created,
    ...(r.kind === 'ranked' && r.epoch ? { matchWait: r.matchWait } : {}),
    players: r.players.filter((p) => !p.left).map(({ seen, rating, joined }) => ({ seen, rating, joined })),
  }
}
export function postgres(client) {
  const rows = async (sql, ...values) => (await client.query(sql, values)).rows
  return {
    async lock() {
      await rows('SELECT pg_advisory_xact_lock(72349001)')
    },
    async room(id, read = false) {
      return (await rows('SELECT data FROM tailwhip_arena WHERE id=$1' + (read ? '' : ' FOR UPDATE'), id))[0]
        ?.data
    },
    async save(r) {
      await rows(
        `INSERT INTO tailwhip_arena VALUES ($1,$2,$3,$4,$5)
      ON CONFLICT(id) DO UPDATE SET open=excluded.open,touched=excluded.touched,data=excluded.data`,
        r.id,
        r.kind,
        !r.epoch,
        r.touched,
        r,
      )
    },
    async list(since, kind) {
      return (
        await rows(
          "SELECT data->'summary' AS info FROM tailwhip_arena WHERE touched >= $1" +
            (kind ? ' AND kind=$2 AND open' : '') +
            ' ORDER BY touched DESC LIMIT 500',
          since,
          ...(kind ? [kind] : []),
        )
      ).map((row) => row.info)
    },
    async profile(id) {
      return (await rows('SELECT data FROM tailwhip_ratings WHERE id=$1', id))[0]?.data
    },
    async write(p) {
      await rows(
        'INSERT INTO tailwhip_ratings VALUES ($1,$2) ON CONFLICT(id) DO UPDATE SET data=excluded.data',
        p.id,
        p,
      )
    },
    async top(key, value) {
      if (key === 'opening')
        return (
          await rows(`SELECT data FROM tailwhip_ratings WHERE (data->>'openingScore')::int > 0
          ORDER BY (data->>'openingScore')::int DESC,(data->>'openingAt')::bigint,id LIMIT 100`)
        ).map((r) => r.data)
      const filter =
        key === 'season'
          ? "data->>'season'=$1 AND (data->>'races')::int>=5 ORDER BY (data->>'rating')::int DESC"
          : "data->>'day'=$1 AND data->>'best' IS NOT NULL ORDER BY (data->>'best')::int"
      return (
        await rows('SELECT data FROM tailwhip_ratings WHERE ' + filter + ',id LIMIT 100', String(value))
      ).map((r) => r.data)
    },
    async report(r) {
      await rows(
        'INSERT INTO tailwhip_reports(race,reporter,subject,info) VALUES ($1,$2,$3,$4) ON CONFLICT DO NOTHING',
        r.race,
        r.reporter,
        r.subject,
        r.info,
      )
    },
    async sweep(cut) {
      await rows(
        'DELETE FROM tailwhip_arena WHERE id IN (SELECT id FROM tailwhip_arena WHERE touched<$1 LIMIT 80)',
        cut,
      )
    },
  }
}
const totals = process.env.VERCEL_ENV === 'production' && process.env.RACING_DATABASE_URL
  ? neon(process.env.RACING_DATABASE_URL) : null
export function matchCounters(kind, finishers) {
  if (!['casual','ranked','daily'].includes(kind) || !Number.isInteger(finishers) || finishers<0 || finishers>8) return []
  const mode = kind === 'casual' ? 'public' : kind
  return [(finishers ? 'matched_' : 'abandoned_') + mode, ...Array(finishers).fill('classified_' + mode)]
}
const local = memoryStore()
let tail = Promise.resolve()
export async function transaction(run) {
  if (!pool) {
    if (process.env.VERCEL) throw Error('No arena database')
    const next = tail.then(() => run(local))
    tail = next.catch(() => {})
    return next
  }
  const c = await pool.connect()
  try {
    await c.query('BEGIN')
    const store = postgres(c)
    const events = []
    if (totals) store.settled = (kind,n) => events.push(...matchCounters(kind,n))
    const result = await run(store)
    await c.query('COMMIT')
    // Never hold the room lock for telemetry or invalidate a committed finish.
    if (events.length) {
      try { waitUntil(recordBatch(totals, events)) } catch {}
    }
    return result
  } catch (e) {
    await c.query('ROLLBACK')
    throw e
  } finally {
    c.release()
  }
}
