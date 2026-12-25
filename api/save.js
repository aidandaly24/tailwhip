import { neon } from '@neondatabase/serverless'
import { createHash, randomBytes } from 'node:crypto'
import { decodeSave } from '../src/career.js'

const db = process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null
const local = new Map()
const limits = new Map()
const token = /^[a-zA-Z0-9_-]{32}$/
const hash = (s) => createHash('sha256').update(s).digest('hex')
const cookie = process.env.VERCEL ? '__Secure-tracksave' : 'tracksave'
function limit(req, op) {
  const source = req.headers['x-vercel-forwarded-for'] || req.socket.remoteAddress
  const key = hash(source + '-' + op),
    now = Date.now()
  const e = limits.get(key)
  if (!e || e.until < now) {
    if (limits.size >= 6000) limits.delete(limits.keys().next().value)
    limits.set(key, { n: 1, until: now + 60000 })
    return false
  }
  return ++e.n > ({ create: 6, connect: 20 }[op] || 100)
}
async function saveData(op, id, payload, rev) {
  if (!db) {
    if (!process.env.VERCEL && process.env.LOCAL_RACING_TEST === '1') {
      const old = local.get(id)
      if (op === 'create' || (op === 'write' && old?.revision === rev))
        local.set(id, { payload, revision: (old?.revision || 0) + 1 })
      else if (op === 'write' && old) return { ...old, conflict: true }
      return local.get(id)
    }
    throw Error('No database')
  }
  if (op === 'create') {
    const [row] =
      await db`INSERT INTO driver_saves (id, payload) VALUES (${id},${JSON.stringify(payload)}::jsonb) RETURNING payload,revision`
    return row
  }
  if (op === 'write') {
    const [row] =
      await db`UPDATE driver_saves SET payload=${JSON.stringify(payload)}::jsonb, revision=revision+1, updated_at=now() WHERE id=${id} AND revision=${rev} RETURNING payload,revision`
    if (row) return row
  }
  const [row] = await db`SELECT payload,revision FROM driver_saves WHERE id=${id}`
  return row && { ...row, conflict: op === 'write' }
}
export default async function handler(req, res) {
  res.setHeader('Content-Type', 'application/json')
  res.setHeader('Cache-Control', 'private,no-store')
  const send = (status, data = {}) => {
    res.statusCode = status
    res.end(JSON.stringify(data))
  }
  const localHost = !process.env.VERCEL && /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host)
  const origin = (localHost ? 'http' : 'https') + '://' + req.headers.host
  if (
    req.method !== 'POST' ||
    req.headers.origin !== origin ||
    req.headers['x-race-sync'] !== '1' ||
    !/^application\/json\b/i.test(req.headers['content-type'])
  )
    return send(403)
  if (+req.headers['content-length'] > 6000) return send(413)
  let body
  try {
    body = req.body
    if (body == null) {
      let raw = ''
      for await (const chunk of req) {
        raw += chunk
        if (raw.length > 6000) return send(413)
      }
      body = raw
    }
    if (typeof body === 'string') body = JSON.parse(body)
  } catch {
    return send(400)
  }
  const { op, payload, revision } = body || {}
  if (!['create', 'connect', 'read', 'write', 'unlink', 'reveal'].includes(op)) return send(400)
  if (limit(req, op)) return send(429)
  const remember = (code) =>
    res.setHeader(
      'Set-Cookie',
      cookie +
        '=' +
        code +
        '; Path=/api/save; Max-Age=' +
        (code ? 31536000 : 0) +
        '; HttpOnly; SameSite=Strict' +
        (localHost ? '' : '; Secure'),
    )
  if (op === 'unlink') {
    remember('')
    return send(200)
  }
  const code =
    op === 'create'
      ? randomBytes(24).toString('base64url')
      : op === 'connect'
        ? body.code
        : req.headers.cookie
            ?.split(/; */)
            .find((c) => c.startsWith(cookie + '='))
            ?.slice(cookie.length + 1)
  if (typeof code !== 'string' || !token.test(code)) return send(401)
  if (op === 'create' || op === 'write') {
    try {
      if (typeof payload !== 'string' || !payload.startsWith('GP2-')) return send(400)
      decodeSave(payload)
    } catch {
      return send(400)
    }
  }
  const id = hash(code)
  if (
    op === 'write' &&
    (!Number.isSafeInteger(revision) ||
      revision < 1 ||
      revision > 2147483646 ||
      body.account !== id.slice(0, 20))
  )
    return send(409)
  try {
    const row = await saveData(op, id, payload, revision)
    if (!row) return send(401)
    if (op === 'create' || op === 'connect') remember(code)
    send(row.conflict ? 409 : 200, {
      ...row,
      account: id.slice(0, 20),
      ...(['create', 'reveal'].includes(op) ? { code } : {}),
    })
  } catch {
    send(503)
  }
}
