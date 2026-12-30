import { dashboardOwner, dashboardData } from '../server/diagnostics.js'
import { launchTables } from '../src/launch-config.js'
import { attemptBudget, authLimited } from '../server/auth-limits.js'
import { erasure, count, codeLimit } from '../server/launch.js'
import { dispatch } from './arena.js'
import { neon } from '@neondatabase/serverless'
import { createHash } from 'node:crypto'
import { decodeSave } from '../src/career.js'

const db = process.env.RACING_DATABASE_URL ? neon(process.env.RACING_DATABASE_URL) : null
const local = new Map()
const limits = new Map()
const authURL = process.env.NEON_AUTH_BASE_URL?.replace(/\/$/, '')
const hash = (s) => createHash('sha256').update(s).digest('hex')
const sessionCookie = '__Secure-neon-auth.session_token'
const cookie = process.env.VERCEL ? '__Secure-tailwhip' : 'tailwhip'
const actions = [
  'signup',
  'login',
  'verify',
  'resend',
  'forgot',
  'reset',
  'logout',
  'read',
  'write',
  'arena',
  'privacy',
  'metrics',
]
function limit(source, op) {
  const key = hash(source + '-' + op),
    now = Date.now()
  const e = limits.get(key)
  if (!e || e.until < now) {
    if (limits.size >= 6000) limits.delete(limits.keys().next().value)
    limits.set(key, { n: 1, until: now + 60000 })
    return false
  }
  return ++e.n > (attemptBudget(op) || (op === 'logout' ? 12 : 100))
}
async function saveData(op, id, payload, rev) {
  if (!db) {
    if (!process.env.VERCEL && process.env.LOCAL_RACING_TEST === '1') {
      const old = local.get(id)
      if ((op === 'init' && !old) || (op === 'write' && old?.revision === rev))
        local.set(id, { payload, revision: (old?.revision || 0) + 1 })
      else if (op === 'write' && old) return { ...old, conflict: true }
      return local.get(id)
    }
    throw Error('No database')
  }
  if (op === 'init') {
    const [row] =
      await db`INSERT INTO driver_saves (id, payload) VALUES (${id},${JSON.stringify(payload)}::jsonb) ON CONFLICT(id) DO NOTHING RETURNING payload,revision`
    if (row) return row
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
    if (status === 429) res.setHeader('Retry-After', '60')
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
  const { op, payload, revision, password, otp } = body || {}
  if (!actions.includes(op)) return send(400)
  const source = (process.env.VERCEL && req.headers['x-vercel-forwarded-for']) || req.socket.remoteAddress
  if (limit(source, op)) return send(429)
  const email = typeof body.email === 'string' ? body.email.toLowerCase().trim() : ''
  if (
    !['read', 'write', 'logout', 'arena', 'privacy', 'metrics'].includes(op) &&
    (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254)
  )
    return send(400, { error: 'email' })
  if (
    ['signup', 'login', 'reset'].includes(op) &&
    (typeof password !== 'string' || password.length < 8 || password.length > 128)
  )
    return send(400, { error: 'password' })
  if (['verify', 'reset'].includes(op) && (typeof otp !== 'string' || !/^\d{6}$/.test(otp)))
    return send(400, { error: 'otp' })
  if (['write', 'login', 'verify'].includes(op)) {
    try {
      if (typeof payload !== 'string' || !payload.startsWith('GP2-')) return send(400)
      decodeSave(payload)
    } catch {
      return send(400)
    }
  }
  if (op === 'write' && (!Number.isSafeInteger(revision) || revision < 1 || revision > 2147483646))
    return send(400)
  const path = '; Path=/api/save; HttpOnly; SameSite=Strict' + (localHost ? '' : '; Secure')
  const old = (localHost ? '' : '__Secure-') + 'tracksave=; Max-Age=0' + path
  const storeSession = (value = '', ttl = 0) =>
    res.setHeader('Set-Cookie', [old, cookie + '=' + value + '; Max-Age=' + ttl + path])
  res.setHeader('Set-Cookie', old)
  const session = req.headers.cookie
    ?.split(/; */)
    .find((x) => x.startsWith(cookie + '='))
    ?.slice(cookie.length + 1)
  const authenticated = ['read', 'write', 'logout', 'arena', 'privacy', 'metrics'].includes(op)
  if (authenticated && (!session || !/^[a-zA-Z0-9.+_~%=-]{8,1024}$/.test(session))) {
    storeSession()
    return send(op === 'logout' ? 200 : 401, { error: 'session' })
  }
  // Only the signed provider cookie travels between these two servers.
  // Never forward app cookies or return provider tokens to JavaScript.
  const calls = {
    signup: ['sign-up/email', { name: 'Racer', email, password }],
    login: ['sign-in/email', { email, password, rememberMe: true }],
    verify: ['email-otp/verify-email', { email, otp }],
    resend: ['email-otp/send-verification-otp', { email, type: 'email-verification' }],
    forgot: ['forget-password/email-otp', { email }],
    reset: ['email-otp/reset-password', { email, otp, password }],
    logout: ['sign-out', {}],
    arena: ['get-session'],
    privacy: ['get-session'],
    metrics: ['get-session'],
    read: ['get-session'],
    write: ['get-session'],
  }
  try {
    if (!authURL || (!localHost && !authURL.startsWith('https://'))) return send(503)
    if (db && !authenticated && (await authLimited(db, op, source, email))) return send(429)
    const codeRequest = ['signup', 'forgot', 'resend'].includes(op)
    if (codeRequest && (await codeLimit(db))) return send(429, { error: 'mail_limit' })
    const [endpoint, data] = calls[op]
    const response = await fetch(authURL + '/' + endpoint, {
      method: data ? 'POST' : 'GET',
      redirect: 'error',
      cache: 'no-store',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        ...(authenticated ? { Cookie: sessionCookie + '=' + session } : {}),
      },
      body: data ? JSON.stringify(data) : undefined,
      signal: AbortSignal.timeout(10000),
    })
    if (op === 'logout') {
      storeSession()
      return send(200)
    }
    if (codeRequest && (await codeLimit(db))) return send(429, { error: 'mail_limit' })
    if (response.status === 429) return send(429)
    if (response.status >= 500) return send(503)
    const json = await response.json()
    if (!response.ok) {
      if (authenticated) {
        if (response.status === 401) storeSession()
        return send(response.status === 401 ? 401 : 503, { error: 'session' })
      }
      if (op === 'forgot' && [400, 404].includes(response.status)) return send(200)
      if (['EMAIL_NOT_VERIFIED', 'EMAIL_VERIFICATION_REQUIRED'].includes(json?.code))
        return send(403, { error: 'verify' })
      if (
        op === 'signup' &&
        ['USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL', 'USER_ALREADY_EXISTS'].includes(json?.code)
      )
        return send(400, { error: 'exists' })
      return send(400, {
        error: op === 'login' ? 'login' : ['verify', 'reset'].includes(op) ? 'otp' : 'invalid',
      })
    }
    if (['forgot', 'signup', 'resend', 'reset'].includes(op)) {
      if (op === 'reset') storeSession()
      return send(200)
    }
    const user = json?.user
    const fresh = response.headers.getSetCookie().find((h) => h.startsWith(sessionCookie + '='))
    const signed = fresh?.split(';')[0].slice(sessionCookie.length + 1)
    if (!authenticated && !signed) return op === 'verify' ? send(200, { verified: true }) : send(503)
    if (!user?.id || !user.emailVerified) {
      storeSession()
      return send(401, { error: 'session' })
    }
    const id = hash('tailwhip-account:' + user.id)
    const account = id.slice(0, 20)
    // Account must still match on writes even if another tab has signed in.
    if (authenticated && body.account !== account) return send(401, { error: 'changed' })
    if (signed) storeSession(signed, Math.min(2592000, Number(fresh.match(/Max-Age=(\d+)/i)?.[1] || 604800)))
    const localFixture = localHost && !db && process.env.LOCAL_RACING_TEST === '1'
    if (op === 'metrics') {
      if (!launchTables || process.env.VERCEL_ENV !== 'production' || !db ||
          !dashboardOwner(user, process.env.TAILWHIP_METRICS_OWNER)) return send(403)
      try { return send(200, await dashboardData(db)) }
      catch { return send(503) }
    }
    if (op === 'privacy') {
      if (!launchTables && !localFixture) return send(404)
      if (!['request', 'cancel', 'status'].includes(body.choice)) return send(400)
      if (body.choice === 'request' && body.confirm !== 'DELETE') return send(400)
      return send(200, await erasure(db, id, body.choice))
    }
    if (op === 'arena') {
      if (!['join', 'profile'].includes(body.event?.op)) return send(400)
      return send(200, await dispatch(body.event, hash('tailwhip-league:' + user.id), req))
    }
    const row = await saveData(authenticated ? op : 'init', id, payload, revision)
    if (!row) return send(401, { error: 'session' })
    // Stable across sign-ins and separate from the identifier used for saves.
    // The room server scopes this again per club. Peers see only racing names.
    const clubMember = hash('tailwhip-club-member:' + user.id).slice(0, 32)
    return send(row.conflict ? 409 : 200, {
      ...row,
      account,
      clubMember,
      email: user.email,
      ...(localFixture ? { localFixture } : {}),
    })
  } catch {
    if (op === 'logout') {
      storeSession()
      return send(200)
    }
    if (op !== 'metrics') await count(db, 'save_failed')
    return send(503)
  }
}
