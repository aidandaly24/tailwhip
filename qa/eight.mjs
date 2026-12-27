import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
const id = () => randomBytes(16).toString('hex')
const base = process.env.URL || 'http://127.0.0.1:4173'
const room = id(),
  other = id(),
  slots = Array.from({ length: 8 }, (_, i) => i)
const tokens = Array.from({ length: 9 }, id)
let epoch = 0,
  rev = 0
async function post(i, op = 'sync', payload = {}, target = room) {
  const body = {
    room: target,
    token: tokens[i],
    op,
    rev: target === room ? rev : 0,
    epoch: target === room ? epoch : 0,
    ...payload,
  }
  for (let n = 0; n < 6; n++) {
    const res = await fetch(base + '/api/room', {
      method: 'POST',
      headers: { origin: new URL(base).origin, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    })
    assert.equal(res.status, 200)
    const response = await res.json()
    if (!response.stale) return response
    await new Promise((resolve) => setTimeout(resolve, 250))
  }
  throw Error('Old revision after retries')
}
function record(r) {
  assert(!r.error, r.error)
  assert(r.rev > rev)
  rev = r.rev
  epoch = r.epoch
}
const packet = (i, done = 0) => [
  done ? 3704 : 10 + i,
  i - 3,
  done ? 0 : 32,
  0.1,
  0.07,
  done,
  0.08,
  1,
  0,
  0,
  3,
  1,
  128,
  1.3,
  0,
  0,
  0.11,
  0,
  0.81,
  1,
  i === 6 || i === 7 ? i : 1,
  45,
  1.4,
  0,
  0,
  0,
  0.57,
  0,
  0,
  4,
]
const votes = [5, 1, 1, 1, 5, 5, 3, 2]
try {
  const host = await post(0, 'create', { character: 8, vote: 5, color: 2, name: 'Ember' })
  assert.equal(host.slot, 0)
  assert.match((await post(0, 'start')).error, /another driver/i)
  const isolated = await post(0, 'create', { vote: 4 }, other)
  assert.equal(isolated.course, 4)
  assert.equal(isolated.members.length, 1)
  for (const i of slots.slice(1)) {
    const guest = await post(i, 'join', {
      character: i,
      vote: votes[i],
      color: 2,
      name: 'Racer ' + i,
      kit: i === 1 ? [1, 2, 3, 1, 3] : i === 2 ? [1, 2, 3, 1, 0, 6, 2, 8] : [1, 2, 3, 1],
    })
    assert.equal(guest.slot, i)
  }
  const tied = await post(0)
  assert.equal(tied.members.length, 8)
  assert.deepEqual(
    tied.members.map((m) => m.vote),
    votes,
  )
  assert.equal(tied.course, 5)
  assert.deepEqual(tied.members[1].kit, [1, 2, 3, 1, 3])
  assert.deepEqual(tied.members[2].kit, [1, 2, 3, 1, 0, 6, 2, 8])
  assert.deepEqual(tied.members.at(-1).kit, [1, 2, 3, 1])
  assert.equal(tied.members[0].character, 8)
  for (const token of tokens) assert(!JSON.stringify(tied).includes(token))
  const privateRoom = await post(0, 'sync', {}, other)
  assert.equal(privateRoom.course, 4)
  assert.equal(privateRoom.members.length, 1)
  assert.match((await post(8, 'join')).error, /full/i)
  assert.equal((await post(1, 'start')).epoch, 0)
  assert.equal((await post(7, 'sync', { vote: 1 })).course, 1)
  console.log('Pass: eight seats, ninth refused, private room isolation, host tie-break, majority vote.')
  await Promise.all(slots.map((i) => post(i)))
  const first = await post(0, 'start', { expected: slots })
  record(first)
  assert.equal(first.course, 1)
  assert.equal(first.grid.length, 8)
  assert(!first.grid.some((c) => c.bot))
  assert.equal(new Set(first.grid.map((c) => c.color)).size, 8)
  assert.equal(new Set(first.grid.map((c) => c.seat)).size, 8)
  assert.match((await post(8, 'join')).error, /progress/i)
  const rejected = await post(1, 'rematch', { vote: 4 })
  assert.equal(rejected.epoch, epoch)
  assert.equal(rejected.course, 1)
  assert.equal(rejected.members[1].vote, 1)
  await Promise.all(
    slots.map(async (i) => assert.equal((await post(i, 'sync', { state: packet(i) })).epoch, epoch)),
  )
  let snapshots = await post(0, 'sync', { state: packet(0) })
  for (let i = 0; i < 6 && snapshots.members.filter((m) => m.state).length !== 8; i++)
    snapshots = await post(0, 'sync', { state: packet(0) })
  assert.equal(snapshots.members.length, 8)
  for (const m of snapshots.members) assert.deepEqual(m.state, packet(m.slot))
  assert.deepEqual(snapshots.bots, [])
  console.log('Pass: only host launches, grid locked, 8 unique colors, concurrent extended snapshots.')
  const newWrap = [2, 2, 2, 2, 2, 2, 2, 3]
  const racing = await post(2, 'sync', { state: packet(2), kit: newWrap })
  assert.equal(racing.members[2].kit[7], 8)
  const points = [15, 12, 10, 8, 6, 4, 2, 1]
  for (let round = 0; round < 4; round++) {
    const byPlace = slots.map((i) => (i + round) % 8)
    const finish = (i) => packet(i, 107 + byPlace.indexOf(i))
    await Promise.all(slots.map((i) => post(i, 'sync', { state: finish(i) })))
    const locked = await post(2, 'sync', { state: packet(2), kit: newWrap })
    assert.equal(locked.members[2].state[5], finish(2)[5])
    assert.deepEqual(locked.members[2].kit, [1, 2, 3, 1, 0, 6, 2, 3])
    assert.equal(locked.grid[2].kit[7], round === 0 ? 8 : 3)
    const previous = epoch
    const r = await post(0, round === 3 ? 'reset' : 'rematch', { state: finish(0) })
    record(r)
    assert.equal(r.log.length, round + 1)
    const result = r.log.at(-1)
    assert.equal(result.epoch, previous)
    assert.equal(result.course, 1)
    assert.deepEqual(
      result.results.map((k) => k.slot),
      byPlace,
    )
    assert.deepEqual(
      result.results.map((k) => k.points),
      points,
    )
    assert.deepEqual(
      result.results.map((k) => k.seat),
      byPlace.map((i) => first.grid[i].seat),
    )
    if (round === 3) {
      assert.equal(epoch, 0)
      assert.deepEqual(r.grid, [])
      const totals = slots.map((i) =>
        r.log.reduce((sum, k) => sum + k.results.find((c) => c.slot === i).points, 0),
      )
      assert.deepEqual(totals, [22, 30, 38, 45, 36, 28, 20, 13])
    } else {
      assert(epoch > previous)
      assert.equal(r.grid.length, 8)
      assert.equal(r.grid[2].kit[7], 3)
      assert.equal(r.course, 1)
      assert(r.members.every((k) => k.state === null))
    }
  }
  for (const slot of slots.slice(1)) assert.equal((await post(slot)).epoch, 0)
  const fresh = await post(0, 'start', { expected: slots })
  record(fresh)
  assert.deepEqual(fresh.log, [])
  assert.equal(fresh.grid.length, 8)
  console.log('Pass: instant rematches, finish locks, four rounds of standings and points, new championship.')
} finally {
  for (const i of [...slots].reverse()) await post(i, 'leave').catch(() => {})
  await post(0, 'leave', {}, other).catch(() => {})
}
