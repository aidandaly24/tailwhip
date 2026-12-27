import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
const id = () => randomBytes(16).toString('hex')
const room = id(),
  tokens = Array.from({ length: 9 }, id)
const endpoint = (process.env.URL || 'http://localhost:4173') + '/api/room'
async function post(i, op) {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { origin: new URL(endpoint).origin, 'content-type': 'application/json' },
    body: JSON.stringify({ room, token: tokens[i], op, character: i, name: 'Test' + i }),
  })
  assert.equal(response.status, 200)
  return response.json()
}
const grid = [1, 2, 3, 4, 5, 6, 7]
try {
  assert.equal((await post(0, 'create')).slot, 0)
  const joined = await Promise.all(grid.map((i) => post(i, 'join')))
  assert.deepEqual(joined.map((p) => p.slot).sort(), grid)
  assert.match((await post(8, 'join')).error, /full/i)
  const roster = (await post(0, 'sync')).members
  assert.equal(roster.length, 8)
  for (const [i, r] of joined.entries()) assert.equal(roster[r.slot].name, 'Test' + (i + 1))
  console.log(
    'Pass: simultaneous guest joins all hold unique seats, host sees the full grid, overflow refused.',
  )
} finally {
  await Promise.allSettled(tokens.map((_, i) => post(i, 'leave')))
}
