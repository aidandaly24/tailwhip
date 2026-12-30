import test from 'node:test'
import assert from 'node:assert/strict'
import { onlineCounter, lease } from '../src/presence.js'
import { population } from '../server/presence.js'
import { dispatch } from '../api/arena.js'

test('the online count shares a key across tabs and expires after 50 seconds', async () => {
  const storage = new Map()
  const tab = { getItem: (k) => storage.get(k), setItem: (k, v) => storage.set(k, v) }
  const a = 'a'.repeat(32),
    b = 'b'.repeat(32)
  assert.equal(
    lease(tab, 0, () => a),
    a,
  )
  assert.equal(
    lease(tab, 7000, () => b),
    a,
  )
  assert.equal(
    lease(tab, 57000, () => b),
    b,
  )
  assert.equal(
    lease(undefined, 0, () => a),
    a,
  )
  if (process.env.VERCEL) return
  assert.deepEqual(await population(null, a, 0), { count: 1 })
  assert.deepEqual(await population(null, a, 20000), { count: 1 })
  assert.deepEqual(await population(null, b, 25000), { count: 2 })
  assert.deepEqual(await population(null, b, 70000), { count: 1 })
})

test('presence rejects extra fields and arbitrary identifiers before database access', async () => {
  const req = { headers: {}, socket: { remoteAddress: '127.0.0.1' } }
  for (const args of [{}, { key: 'not an ID' }, { key: 'a'.repeat(32), count: 8 }]) {
    assert.deepEqual(await dispatch({ op: 'presence', ...args }, null, req), { error: 'Invalid presence.' })
  }
  const token = 'f'.repeat(32)
  const result = await population(async (sql, ...args) => {
    assert.equal(args.length, 1)
    assert.match(args[0], /^[0-9a-f]{64}$/)
    assert(!args[0].includes(token))
    return [{ active: '7' }]
  }, token)
  assert.deepEqual(result, { count: 7 })
})

test('a late, rejected or invalid response cannot leave a stale number on the menu', async () => {
  let now = 0,
    calls = 0,
    value,
    resolve
  const n = onlineCounter(
    async () => {
      calls++
      if (calls === 1)
        return new Promise((r) => {
          resolve = r
        })
      if (calls === 2) throw Error('offline')
      return { count: -1 }
    },
    (x) => {
      value = x
    },
    () => now,
  )
  const pending = n.refresh()
  await n.refresh()
  assert.equal(calls, 1)
  resolve({ count: 42 })
  await pending
  assert.equal(value, 42)
  assert.equal(n.read(), 42)
  now = 46000
  assert.equal(n.read(), null)
  await n.refresh()
  assert.equal(value, null)
  now = 66000
  await n.refresh()
  assert.equal(value, null)
  assert.equal(calls, 3)
})
