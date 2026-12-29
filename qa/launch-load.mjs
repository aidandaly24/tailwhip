// Run against a disposable local Postgres only. No production URL, cookies or player data.
import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { performance } from 'node:perf_hooks'
import { randomBytes } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { poller } from '../server/arena-batch.js'
import { arena } from '../server/arena.js'
import { postgres } from '../server/arena-store.js'
import { encodeInput, decodeInput, seedRun, opening } from '../src/league.js'
import { driver, advance, cpu } from '../src/sim.js'
import { selectCourse } from '../src/courses.js'

assert(!process.env.VERCEL && !process.env.RACING_DATABASE_URL)
const { Pool } = createRequire(import.meta.url)('pg')
const schema = 'load_' + randomBytes(8).toString('hex')
const db = new Pool({
  host: '127.0.0.1',
  port: 5438,
  user: 'load',
  database: 'postgres',
  password: '',
  max: 10,
  options: '-c search_path=' + schema,
  statement_timeout: 6500,
})
const data = await readFile(new URL('../tools/arena.sql', import.meta.url), 'utf8')
await db.query('CREATE SCHEMA ' + schema)
try {
  await db.query(data.split('REVOKE')[0].replaceAll('public.', schema + '.'))
  const start = opening + 100000
  selectCourse(0)
  const car = seedRun(driver(0))
  const trace = []
  while (!car.done && trace.length < 35000) {
    const n = encodeInput({ ...cpu(car, car.d, 1, [car]), touch: true })
    trace.push(n)
    advance(car, decodeInput(n), 1 / 120, trace.length / 120)
  }
  assert(car.done)
  const stats = (a) => {
    const b = a.slice().sort((a, b) => a - b)
    return [50, 95, 99, 100].map((n) => +b[Math.ceil((n * b.length) / 100) - 1].toFixed(2))
  }
  for (const size of [8, 32, 64, 100]) {
    const durations = {},
      sql = [],
      payloads = []
    let failures = 0
    const users = Array.from({ length: size }, (_, i) => ({
      token: randomBytes(16).toString('hex'),
      id: 'sim-' + size + '-' + i,
    }))
    let now = start + size * 1000000
    async function run(fn) {
      const client = await db.connect()
      try {
        await client.query('BEGIN')
        const store = postgres({
          async query(...args) {
            const t = performance.now()
            const r = await client.query(...args)
            sql.push(performance.now() - t)
            return r
          },
        })
        const reply = await fn(store)
        await client.query('COMMIT')
        return reply
      } catch (e) {
        failures++
        await client.query('ROLLBACK')
        throw e
      } finally {
        client.release()
      }
    }
    const route = poller(run, () => now)
    async function call(user, op, phase = op.op) {
      const before = performance.now()
      const msg = { token: user.token, room: user.room, ...op }
      const reply =
        op.op === 'sync' && op.epoch && !process.env.BASELINE
          ? await route({ ...msg, gridKnown: true })
          : await run((store) => arena(store, msg, op.op === 'join' ? user.id : null, now))
      assert(!reply.error, reply.error)
      if (reply.room) user.room = reply.room
      if (reply.epoch) user.epoch = reply.epoch
      if (phase === 'race') payloads.push(Buffer.byteLength(JSON.stringify(reply)))
      ;(durations[phase] ??= []).push(performance.now() - before)
      return reply
    }
    const batch = (op, phase, list = users) => Promise.all(list.map((u) => call(u, op, phase)))
    const started = performance.now()
    await batch({ op: 'join', kind: 'ranked' })
    assert.equal(new Set(users.map((u) => u.room)).size, Math.ceil(size / 8))
    now += 9100
    await batch({ op: 'sync' }, 'green')
    const when = users[0].epoch
    const group = async (from, len, list = users, phase = 'race') => {
      now = when + Math.ceil(((from + len) * 1000) / 120)
      return batch({ op: 'sync', epoch: when, from, inputs: trace.slice(from, from + len) }, phase, list)
    }
    // Burst of one normal 220ms batch per driver per frame, then lost packets,
    // a 12s disconnect on one seat and retries at the 600-tick catch-up cap.
    for (let i = 0; i < 10; i++) await group(i * 26, 26)
    const rest = users.slice(1)
    for (let i = 0; i < 3; i++) await group(260 + 480 * i, 480, rest)
    for (let i = 0; i < 3; i++) {
      const again = await call(
        users[0],
        { op: 'sync', epoch: when, from: 260 + i * 480, inputs: trace.slice(260 + 480 * i, 740 + 480 * i) },
        'recover',
      )
      assert.equal(again.ack, 740 + i * 480)
    }
    assert.equal(
      (await call(users[0], { op: 'sync', epoch: when, from: 260, inputs: trace.slice(260, 740) }, 'retry'))
        .ack,
      1700,
    )
    for (let from = 1700; from < trace.length; from += 500)
      await group(from, 500, users, from + 500 >= trace.length ? 'settle' : 'catchup')
    const result = await batch({ op: 'sync' }, 'result')
    assert(result.every((r) => r.closed && r.result.time > 0 && r.result.races === 1))
    await batch({ op: 'sync' }, 'retry')
    const check = await db.query(
      "select count(*)::int as n from tailwhip_ratings where data->>'founder'='true' and data->>'id' like $1 and (data->>'races')::int=1",
      ['sim-' + size + '-%'],
    )
    assert.equal(check.rows[0].n, size)
    const report = {
      size,
      rooms: Math.ceil(size / 8),
      resultCount: result.length,
      seconds: +((performance.now() - started) / 1000).toFixed(2),
      failures,
      calls: Object.values(durations).flat().length,
      sqlCount: sql.length,
      dbMs: stats(sql),
      raceBytes: stats(payloads),
      ms: Object.fromEntries(Object.entries(durations).map(([k, v]) => [k, stats(v)])),
    }
    console.log(JSON.stringify(report))
  }
} finally {
  await db.query('DROP SCHEMA ' + schema + ' CASCADE')
  await db.end()
}
