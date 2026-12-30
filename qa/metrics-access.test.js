import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { neonConfig } from '@neondatabase/serverless'

// Exercise the production handlers in this test worker using only fake identities
// and in-memory transports. No real provider, DSN, database or session is used.
test('analytics access requires the current, verified owner and a matching game session', async (t) => {
  const env = {
    VERCEL: '1',
    VERCEL_ENV: 'production',
    NEON_AUTH_BASE_URL: 'https://auth.example.invalid',
    RACING_DATABASE_URL: 'postgresql://fixture:fixture@db.example.invalid/fixture',
    TAILWHIP_METRICS_OWNER: 'owner@example.invalid',
    SENTRY_DSN: '',
  }
  const saved = Object.fromEntries(Object.keys(env).map((k) => [k, process.env[k]]))
  const network = neonConfig.fetchFunction
  const original = globalThis.fetch
  Object.assign(process.env, env)
  t.after(() => {
    for (const [key, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[key]
      else process.env[key] = value
    }
    globalThis.fetch = original
    neonConfig.fetchFunction = network
  })
  const user = { id: 'demo', email: 'other@example.invalid', emailVerified: true }
  const account = createHash('sha256')
    .update('tailwhip-account:' + user.id)
    .digest('hex')
    .slice(0, 20)
  const site = 'https://game.example.invalid'
  let queries = 0,
    sessionCalls = 0
  globalThis.fetch = async (url, init) => {
    assert.equal(url, env.NEON_AUTH_BASE_URL + '/get-session')
    assert.equal(init.headers.Cookie, '__Secure-neon-auth.session_token=onlytest')
    sessionCalls++
    return Response.json({ user })
  }
  neonConfig.fetchFunction = async (url, init) => {
    const { query } = JSON.parse(init.body)
    assert.match(query, /tailwhip_totals/)
    assert.doesNotMatch(query, /driver_saves|tailwhip_ratings|tailwhip_presence/)
    queries++
    const read = query.startsWith('SELECT')
    const fields = (read ? ['day', 'event', 'hits'] : ['event', 'hits']).map((name) => ({
      name,
      dataTypeID: 25,
    }))
    return Response.json({
      fields,
      command: read ? 'SELECT' : 'INSERT',
      rowCount: 1,
      rows: [read ? ['2026-12-30', 'ready', '7'] : ['ready', '8']],
    })
  }
  const { default: handler } = await import('../api/save.js')
  const { POST } = await import('../api/health.js')
  async function request(overrides = {}, extra = {}) {
    const req = {
      method: 'POST',
      headers: {
        host: 'game.example.invalid',
        origin: site,
        'x-race-sync': '1',
        'content-type': 'application/json',
        cookie: '__Secure-tailwhip=onlytest',
        ...overrides,
      },
      socket: { remoteAddress: 'local' },
      body: { op: 'metrics', account, ...extra },
    }
    const res = {
      headers: {},
      setHeader(k, v) {
        this.headers[k] = v
      },
      end(raw) {
        this.data = JSON.parse(raw)
      },
    }
    await handler(req, res)
    assert.match(res.headers['Cache-Control'], /no-store/)
    return res
  }
  assert.equal((await request({ origin: 'https://other.example.invalid' })).statusCode, 403)
  assert.equal((await request({ cookie: '' })).statusCode, 401)
  assert.equal(sessionCalls, 0)
  assert.equal((await request({}, { email: env.TAILWHIP_METRICS_OWNER })).statusCode, 403)
  user.email = env.TAILWHIP_METRICS_OWNER
  user.emailVerified = false
  assert.equal((await request()).statusCode, 401)
  user.emailVerified = true
  assert.equal((await request({}, { account: 'wrong' })).statusCode, 401)
  delete process.env.TAILWHIP_METRICS_OWNER
  assert.equal((await request()).statusCode, 403)
  process.env.TAILWHIP_METRICS_OWNER = env.TAILWHIP_METRICS_OWNER
  process.env.VERCEL_ENV = 'preview'
  assert.equal((await request()).statusCode, 403)
  process.env.VERCEL_ENV = 'production'
  assert.equal(queries, 0)
  const ok = await request()
  assert.equal(ok.statusCode, 200)
  assert.deepEqual(ok.data.rows, [['2026-12-30', 'ready', 7]])
  assert.equal(ok.data.sentry, false)
  assert(!JSON.stringify(ok.data).includes(user.email))
  const send = (body, headers = {}) =>
    POST(
      new Request(site + '/api/health', {
        method: 'POST',
        body,
        headers: { origin: site, 'x-race-health': '1', ...headers },
      }),
    )
  assert.equal((await send('ready', { dnt: '1' })).status, 403)
  assert.equal((await send('ready', { 'sec-gpc': '1' })).status, 403)
  assert.equal((await send('ready', { origin: 'https://other.example.invalid' })).status, 403)
  assert.equal((await send('x'.repeat(769))).status, 413)
  assert.equal((await send('{"keys":["ready","save_failed"]}')).status, 400)
  assert.equal(queries, 1)
  assert.equal((await send('{"keys":["ready","daily_browser"]}')).status, 204)
  assert.equal(queries, 2)
})
