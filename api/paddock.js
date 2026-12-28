import { cleanMoment } from '../src/moment-data.js'
import { sharedTables } from '../src/social-config.js'
import { neon } from '@neondatabase/serverless'
import { createHash, randomBytes } from 'node:crypto'
const db = process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null
const storageEnabled = db ? sharedTables : !process.env.VERCEL
const clubs = new Map(),
  ghosts = new Map(),
  budgets = new Map()
const hash = (s) => createHash('sha256').update(s).digest('hex')
const uid = () => randomBytes(16).toString('hex')
export const validId = (s) => typeof s === 'string' && /^[a-f0-9]{32}$/.test(s)
const name = (s, n = 14) =>
  String(s || '')
    .replace(/[^a-zA-Z0-9 _.-]/g, '')
    .trim()
    .slice(0, n)
const whole = (v, n) => Number.isInteger(v) && v >= 0 && v <= n
export function goodGhost(r) {
  if (
    !r ||
    !whole(r.track, 11) ||
    !whole(r.color, 11) ||
    !whole(r.character, 11) ||
    !whole(r.look, 3) ||
    !Number.isFinite(r.time) ||
    r.time < 20 ||
    r.time >= 900 ||
    !Array.isArray(r.data) ||
    Math.abs(r.data.length - r.time * 10) > 3
  )
    return false
  const bounds = [10000000, 18000, 5000, 1100, 16000, 1000, 2000, 12000]
  return r.data.every(
    (a, i) =>
      Array.isArray(a) &&
      a.length === 8 &&
      a.every((v, j) => whole(Math.abs(v), bounds[j])) &&
      (!i || Math.abs(a[0] - r.data[i - 1][0]) < 60000),
  )
}
export async function openClub(id, room) {
  if (!storageEnabled) return
  const key = hash(id)
  if (db)
    return (
      await db`UPDATE tailwhip_clubs SET room=${room},opened_at=now() WHERE id=${key} RETURNING name`
    )[0]?.name
  const c = clubs.get(key)
  if (c) {
    c.room = room
    return c.name
  }
}
export async function closeClub(id, room) {
  const key = hash(id)
  if (db) await db`UPDATE tailwhip_clubs SET room=null WHERE id=${key} AND room=${room}`
  else if (clubs.get(key)?.room === room) clubs.get(key).room = null
}
// Accept only completed results from the room server. Repeated heartbeat
// requests or late resets must never count the same race twice.
export async function clubRound(id, control, records, force = false) {
  const racers = control.grid.filter((p) => !p.bot)
  if (!control.epoch || racers.length < 2) return
  const results = []
  for (const p of racers) {
    const who = records[p.slot]
    const time = who?.epoch === control.epoch && who.seat === p.seat && who.state?.[5]
    if (!time) {
      if (force || who?.left) continue
      return
    }
    results.push({ member: who.member || hash(who.seat), name: p.name, time, slot: p.slot })
  }
  if (results.length < 2) return
  results.sort((a, b) => a.time - b.time || a.slot - b.slot)
  const key = hash(id)
  if (db)
    await db`INSERT INTO tailwhip_rounds (club,epoch,course,results) VALUES (${key},${control.epoch},${control.course},${JSON.stringify(results)}::jsonb) ON CONFLICT DO NOTHING`
  else clubs.get(key)?.races.set(control.epoch, { course: control.course, results })
}
async function fetchClub(id, member) {
  const key = hash(id),
    m = hash(id + member)
  const c = db
    ? (
        await db`SELECT name,CASE WHEN opened_at>now()-interval '4 hours' THEN room END AS room FROM tailwhip_clubs WHERE id=${key}`
      )[0]
    : clubs.get(key)
  if (!c) return null
  const races = db
    ? await db`SELECT course,results FROM tailwhip_rounds WHERE club=${key} ORDER BY epoch DESC LIMIT 200`
    : [...c.races.values()].reverse().slice(0, 200)
  const rows = new Map()
  for (const r of races)
    r.results.forEach((p, i) => {
      const a = rows.get(p.member) || {
        name: p.name,
        you: p.member === m,
        points: 0,
        wins: 0,
        starts: 0,
        bests: {},
      }
      a.points += [15, 12, 10, 8, 6, 4, 2, 1][i]
      a.starts++
      if (i === 0) a.wins++
      a.bests[r.course] = Math.min(a.bests[r.course] || Infinity, p.time)
      rows.set(p.member, a)
    })
  return {
    name: c.name,
    room: c.room || null,
    races: races.length,
    rows: [...rows.values()].sort((a, b) => b.points - a.points || b.wins - a.wins),
  }
}
export default async function paddock(req, res) {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'private, no-store')
  const send = (code, r = {}) => {
    res.statusCode = code
    res.end(JSON.stringify(r))
  }
  const dev = !process.env.VERCEL && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)
  if (
    req.method !== 'POST' ||
    req.headers.origin !== (dev ? 'http://' : 'https://') + req.headers.host ||
    req.headers['x-race-sync'] !== '1' ||
    !/^application\/json\b/i.test(req.headers['content-type'])
  )
    return send(403)
  if (!storageEnabled || (!db && !dev)) return send(503)
  if (Number(req.headers['content-length']) > 520000) return send(413)
  const source = req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress
  let body
  try {
    if (req.body) body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body
    else {
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 520000) return send(413)
      }
      body = JSON.parse(raw)
    }
  } catch {
    return send(400)
  }
  const { op, id, member, run } = body || {}
  const key = source + ':' + (op === 'momentShare' ? 'share' : op)
  const bucket = budgets.get(key) || { t: 0 }
  if (Date.now() > bucket.t) {
    bucket.t = Date.now() + 60000
    bucket.n = 0
  }
  if (budgets.size > 6000) budgets.clear()
  budgets.set(key, bucket)
  if (++bucket.n > (op === 'share' || op === 'momentShare' || op === 'create' ? 6 : 90)) return send(429)
  try {
    if (op === 'create') {
      const title = name(body.name, 26)
      if (!title) return send(400)
      const code = uid()
      if (db) await db`INSERT INTO tailwhip_clubs (id,name) VALUES (${hash(code)},${title})`
      else clubs.set(hash(code), { name: title, races: new Map() })
      return send(200, { id: code })
    }
    const moment = op === 'momentShare' ? cleanMoment(run) : null
    if (moment || (op === 'share' && goodGhost(run))) {
      const { character, color, look, track, time, data } = run
      const clip = moment
        ? { moment }
        : { character, color, look, track, time, data, name: name(body.name) || 'Challenger' }
      const code = uid()
      if (db) {
        await db`INSERT INTO tailwhip_ghosts (id,run) VALUES (${hash(code)},${JSON.stringify(clip)}::jsonb)`
        await db`DELETE FROM tailwhip_ghosts WHERE id IN (SELECT id FROM tailwhip_ghosts WHERE expires_at < now() LIMIT 10)`
      } else ghosts.set(hash(code), clip)
      return send(200, { id: code })
    }
    if (!validId(id)) return send(400)
    if (op === 'ghost' || op === 'moment') {
      const run = db
        ? (await db`SELECT run FROM tailwhip_ghosts WHERE id=${hash(id)} AND expires_at>now()`)[0]?.run
        : ghosts.get(hash(id))
      if (op === 'moment') return run?.moment ? send(200, run.moment) : send(404)
      return run && !run.moment ? send(200, run) : send(404)
    }
    if (op === 'club' && validId(member)) {
      const group = await fetchClub(id, member)
      return group ? send(200, group) : send(404)
    }
    send(400)
  } catch {
    send(503)
  }
}
