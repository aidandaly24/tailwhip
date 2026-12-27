import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import { once } from 'node:events'
import { WebSocket } from 'ws'
const gen = () => randomBytes(16).toString('hex')
const room = gen(),
  host = gen(),
  guest = gen()
const target = process.env.URL || 'http://127.0.0.1:4173'
let epoch = 0,
  rev = 0
async function send(token, op, payload = {}) {
  const res = await fetch(target + '/api/room', {
    method: 'POST',
    headers: { origin: new URL(target).origin, 'Content-Type': 'application/json' },
    body: JSON.stringify({ room, op, token, epoch, rev, ...payload }),
  })
  assert.equal(res.status, 200)
  return res.json()
}
function record(r) {
  assert(!r.error, r.error)
  assert(r.rev > rev)
  rev = r.rev
  epoch = r.epoch
}
const packet = (i, done = 0) => [
  done ? 3671 : 11 + i,
  i - 3.5,
  done ? 0 : 30,
  0.23,
  0,
  done,
  -0.1,
  0,
  0,
  0,
  1,
  1,
  4,
  0.87,
  0,
  0,
  0.1,
  0,
  1.2,
  2,
  4,
  42,
  -3,
  0,
  0,
  0,
  0.76,
  0,
  0,
  16,
  // Reaction, remaining time, Crownshot fuse, lockout, immunity, source.
  9,
  0.96,
  1.23,
  13.63,
  1.64,
  128,
  // Reserve, held mine, signature, shot clash, hit marker and race stats.
  26,
  3,
  7,
  0.7,
  0.23,
  42,
  -1.5,
  128,
  12,
  13,
  0.22,
  2,
  11,
  6,
  4,
  1,
]
const botFrames = (grid, complete = false) =>
  grid.filter((k) => k.bot).map(({ slot }) => ({ slot, state: packet(slot, complete ? 103 + slot : 0) }))
async function readMessage(peer) {
  const [msg] = await once(peer, 'message', { signal: AbortSignal.timeout(7000) })
  return JSON.parse(msg.toString())
}
async function connect(token, slot) {
  const ws = new WebSocket(target.replace(/^http/, 'ws') + '/api/room', {
    origin: new URL(target).origin,
  })
  await once(ws, 'open', { signal: AbortSignal.timeout(7000) })
  const ready = readMessage(ws)
  ws.send(JSON.stringify({ token, slot, room }))
  assert.equal((await ready).ready, true)
  return ws
}
async function checkSocket(bots) {
  let local, peer
  try {
    local = await connect(host, 0)
    peer = await connect(guest, 1)
    const fromHost = readMessage(peer)
    local.send(JSON.stringify({ epoch, state: packet(0), bots }))
    const frame = await fromHost
    assert.equal(frame.epoch, epoch)
    assert.equal(frame.slot, 0)
    assert.deepEqual(frame.state, packet(0))
    assert.deepEqual(frame.bots, bots)
    const fromGuest = readMessage(local)
    peer.send(JSON.stringify({ epoch, state: packet(1), bots }))
    const reply = await fromGuest
    assert.equal(reply.slot, 1)
    assert.deepEqual(reply.bots, [])
    assert.deepEqual(reply.state, packet(1))
  } finally {
    local?.close()
    peer?.close()
  }
}
try {
  const a = await send(host, 'create', { vote: 11, character: 9 })
  assert.equal(a.slot, 0)
  assert.equal(a.fill, true)
  const b = await send(guest, 'join', { vote: 8, character: 8 })
  assert.equal(b.slot, 1)
  assert.equal(b.course, 11)
  const rejected = await send(guest, 'sync', { fill: false })
  assert.equal(rejected.fill, true)
  const first = await send(host, 'start', { expected: [0, 1] })
  record(first)
  assert.equal(first.course, 11)
  assert(epoch > 0)
  assert.equal(first.grid.length, 8)
  assert.equal(first.members.length, 2)
  assert.equal(new Set(first.grid.map((k) => k.color)).size, 8)
  assert.equal(first.grid.filter((c) => c.bot).length, 6)
  assert.equal((await send(guest, 'sync', { rev: rev + 1000 })).stale, true)
  const bots = botFrames(first.grid)
  await send(guest, 'sync', { state: packet(1) })
  const observed = await send(host, 'sync', { state: packet(0), bots })
  assert.deepEqual(observed.members[1].state, packet(1))
  const guestRead = await send(guest, 'sync', { state: packet(1), bots: [] })
  assert.deepEqual(guestRead.bots, bots)
  assert.deepEqual(guestRead.members[0].state, packet(0))
  assert.equal((await send(guest, 'reset')).epoch, epoch)
  console.log('Pass: two humans, six bots, stale revision guard, host-only bot control over HTTP.')
  // Use loopback for WebSocket verification because the fast path is instance-local.
  if (!process.env.URL) {
    await checkSocket(bots)
    console.log('Pass: the WebSocket fast path relays human frames and host-owned bots.')
  }
  const finishes = botFrames(first.grid, true)
  await send(guest, 'sync', { state: packet(1, 102) })
  await send(host, 'sync', { state: packet(0, 101), bots: finishes })
  const next = await send(host, 'rematch', { state: packet(0, 101), bots: finishes })
  const old = epoch
  record(next)
  assert(epoch > old)
  assert.equal(next.log.length, 1)
  assert.deepEqual(
    next.log[0].results.map((p) => p.time),
    [101, 102, 105, 106, 107, 108, 109, 110],
  )
  assert.deepEqual(
    next.log[0].results.map((p) => p.points),
    [15, 12, 10, 8, 6, 4, 2, 1],
  )
  assert.equal(next.grid.filter((c) => c.bot).length, 6)
  assert.equal((await send(host, 'reset', { epoch: old })).stale, true)
  const lobby = await send(host, 'reset')
  record(lobby)
  assert.equal(epoch, 0)
  assert.equal(lobby.log.length, 1)
  const fillOff = await send(host, 'sync', { fill: false })
  record(fillOff)
  assert.equal(fillOff.fill, false)
  const duel = await send(host, 'start', { expected: [0, 1] })
  record(duel)
  assert.equal(duel.grid.length, 2)
  assert(!duel.grid.some((p) => p.bot))
  assert.deepEqual(duel.bots, [])
  const state = [5, 1, 11, 0, 0, 0, 0]
  await send(guest, 'sync', { state })
  const v1 = await send(host, 'sync', { state })
  assert.deepEqual(v1.members[1].state, state)
  record(await send(host, 'reset'))
  assert.equal(epoch, 0)
  record(await send(host, 'sync', { fill: true }))
  const last = await send(host, 'start')
  record(last)
  assert.equal(last.grid.length, 8)
  // A heartbeat or a host's return-to-lobby action may have no new bot payload.
  // Preserve the last accepted bot finishes until the standings are finalized.
  const full = botFrames(last.grid, true)
  await send(guest, 'sync', { state: packet(1, 102) })
  await send(host, 'sync', { state: packet(0, 101), bots: full })
  assert.deepEqual((await send(host, 'sync', { state: packet(0, 101) })).bots, full)
  const saved = await send(host, 'reset')
  record(saved)
  assert.deepEqual(
    saved.log.at(-1).results.map((p) => p.time),
    [101, 102, 105, 106, 107, 108, 109, 110],
  )
  console.log('Pass: bot results survive omitted bundles in both heartbeat and lobby reset.')
  console.log('Pass: bot points, same-course rematch, stale reset ignored, bot fill off/on, legacy frames.')
} finally {
  await send(guest, 'leave').catch(() => {})
  await send(host, 'leave').catch(() => {})
}
